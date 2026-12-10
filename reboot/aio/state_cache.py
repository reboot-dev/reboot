from __future__ import annotations

import asyncio
import log.log
import logging
import time
import uuid
from collections import OrderedDict
from dataclasses import dataclass, field
from google.protobuf.message import Message
from rbt.v1alpha1 import database_pb2
from reboot.aio.lock import Lock
from log.log import log_at_most_once_per
from reboot.aio.types import StateRef, StateTypeName
from reboot.wait_for_tasks import wait_for_tasks
from typing import (
    TYPE_CHECKING,
    Callable,
    NamedTuple,
    Optional,
    TypeAlias,
    ValuesView,
)

# These are only used in type annotations in this module. A runtime
# import would create a circular dependency, because `state_managers`
# imports this module.
if TYPE_CHECKING:
    from reboot.aio.state_managers import (
        IdempotentMutations,
        StateManager,
        _StreamingReaderItem,
    )

logger = log.log.get_logger(__name__)
# A cache that is over its capacity with every state instance in use
# is something an application developer wants to know about, so log
# warnings, like `state_managers` does.
logger.setLevel(logging.WARNING)

# Estimate of the memory held for a `StateCacheEntry` on top of the
# serialized size of its message and of its `IdempotentMutations`: the
# entry itself, its locks, its key and its place in a `StateCache`,
# and the roughly 500 bytes that a message takes before any of its
# fields are set. This is the measured growth of the heap per cached
# state instance.
STATE_CACHE_ENTRY_OVERHEAD_BYTES = 2100


# `slots=True` because there is one entry for every state instance
# held in memory: an entry without a `__dict__` is smaller, and
# assigning to a misspelled field raises instead of adding an
# attribute. `eq=False` keeps entries compared and hashed by identity:
# the generated `__eq__` would compare them field by field, but their
# locks and futures have no meaningful equality and no two entries are
# interchangeable.
#
# `field(default_factory=...)` creates a new lock, dictionary or list
# for each entry. A plain default value would be created once and then
# be shared by every entry.
@dataclass(slots=True, eq=False)
class StateCacheEntry:
    """Everything a `SidecarStateManager` holds in memory for one
    state instance."""

    # The state instance's message, or `None` while it has not been
    # loaded from the database or the state instance is not
    # constructed.
    state: Optional[Message] = None

    # Shared/exclusive lock on the state instance. A writer outside a
    # transaction holds it exclusively for the duration of its call. A
    # transaction holds it for as long as it participates, shared or
    # exclusive according to its mode, so that shared transactions can
    # run concurrently. Readers outside a transaction run without it.
    lock: Lock = field(default_factory=Lock)

    # Transactions that the state instance is participating in: either
    # any number of shared transactions or a single exclusive one.
    # They are keyed by `transaction.root_id` so callers look up
    # "their" transaction by `context.transaction_root_id`.
    participant_transactions: dict[uuid.UUID,
                                   StateManager.Transaction] = field(
                                       default_factory=dict
                                   )

    # Lock taken by each writer that runs within a transaction, so
    # that only one of them runs at a time. Such a writer leaves
    # `lock` alone, because its transaction already holds it.
    transaction_writer_lock: asyncio.Lock = field(default_factory=asyncio.Lock)

    # Event of the load of `state` from the database that is in
    # progress, if any, which is set once that load is done.
    load: Optional[asyncio.Event] = None

    # Future of a preload of `state`, which resolves with the raw
    # data, or `None` if the state instance doesn't exist. `_load()`
    # takes the future and awaits it before falling back to its own
    # call into the database.
    state_preload: Optional[asyncio.Future[Optional[bytes]]] = None

    # Idempotent mutations by idempotency key, or `None` while they
    # have not been recovered from the database.
    idempotent_mutations: Optional[IdempotentMutations] = None

    # Future of the recovery of `idempotent_mutations` from the
    # database that is in progress, if any, so that concurrent callers
    # await it instead of doing their own recovery. Whoever does the
    # recovery, `preload()` or `check_for_idempotent_mutation()`,
    # stores `idempotent_mutations` before resolving it.
    idempotent_mutations_load: Optional[asyncio.Future[None]] = None

    # Queues of the streaming readers subscribed to the state
    # instance.
    streaming_readers: list[asyncio.Queue[_StreamingReaderItem]
                           ] = field(default_factory=list)

    # Number of references held to the state instance by what is using
    # it: `StateCache.acquire()` takes one, and the matching
    # `StateCache.release()` gives it back. The calls in flight on the
    # state instance, the transactions it participates in, its
    # streaming readers and its preloads each hold one.
    reference_count: int = 0

    def is_idle(self) -> bool:
        """Returns whether nothing is using the state instance: no
        reference to it is held, no transaction has joined it, no
        streaming reader is subscribed to it, nothing is loading it,
        and nobody holds or waits for its locks. A preload that has
        finished leaves its results for a later call to take, which
        does not count as using the state instance.

        Whatever joins, subscribes, loads or locks also holds a
        reference while it does. Checking those as well keeps a use
        that took no reference from getting the state instance evicted.
        """
        return (
            self.reference_count == 0 and
            len(self.participant_transactions) == 0 and
            len(self.streaming_readers) == 0 and self.load is None and
            (self.state_preload is None or self.state_preload.done()) and (
                self.idempotent_mutations_load is None or
                self.idempotent_mutations_load.done()
            ) and self.lock.is_idle() and
            not self.transaction_writer_lock.locked()
        )

    def state_preload_size_bytes(self) -> int:
        """Returns the size of the data that a preload has left with
        the state instance for `_load()` to take, or 0 if there is
        none.
        """
        preload = self.state_preload
        if (
            preload is None or not preload.done() or preload.cancelled() or
            preload.exception() is not None
        ):
            return 0
        data = preload.result()
        return len(data) if data is not None else 0

    def size_bytes(self) -> int:
        """Returns an estimate of the memory held for the state
        instance: a fixed overhead, its idempotent mutations if they
        are loaded, the serialized size of its message, and the data
        of a preload that `_load()` has yet to make that message from.

        The serialized size is the cheapest measure of a message that
        there is, and it is close for a message that is mostly a few
        large strings or bytes. A message made of many small fields
        takes several times its serialized size in memory, so a cache
        of such state instances holds that much more than its
        capacity.
        """
        size_bytes = STATE_CACHE_ENTRY_OVERHEAD_BYTES
        if self.idempotent_mutations is not None:
            size_bytes += self.idempotent_mutations.size_bytes()
        if self.state is not None:
            size_bytes += self.state.ByteSize()
        size_bytes += self.state_preload_size_bytes()
        return size_bytes


