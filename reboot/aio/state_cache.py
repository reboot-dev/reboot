from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass, field
from google.protobuf.message import Message
from rbt.v1alpha1 import database_pb2
from reboot.aio.lock import Lock
from typing import TYPE_CHECKING, Optional

# These are only used in type annotations in this module. A runtime
# import would create a circular dependency, because `state_managers`
# imports this module.
if TYPE_CHECKING:
    from reboot.aio.state_managers import (
        IdempotentMutations,
        StateManager,
        _StreamingReaderItem,
    )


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
    # database that is in progress, if any. `preload()` creates a
    # future that resolves with the idempotent mutations;
    # `check_for_idempotent_mutation()` also creates a future so
    # concurrent callers await it instead of doing their own recovery,
    # but resolves it with `None` to signal to them that nothing else
    # needs to be done.
    idempotent_mutations_load: Optional[asyncio.Future[Optional[list[
        database_pb2.IdempotentMutation]]]] = None

    # Queues of the streaming readers subscribed to the state
    # instance.
    streaming_readers: list[asyncio.Queue[_StreamingReaderItem]
                           ] = field(default_factory=list)

    # Number of references held to the state instance by what is using
    # it: the calls in flight on it.
    reference_count: int = 0
