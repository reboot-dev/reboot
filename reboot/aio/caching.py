from __future__ import annotations

import log.log
import os
from dataclasses import dataclass
from reboot.aio.exceptions import InputError
from reboot.aio.types import StateTypeName
from reboot.settings import ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES
from typing import Iterable, Optional

logger = log.log.get_logger(__name__)

# The shares of a replica's memory that the capacities of its caches
# may add up to: above the first an application is warned, and above
# the second it is refused. The capacities leave out the state
# instances that are in use and so can not be evicted, the copies of a
# state that calls work on, Python and the libraries, and the amount by
# which a cache's estimate falls short of what a message made of many
# small fields really takes. How much those need depends on the
# application, so half is a cautious guess that only warns, while more
# than four fifths leaves too little for any application.
CACHE_MEMORY_WARNING_FRACTION = 0.5
CACHE_MEMORY_LIMIT_FRACTION = 0.8

# Where a container finds its memory limit, in bytes, with control
# groups version 2 and version 1.
_CONTROL_GROUP_MEMORY_LIMIT_PATHS = (
    "/sys/fs/cgroup/memory.max",
    "/sys/fs/cgroup/memory/memory.limit_in_bytes",
)


class _All:
    """Type of `ALL`."""

    def __repr__(self) -> str:
        return "ALL"


# Key in the `caching=` of an `Application` for the shared cache: the
# cache that the state instances of every state type without a cache
# of its own share.
ALL = _All()


def replica_memory_limit_bytes() -> Optional[int]:
    """Returns the memory limit that the platform gives each replica of
    this application in `REBOOT_REPLICA_MEMORY_LIMIT_BYTES`, or `None`
    if the platform gives none.
    """
    limit = os.environ.get(ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES)
    if limit is None:
        return None

    try:
        return int(limit)
    except ValueError:
        raise InputError(
            "Expecting the environment variable "
            f"`{ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES}` to be a number of "
            f"bytes, but got `{limit}`"
        )