# How many state instances one step of eviction considers. A step runs
# on the event loop, so this bounds how long it holds up the calls
# running alongside it: a step of 16 took 15 to 40 microseconds, a
# small part of what a call costs anyway. The eviction task yields to
# the event loop between steps, so the calls that are ready to run get
# their turn before it takes the next one.
MAX_EVICTION_CANDIDATES = 16

# Fraction of its capacity that the eviction task of a `StateCache`
# brings it down to, so that the cache has room for the state instances
# that the next calls load without evicting after each of them.
EVICTION_TARGET = 0.75

# How long a state instance must have been idle before it is evicted
# from a `StateCache` that is within its capacity. A state instance
# used again within that time is likely to be used again soon, and
# evicting it would only cost a load from the database.
EVICTION_GRACE_SECONDS = 10.0


@dataclass(frozen=True)
class EvictionStep:
    """What one step of eviction leaves for the eviction task of a
    `StateCache` to do next. By default: nothing, until a `release()`
    wakes the task again.
    """

    # Whether there is more to evict right away, after the calls that
    # are ready to run have had their turn.
    more: bool = False

    # Otherwise, the seconds after which there is more to evict even if
    # nothing wakes the task: when the least recently used idle state
    # instance will have been idle for the grace period.
    wait_seconds: Optional[float] = None

class _StateMeasurement(NamedTuple):
    """The size of a state instance when a `StateCache` last measured
    it, with what it was measured from."""
    # The message that the state instance had when it was measured.
    # This is the message itself and not its `id()`, because an `id()`
    # can be given to a new object once the measured one is freed.
    state: Optional[Message]

    # The size of the idempotent mutations that the state instance had
    # when it was measured, or 0 if they were not loaded.
    idempotent_mutations_size_bytes: int

    # The size of the data of a preload that the state instance had
    # when it was measured, or 0 if it had none.
    state_preload_size_bytes: int

    # The size of the whole state instance.
    size_bytes: int


