from __future__ import annotations

import asyncio
import enum
from contextlib import asynccontextmanager
from datetime import timedelta
from rbt.v1alpha1.errors_pb2 import Unavailable
from reboot.aio.aborted import SystemAborted
from typing import (
    TYPE_CHECKING,
    AsyncIterator,
    Callable,
    Literal,
    Optional,
    overload,
)

# These are only used in type annotations in this module. A runtime
# import would create a circular dependency, because `state_managers`
# imports this module.
if TYPE_CHECKING:
    from reboot.aio.state_managers import StateManager


class Lock:
    """Async per-state shared/exclusive lock with in-place upgrade.

    - `upgrade(...)` allows a caller that already holds `shared` to be
      promoted to `exclusive`. A caller can upgrade and skip other
      `exclusive` waiters, preserving the upgrading transaction's
      shared-consistent view of state. However, at most one upgrade
      may be pending per lock; a second `upgrade(...)` raises
      `SystemAborted(Unavailable())` immediately to avoid the deadlock
      where two shared holders both want to upgrade.

    - `downgrade()` is the inverse: a caller that holds `exclusive` is
      demoted to `shared`, granting any queued `shared` waiters that
      are now compatible (queued `exclusive` waiters stay queued). It
      is synchronous and never fails.

    - Waiters are FIFO among themselves and a new `shared` request
      does NOT jump the FIFO queue and join an active shared cohort if
      an exclusive waiter is queued, to guard against exclusive-waiter
      starvation.

    - Acquires that exceed `deadline` raise
      `SystemAborted(Unavailable())`; callers retry the surrounding
      transaction. Passing `deadline=None` means wait forever or until
      the task is cancelled.

    - A transaction identifies itself by passing its participant as
      `transaction` when acquiring, upgrading, downgrading, and
      releasing; `holders` lists the participants currently holding
      the lock so that a waiter can tell whether an older transaction
      holds what it needs. A reader or writer outside any transaction
      passes none and is only counted.

    - A waiter may pass `grace` and `on_grace`: `on_grace()` is called
      each time `grace` elapses while the waiter is still queued, and
      may raise to give up the wait, in which case the waiter is
      removed and the exception propagates. This is how a transaction
      that has waited on an older transaction's state for longer than
      the grace period aborts itself instead of deadlocking.

    - A waiter whose `deadline` elapsed or whose task was cancelled
      may still be granted the hold it queued for, because a release
      can reach it before it is resumed to take itself off the queue.
      It hands that hold straight back as it unwinds, so whoever
      queued behind it is granted a turn of the event loop later.

    The lock is not `asyncio.Task` aware because it is meant to be
    used across multiple different calls on the same state, i.e.,
    across transactions. Instead, it tracks shared as a count and
    ensures a single exclusive holder.
    """

    class Mode(enum.Enum):
        SHARED = "shared"
        EXCLUSIVE = "exclusive"

    class _Waiter:
        """A queued request for a hold, and the future that a grant of
        that hold resolves. Only `_maybe_grant_next()` ever resolves
        it, and it does so at the moment it takes the waiter off the
        queue, so a resolved future means this waiter holds the lock,
        even if whoever queued it has since given up."""

        __slots__ = ("mode", "transaction", "future")

        def __init__(
            self,
            mode: Lock.Mode,
            transaction: Optional['StateManager.Transaction'],
        ) -> None:
            self.mode = mode
            # The participant that becomes a holder when the waiter is
            # granted, if the waiter identified itself.
            self.transaction = transaction
            self.future: asyncio.Future[None] = (
                asyncio.get_event_loop().create_future()
            )

    def __init__(self) -> None:
        # Number of shared holders.
        self._shared: int = 0
        # `True` while a holder is in exclusive mode.
        self._exclusive: bool = False
        # Pending upgrader, if any.
        self._upgrader: Optional[Lock._Waiter] = None
        # The participant holding the lock exclusively, if the holder
        # is a transaction.
        self._exclusive_holder: Optional['StateManager.Transaction'] = None
        # The participants holding the lock shared.
        self._shared_holders: set['StateManager.Transaction'] = set()
        # FIFO of shared / exclusive waiters; new arrivals append, the
        # head is granted next.
        self._waiters: list[Lock._Waiter] = []

    def is_shared_locked(self) -> bool:
        return self._shared > 0

    def is_exclusive_locked(self) -> bool:
        return self._exclusive

    def is_locked(self) -> bool:
        """`True` if the lock is currently held in any mode."""
        return self.is_shared_locked() or self.is_exclusive_locked()

    def is_idle(self) -> bool:
        """`True` if nobody holds the lock and nobody is queued for it,
        neither as a waiter nor as an upgrader."""
        return (
            not self.is_locked() and len(self._waiters) == 0 and
            self._upgrader is None
        )

    @property
    def holders(self) -> list['StateManager.Transaction']:
        """The participants currently holding the lock, in either
        mode."""
        holders = list(self._shared_holders)
        if self._exclusive_holder is not None:
            holders.append(self._exclusive_holder)
        return holders

    def _add_shared_holder(
        self,
        transaction: Optional['StateManager.Transaction'],
    ) -> None:
        if transaction is not None:
            assert transaction not in self._shared_holders, (
                f"{transaction!r} already holds the lock shared"
            )
            self._shared_holders.add(transaction)

    def _remove_shared_holder(
        self,
        transaction: Optional['StateManager.Transaction'],
    ) -> None:
        if transaction is not None:
            assert transaction in self._shared_holders, (
                f"{transaction!r} does not hold the lock shared"
            )
            self._shared_holders.remove(transaction)

    def _set_exclusive_holder(
        self,
        transaction: Optional['StateManager.Transaction'],
    ) -> None:
        assert self._exclusive_holder is None, (
            f"{self._exclusive_holder!r} already holds the lock exclusively"
        )
        self._exclusive_holder = transaction

    def _unset_exclusive_holder(
        self,
        transaction: Optional['StateManager.Transaction'],
    ) -> None:
        assert self._exclusive_holder is transaction, (
            f"{transaction!r} does not hold the lock exclusively"
        )
        self._exclusive_holder = None

    async def acquire_shared(
        self,
        *,
        deadline: Optional[timedelta],
        transaction: Optional['StateManager.Transaction'] = None,
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        if self.try_acquire_shared(transaction=transaction):
            return
        await self._wait(
            mode=Lock.Mode.SHARED,
            transaction=transaction,
            deadline=deadline,
            grace=grace,
            on_grace=on_grace,
        )

    async def acquire_exclusive(
        self,
        *,
        deadline: Optional[timedelta],
        transaction: Optional['StateManager.Transaction'] = None,
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        if self.try_acquire_exclusive(transaction=transaction):
            return
        await self._wait(
            mode=Lock.Mode.EXCLUSIVE,
            transaction=transaction,
            deadline=deadline,
            grace=grace,
            on_grace=on_grace,
        )

    async def upgrade(
        self,
        *,
        deadline: Optional[timedelta],
        transaction: Optional['StateManager.Transaction'] = None,
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        """Atomically promote a held shared hold to exclusive.

        Caller MUST already hold a shared hold, as `transaction` if it
        identified itself. On success the shared hold is consumed and
        the caller now holds exclusive, as the exclusive holder. On
        failure (another upgrade pending, or deadline exceeded), the
        caller still holds the shared.
        """
        assert self._shared > 0, (
            "upgrade() requires the caller to already hold shared"
        )
        # If we are the only shared holder, the upgrade is immediate.
        # (An upgrader pending here is impossible: an upgrader also
        # holds a shared, so `self._shared == 1` rules out any other
        # upgrader.)
        if self._shared == 1 and not self._exclusive:
            self._shared = 0
            self._exclusive = True
            self._remove_shared_holder(transaction)
            self._set_exclusive_holder(transaction)
            return
        # Otherwise lets `_wait` as an upgrade.
        await self._wait(
            upgrade=True,
            transaction=transaction,
            deadline=deadline,
            grace=grace,
            on_grace=on_grace,
        )

    def downgrade(
        self,
        *,
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> None:
        """Atomically demote a held exclusive hold to shared.

        Caller MUST already hold exclusive, as `transaction` if it
        identified itself. On return the caller holds shared, as a
        shared holder, and any queued shared waiters (up to the first
        queued exclusive waiter) are granted now that they are
        compatible with the caller's shared hold; queued exclusive
        waiters stay queued. Synchronous and never fails.
        """
        assert self._exclusive, (
            "downgrade() requires the caller to already hold exclusive"
        )
        self._exclusive = False
        # An exclusive holder rules out any shared holders, so we
        # become the sole shared holder and then grant the compatible
        # (shared) waiters.
        assert self._shared == 0
        self._shared = 1
        self._unset_exclusive_holder(transaction)
        self._add_shared_holder(transaction)
        self._maybe_grant_next(released=Lock.Mode.EXCLUSIVE)

    def release_shared(
        self,
        *,
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> None:
        """Releases a shared hold acquired by `transaction`."""
        assert self._shared > 0
        self._shared -= 1
        self._remove_shared_holder(transaction)
        self._maybe_grant_next(released=Lock.Mode.SHARED)

    def release_exclusive(
        self,
        *,
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> None:
        """Releases the exclusive hold acquired, or upgraded to, by
        `transaction`."""
        assert self._exclusive
        self._exclusive = False
        self._unset_exclusive_holder(transaction)
        self._maybe_grant_next(released=Lock.Mode.EXCLUSIVE)

    @asynccontextmanager
    async def shared(
        self,
        *,
        deadline: Optional[timedelta],
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> AsyncIterator[None]:
        await self.acquire_shared(deadline=deadline, transaction=transaction)
        try:
            yield
        finally:
            self.release_shared(transaction=transaction)

    @asynccontextmanager
    async def exclusive(
        self,
        *,
        deadline: Optional[timedelta],
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> AsyncIterator[None]:
        await self.acquire_exclusive(
            deadline=deadline, transaction=transaction
        )
        try:
            yield
        finally:
            self.release_exclusive(transaction=transaction)

    def try_acquire_shared(
        self,
        *,
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> bool:
        if self._exclusive or self._upgrader is not None:
            return False
        # Exclusive-waiter-starvation guard.
        if any(waiter.mode == Lock.Mode.EXCLUSIVE for waiter in self._waiters):
            return False
        self._shared += 1
        self._add_shared_holder(transaction)
        return True

    def try_acquire_exclusive(
        self,
        *,
        transaction: Optional['StateManager.Transaction'] = None,
    ) -> bool:
        if self._exclusive or self._shared > 0 or self._upgrader is not None:
            return False
        self._exclusive = True
        self._set_exclusive_holder(transaction)
        return True

    def _remove_waiter(self, waiter: Lock._Waiter) -> None:
        try:
            self._waiters.remove(waiter)
        except ValueError:
            pass

    @overload
    async def _wait(
        self,
        *,
        mode: Lock.Mode,
        transaction: Optional['StateManager.Transaction'],
        deadline: Optional[timedelta],
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        ...

    @overload
    async def _wait(
        self,
        *,
        upgrade: Literal[True],
        transaction: Optional['StateManager.Transaction'],
        deadline: Optional[timedelta],
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        ...

    async def _wait(
        self,
        *,
        mode: Optional[Lock.Mode] = None,
        upgrade: bool = False,
        transaction: Optional['StateManager.Transaction'],
        deadline: Optional[timedelta],
        grace: Optional[timedelta] = None,
        on_grace: Optional[Callable[[], None]] = None,
    ) -> None:
        """
        Construct a waiter and block until it is granted by
        `_maybe_grant_next`, calling `on_grace()` each time `grace`
        elapses while still waiting.
        """
        assert (grace is None) == (on_grace is None)
        assert (mode is None) == upgrade
        if upgrade:
            mode = Lock.Mode.EXCLUSIVE
        assert mode is not None

        waiter = Lock._Waiter(mode, transaction)

        if upgrade:
            # If we've already got a upgrader that is waiting we fail
            # fast because otherwise each upgrader would sit on their
            # shared hold and we'd deadlock.
            if self._upgrader is not None:
                raise SystemAborted(
                    Unavailable(),
                    message=(
                        "Cannot upgrade shared lock to exclusive: "
                        "another transaction is already upgrading "
                        "the same state; retry the transaction."
                    ),
                )
            self._upgrader = waiter
        else:
            self._waiters.append(waiter)

        timeout = deadline.total_seconds() if deadline is not None else None
        try:
            # Shielded so that our deadline elapsing, or our task being
            # cancelled, cancels only our wait on the future and not the
            # future itself. A grant then stays the only thing that can
            # resolve it, which is what lets us tell below whether the
            # hold became ours while we were on our way out.
            if grace is None or on_grace is None:
                await asyncio.wait_for(
                    asyncio.shield(waiter.future), timeout=timeout
                )
            else:
                # Wait one grace period at a time so that `on_grace()`
                # runs each time one elapses, until granted or until
                # the deadline, which is the same absolute moment it
                # would have been without a grace period.
                loop = asyncio.get_running_loop()
                cutoff = (
                    loop.time() + timeout if timeout is not None else None
                )
                while True:
                    step = grace.total_seconds()
                    if cutoff is not None:
                        step = min(step, max(0.0, cutoff - loop.time()))
                    try:
                        await asyncio.wait_for(
                            asyncio.shield(waiter.future), timeout=step
                        )
                        break
                    except asyncio.TimeoutError:
                        if cutoff is not None and loop.time() >= cutoff:
                            raise
                        on_grace()
        except BaseException as exception:
            if waiter.future.done():
                # A release reached us before we could take ourselves
                # off the queue, so the hold is ours, and ours to give
                # back: nothing else will, and a hold nobody releases
                # leaves the state this lock guards unusable for the
                # life of the process.
                if upgrade:
                    # An upgrade whose caller is interrupted leaves
                    # that caller holding the shared hold it upgrades
                    # from, so hand that back rather than releasing
                    # the exclusive hold outright.
                    self.downgrade(transaction=waiter.transaction)
                elif mode == Lock.Mode.SHARED:
                    self.release_shared(transaction=waiter.transaction)
                else:
                    self.release_exclusive(transaction=waiter.transaction)
            elif upgrade:
                # Only a grant takes a waiter out of the upgrade slot,
                # and a granted waiter took the branch above, so the
                # slot is still ours to empty.
                assert self._upgrader is waiter
                self._upgrader = None
            else:
                self._remove_waiter(waiter)

            if isinstance(exception, asyncio.TimeoutError):
                raise SystemAborted(
                    Unavailable(),
                    message=(
                        f"Timed out waiting {timeout:.1f}s to "
                        f"{'upgrade to' if upgrade else 'acquire'} "
                        f"{mode.value} lock; retry the transaction."
                    ),
                )
            raise

    def _maybe_grant_next(self, *, released: Lock.Mode) -> None:
        """Try to grant the next waiter(s) compatible with the
        current lock state.

        `released` documents which release happened so we can better
        capture the invariants that follow.
        """
        # Either we just released a shared hold or the exclusive hold,
        # either way there should not be an exclusive hold.
        assert not self._exclusive

        if self._upgrader is not None:
            # If we have an upgrader then we must have just released a
            # shared hold (because an upgrader should already have a
            # shared hold). An upgrader can be granted if there are no
            # other remaining shared holders, bypassing any queued
            # exclusive waiters.
            assert released == Lock.Mode.SHARED
            if self._shared == 1:
                upgrader = self._upgrader
                self._upgrader = None
                self._shared = 0
                self._exclusive = True
                self._remove_shared_holder(upgrader.transaction)
                self._set_exclusive_holder(upgrader.transaction)
                upgrader.future.set_result(None)
            # While we have an upgrader nothing else gets granted.
            return

        # Nothing to do if we released a shared hold but still have
        # shared holders.
        if released == Lock.Mode.SHARED and self._shared > 0:
            return

        # Otherwise we just released exclusive or we just released the
        # last shared hold.
        assert released == Lock.Mode.EXCLUSIVE or self._shared == 0

        # Grant waiters in FIFO ordering.
        while self._waiters:
            waiter = self._waiters[0]
            if waiter.mode == Lock.Mode.EXCLUSIVE:
                # We may have granted a shared waiter below if the
                # _first_ waiter was not exclusive and thus we've now
                # hit an exclusive waiter and need to return.
                if self._shared > 0:
                    return
                self._waiters.pop(0)
                self._exclusive = True
                self._set_exclusive_holder(waiter.transaction)
                waiter.future.set_result(None)
                return
            # The mode is `Lock.Mode.SHARED`.
            self._waiters.pop(0)
            self._shared += 1
            self._add_shared_holder(waiter.transaction)
            waiter.future.set_result(None)
            # Continue granting a cohort of shared waiters up until
            # the first exclusive waiter.