def available_memory_bytes() -> Optional[int]:
    """Returns how much memory this process may use: the memory limit
    of its container if it has one, otherwise the memory of the
    machine, or `None` if neither can be found out.

    The limit of the container is the least of what the platform gives
    in `REBOOT_REPLICA_MEMORY_LIMIT_BYTES` and what the container's
    control group says.
    """
    limits: list[int] = []

    limit = replica_memory_limit_bytes()
    if limit is not None:
        limits.append(limit)

    try:
        limits.append(os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE"))
    except (AttributeError, OSError, ValueError):
        pass

    for path in _CONTROL_GROUP_MEMORY_LIMIT_PATHS:
        try:
            with open(path) as file:
                # A container without a limit reads `max` with version
                # 2, which is skipped here, and a number far beyond
                # the memory of the machine with version 1, which the
                # `min()` below discards.
                limits.append(int(file.read().strip()))
        except (OSError, ValueError):
            pass

    return min(limits) if len(limits) > 0 else None


def _readable(bytes: int) -> str:
    """Returns a number of bytes the way a person writes it, e.g.,
    `1.5 GiB`."""
    if bytes >= 1024 * 1024 * 1024:
        return f"{bytes / (1024 * 1024 * 1024):.1f} GiB"
    return f"{bytes / (1024 * 1024):.1f} MiB"


def _capacity_listing(
    capacity_bytes_by_state_type: dict[StateTypeName, int],
    shared_capacity_bytes: Optional[int],
    default_state_type_names: Iterable[StateTypeName] = (),
) -> str:
    """Returns the capacities as indented `name: size` lines, with
    the shared capacity, if any, as `ALL`, and each state type in
    `default_state_type_names` marked as having its default.
    """
    default_state_type_names = set(default_state_type_names)
    lines = [
        f"  `{state_type_name}`: `{_readable(bytes)}`" + (
            " (default)"
            if state_type_name in default_state_type_names else ""
        ) for state_type_name, bytes in capacity_bytes_by_state_type.items()
    ]
    if shared_capacity_bytes is not None:
        lines.append(f"  `ALL`: `{_readable(shared_capacity_bytes)}`")
    return "\n".join(lines)


def Megabytes(count: int) -> int:
    """Returns `count` megabytes as a number of bytes."""
    return count * 1024 * 1024


def Gigabytes(count: int) -> int:
    """Returns `count` gigabytes as a number of bytes."""
    return count * 1024 * 1024 * 1024


@dataclass(frozen=True, kw_only=True)
class Caching:
    """Capacities of the caches that hold state instances in memory."""

    # The state types whose state instances are held in a cache of
    # their own, with the capacity of each cache in bytes.
    capacity_bytes_by_state_type: dict[StateTypeName, int]

    # Capacity in bytes of the shared cache, which the state instances
    # of every other state type share, or `None` if the application
    # gave none.
    shared_capacity_bytes: Optional[int]

    @classmethod
    def from_state_types(
        cls,
        caching: Optional[dict[type | _All, int]],
    ) -> Caching:
        """Returns the `Caching` for the `caching=` of an
        `Application`, which is keyed by state type or `ALL`.
        """
        capacity_bytes_by_state_type: dict[StateTypeName, int] = {}
        shared_capacity_bytes: Optional[int] = None

        for state_type, bytes in (caching or {}).items():
            if isinstance(bytes, bool) or not isinstance(bytes, int):
                raise TypeError(
                    f"Expecting the capacity of the cache for `{state_type}` "
                    f"in `caching` to be a number of bytes, e.g., "
                    f"`Megabytes(64)`, but got `{bytes!r}`"
                )
            if bytes < 0:
                raise ValueError(
                    f"Expecting the capacity of the cache for `{state_type}` "
                    f"in `caching` to not be negative, but got `{bytes}`"
                )
            if isinstance(state_type, _All):
                shared_capacity_bytes = bytes
                continue
            state_type_name = getattr(state_type, '__state_type_name__', None)
            if state_type_name is None:
                raise TypeError(
                    "Expecting each key of `caching` to be a state type or "
                    f"`ALL`, but got `{state_type!r}`"
                )
            capacity_bytes_by_state_type[state_type_name] = bytes

        return cls(
            capacity_bytes_by_state_type=capacity_bytes_by_state_type,
            shared_capacity_bytes=shared_capacity_bytes,
        )

    def split(self, *, servers: int) -> Caching:
        """Returns the `Caching` of each of `servers` servers that
        share these capacities evenly.
        """
        assert servers > 0

        shared_capacity_bytes: Optional[int] = None
        if self.shared_capacity_bytes is not None:
            shared_capacity_bytes = self.shared_capacity_bytes // servers

        return Caching(
            capacity_bytes_by_state_type={
                state_type_name: bytes // servers for state_type_name, bytes
                in self.capacity_bytes_by_state_type.items()
            },
            shared_capacity_bytes=shared_capacity_bytes,
        )

    def with_defaults(
        self,
        *,
        default_capacity_bytes_by_state_type: dict[StateTypeName, int],
        state_type_names: Iterable[StateTypeName],
        available_memory_bytes: Optional[int],
    ) -> Caching:
        """Returns these capacities completed with defaults for every
        cache that these leave out, for an application with the state
        types `state_type_names` on a replica with
        `available_memory_bytes` of memory, or `None` if that could not
        be found out.

        A state type in `default_capacity_bytes_by_state_type` that
        these leave out always gets the capacity given there. The
        capacities, those defaults among them, may add up to at most
        `CACHE_MEMORY_LIMIT_FRACTION` of the memory: raises `InputError`
        if they add up to more, and warns if they add up to more than
        `CACHE_MEMORY_WARNING_FRACTION` of it.

        The shared cache, if these leave it out, holds nothing when
        every state type has a cache of its own, and gets a capacity of
        0. Otherwise it gets what the other caches leave of the share of
        the memory that does not warn: raises `InputError` if nothing is
        left of it.

        Without the memory there is nothing to check the capacities
        against or to pick the capacity of the shared cache from:
        raises `InputError` if the application left that capacity out
        and the shared cache would hold anything.
        """
        capacity_bytes_by_state_type = {
            **default_capacity_bytes_by_state_type,
            **self.capacity_bytes_by_state_type,
        }

        # The state types whose state instances the shared cache holds.
        shared_state_type_names = sorted(
            set(state_type_names) - capacity_bytes_by_state_type.keys()
        )

        shared_listing = ", ".join(
            f"`{state_type_name}`"
            for state_type_name in shared_state_type_names
        )

        shared_capacity_bytes = self.shared_capacity_bytes

        if shared_capacity_bytes is None and len(shared_state_type_names) == 0:
            shared_capacity_bytes = 0

        if available_memory_bytes is None:
            if shared_capacity_bytes is None:
                raise InputError(
                    "Could not find out how much memory a replica of this "
                    "application has: its container has no memory limit, "
                    "and the machine does not report its memory. Without "
                    "it, Reboot can not pick how much memory to hold the "
                    "state instances of the state types without a cache of "
                    f"their own in: {shared_listing}. Give that in the "
                    "`caching` of the `Application`, e.g., "
                    "`caching={ALL: Gigabytes(1)}`."
                )
            return Caching(
                capacity_bytes_by_state_type=capacity_bytes_by_state_type,
                shared_capacity_bytes=shared_capacity_bytes,
            )

        total_capacity_bytes = sum(capacity_bytes_by_state_type.values()) + (
            self.shared_capacity_bytes or 0
        )

        budget_bytes = int(available_memory_bytes * CACHE_MEMORY_LIMIT_FRACTION)
        warning_bytes = int(
            available_memory_bytes * CACHE_MEMORY_WARNING_FRACTION
        )

        capacity_listing = _capacity_listing(
            capacity_bytes_by_state_type,
            self.shared_capacity_bytes,
            default_state_type_names=(
                default_capacity_bytes_by_state_type.keys() -
                self.capacity_bytes_by_state_type.keys()
            ),
        )

        # Why the caches can not have all of the memory.
        memory_beyond_capacities = (
            "A replica also needs memory beyond the capacities of its "
            "caches: for the state instances that are in use, for the "
            "copies of state that calls work on, and for the application "
            "itself. A cache also measures a state by its serialized size, "
            "and a state made of many small fields takes several times that "
            "in memory."
        )

        if total_capacity_bytes > budget_bytes:
            raise InputError(
                "The capacities of the caches add up to "
                f"`{_readable(total_capacity_bytes)}`, but a replica of this "
                f"application has `{_readable(available_memory_bytes)}` of "
                "memory, of which its caches may take at most "
                f"`{_readable(budget_bytes)}`. {memory_beyond_capacities} "
                "Lower the capacities in `caching`, or give the application "
                "more memory.\n\n" +
                capacity_listing
            )

        if total_capacity_bytes > warning_bytes:
            logger.warning(
                "The capacities of the caches add up to "
                f"`{_readable(total_capacity_bytes)}`, which is more than half "
                f"of the `{_readable(available_memory_bytes)}` of memory that "
                "a replica of this application has. "
                f"{memory_beyond_capacities} If the application runs out of "
                "memory, lower the capacities in `caching`, or give the "
                "application more memory.\n\n" +
                capacity_listing
            )

        if shared_capacity_bytes is None:
            # The shared cache gets what the other caches leave of the
            # half of the memory that an application may use without
            # being warned, so that an application that asks for
            # nothing gets as much as is safe on the machine that it
            # runs on. A shared cache with nothing left would read
            # almost every state instance from the database on every
            # call, so that only starts if the application asks for it.
            shared_capacity_bytes = warning_bytes - sum(
                capacity_bytes_by_state_type.values()
            )
            if shared_capacity_bytes <= 0:
                raise InputError(
                    "The caches of single state types take all of the "
                    f"`{_readable(warning_bytes)}` that is half of the memory "
                    "of a replica of this application, and leave nothing for "
                    "the cache that the state types without a cache of their "
                    f"own share: {shared_listing}. Give that cache a "
                    "capacity with `ALL` in `caching`, e.g., "
                    "`caching={ALL: Megabytes(64)}`, give each of those state "
                    "types a capacity of its own, lower the other capacities "
                    "in `caching`, or give the application more memory.\n\n" +
                    _capacity_listing(
                        capacity_bytes_by_state_type,
                        None,
                        default_state_type_names=(
                            default_capacity_bytes_by_state_type.keys() -
                            self.capacity_bytes_by_state_type.keys()
                        ),
                    )
                )

        return Caching(
            capacity_bytes_by_state_type=capacity_bytes_by_state_type,
            shared_capacity_bytes=shared_capacity_bytes,
        )