class StateCacheHold:
    """A state instance held in a `StateCache` from `StateCache.hold()`
    until `release()`, so that it is not evicted while it is used.

    Use it as a context manager to hold the state instance for a `with`
    block. A use that outlives a block keeps the hold and releases it
    when it is done.
    """

    def __init__(self, cache: StateCache, key: StateCache.Key) -> None:
        self._cache = cache
        self._key = key
        self._released = False
        self.entry = cache.acquire(key)

    def release(self) -> None:
        """Lets go of the state instance, as `StateCache.release()`
        does. Releasing a hold twice is a bug.
        """
        assert not self._released, f"`{self._key}` was released twice"
        self._released = True
        self._cache.release(self._key)

    def __enter__(self) -> StateCacheHold:
        return self

    def __exit__(self, *exception_info: object) -> None:
        self.release()


class StateCache:
    """Holds the `StateCacheEntry` of state instances in memory, up to
    a capacity.

    Whatever uses a state instance, be it a call, a transaction that
    it participates in, a streaming reader or a preload, holds it with
    `hold()` until it releases the hold. A state instance that
    nothing holds is idle, and the cache keeps its idle state
    instances in a list of their own, in the order in which they
    became idle. Eviction takes them from the front of that list, so
    it never has to pass over a state instance that is in use.

    Each state instance is measured by `StateCacheEntry.size_bytes()`
    when the cache starts holding it, and again when it is released
    after its message was replaced or its idempotent mutations changed
    size.

    The cache evicts in one task of its own on the event loop, and
    nowhere else. A `release()` that leaves the cache over
    `EVICTION_TARGET` of its capacity wakes the task, starting it the
    first time, and the task then evicts idle state instances, least
    recently used first, in steps of at most `MAX_EVICTION_CANDIDATES`,
    until the cache is back at that target:

    - Within its capacity, it evicts only a state instance that has
      been idle for the grace period, and otherwise sleeps until the
      least recently used one has been.
    - Over its capacity, it evicts any idle state instance, however
      recently it was used, until the cache is back within its
      capacity.

    In a quiet period it waits to be woken again, and it runs until
    `stop()`. A cache whose state instances are all in use holds more
    than its capacity until some are released.

    Evicting only in the task makes eviction safe: the task runs only
    while every call is suspended in an `await`, and evicts through
    `evict()`, which evicts only a state instance that nothing holds
    and that is idle, without yielding between checking that and
    evicting it. A caller that uses a state instance again before it
    yields to the event loop always finds it.

    Nothing is lost by evicting: everything held for an idle state
    instance is already stored in the database, and the next call on
    the state instance loads it again.
    """

    Key: TypeAlias = tuple[StateTypeName, StateRef]

    def __init__(
        self,
        *,
        capacity_bytes: int,
        name: str = "state cache",
        grace_seconds: float = EVICTION_GRACE_SECONDS,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        # Total `StateCacheEntry.size_bytes()` that the cache may hold
        # before it evicts.
        assert isinstance(capacity_bytes, int) and capacity_bytes >= 0, (
            f"Expecting a capacity in bytes, but got `{capacity_bytes!r}`"
        )
        self._capacity_bytes = capacity_bytes

        # What the cache is called in logs and in the name of its
        # eviction task.
        self._name = name

        # How long a state instance must have been idle before it is
        # evicted from the cache while the cache is within its
        # capacity.
        self._grace_seconds = grace_seconds

        # Returns the current time in seconds.
        self._clock = clock

        # What is held for each state instance.
        self._entries: dict[StateCache.Key, StateCacheEntry] = {}

        # The time at which each idle state instance became idle, in
        # the order in which they did: least recently used first.
        self._idle: OrderedDict[StateCache.Key, float] = OrderedDict()

        # The last measurement of each state instance, and the sum of
        # the measured sizes.
        self._measurements: dict[StateCache.Key, _StateMeasurement] = {}
        self._total_size_bytes = 0

        # The task that evicts, once a `release()` first woke it, and
        # what wakes it when there may be something to evict.
        self._eviction_task: Optional[asyncio.Task[None]] = None
        self._wake_eviction = asyncio.Event()
        self._stopped = False

    def __len__(self) -> int:
        return len(self._entries)

    def __contains__(self, key: object) -> bool:
        return key in self._entries

    @property
    def total_size_bytes(self) -> int:
        """Sum of the sizes of the state instances held, as last
        measured."""
        return self._total_size_bytes

    def values(self) -> ValuesView[StateCacheEntry]:
        return self._entries.values()

    def get(self, key: StateCache.Key) -> Optional[StateCacheEntry]:
        """Returns what is held for the state instance, or `None` if
        nothing is."""
        return self._entries.get(key)

    def get_or_create(self, key: StateCache.Key) -> StateCacheEntry:
        """Returns what is held for the state instance, which starts
        out empty, idle, and as the most recently used state instance
        if nothing was held for it yet.
        """
        entry = self._entries.get(key)
        if entry is None:
            entry = self._entries[key] = StateCacheEntry()
            self._idle[key] = self._clock()
            self._measure(key, entry)
        return entry

    def acquire(self, key: StateCache.Key) -> StateCacheEntry:
        """Holds the state instance, creating it as `get_or_create()`
        does, until the matching `release()`. A state instance that is
        held is never evicted.
        """
        entry = self.get_or_create(key)
        if entry.reference_count == 0:
            self._idle.pop(key, None)
        entry.reference_count += 1
        return entry

    def release(self, key: StateCache.Key) -> None:
        """Lets go of a state instance held by `acquire()`, which
        becomes the most recently used idle state instance if nothing
        else holds it. Measures the state instance again if it has
        changed, and wakes the eviction task if the cache now holds
        more than `EVICTION_TARGET` of its capacity.

        Never evicts, and never yields to the event loop.
        """
        entry = self._entries[key]
        assert entry.reference_count > 0, (
            f"`{key}` was released more than acquired"
        )
        entry.reference_count -= 1

        if entry.reference_count == 0:
            self._idle[key] = self._clock()

        self._measure(key, entry)

        if self._total_size_bytes > self._target_bytes():
            self._wake()

    def hold(self, key: StateCache.Key) -> StateCacheHold:
        """Holds the state instance, as `acquire()` does, until the
        returned hold is released.
        """
        return StateCacheHold(self, key)

    def evict(self, key: StateCache.Key) -> bool:
        """Drops everything held for the state instance. Returns
        `True` if nothing is held for the state instance anymore and
        `False` if it was left alone because something is using it.

        Never yields to the event loop, so no call can start using the
        state instance between the idle check and the drop.
        """
        entry = self._entries.get(key)
        if entry is None:
            return True
        if not entry.is_idle():
            return False
        del self._entries[key]
        self._idle.pop(key, None)
        measurement = self._measurements.pop(key, None)
        if measurement is not None:
            self._total_size_bytes -= measurement.size_bytes
        return True

    async def stop(self) -> None:
        """Cancels the eviction task and waits for it to finish. It does
        not start again.
        """
        self._stopped = True
        await wait_for_tasks([self._eviction_task], cancel=True)

    def _wake(self) -> None:
        """Has the eviction task look at the cache again, starting it
        if it has not started yet. Does nothing without a running event
        loop or once stopped.
        """
        if self._stopped:
            return
        self._wake_eviction.set()
        if self._eviction_task is None:
            try:
                loop = asyncio.get_running_loop()
            except RuntimeError:
                return
            self._eviction_task = loop.create_task(
                self._evict(),
                name=f"Eviction from the {self._name}",
            )

    async def _evict(self) -> None:
        """Takes steps of eviction until `stop()`. It finds the least
        recently used idle state instance anew in every step, and holds
        no `StateCacheEntry` across an `await`.
        """
        while True:
            # Clear before looking, so that a `release()` that wakes
            # the task while it waits below is not missed.
            self._wake_eviction.clear()

            try:
                step = self._evict_step()
            except Exception as exception:
                # A step that raises is a bug, but it must not end the
                # task: `_wake()` would never start another one, and
                # the cache would stop evicting for good. Wait for the
                # next wake instead of trying again right away, so that
                # a step that keeps raising does not spin. The message
                # names the exception, and the traceback follows it.
                logger.exception(
                    f"Failed to evict from the {self._name}: "
                    f"`{type(exception).__name__}: {exception}`; please report "
                    "this to the maintainers"
                )
                step = EvictionStep()

            if step.more:
                await asyncio.sleep(0)
            elif step.wait_seconds is None:
                await self._wake_eviction.wait()
            else:
                try:
                    await asyncio.wait_for(
                        self._wake_eviction.wait(),
                        timeout=step.wait_seconds,
                    )
                except asyncio.TimeoutError:
                    pass

    def _target_bytes(self) -> int:
        """Returns what the eviction task brings the cache down to."""
        return int(self._capacity_bytes * EVICTION_TARGET)

    def _evict_step(self) -> EvictionStep:
        """Takes one step of eviction, which evicts idle state
        instances, least recently used first, while the cache holds
        more than its target, considering at most
        `MAX_EVICTION_CANDIDATES` of them:

        - Over its capacity, it evicts any idle state instance.
        - Within its capacity, it evicts only a state instance that has
          been idle for the grace period.

        Never yields to the event loop.
        """
        target_bytes = self._target_bytes()
        now = self._clock()
        evicted = 0
        for _ in range(MAX_EVICTION_CANDIDATES):
            if self._total_size_bytes <= target_bytes:
                return EvictionStep()
            if len(self._idle) == 0:
                if self._total_size_bytes > self._capacity_bytes:
                    self._warn_over_capacity_in_use()
                return EvictionStep()
            key, idle_since = next(iter(self._idle.items()))
            if self._total_size_bytes <= self._capacity_bytes:
                remaining_seconds = idle_since + self._grace_seconds - now
                if remaining_seconds > 0:
                    return EvictionStep(wait_seconds=remaining_seconds)
            if self.evict(key):
                evicted += 1
            else:
                self._refuse_to_evict_in_use(key)

        if evicted > 0:
            return EvictionStep(more=True)

        # A step that only came across state instances that `evict()`
        # refused would come across them again right away: wait as long
        # as for a state instance to become old enough to evict.
        return EvictionStep(wait_seconds=self._grace_seconds)

    def _warn_over_capacity_in_use(self) -> None:
        """Warns that the cache holds more than its capacity with every
        state instance in it in use, so that it can not evict any.
        Calls go ahead regardless: the capacity is an estimate, and
        failing calls would not free the memory that the state instances
        in use need.
        """
        log_at_most_once_per(
            seconds=300,
            log_method=logger.warning,
            message=(
                f"The {self._name} holds more than its capacity of "
                f"`{self._capacity_bytes}` bytes, but every state instance in "
                "it is in use, so it can not evict any"
            ),
        )

    def _refuse_to_evict_in_use(self, key: StateCache.Key) -> None:
        """Puts back an idle state instance that `evict()` refused to
        evict because `StateCacheEntry.is_idle()` found it in use: it
        is used by something that did not `acquire()` it, which is a
        bug. It goes to the back of the idle state instances so that
        it does not stop the others from being evicted.
        """
        self._idle.move_to_end(key)
        self._idle[key] = self._clock()
        log_at_most_once_per(
            seconds=300,
            log_method=logger.error,
            message=(
                f"State `{key[1].id}` of state type `{key[0]}` is in use "
                "but was not acquired from its cache, so the cache can "
                "not evict it; please report this to the maintainers"
            ),
        )

    def _measure(self, key: StateCache.Key, entry: StateCacheEntry) -> None:
        """Measures the state instance if it has changed since it was
        last measured."""
        measurement = self._measurements.get(key)

        # The idempotent mutations grow when their bloom filter runs
        # out of capacity and adds another, and asking for their size
        # is cheap, so compare it on every call.
        idempotent_mutations_size_bytes = (
            entry.idempotent_mutations.size_bytes()
            if entry.idempotent_mutations is not None else 0
        )

        # A preload leaves its data with the state instance, and
        # `_load()` takes it again; asking for its size is cheap too.
        state_preload_size_bytes = entry.state_preload_size_bytes()

        # Measuring the message serializes all of it to learn its
        # size, which takes about as long as copying it. Most calls are
        # readers that leave the message as it was, so measure only
        # when the entry has a different message object than the one
        # measured. That finds every change, because a load and a store
        # each assign a new message to the entry.
        if (
            measurement is not None and entry.state is measurement.state and
            idempotent_mutations_size_bytes
            == measurement.idempotent_mutations_size_bytes and
            state_preload_size_bytes == measurement.state_preload_size_bytes
        ):
            return

        size_bytes = entry.size_bytes()
        self._total_size_bytes += size_bytes - (
            measurement.size_bytes if measurement is not None else 0
        )
        self._measurements[key] = _StateMeasurement(
            state=entry.state,
            idempotent_mutations_size_bytes=idempotent_mutations_size_bytes,
            state_preload_size_bytes=state_preload_size_bytes,
            size_bytes=size_bytes,
        )


