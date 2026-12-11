import asyncio
import grpc
import os
import unittest
import unittest.mock
import uuid
from datetime import timedelta
from google.protobuf.empty_pb2 import Empty
from google.protobuf.timestamp_pb2 import Timestamp
from google.protobuf.wrappers_pb2 import StringValue
from rbt.std.collections.v1.sorted_map_rbt import SortedMap
from rbt.v1alpha1 import database_pb2, tasks_pb2
from rbt.v1alpha1.errors_pb2 import (
    StateAlreadyConstructed,
    StateNotConstructed,
    TransactionShouldRetry,
    Unavailable,
)
from reboot.admin.export_import_converters import ExportImportItemConverters
from reboot.aio.aborted import SystemAborted
from reboot.aio.bloom_filter import (
    BLOOM_FILTER_OVERHEAD_BYTES,
    ScalableBloomFilter,
)
from reboot.aio.contexts import (
    ContextT,
    EffectValidation,
    ReaderContext,
    TransactionContext,
    WorkflowContext,
    WriterContext,
)
from reboot.aio.headers import Headers
from reboot.aio.internals.channel_manager import _ChannelManager
from reboot.aio.internals.contextvars import Servicing, _servicing
from reboot.aio.internals.middleware import Middleware
from reboot.aio.internals.tasks_dispatcher import TasksDispatcher
from reboot.aio.lock import Lock
from reboot.aio.memoize import MemoizeServicer
from reboot.aio.placement import StaticPlacementClient
from reboot.aio.resolvers import NoResolver
from reboot.aio.servicers import RebootServiceable, Servicer
from reboot.aio.state_cache import (
    STATE_CACHE_ENTRY_OVERHEAD_BYTES,
    StateCacheEntry,
)
from reboot.aio.state_managers import (
    IDEMPOTENT_MUTATIONS_OVERHEAD_BYTES,
    MEMOIZE_TYPE_NAME,
    Effects,
    IdempotentMutations,
    SidecarStateManager,
    StateManager,
    presumed_deadlocked_nested_transaction,
)
from reboot.aio.tasks import TaskEffect
from reboot.aio.types import ApplicationId, StateId, StateRef, StateTypeName
from reboot.memoize.v1.memoize_rbt import Memoize
from reboot.server.database import (
    SORTED_MAP_ENTRY_TYPE_NAME,
    SORTED_MAP_TYPE_NAME,
    DatabaseClient,
    DatabaseServer,
    NonexistentTaskId,
)
from reboot.uuidv7 import uuid7, uuid7_timestamp_ms
from tempfile import TemporaryDirectory
from tests.reboot import greeter_rbt
from tests.reboot.greeter_servicers import MyGreeterServicer
from typing import Any, Awaitable, Callable, Optional

# Capacity that the tests give the cache of `Memoize` state instances:
# room for two that each hold a small message and idempotent mutations
# whose bloom filter is at its initial size, but not for three.
TEST_MEMOIZE_CACHE_CAPACITY_BYTES = 2 * (
    STATE_CACHE_ENTRY_OVERHEAD_BYTES + IDEMPOTENT_MUTATIONS_OVERHEAD_BYTES +
    ScalableBloomFilter().size_bytes()
) + 1024

# Capacity that the tests give the cache that every other state type
# shares, which none of them comes close to filling.
TEST_SHARED_CACHE_CAPACITY_BYTES = 1024 * 1024 * 1024


class ScalableBloomFilterTestCase(unittest.IsolatedAsyncioTestCase):

    def test(self):
        """
        Tests that we can add keys and and check for presence and that we
        scale the filter correctly.
        """
        filter = ScalableBloomFilter()

        self.assertEqual(len(filter._filters), 1)

        self.assertEqual(
            filter._filters[0].capacity,
            ScalableBloomFilter.INITIAL_CAPACITY,
        )

        self.assertEqual(
            filter._filters[0].error_rate,
            ScalableBloomFilter.ERROR_RATE,
        )

        while len(filter._filters[0]) != ScalableBloomFilter.INITIAL_CAPACITY:
            filter.add(uuid.uuid4().bytes)

        # We should not have scaled yet.
        self.assertEqual(len(filter._filters), 1)

        # Now adding should scale up the bloom filter with a larger
        # capacity and smaller error rate (but we need to add until
        # we've actually _added_ since bloom filters are
        # probabilistic).
        while filter.add(uuid.uuid4().bytes):
            pass

        self.assertEqual(len(filter._filters), 2)

        self.assertEqual(
            filter._filters[1].capacity,
            ScalableBloomFilter.INITIAL_CAPACITY * 10,
        )

        self.assertEqual(
            filter._filters[1].error_rate,
            filter._filters[0].error_rate *
            ScalableBloomFilter.TIGHTENING_RATIO,
        )

    def test_size_bytes_grows_with_each_added_filter(self) -> None:
        filter = ScalableBloomFilter()

        initial_size_bytes = filter.size_bytes()

        # Filling the first filter leaves the size as it was, because
        # its bit array is allocated up front.
        while len(filter._filters[0]) != ScalableBloomFilter.INITIAL_CAPACITY:
            filter.add(uuid.uuid4().bytes)

        self.assertEqual(filter.size_bytes(), initial_size_bytes)

        # The next key adds a second filter with ten times the
        # capacity, and so a bit array about ten times the size.
        filter.add(uuid.uuid4().bytes)

        self.assertEqual(len(filter._filters), 2)
        self.assertEqual(
            filter.size_bytes(),
            initial_size_bytes + filter._filters[1].size_bytes(),
        )
        self.assertGreater(
            filter._filters[1].size_bytes(),
            9 * (initial_size_bytes - BLOOM_FILTER_OVERHEAD_BYTES),
        )


class StateManagerTestCase(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self) -> None:
        APPLICATION_ID = ApplicationId('test-app')
        SHARD_ID = "s000000000"

        self.directory = TemporaryDirectory()
        self.db_path = os.path.join(self.directory.name, 'rocksdb')
        shards = [
            database_pb2.ShardInfo(
                shard_id=SHARD_ID,
                shard_first_key=b"",
            )
        ]
        self.sidecar = DatabaseServer(
            self.db_path,
            database_pb2.ServerInfo(shard_infos=shards),
        )
        self.state_manager = SidecarStateManager(
            application_id=APPLICATION_ID,
            database_address=self.sidecar.address,
            serviceables=[RebootServiceable(MyGreeterServicer)],
            shards=shards,
            placement_client=StaticPlacementClient(
                shard_id=SHARD_ID,
                application_id=APPLICATION_ID,
                server_id="UNUSED",
                address="UNUSED",
            ),
            shared_capacity_bytes=TEST_SHARED_CACHE_CAPACITY_BYTES,
            capacity_bytes_by_state_type={
                MEMOIZE_TYPE_NAME: TEST_MEMOIZE_CACHE_CAPACITY_BYTES,
            },
        )
        self.channel_manager = _ChannelManager(NoResolver(), secure=False)

        # Call recover to register server ID and instance ID within the
        # database. `Recover` is a very first call from any server
        # during the startup.
        self.assertIsNone(self.state_manager._recovery_timestamp_ms)
        self.assertIsNone(self.state_manager._latest_timestamp_ms)
        self.assertIsNone(self.state_manager._timestamp_refresh_task)

        await self.state_manager.recover(
            application_id=APPLICATION_ID,
            channel_manager=self.channel_manager,
            middleware_by_state_type_name={},
        )

    async def _pretend_to_be_legacy_server(self):
        # Right now the `recover` call also fetches the recover timestamp
        # and starts the refresh loop, so to simulate a legacy server
        # and test backwards compatibility we cancel the refresh loop
        # and clear the recovery timestamp.
        try:
            assert self.state_manager._timestamp_refresh_task is not None
            self.state_manager._timestamp_refresh_task.cancel()
        except asyncio.CancelledError:
            pass
        self.state_manager._recovery_timestamp_ms = None

    async def asyncTearDown(self) -> None:
        # Whatever a test did, every state instance that nothing holds
        # in its cache must be idle and evictable, and every one that
        # something holds must be in use.
        for cache in (
            self.state_manager._shared_cache,
            *self.state_manager._caches.values(),
        ):
            for state_key, entry in cache._entries.items():
                self.assertEqual(
                    entry.reference_count == 0,
                    entry.is_idle(),
                    f"'{state_key}' has {entry.reference_count} references "
                    f"but `is_idle()` is {entry.is_idle()}",
                )
                self.assertEqual(
                    entry.reference_count == 0,
                    state_key in cache._idle,
                )

        # Shut down (in reverse order of startup) the background work
        # that we started in `asyncSetUp()`.
        await self.state_manager.shutdown_and_wait()
        self.sidecar.shutdown_and_wait()

    def create_test_context(
        self,
        context_type: type[ContextT],
        servicer_type: type[Servicer],
        state_id: StateId,
        idempotency_key: Optional[uuid.UUID] = None,
    ) -> ContextT:
        """Helper for creating a context in these tests; only necessary here
        because StateManager expects contexts."""
        state_ref = StateRef.from_id(
            servicer_type.__state_type_name__, state_id
        )
        _servicing.set(Servicing.INITIALIZING)
        kwargs: dict = dict(
            channel_manager=self.channel_manager,
            headers=Headers(
                application_id=ApplicationId('unused'),
                state_ref=state_ref,
                idempotency_key=idempotency_key,
            ),
            state_type_name=servicer_type.__state_type_name__,
            method="unused",
            effect_validation=EffectValidation.ENABLED,
        )
        if context_type == WorkflowContext:
            kwargs['reactively_state_manager'] = self.state_manager
            kwargs['reactively_state_type'] = servicer_type.__state_type__
        context = context_type(**kwargs)
        _servicing.set(Servicing.NO)
        return context

    def create_transaction_context(
        self,
        state_id: StateId,
        database_timestamp_ms: Optional[int] = None,
        idempotency_key: Optional[uuid.UUID] = None,
    ) -> TransactionContext:
        """Create a `TransactionContext` for testing."""
        state_ref = StateRef.from_id(
            MyGreeterServicer.__state_type_name__, state_id
        )
        _servicing.set(Servicing.INITIALIZING)
        context = TransactionContext(
            channel_manager=self.channel_manager,
            headers=Headers(
                application_id=ApplicationId('unused'),
                state_ref=state_ref,
                idempotency_key=idempotency_key,
            ),
            state_type_name=(MyGreeterServicer.__state_type_name__),
            method="unused",
            effect_validation=EffectValidation.ENABLED,
            exclusive=False,
            database_timestamp_ms=database_timestamp_ms,
        )
        _servicing.set(Servicing.NO)
        return context

    def create_task_dispatcher_mock(self) -> TasksDispatcher:
        # These tests do not currently test task dispatch (that is covered in
        # `tasts_tests.py`). If they wanted to, then a real TasksDispatcher
        # with a mocked `dispatch` method might be used instead.
        return unittest.mock.MagicMock(spec=TasksDispatcher)

    async def test_load_is_none(self) -> None:
        """Test that loading state from an unconstructed actor is None (vs an
        empty bytes).
        """
        client = DatabaseClient(self.sidecar.address)
        state_type = MyGreeterServicer.__state_type_name__
        data: Optional[bytes] = await client.load_actor_state(
            state_type,
            StateRef.from_id(state_type, "test-1234"),
        )
        self.assertIsNone(data)

    async def test_reader_before_construction(self) -> None:
        """Test that a reader can't be called before constructing an actor."""
        with self.assertRaises(SystemAborted) as aborted:
            async with self.state_manager.reader(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                authorize=None,
            ):
                pass

        self.assertEqual(type(aborted.exception.error), StateNotConstructed)

    async def test_writer_requires_constructor(self) -> None:
        """Test that a writer can't be called if a constructor is defined."""
        with self.assertRaises(SystemAborted) as aborted:
            async with self.state_manager.writer(
                self.create_test_context(
                    WriterContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                self.create_task_dispatcher_mock(),
                authorize=None,
                requires_constructor=True,
            ):
                pass

        self.assertEqual(type(aborted.exception.error), StateNotConstructed)

        self.assertTrue(aborted.exception.error.requires_constructor)

    async def test_writer_and_constructor_after_construction(self) -> None:
        """Test that a writer can be called after construction but a
        constructor can not.
        """

        async def writer(*, from_constructor: bool):
            async with self.state_manager.writer(
                self.create_test_context(
                    WriterContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                self.create_task_dispatcher_mock(),
                authorize=None,
                from_constructor=from_constructor,
            ) as (state, writer):
                await writer.complete(
                    Effects(
                        state=greeter_rbt.Greeter.
                        State(title='Dr', name='Jonathan', adjective='best')
                    )
                )

        # Construct an actor, this can come from a writer or
        # constructor because we don't 'requires_constructor'.
        await writer(from_constructor=True)

        # We should be able to call writers on the actor.
        await writer(from_constructor=False)

        # But we can't call constructors.
        with self.assertRaises(SystemAborted) as aborted:
            await writer(from_constructor=True)

        self.assertEqual(
            type(aborted.exception.error), StateAlreadyConstructed
        )

    async def test_writer_reader(self) -> None:
        """Test that after a writer is called a reader can be called and sees
        the updated state.
        """
        async with self.state_manager.writer(
            self.create_test_context(
                WriterContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            self.create_task_dispatcher_mock(),
            authorize=None,
        ) as (state, writer):
            self.assertEqual(state, greeter_rbt.Greeter.State())
            await writer.complete(
                Effects(
                    state=greeter_rbt.Greeter.
                    State(title='Dr', name='Jonathan', adjective='best')
                )
            )

        async with self.state_manager.reader(
            self.create_test_context(
                ReaderContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            authorize=None,
        ) as state:
            self.assertEqual(state.title, 'Dr')
            self.assertEqual(state.name, 'Jonathan')
            self.assertEqual(state.adjective, 'best')

    async def test_multiple_readers(self) -> None:
        """Test that multiple readers have their own copy of state so that if
        they change it other readers won't be impacted.
        """
        async with self.state_manager.writer(
            self.create_test_context(
                WriterContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            self.create_task_dispatcher_mock(),
            authorize=None,
        ) as (state, writer):
            self.assertEqual(state, greeter_rbt.Greeter.State())
            await writer.complete(
                Effects(
                    state=greeter_rbt.Greeter.
                    State(title='Dr', name='Jonathan', adjective='best')
                )
            )

        # Use an event to ensure that our readers overlap computation
        # with one another to properly test that each reader can not
        # impact another readers state.
        event = asyncio.Event()

        async def reader(*, setter: bool):
            async with self.state_manager.reader(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                authorize=None,
            ) as state:
                self.assertEqual(
                    state,
                    greeter_rbt.Greeter.State(
                        title='Dr', name='Jonathan', adjective='best'
                    )
                )
                if setter:
                    state.title = 'setter'
                    event.set()
                else:
                    await event.wait()
                    # Despite that the setter has now demonstrably run,
                    # this reader's state still has the original title.
                    self.assertEqual(state.title, 'Dr')

        await asyncio.gather(reader(setter=False), reader(setter=True))

    async def test_writer_does_not_block_reader(self) -> None:
        """Test that a reader can execute concurrently with a writer."""
        # Use an event to ensure that the reader overlaps computation
        # with the writer.
        event = asyncio.Event()

        async def reader():
            async with self.state_manager.reader(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                authorize=None,
            ) as state:
                self.assertEqual(
                    state,
                    greeter_rbt.Greeter.State(
                        title='Dr', name='Jonathan', adjective='best'
                    )
                )
                event.set()

        async with self.state_manager.writer(
            self.create_test_context(
                WriterContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            self.create_task_dispatcher_mock(),
            authorize=None,
        ) as (state, writer):
            self.assertEqual(state, greeter_rbt.Greeter.State())
            await writer.complete(
                Effects(
                    state=greeter_rbt.Greeter.
                    State(title='Dr', name='Jonathan', adjective='best')
                )
            )
            state.title = 'writer'
            task = asyncio.create_task(reader())
            await event.wait()
            self.assertEqual(state.title, 'writer')
            await task

    async def test_load_nonexistent_task(self) -> None:
        """Test that loading the response for an unknown task raises a
        ValueError."""
        with self.assertRaises(NonexistentTaskId):
            client = DatabaseClient(self.sidecar.address)
            await client.load_task_response(
                tasks_pb2.TaskId(
                    state_type='default',
                    state_ref=StateRef.from_id(
                        StateTypeName('default'), 'nonexistent'
                    ).to_str(),
                    task_uuid=b'nonexistent',
                ),
            )

    async def test_store_load_task(self) -> None:
        """Test that a task can be created, a response can be stored, and the
        response can be loaded afterwards."""
        state_type = StateTypeName('tests.reboot.Greeter')
        state_id = 'test-1234'
        state_ref = StateRef.from_id(state_type, state_id)
        task_effect = TaskEffect(
            state_type=state_type,
            state_ref=state_ref,
            method_name='MyCoolMethod',
            request=Empty(),
        )

        # Run a writer to store a state update and create a task.
        async with self.state_manager.writer(
            self.create_test_context(
                WriterContext, MyGreeterServicer, state_id
            ),
            MyGreeterServicer.__state_type__,
            self.create_task_dispatcher_mock(),
            authorize=None,
        ) as (state, writer):
            self.assertEqual(state, greeter_rbt.Greeter.State())
            await writer.complete(
                Effects(
                    state=greeter_rbt.Greeter.State(
                        title='Dr', name='Jonathan', adjective='best'
                    ),
                    tasks=[task_effect],
                ),
            )

        # Try to load the task response - it should be None as the task
        # has not been marked as complete, but it should not throw (since the
        # task has been created).
        client = DatabaseClient(self.sidecar.address)
        response_or_error: Optional[tuple[
            tasks_pb2.TaskResponseOrError,
            database_pb2.Task,
        ]] = await client.load_task_response(task_effect.task_id)
        self.assertIsNone(response_or_error)

        # Complete the task.
        task_response_string = "task response here"
        async with self.state_manager.task_workflow(
            self.create_test_context(
                WorkflowContext, MyGreeterServicer, state_id
            ),
            task_effect,
            on_loop_iteration=(lambda iteration, _: None),
            validating_effects=False,
        ) as complete:
            await complete(
                task_effect,
                (StringValue(value=task_response_string), None),
            )

        # Reload the task response and see the stored value.
        response_or_error = await client.load_task_response(
            task_effect.task_id
        )
        assert response_or_error is not None
        any_response = response_or_error[0].response
        response = StringValue()
        any_response.Unpack(response)
        self.assertEqual(response.value, task_response_string)

    async def test_recover_nothing_saved(self) -> None:
        """Test that calling recover() on an empty database (i.e. on first
        startup) returns successfully with no state recovered."""
        await self.state_manager.recover(
            application_id='unused',
            channel_manager=self.channel_manager,
            middleware_by_state_type_name={},
        )

    async def test_timestamps_set_after_recover(self):
        """Test that `recover()` extracts the recovery timestamp
        from the database response and also sets latest to it.
        """
        # After recovery, the timestamp should be set.
        assert self.state_manager._recovery_timestamp_ms is not None
        assert self.state_manager._latest_timestamp_ms is not None

        # The "recovery" and "latest" timestamps should be the same to start.
        self.assertEqual(
            self.state_manager._latest_timestamp_ms,
            self.state_manager._recovery_timestamp_ms,
        )

        # It should be a reasonable millisecond timestamp.
        import time
        now_ms = int(time.time() * 1000)
        self.assertAlmostEqual(
            self.state_manager._recovery_timestamp_ms,
            now_ms,
            delta=5000,
        )

    async def test_recovery_starts_refresh_loop(self):
        """Test that `recover()` starts the periodic timestamp
        refresh task.
        """
        # The refresh task should be started after recovery.
        assert self.state_manager._timestamp_refresh_task is not None

    async def test_update_latest_timestamp_resets_refresh(self):
        """Test that `_update_latest_timestamp()` sets the
        refresh event to reset the periodic timer.
        """
        self.state_manager._latest_timestamp_ms = 1000

        # Event should not be set initially.
        self.assertFalse(self.state_manager._timestamp_refresh_event.is_set())

        # Update with a newer timestamp.
        timestamp = Timestamp()
        timestamp.FromMilliseconds(2000)
        self.state_manager._update_latest_timestamp(timestamp)

        # Latest timestamp should be updated.
        self.assertEqual(self.state_manager._latest_timestamp_ms, 2000)

        # Event should be set (to reset the refresh timer).
        self.assertTrue(self.state_manager._timestamp_refresh_event.is_set())

    async def test_update_latest_timestamp_only_increases(self):
        """Test that `_update_latest_timestamp()` only increases
        the stored value, never decreases it.
        """
        self.state_manager._latest_timestamp_ms = 5000

        # Try to update with an older timestamp.
        timestamp = Timestamp()
        timestamp.FromMilliseconds(3000)
        self.state_manager._update_latest_timestamp(timestamp)

        # Should still be 5000.
        self.assertEqual(self.state_manager._latest_timestamp_ms, 5000)

    async def test_update_latest_timestamp_ignores_none(self):
        """Test that `_update_latest_timestamp(None)` is a
        no-op.
        """
        self.state_manager._latest_timestamp_ms = 5000
        self.state_manager._update_latest_timestamp(None)
        self.assertEqual(self.state_manager._latest_timestamp_ms, 5000)

    async def test_refresh_timestamp_returns_valid_timestamp(self):
        """Test that `refresh_timestamp()` on the database
        client returns a valid `Timestamp`.
        """
        client = DatabaseClient(self.sidecar.address)
        timestamp = await client.refresh_timestamp()
        self.assertIsInstance(timestamp, Timestamp)

        import time
        now_ms = int(time.time() * 1000)
        self.assertAlmostEqual(
            timestamp.ToMilliseconds(),
            now_ms,
            delta=5000,
        )

    async def test_store_returns_piggybacked_timestamp(self):
        """Test that `store()` returns a piggybacked
        `Timestamp` from the database response.
        """
        client = DatabaseClient(self.sidecar.address)

        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        timestamp = await client.store(
            [
                database_pb2.Actor(
                    state_type=state_type,
                    state_ref=state_ref.to_str(),
                    state=b"test",
                )
            ],
            [],
            [],
            [],
        )

        assert timestamp is not None
        assert isinstance(timestamp, Timestamp)

        import time
        now_ms = int(time.time() * 1000)
        self.assertAlmostEqual(
            timestamp.ToMilliseconds(),
            now_ms,
            delta=5000,
        )

    async def test_uuid4_transaction_id_falls_back_to_disk_write(self):
        """Test that a UUIDv4 transaction ID (from an older coordinator) falls
        back to the normal disk-write path.
        """
        # Simulate recovery by setting the recovery timestamp.
        self.state_manager._recovery_timestamp_ms = 1000

        # Create a transaction context without a database timestamp.
        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=None,
        )
        # Verify the transaction ID is a UUIDv4.
        self.assertEqual(context.transaction_ids[0].version, 4)

        # UUIDv4 transactions should have the legacy behavior.
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            self.assertIsNotNone(transaction)
            # Legacy behavior is the transaction should be stored.
            self.assertTrue(transaction._stored)

    async def test_uuid7_transaction_id(self):
        """Test that a UUIDv7 with a timestamp equal to or newer than the
        recovery timestamp means the transaction does not get stored.
        """
        # Server recovered at time 1000.
        self.state_manager._recovery_timestamp_ms = 1000

        # Transaction created at time 2000 (after recovery).
        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=2000,
        )
        # Verify the transaction ID is a UUIDv7.
        self.assertEqual(context.transaction_ids[0].version, 7)

        # This should NOT raise. We enter the transactionally context
        # and yield a transaction.
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            # Transaction should be created successfully.
            self.assertIsNotNone(transaction)
            # And the transaction should not be stored.
            self.assertFalse(transaction._stored)

    async def test_stale_uuid7_transaction_id_retries_without_backoff(self):
        """Test that a UUIDv7 with a timestamp older than the recovery
        timestamp aborts with `TransactionShouldRetry`, reason
        `RESTART_DETECTED` (which is retried like UNAVAILABLE).
        """
        # Server recovered at time 5000.
        self.state_manager._recovery_timestamp_ms = 5000

        # Transaction was created at time 3000 (before recovery).
        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=3000,
        )
        # Verify the transaction ID is a UUIDv7.
        self.assertEqual(context.transaction_ids[0].version, 7)
        self.assertLess(uuid7_timestamp_ms(context.transaction_ids[0]), 5000)

        with self.assertRaises(SystemAborted) as aborted:
            async with self.state_manager.transactionally(
                context,
                self.create_task_dispatcher_mock(),
                aborted_type=None,
            ):
                pass

        error = aborted.exception.error
        assert isinstance(error, TransactionShouldRetry)
        self.assertEqual(error.reason, TransactionShouldRetry.RESTART_DETECTED)
        # A first attempt's age is its root transaction id.
        self.assertEqual(error.retry_age, str(context.transaction_ids[0]))
        # It is retried like UNAVAILABLE.
        self.assertEqual(aborted.exception.code, grpc.StatusCode.UNAVAILABLE)
        assert aborted.exception.message is not None
        self.assertIn("retry required", aborted.exception.message)

    async def test_no_recovery_timestamp_allows_uuid4_transaction_id(self):
        """Test that when recovery timestamp is not set (legacy server),
        UUIDv4 transactions proceed normally without raising
        UNAVAILABLE.
        """
        await self._pretend_to_be_legacy_server()

        # No recovery timestamp set (legacy path).
        self.assertIsNone(self.state_manager._recovery_timestamp_ms)

        # Create a transaction context without a database timestamp.
        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=None,
        )
        # Verify the transaction ID is a UUIDv4.
        self.assertEqual(context.transaction_ids[0].version, 4)

        # This should NOT raise because there is no recovery timestamp
        # to compare against.
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            self.assertIsNotNone(transaction)
            # Legacy behavior is the transaction should be stored.
            self.assertTrue(transaction._stored)

    async def test_no_recovery_timestamp_allows_uuid7_transaction_id(self):
        """Test that when recovery timestamp is not set (legacy server),
        UUIDv7 transactions (newer coordinator) have the legacy
        behavior (storing the transaction).
        """
        await self._pretend_to_be_legacy_server()

        # No recovery timestamp set (legacy path).
        self.assertIsNone(self.state_manager._recovery_timestamp_ms)

        # Create a transaction context without a database timestamp.
        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=1000,
        )
        # Verify the transaction ID is a UUIDv7.
        self.assertEqual(context.transaction_ids[0].version, 7)

        # This should NOT raise because there is no recovery timestamp
        # to compare against.
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            self.assertIsNotNone(transaction)
            # Legacy behavior is the transaction should be stored.
            self.assertTrue(transaction._stored)

    async def test_transaction_without_idempotency_key_is_shared(self):
        """Test that a transaction with nothing to persist takes this
        state's lock in shared mode, which is what lets more than one
        transaction run inside one state at the same time.
        """
        # Server recovered at time 1000, transaction created at 2000.
        self.state_manager._recovery_timestamp_ms = 1000

        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=2000,
        )
        self.assertIsNone(context.idempotency_key)

        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            assert transaction is not None
            self.assertEqual(transaction.mode, Lock.Mode.SHARED)

    async def test_transaction_with_idempotency_key_is_exclusive(self):
        """Test that a transaction carrying an idempotency key takes
        this state's lock in exclusive mode.

        The key means there is an idempotent mutation to persist, so
        such a transaction is never elided as read-only and claims
        this state's one database transaction slot. Holding the lock
        exclusively is what keeps it the only claimant: were two of
        them to hold the lock in shared mode they would both claim
        that slot, and the database allows only one transaction per
        state at a time.
        """
        # Server recovered at time 1000, transaction created at 2000.
        self.state_manager._recovery_timestamp_ms = 1000

        context = self.create_transaction_context(
            "test-1234",
            database_timestamp_ms=2000,
            idempotency_key=uuid.uuid4(),
        )
        self.assertIsNotNone(context.idempotency_key)

        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            assert transaction is not None
            self.assertEqual(transaction.mode, Lock.Mode.EXCLUSIVE)

    async def test_streaming_reader_that_fails_to_load_unsubscribes(
        self
    ) -> None:
        """Test that a streaming reader whose first load fails leaves
        nothing subscribed, so that the state instance can be evicted.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        with self.assertRaises(SystemAborted) as aborted:
            async with self.state_manager.streaming_reader_idempotency_key(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                authorize=None,
            ):
                pass

        self.assertEqual(type(aborted.exception.error), StateNotConstructed)
        self.assertEqual(
            self._held_entry(state_type, state_ref).streaming_readers,
            [],
        )
        self.assertTrue(self._evict(state_type, state_ref))

    async def test_call_holds_a_reference_while_transactionally(self) -> None:
        """Test that a call counts as in flight on its state instance
        for as long as it is inside `transactionally()`, and that
        overlapping calls on the same state instance each count.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        def transactionally():
            return self.state_manager.transactionally(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                self.create_task_dispatcher_mock(),
                aborted_type=None,
            )

        def reference_count() -> int:
            return self.state_manager._entry(
                state_type,
                state_ref,
            ).reference_count

        self.assertEqual(reference_count(), 0)

        async with transactionally():
            self.assertEqual(reference_count(), 1)
            async with transactionally():
                self.assertEqual(reference_count(), 2)
            self.assertEqual(reference_count(), 1)

        self.assertEqual(reference_count(), 0)

    async def _assert_counts_as_call_in_flight(
        self,
        call: Callable[[], Awaitable[Any]],
        *,
        during: tuple[Any, str],
        state_type: StateTypeName = MyGreeterServicer.__state_type_name__,
        state_id: StateId = "test-1234",
    ) -> None:
        """Helper that runs `call()` and asserts that it counts as a
        call in flight on the state instance while it uses it.

        `during` is an object and the name of a method of it that
        `call()` calls while it uses the state instance, e.g., the
        state manager and `"_store"`. The count is taken each time
        that method is called.
        """
        state_ref = StateRef.from_id(state_type, state_id)

        def reference_count() -> int:
            return self.state_manager._entry(
                state_type,
                state_ref,
            ).reference_count

        target, method_name = during
        method = getattr(target, method_name)

        counts: list[int] = []

        def record(*args, **kwargs):
            counts.append(reference_count())
            return method(*args, **kwargs)

        self.assertEqual(reference_count(), 0)

        with unittest.mock.patch.object(target, method_name, record):
            await call()

        self.assertNotEqual(counts, [], f"`{method_name}` was never called")
        self.assertEqual(set(counts), {1})
        self.assertEqual(reference_count(), 0)

    async def test_check_for_idempotent_mutation_counts_as_call_in_flight(
        self
    ) -> None:
        context = self.create_test_context(
            WriterContext,
            MyGreeterServicer,
            "test-1234",
            idempotency_key=uuid.uuid4(),
        )

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.check_for_idempotent_mutation(context),
            during=(IdempotentMutations, "get"),
        )

    async def test_workflow_read_counts_as_call_in_flight(self) -> None:
        context = self.create_test_context(
            WorkflowContext, MyGreeterServicer, "test-1234"
        )

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.
            read(context, MyGreeterServicer.__state_type__),
            during=(self.state_manager, "_load"),
        )

    async def test_workflow_loop_iteration_counts_as_call_in_flight(
        self
    ) -> None:
        state_type = MyGreeterServicer.__state_type_name__
        context = self.create_test_context(
            WorkflowContext, MyGreeterServicer, "test-1234"
        )

        async def run_one_loop_iteration() -> None:
            async with self.state_manager.task_workflow(
                context,
                TaskEffect(
                    state_type=state_type,
                    state_ref=StateRef.from_id(state_type, "test-1234"),
                    method_name="MyCoolMethod",
                    request=Empty(),
                ),
                on_loop_iteration=(lambda iteration, _: None),
                validating_effects=False,
            ):
                async for iteration in context.loop("Loop"):
                    # The first iteration is stored as complete when
                    # the loop moves on to the second.
                    if iteration == 1:
                        break

        await self._assert_counts_as_call_in_flight(
            run_one_loop_iteration,
            during=(self.state_manager, "_store"),
        )

    async def test_complete_task_counts_as_call_in_flight(self) -> None:
        state_type = MyGreeterServicer.__state_type_name__
        task_effect = TaskEffect(
            state_type=state_type,
            state_ref=StateRef.from_id(state_type, "test-1234"),
            method_name="MyCoolMethod",
            request=Empty(),
        )

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.complete_task(
                task_effect,
                (StringValue(value="response"), None),
            ),
            during=(self.state_manager, "_store"),
        )

    async def test_import_actor_counts_as_call_in_flight(self) -> None:
        state_type = MyGreeterServicer.__state_type_name__

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.import_actor(
                state_type,
                StateRef.from_id(state_type, "test-1234"),
                greeter_rbt.Greeter.State(name="Jonathan"),
            ),
            during=(self.state_manager, "_store"),
        )

    async def test_import_task_counts_as_call_in_flight(self) -> None:
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")
        task = TaskEffect(
            state_type=state_type,
            state_ref=state_ref,
            method_name="MyCoolMethod",
            request=Empty(),
        ).to_sidecar_task()
        # A completed task is stored without being dispatched.
        task.status = database_pb2.Task.Status.COMPLETED

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.import_task(
                state_type,
                state_ref,
                task,
                unittest.mock.MagicMock(spec=Middleware),
            ),
            during=(self.state_manager, "_store"),
        )

    async def test_import_sorted_map_entry_counts_as_call_in_flight(
        self
    ) -> None:
        converters = unittest.mock.MagicMock(spec=ExportImportItemConverters)
        converters.get_message.return_value = SortedMap.State()

        # An entry is stored under the lock of the `SortedMap` that it
        # belongs to, so that is the state instance in use.
        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.import_sorted_map_entry(
                SORTED_MAP_ENTRY_TYPE_NAME,
                StateRef.from_id(SORTED_MAP_TYPE_NAME, "test-map").
                colocate(SORTED_MAP_ENTRY_TYPE_NAME, "test-key"),
                b"value",
                converters,
            ),
            during=(self.state_manager, "_store"),
            state_type=SORTED_MAP_TYPE_NAME,
            state_id="test-map",
        )

    async def test_import_idempotent_mutation_counts_as_call_in_flight(
        self
    ) -> None:
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._assert_counts_as_call_in_flight(
            lambda: self.state_manager.import_idempotent_mutation(
                state_type,
                state_ref,
                database_pb2.IdempotentMutation(
                    state_type=state_type,
                    state_ref=state_ref.to_str(),
                    key=uuid.uuid4().bytes,
                ),
            ),
            during=(self.state_manager, "_store"),
        )

    def _is_held(self, state_type: StateTypeName, state_ref: StateRef) -> bool:
        """Helper that returns whether anything is held in memory for
        the state instance.
        """
        return (state_type, state_ref) in self.state_manager._cache(state_type)

    def _evict(self, state_type: StateTypeName, state_ref: StateRef) -> bool:
        """Helper that evicts the state instance from its cache right
        away, and returns whether nothing is held for it anymore.
        """
        return self.state_manager._cache(state_type).evict(
            (state_type, state_ref)
        )

    def _held_entry(
        self,
        state_type: StateTypeName,
        state_ref: StateRef,
    ) -> StateCacheEntry:
        """Helper that returns what is held in memory for the state
        instance, which must be something.
        """
        entry = self.state_manager._cache(state_type).get(
            (state_type, state_ref)
        )
        assert entry is not None
        return entry

    async def _write_greeter(
        self,
        state_id: StateId,
        *,
        idempotency_key: Optional[uuid.UUID] = None,
    ) -> None:
        """Helper that calls a writer on a `Greeter` the way a generated
        method does: checking for an idempotent mutation first and
        then storing state along with a response.
        """
        context = self.create_test_context(
            WriterContext,
            MyGreeterServicer,
            state_id,
            idempotency_key=idempotency_key,
        )
        self.assertIsNone(
            await self.state_manager.check_for_idempotent_mutation(context)
        )
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            async with self.state_manager.writer(
                context,
                MyGreeterServicer.__state_type__,
                self.create_task_dispatcher_mock(),
                authorize=None,
                transaction=transaction,
            ) as (state, writer):
                await writer.complete(
                    Effects(
                        state=greeter_rbt.Greeter.State(
                            title='Dr',
                            name='Jonathan',
                            adjective='best',
                        ),
                        response=StringValue(value='stored'),
                    )
                )

    async def test_evict_drops_everything_in_memory(self) -> None:
        """Test that evicting an idle state instance removes
        everything held in memory for it.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._write_greeter("test-1234", idempotency_key=uuid.uuid4())

        entry = self._held_entry(state_type, state_ref)
        self.assertIsNotNone(entry.state)
        self.assertIsNotNone(entry.idempotent_mutations)

        self.assertTrue(self._evict(state_type, state_ref))

        self.assertFalse(self._is_held(state_type, state_ref))

    async def test_evict_never_seen_is_evicted(self) -> None:
        """Test that evicting a state instance that was never loaded
        succeeds and holds nothing for it afterwards.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        self.assertTrue(self._evict(state_type, state_ref))

        self.assertFalse(self._is_held(state_type, state_ref))

    async def _preload(self, state_type: StateTypeName, state_ref: StateRef):
        """Helper that preloads the state instance and waits until the
        task that does so has ended.
        """
        self.state_manager.preload(state_type, state_ref)
        while len(self.state_manager._preload_tasks) > 0:
            await asyncio.sleep(0.01)

    async def test_preload_leaves_its_results_with_the_state_instance(
        self
    ) -> None:
        """Test that a preload ends once the database has answered,
        leaving what it loaded with the state instance alone, so that
        evicting the state instance frees it.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._write_greeter("test-1234", idempotency_key=uuid.uuid4())
        self.assertTrue(self._evict(state_type, state_ref))

        await self._preload(state_type, state_ref)

        entry = self._held_entry(state_type, state_ref)
        assert entry.state_preload is not None
        self.assertIsNotNone(entry.state_preload.result())
        self.assertIsNotNone(entry.idempotent_mutations)
        self.assertIsNone(entry.idempotent_mutations_load)

        self.assertTrue(self._evict(state_type, state_ref))

    async def test_preload_that_fails_leaves_nothing(self) -> None:
        """Test that a preload that fails leaves nothing with the
        state instance, so that the next call starts over.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        with unittest.mock.patch.object(
            self.state_manager._database_client,
            "preload",
            side_effect=RuntimeError("Mock preload failure"),
        ):
            await self._preload(state_type, state_ref)

        entry = self._held_entry(state_type, state_ref)
        self.assertIsNone(entry.state_preload)
        self.assertIsNone(entry.idempotent_mutations)
        self.assertIsNone(entry.idempotent_mutations_load)

    async def test_reader_after_evict_loads_state_again(self) -> None:
        """Test that a reader on an evicted state instance sees the
        message that was stored before the eviction.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._write_greeter("test-1234")

        self.assertTrue(self._evict(state_type, state_ref))

        async with self.state_manager.reader(
            self.create_test_context(
                ReaderContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            authorize=None,
        ) as state:
            self.assertEqual(state.title, 'Dr')
            self.assertEqual(state.name, 'Jonathan')
            self.assertEqual(state.adjective, 'best')

        self.assertIsNotNone(self._held_entry(state_type, state_ref).state)

    async def test_idempotent_mutation_found_after_evict(self) -> None:
        """Test that a mutation performed before an eviction is still
        recognized as already performed after it.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")
        idempotency_key = uuid.uuid4()

        await self._write_greeter("test-1234", idempotency_key=idempotency_key)

        self.assertTrue(self._evict(state_type, state_ref))

        idempotent_mutation = (
            await self.state_manager.check_for_idempotent_mutation(
                self.create_test_context(
                    WriterContext,
                    MyGreeterServicer,
                    "test-1234",
                    idempotency_key=idempotency_key,
                )
            )
        )

        assert idempotent_mutation is not None
        response = StringValue()
        response.ParseFromString(idempotent_mutation.response)
        self.assertEqual(response.value, 'stored')

    async def test_evict_refuses_while_writer_holds_lock(self) -> None:
        """Test that a state instance is not evicted while a writer is
        running on it, and is evicted once the writer is done.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        async with self.state_manager.writer(
            self.create_test_context(
                WriterContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            self.create_task_dispatcher_mock(),
            authorize=None,
        ) as (state, writer):
            self.assertFalse(self._evict(state_type, state_ref))
            await writer.complete(
                Effects(state=greeter_rbt.Greeter.State(name='Jonathan'))
            )
            self.assertFalse(self._evict(state_type, state_ref))

        self.assertIsNotNone(self._held_entry(state_type, state_ref).state)
        self.assertTrue(self._evict(state_type, state_ref))

    async def test_evict_refuses_while_call_is_in_flight(self) -> None:
        """Test that a state instance is not evicted between a call
        starting on it and that call taking its lock.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._write_greeter("test-1234")

        async with self.state_manager.transactionally(
            self.create_test_context(
                WriterContext, MyGreeterServicer, "test-1234"
            ),
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            self.assertIsNone(transaction)
            self.assertFalse(
                self._held_entry(state_type, state_ref).lock.is_locked()
            )
            self.assertFalse(self._evict(state_type, state_ref))

        self.assertTrue(self._evict(state_type, state_ref))

    async def test_evict_refuses_while_calls_overlap(self) -> None:
        """Test that a state instance with two calls in flight is not
        evicted until both of them are done.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        def transactionally():
            return self.state_manager.transactionally(
                self.create_test_context(
                    ReaderContext, MyGreeterServicer, "test-1234"
                ),
                self.create_task_dispatcher_mock(),
                aborted_type=None,
            )

        async with transactionally():
            async with transactionally():
                self.assertFalse(self._evict(state_type, state_ref))
            self.assertFalse(self._evict(state_type, state_ref))

        self.assertTrue(self._evict(state_type, state_ref))

    async def test_evict_refuses_while_in_transaction(self) -> None:
        """Test that a state instance that a transaction has joined is
        not evicted.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        # Server recovered at time 1000, transaction created at 2000.
        self.state_manager._recovery_timestamp_ms = 1000

        async with self.state_manager.transactionally(
            self.create_transaction_context(
                "test-1234",
                database_timestamp_ms=2000,
            ),
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            assert transaction is not None
            self.assertFalse(self._evict(state_type, state_ref))

        # The transaction has neither committed nor aborted yet, so it
        # still holds the state instance.
        self.assertFalse(self._evict(state_type, state_ref))

    async def test_evict_refuses_while_streaming_reader_subscribed(
        self
    ) -> None:
        """Test that a state instance with a streaming reader is not
        evicted, and that the reader keeps seeing updates.
        """
        state_type = MyGreeterServicer.__state_type_name__
        state_ref = StateRef.from_id(state_type, "test-1234")

        await self._write_greeter("test-1234")

        async with self.state_manager.streaming_reader_idempotency_key(
            self.create_test_context(
                ReaderContext, MyGreeterServicer, "test-1234"
            ),
            MyGreeterServicer.__state_type__,
            authorize=None,
        ) as states:
            state, _ = await anext(states)
            self.assertEqual(state.name, 'Jonathan')

            self.assertFalse(self._evict(state_type, state_ref))

            async with self.state_manager.writer(
                self.create_test_context(
                    WriterContext, MyGreeterServicer, "test-1234"
                ),
                MyGreeterServicer.__state_type__,
                self.create_task_dispatcher_mock(),
                authorize=None,
            ) as (state, writer):
                await writer.complete(
                    Effects(state=greeter_rbt.Greeter.State(name='Emily'))
                )

            state, _ = await anext(states)
            self.assertEqual(state.name, 'Emily')

        self.assertTrue(self._evict(state_type, state_ref))

    async def _store_memoize(self, state_id: StateId) -> None:
        """Helper that stores a result in a `Memoize` the way a
        generated idempotent writer does.
        """
        context = self.create_test_context(
            WriterContext,
            MemoizeServicer,
            state_id,
            idempotency_key=uuid.uuid4(),
        )
        self.assertIsNone(
            await self.state_manager.check_for_idempotent_mutation(context)
        )
        async with self.state_manager.transactionally(
            context,
            self.create_task_dispatcher_mock(),
            aborted_type=None,
        ) as transaction:
            async with self.state_manager.writer(
                context,
                MemoizeServicer.__state_type__,
                self.create_task_dispatcher_mock(),
                authorize=None,
                transaction=transaction,
            ) as (state, writer):
                await writer.complete(
                    Effects(
                        state=Memoize.State(stored=True, data=b'result'),
                        response=Empty(),
                    )
                )

    async def test_memoize_states_are_held_in_their_own_cache(self) -> None:
        self.assertEqual(
            MEMOIZE_TYPE_NAME, MemoizeServicer.__state_type_name__
        )
        self.assertIsNot(
            self.state_manager._cache(MEMOIZE_TYPE_NAME),
            self.state_manager._cache(MyGreeterServicer.__state_type_name__),
        )

    async def test_memoize_states_are_evicted_over_capacity(self) -> None:
        """Test that the least recently used `Memoize` state instance
        is evicted once their cache holds more than its capacity, and
        that its stored result is read back from the database
        afterwards.
        """

        def state_ref(state_id: StateId) -> StateRef:
            return StateRef.from_id(MEMOIZE_TYPE_NAME, state_id)

        await self._store_memoize("1")
        await self._store_memoize("2")

        self.assertTrue(self._is_held(MEMOIZE_TYPE_NAME, state_ref("1")))
        self.assertTrue(self._is_held(MEMOIZE_TYPE_NAME, state_ref("2")))

        await self._store_memoize("3")

        # The cache's eviction task evicts once the call has ended.
        while self._is_held(MEMOIZE_TYPE_NAME, state_ref("1")):
            await asyncio.sleep(0.01)

        self.assertFalse(self._is_held(MEMOIZE_TYPE_NAME, state_ref("1")))
        self.assertTrue(self._is_held(MEMOIZE_TYPE_NAME, state_ref("2")))
        self.assertTrue(self._is_held(MEMOIZE_TYPE_NAME, state_ref("3")))

        async with self.state_manager.reader(
            self.create_test_context(ReaderContext, MemoizeServicer, "1"),
            MemoizeServicer.__state_type__,
            authorize=None,
        ) as state:
            self.assertTrue(state.stored)
            self.assertEqual(state.data, b'result')

    async def test_states_of_other_state_types_are_not_evicted(self) -> None:
        """Test that the state instances of a state type without a
        cache of its own are held in the shared cache, which a few of
        them are far from filling.
        """
        state_type = MyGreeterServicer.__state_type_name__

        state_ids = [f"test-{i}" for i in range(10)]

        for state_id in state_ids:
            await self._write_greeter(state_id)

        for state_id in state_ids:
            self.assertTrue(
                self._is_held(
                    state_type,
                    StateRef.from_id(state_type, state_id),
                )
            )


class PresumedDeadlockedNestedTransactionTest(unittest.TestCase):
    """Which nested transaction, if any, a call waiting for ownership
    presumes deadlocked with the owner."""

    def setUp(self) -> None:
        # UUIDv7s at increasing timestamps, so `older < younger`.
        self.root = uuid7(timestamp_ms=1000)
        self.older = uuid7(timestamp_ms=2000)
        self.younger = uuid7(timestamp_ms=3000)
        self.deeper = uuid7(timestamp_ms=4000)

    def test_younger_sibling_is_presumed_deadlocked(self) -> None:
        self.assertEqual(
            presumed_deadlocked_nested_transaction(
                [self.root, self.younger],
                [self.root, self.older],
            ),
            self.younger,
        )

    def test_older_sibling_keeps_waiting(self) -> None:
        self.assertIsNone(
            presumed_deadlocked_nested_transaction(
                [self.root, self.older],
                [self.root, self.younger],
            )
        )

    def test_call_deeper_within_the_younger_sibling_dies_with_it(
        self,
    ) -> None:
        # The sibling at the level where the chains diverge is the one
        # to go, not the deeper nested transaction making the call.
        self.assertEqual(
            presumed_deadlocked_nested_transaction(
                [self.root, self.younger, self.deeper],
                [self.root, self.older],
            ),
            self.younger,
        )

    def test_siblings_deeper_down_are_compared_at_their_level(
        self,
    ) -> None:
        # Two nested transactions started by the same nested
        # transaction are siblings at the level below it.
        self.assertEqual(
            presumed_deadlocked_nested_transaction(
                [self.root, self.older, self.deeper],
                [self.root, self.older, self.younger],
            ),
            self.deeper,
        )

    def test_ancestor_of_the_owner_keeps_waiting(self) -> None:
        # A state owned by a descendant is handed back when that
        # descendant finishes, which needs nothing of the caller.
        self.assertIsNone(
            presumed_deadlocked_nested_transaction(
                [self.root],
                [self.root, self.older],
            )
        )
        self.assertIsNone(
            presumed_deadlocked_nested_transaction(
                [self.root, self.older],
                [self.root, self.older, self.deeper],
            )
        )


class LockTest(unittest.IsolatedAsyncioTestCase):

    async def test_initial_state_is_unlocked(self) -> None:
        lock = Lock()
        self.assertFalse(lock.is_locked())
        self.assertFalse(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())

    async def test_idle_only_when_unheld_and_nobody_queued(self) -> None:
        lock = Lock()
        self.assertTrue(lock.is_idle())

        await lock.acquire_shared(deadline=None)
        self.assertFalse(lock.is_idle())

        # An upgrader waiting for another shared holder to release.
        await lock.acquire_shared(deadline=None)
        upgrader = asyncio.create_task(lock.upgrade(deadline=None))
        await asyncio.sleep(0)
        self.assertFalse(lock.is_idle())

        lock.release_shared()
        await upgrader
        self.assertFalse(lock.is_idle())

        # A waiter queued behind the exclusive holder.
        waiter = asyncio.create_task(lock.acquire_shared(deadline=None))
        await asyncio.sleep(0)
        self.assertFalse(lock.is_idle())

        lock.release_exclusive()
        await waiter
        self.assertFalse(lock.is_idle())

        lock.release_shared()
        self.assertTrue(lock.is_idle())

    async def test_acquire_shared_grants_immediately(self) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_acquire_exclusive_grants_immediately(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)
        self.assertTrue(lock.is_exclusive_locked())
        self.assertFalse(lock.is_shared_locked())
        lock.release_exclusive()
        self.assertFalse(lock.is_locked())

    async def test_two_shared_holders_run_concurrently(self) -> None:
        """Two `acquire_shared` calls both succeed without either
        blocking."""
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        # A second shared acquire should be immediate; if it were
        # blocking we would hang here rather than the explicit
        # timeout below.
        await asyncio.wait_for(lock.acquire_shared(deadline=None), timeout=1.0)
        self.assertTrue(lock.is_shared_locked())
        lock.release_shared()
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_exclusive_waits_for_shared(self) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)

        exclusive_acquired = asyncio.Event()

        async def exclusive() -> None:
            await lock.acquire_exclusive(deadline=None)
            exclusive_acquired.set()

        exclusive_task = asyncio.create_task(exclusive())
        # Exclusive must not have acquired yet.
        await asyncio.sleep(0)
        self.assertFalse(exclusive_acquired.is_set())
        # Release the shared hold and the exclusive should proceed.
        lock.release_shared()
        await asyncio.wait_for(exclusive_acquired.wait(), timeout=1.0)
        self.assertTrue(lock.is_exclusive_locked())
        lock.release_exclusive()
        await exclusive_task

    async def test_shared_waits_for_exclusive(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        shared_acquired = asyncio.Event()

        async def shared() -> None:
            await lock.acquire_shared(deadline=None)
            shared_acquired.set()

        shared_task = asyncio.create_task(shared())
        await asyncio.sleep(0)
        self.assertFalse(shared_acquired.is_set())
        lock.release_exclusive()
        await asyncio.wait_for(shared_acquired.wait(), timeout=1.0)
        self.assertTrue(lock.is_shared_locked())
        lock.release_shared()
        await shared_task

    async def test_exclusive_starvation_guard(self) -> None:
        """A fresh `acquire_shared` arriving after an exclusive
        waiter is queued does not join the active shared cohort: it
        queues behind the exclusive waiter.
        """
        lock = Lock()
        await lock.acquire_shared(deadline=None)

        exclusive_acquired = asyncio.Event()
        late_shared_acquired = asyncio.Event()

        async def exclusive() -> None:
            await lock.acquire_exclusive(deadline=None)
            exclusive_acquired.set()

        async def late_shared() -> None:
            await lock.acquire_shared(deadline=None)
            late_shared_acquired.set()

        exclusive_task = asyncio.create_task(exclusive())
        # Give the exclusive a chance to queue.
        await asyncio.sleep(0)
        late_shared_task = asyncio.create_task(late_shared())
        await asyncio.sleep(0)

        # Neither queued waiter has acquired yet.
        self.assertFalse(exclusive_acquired.is_set())
        self.assertFalse(late_shared_acquired.is_set())

        # Release the original shared hold; the exclusive should win,
        # not the late shared.
        lock.release_shared()
        await asyncio.wait_for(exclusive_acquired.wait(), timeout=1.0)
        self.assertFalse(late_shared_acquired.is_set())
        lock.release_exclusive()
        await asyncio.wait_for(late_shared_acquired.wait(), timeout=1.0)
        lock.release_shared()
        await exclusive_task
        await late_shared_task

    async def test_upgrade_when_sole_shared_holder_is_immediate(
        self,
    ) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        await asyncio.wait_for(lock.upgrade(deadline=None), timeout=1.0)
        self.assertTrue(lock.is_exclusive_locked())
        self.assertFalse(lock.is_shared_locked())
        lock.release_exclusive()

    async def test_upgrade_beats_queued_exclusive(self) -> None:
        """A shared-to-exclusive upgrade jumps past exclusive waiters
        queued for the lock — this preserves the upgrading
        transaction's shared-consistent view of the state.
        """
        lock = Lock()
        await lock.acquire_shared(deadline=None)

        queued_exclusive_acquired = asyncio.Event()

        async def queued_exclusive() -> None:
            await lock.acquire_exclusive(deadline=None)
            queued_exclusive_acquired.set()

        # Queue an exclusive waiter behind the shared hold.
        queued_exclusive_task = asyncio.create_task(queued_exclusive())
        await asyncio.sleep(0)

        # Upgrade should be immediate (we are sole shared holder) and
        # the queued exclusive must NOT have been granted in the
        # meantime.
        await asyncio.wait_for(lock.upgrade(deadline=None), timeout=1.0)
        self.assertTrue(lock.is_exclusive_locked())
        self.assertFalse(queued_exclusive_acquired.is_set())

        # Release; the queued exclusive can now proceed.
        lock.release_exclusive()
        await asyncio.wait_for(queued_exclusive_acquired.wait(), timeout=1.0)
        lock.release_exclusive()
        await queued_exclusive_task

    async def test_upgrade_waits_for_other_shared_holders_to_drain(
        self,
    ) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)  # Second shared holder.

        upgraded = asyncio.Event()

        async def upgrader() -> None:
            await lock.upgrade(deadline=None)
            upgraded.set()

        upgrader_task = asyncio.create_task(upgrader())
        await asyncio.sleep(0)
        # Other shared holder still holds the lock; upgrade must wait.
        self.assertFalse(upgraded.is_set())

        # Release the second shared holder; upgrade should now be
        # granted.
        lock.release_shared()
        await asyncio.wait_for(upgraded.wait(), timeout=1.0)
        self.assertTrue(lock.is_exclusive_locked())
        lock.release_exclusive()
        await upgrader_task

    async def test_second_upgrade_fast_fails(self) -> None:
        """Two shared holders both trying to upgrade is a deadlock
        by construction. The lock should fast-fail the second
        attempt.
        """
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)

        # The first upgrade waits for the other shared holder to
        # drain.
        first_upgrade_task = asyncio.create_task(lock.upgrade(deadline=None))
        await asyncio.sleep(0)
        self.assertFalse(first_upgrade_task.done())

        # The second upgrade attempt must fail immediately.
        with self.assertRaises(SystemAborted) as aborted:
            await lock.upgrade(deadline=None)
        self.assertEqual(type(aborted.exception.error), Unavailable)

        # Cleanup: release the other shared holder so the first
        # upgrade completes, then release the exclusive hold.
        lock.release_shared()
        await asyncio.wait_for(first_upgrade_task, timeout=1.0)
        lock.release_exclusive()

    async def test_downgrade_when_sole_holder(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)
        lock.downgrade()
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_downgrade_grants_queued_shared(self) -> None:
        """Downgrading from exclusive to shared lets a queued shared
        waiter join the (now shared) holder."""
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        queued_shared_acquired = asyncio.Event()

        async def queued_shared() -> None:
            await lock.acquire_shared(deadline=None)
            queued_shared_acquired.set()

        queued_shared_task = asyncio.create_task(queued_shared())
        await asyncio.sleep(0)
        # The exclusive hold blocks the shared waiter.
        self.assertFalse(queued_shared_acquired.is_set())

        lock.downgrade()
        await asyncio.wait_for(queued_shared_acquired.wait(), timeout=1.0)
        # Both the downgrader and the queued waiter now hold shared.
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())

        lock.release_shared()
        lock.release_shared()
        await queued_shared_task

    async def test_downgrade_keeps_exclusive_waiter_queued(self) -> None:
        """Downgrading to shared must NOT grant a queued exclusive
        waiter, since the downgrader still holds shared."""
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        queued_exclusive_acquired = asyncio.Event()

        async def queued_exclusive() -> None:
            await lock.acquire_exclusive(deadline=None)
            queued_exclusive_acquired.set()

        queued_exclusive_task = asyncio.create_task(queued_exclusive())
        await asyncio.sleep(0)

        lock.downgrade()
        await asyncio.sleep(0)
        # We still hold shared, so the exclusive waiter must wait.
        self.assertFalse(queued_exclusive_acquired.is_set())

        # Release our shared hold; the exclusive waiter can now proceed.
        lock.release_shared()
        await asyncio.wait_for(queued_exclusive_acquired.wait(), timeout=1.0)
        lock.release_exclusive()
        await queued_exclusive_task

    async def test_shared_deadline_raises_unavailable(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)
        with self.assertRaises(SystemAborted) as aborted:
            await lock.acquire_shared(deadline=timedelta(seconds=0.05))
        self.assertEqual(type(aborted.exception.error), Unavailable)
        # Lock state should be unchanged after a failed acquire.
        self.assertTrue(lock.is_exclusive_locked())
        self.assertFalse(lock.is_shared_locked())
        lock.release_exclusive()

    async def test_exclusive_deadline_raises_unavailable(self) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        with self.assertRaises(SystemAborted) as aborted:
            await lock.acquire_exclusive(deadline=timedelta(seconds=0.05))
        self.assertEqual(type(aborted.exception.error), Unavailable)
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()

    async def test_upgrade_deadline_raises_unavailable(self) -> None:
        lock = Lock()
        # Two shared holders, so the upgrade has to queue, and nothing
        # releases while it waits, so it runs out its deadline.
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)
        with self.assertRaises(SystemAborted) as aborted:
            await lock.upgrade(deadline=timedelta(seconds=0.05))
        self.assertEqual(type(aborted.exception.error), Unavailable)
        # An upgrade that fails leaves its caller holding the shared
        # hold it was upgrading from.
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        # It also leaves the upgrade slot free, so a second attempt
        # gets as far as waiting out a deadline of its own rather than
        # being turned away because somebody is already upgrading.
        with self.assertRaises(SystemAborted) as aborted:
            await lock.upgrade(deadline=timedelta(seconds=0.05))
        assert aborted.exception.message is not None
        self.assertIn("Timed out waiting", aborted.exception.message)
        lock.release_shared()
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_holders_follow_the_participants(self) -> None:
        """The lock lists the participants holding it, through upgrade
        and downgrade, and leaves out holders outside any transaction.
        """
        lock = Lock()
        # Participants only identify the lock's holders, so stand-ins
        # of the participant type suffice.
        first = unittest.mock.Mock(spec=StateManager.Transaction)
        second = unittest.mock.Mock(spec=StateManager.Transaction)

        await lock.acquire_shared(deadline=None, transaction=first)
        await lock.acquire_shared(deadline=None)  # Outside a transaction.
        await lock.acquire_shared(deadline=None, transaction=second)
        self.assertCountEqual(lock.holders, [first, second])

        lock.release_shared(transaction=second)
        lock.release_shared()
        self.assertEqual(lock.holders, [first])

        # The sole remaining holder upgrades and downgrades; it stays
        # listed throughout.
        await lock.upgrade(deadline=None, transaction=first)
        self.assertTrue(lock.is_exclusive_locked())
        self.assertEqual(lock.holders, [first])
        lock.downgrade(transaction=first)
        self.assertEqual(lock.holders, [first])

        lock.release_shared(transaction=first)
        self.assertEqual(lock.holders, [])
        self.assertFalse(lock.is_locked())

    async def test_holders_include_a_granted_waiter(self) -> None:
        """A waiter is listed once it is granted, not while it waits."""
        lock = Lock()
        first = unittest.mock.Mock(spec=StateManager.Transaction)
        second = unittest.mock.Mock(spec=StateManager.Transaction)

        await lock.acquire_exclusive(deadline=None, transaction=first)
        acquire_task = asyncio.create_task(
            lock.acquire_exclusive(deadline=None, transaction=second)
        )
        await asyncio.sleep(0)
        self.assertEqual(lock.holders, [first])

        lock.release_exclusive(transaction=first)
        await asyncio.wait_for(acquire_task, timeout=1.0)
        self.assertEqual(lock.holders, [second])
        lock.release_exclusive(transaction=second)

    async def test_holders_follow_a_granted_upgrader(self) -> None:
        """An upgrader that waited on another shared holder becomes the
        exclusive owner once that holder releases."""
        lock = Lock()
        upgrader = unittest.mock.Mock(spec=StateManager.Transaction)
        other = unittest.mock.Mock(spec=StateManager.Transaction)

        await lock.acquire_shared(deadline=None, transaction=upgrader)
        await lock.acquire_shared(deadline=None, transaction=other)
        upgrade_task = asyncio.create_task(
            lock.upgrade(deadline=None, transaction=upgrader)
        )
        await asyncio.sleep(0)
        self.assertCountEqual(lock.holders, [upgrader, other])

        lock.release_shared(transaction=other)
        await asyncio.wait_for(upgrade_task, timeout=1.0)
        self.assertTrue(lock.is_exclusive_locked())
        self.assertEqual(lock.holders, [upgrader])
        lock.release_exclusive(transaction=upgrader)
        self.assertFalse(lock.is_locked())

    async def test_on_grace_runs_each_grace_period_until_granted(
        self,
    ) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        grace_elapsed = 0

        def on_grace() -> None:
            nonlocal grace_elapsed
            grace_elapsed += 1

        acquire_task = asyncio.create_task(
            lock.acquire_shared(
                deadline=None,
                grace=timedelta(milliseconds=20),
                on_grace=on_grace,
            )
        )
        await asyncio.sleep(0.1)
        self.assertFalse(acquire_task.done())
        self.assertGreaterEqual(grace_elapsed, 2)

        lock.release_exclusive()
        await asyncio.wait_for(acquire_task, timeout=1.0)
        self.assertTrue(lock.is_shared_locked())
        lock.release_shared()

    async def test_on_grace_not_called_when_granted_within_grace(
        self,
    ) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        def on_grace() -> None:
            self.fail("Granted within the grace period; must not be called")

        acquire_task = asyncio.create_task(
            lock.acquire_shared(
                deadline=None,
                grace=timedelta(seconds=10),
                on_grace=on_grace,
            )
        )
        await asyncio.sleep(0)
        lock.release_exclusive()
        await asyncio.wait_for(acquire_task, timeout=1.0)
        self.assertTrue(lock.is_shared_locked())
        lock.release_shared()

    async def test_on_grace_raising_gives_up_the_wait(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        class GiveUp(Exception):
            pass

        def on_grace() -> None:
            raise GiveUp()

        with self.assertRaises(GiveUp):
            await lock.acquire_shared(
                deadline=None,
                grace=timedelta(milliseconds=10),
                on_grace=on_grace,
            )
        # The waiter is gone: releasing grants nobody and leaves the
        # lock free.
        lock.release_exclusive()
        self.assertFalse(lock.is_locked())

    async def test_upgrade_on_grace_raising_keeps_shared_hold(self) -> None:
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)  # Second shared holder.

        class GiveUp(Exception):
            pass

        def on_grace() -> None:
            raise GiveUp()

        with self.assertRaises(GiveUp):
            await lock.upgrade(
                deadline=None,
                grace=timedelta(milliseconds=10),
                on_grace=on_grace,
            )
        # The upgrader still holds shared, and the upgrade slot is
        # free for another upgrader.
        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()
        await lock.upgrade(deadline=None)
        self.assertTrue(lock.is_exclusive_locked())
        lock.release_exclusive()

    async def test_deadline_still_applies_with_grace(self) -> None:
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)
        with self.assertRaises(SystemAborted) as aborted:
            await lock.acquire_shared(
                deadline=timedelta(milliseconds=50),
                grace=timedelta(milliseconds=10),
                on_grace=lambda: None,
            )
        self.assertEqual(type(aborted.exception.error), Unavailable)
        self.assertTrue(lock.is_exclusive_locked())
        lock.release_exclusive()

    async def test_cancelled_exclusive_waiter_leaves_lock_free(self) -> None:
        """A queued exclusive waiter whose task is cancelled can still
        be handed the exclusive hold, because the release that grants
        it can land before the waiter is resumed. Its acquire can only
        raise from here on, so it has to hand that hold back on its
        way out: nothing else ever will, and a lock held by nobody
        stays that way for the life of the process, failing or
        blocking every later acquire on the state it guards."""
        lock = Lock()
        await lock.acquire_shared(deadline=None)

        async def exclusive() -> None:
            await lock.acquire_exclusive(deadline=None)
            lock.release_exclusive()

        exclusive_task = asyncio.create_task(exclusive())
        # One `sleep(0)` is enough to leave the task queued on the
        # lock. `create_task()` puts the task's first run on the event
        # loop's ready queue, and `sleep(0)` puts this coroutine's own
        # continuation on that same queue behind it; the queue is
        # first in, first out, so the task runs before we resume. That
        # first run carries the task to its first suspension, which is
        # `Lock._wait()` awaiting the waiter's future -- everything
        # ahead of that, putting the waiter on the lock's queue
        # included, is synchronous.
        await asyncio.sleep(0)

        exclusive_task.cancel()
        lock.release_shared()
        with self.assertRaises(asyncio.CancelledError):
            await exclusive_task

        self.assertFalse(lock.is_locked())
        # The lock is genuinely free, i.e., a fresh acquire is granted
        # right away rather than queueing behind a holder that is not
        # there.
        self.assertTrue(lock.try_acquire_exclusive())
        lock.release_exclusive()

    async def test_cancelled_shared_waiter_leaves_lock_free(self) -> None:
        """The shared counterpart: a cancelled shared waiter that is
        counted as a holder on its way out has to hand that back just
        the same. A shared hold nobody releases is counted for the
        life of the process, blocking every later exclusive acquire
        and every upgrade on this state forever."""
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        async def shared() -> None:
            await lock.acquire_shared(deadline=None)
            lock.release_shared()

        shared_task = asyncio.create_task(shared())
        # Runs the task up to queueing on the lock.
        await asyncio.sleep(0)

        shared_task.cancel()
        lock.release_exclusive()
        with self.assertRaises(asyncio.CancelledError):
            await shared_task

        self.assertFalse(lock.is_locked())
        self.assertTrue(lock.try_acquire_exclusive())
        lock.release_exclusive()

    async def test_cancelled_upgrader_leaves_lock_shared(self) -> None:
        """A cancelled upgrader that is handed the exclusive hold has
        to give it back too, or the lock is wedged exclusively
        forever. What it gives back is the shared hold it was
        upgrading from, which its caller still believes it holds."""
        lock = Lock()
        # Two shared holders, so the upgrade has to queue.
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)

        async def upgrader() -> None:
            await lock.upgrade(deadline=None)
            lock.release_exclusive()

        upgrader_task = asyncio.create_task(upgrader())
        # Runs the task up to queueing the upgrade on the lock.
        await asyncio.sleep(0)

        upgrader_task.cancel()
        # Releasing leaves a single shared holder, which is exactly the
        # condition under which a pending upgrade is granted.
        lock.release_shared()
        with self.assertRaises(asyncio.CancelledError):
            await upgrader_task

        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_cancelled_granted_upgrader_keeps_its_shared_hold(
        self,
    ) -> None:
        """An upgrade that is granted and whose caller is then
        interrupted before it can use the exclusive hold leaves that
        caller believing it still holds shared, so that is what the
        lock must be left holding. Releasing the exclusive hold
        outright instead would drop a shared hold its caller still
        owes, and that caller's later release would assert."""
        lock = Lock()
        await lock.acquire_shared(deadline=None)
        await lock.acquire_shared(deadline=None)

        async def upgrader() -> None:
            await lock.upgrade(deadline=None)
            lock.release_exclusive()

        upgrader_task = asyncio.create_task(upgrader())
        # Runs the task up to queueing the upgrade on the lock.
        await asyncio.sleep(0)

        # Grant the upgrade, then interrupt its caller before it gets
        # a chance to run again.
        lock.release_shared()
        self.assertTrue(lock.is_exclusive_locked())
        upgrader_task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await upgrader_task

        self.assertTrue(lock.is_shared_locked())
        self.assertFalse(lock.is_exclusive_locked())
        lock.release_shared()
        self.assertFalse(lock.is_locked())

    async def test_cancelled_upgrader_lets_the_next_waiter_through(
        self,
    ) -> None:
        """Handing a hold back is not the end of a cancelled waiter's
        obligations: the hold has to reach whoever is queued behind
        it. A cancelled upgrader gives back a shared hold rather than
        an exclusive one, so the release that carries it onwards is
        the `downgrade()`, and what it has to carry is every waiter a
        shared holder is compatible with."""
        lock = Lock()
        # A shared hold each for this test, the cancelled upgrader and
        # the later upgrader, so that the upgrade this test cancels
        # has to queue rather than being granted on the spot.
        await lock.acquire_shared(deadline=None)

        async def cancelled_upgrader() -> None:
            await lock.acquire_shared(deadline=None)
            try:
                await lock.upgrade(deadline=None)
            except BaseException:
                # An upgrade that fails leaves its caller holding the
                # shared hold it was upgrading from.
                lock.release_shared()
                raise
            lock.release_exclusive()

        cancelled_task = asyncio.create_task(cancelled_upgrader())
        # Runs the task up to registering its upgrade.
        await asyncio.sleep(0)

        async def later_upgrader() -> None:
            # A deadline rather than `None`, so that a hold that never
            # reaches this waiter fails this test rather than hanging
            # the suite. The shared hold is granted while the cancelled
            # upgrader unwinds and the upgrade right after it, both
            # well within these.
            await lock.acquire_shared(deadline=timedelta(seconds=5))
            await lock.upgrade(deadline=timedelta(seconds=5))
            lock.release_exclusive()

        # Everything from here to the `sleep(0)` below is synchronous,
        # which is what fixes the order the event loop runs these in:
        # the later upgrader's first run is queued first, the
        # cancelled upgrader's wake-up second, and this coroutine's
        # own continuation last, on a first in, first out queue.
        later_task = asyncio.create_task(later_upgrader())
        cancelled_task.cancel()
        # Leaves the cancelled upgrader the sole shared holder, which
        # is exactly the condition under which its upgrade is granted
        # -- cancelled or not, it has not been resumed to say so.
        lock.release_shared()

        # Runs the later upgrader, which queues for a shared hold
        # behind the exclusive one the cancelled upgrader now holds,
        # and then the cancelled upgrader, which downgrades -- which
        # is what grants that queued shared hold -- and then hands
        # back its own, leaving the later upgrader the only holder.
        await asyncio.sleep(0)

        with self.assertRaises(asyncio.CancelledError):
            await cancelled_task

        # The later upgrader was carried through by the cancelled
        # one's unwinding, so this returns rather than timing out.
        await later_task
        self.assertFalse(lock.is_locked())

    async def test_waiter_queued_behind_a_cancelled_one_is_granted(
        self,
    ) -> None:
        """A cancelled waiter at the head of the queue does not stall
        the waiters behind it: they are granted alongside it, and the
        hold it hands back on its way out is its own."""
        lock = Lock()
        await lock.acquire_exclusive(deadline=None)

        async def cancelled_shared() -> None:
            await lock.acquire_shared(deadline=None)
            lock.release_shared()

        cancelled_task = asyncio.create_task(cancelled_shared())
        # Runs the task up to queueing on the lock.
        await asyncio.sleep(0)

        shared_acquired = asyncio.Event()

        async def shared() -> None:
            await lock.acquire_shared(deadline=None)
            shared_acquired.set()

        shared_task = asyncio.create_task(shared())
        # Runs the task up to queueing behind the first one.
        await asyncio.sleep(0)

        cancelled_task.cancel()
        lock.release_exclusive()
        with self.assertRaises(asyncio.CancelledError):
            await cancelled_task

        await shared_acquired.wait()
        await shared_task
        self.assertTrue(lock.is_shared_locked())
        lock.release_shared()
        self.assertFalse(lock.is_locked())


class TransactionTest(unittest.IsolatedAsyncioTestCase):
    """Unit tests for `StateManager.Transaction`, whose outcome every
    interested party learns by awaiting the transaction itself."""

    def _transaction(self) -> StateManager.Transaction:
        state_type = StateTypeName('test.v1.Transactional')
        state_ref = StateRef.from_id(state_type, 'test-1234')
        root_id = uuid.uuid4()
        return StateManager.Transaction(
            transaction_ids=[root_id],
            coordinator_state_type=state_type,
            coordinator_state_ref=state_ref,
            state_type=state_type,
            state_ref=state_ref,
            tasks_dispatcher=unittest.mock.MagicMock(spec=TasksDispatcher),
            mode=Lock.Mode.SHARED,
            # A first attempt is as old as its root transaction id.
            age=root_id,
        )

    async def _waiter(
        self,
        transaction: StateManager.Transaction,
    ) -> asyncio.Task:
        """Returns a task that is awaiting `transaction`."""
        task = asyncio.create_task(self._await_transaction(transaction))
        # Runs the task up to its await on the transaction.
        await asyncio.sleep(0)
        return task

    async def _await_transaction(
        self,
        transaction: StateManager.Transaction,
    ) -> None:
        await transaction

    async def test_cancelled_waiter_leaves_transaction_unfinished(
        self,
    ) -> None:
        """A task cancelled while awaiting a transaction takes the
        cancellation with it, leaving the transaction free to be
        aborted (or committed) afterwards.

        A cancellation that reached the transaction's own future
        instead would make it claim to be finished while the
        participant's `abort()` raises `InvalidStateError` from inside
        a section that must not raise, abandoning the participant
        entry and the state's lock.
        """
        transaction = self._transaction()
        waiter = await self._waiter(transaction)

        waiter.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await waiter

        self.assertFalse(transaction.finished())

        transaction.abort()
        self.assertTrue(transaction.aborted())

    async def test_cancelled_waiter_leaves_other_waiters_waiting(
        self,
    ) -> None:
        """One waiter's cancellation leaves the other waiters to learn
        the transaction's outcome as usual."""
        transaction = self._transaction()
        cancelled_waiter = await self._waiter(transaction)
        surviving_waiter = await self._waiter(transaction)

        cancelled_waiter.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await cancelled_waiter

        transaction.prepare()
        transaction.commit()

        await surviving_waiter
        self.assertTrue(transaction.committed())


class EffectsRequiresExclusiveTest(unittest.TestCase):
    """Unit tests for `Effects.requires_exclusive()`, which decides
    whether a transaction running in shared mode must upgrade
    to exclusive."""

    def _state(
        self,
        title: str = "",
        name: str = "",
        adjective: str = "",
    ) -> greeter_rbt.Greeter.State:
        return greeter_rbt.Greeter.State(
            title=title, name=name, adjective=adjective
        )

    def test_no_state_no_effects_is_no_mutation(self) -> None:
        """Empty effects with no prior state is a read-only no-op."""
        self.assertFalse(
            Effects().requires_exclusive(initial_state_bytes=None)
        )

    def test_unchanged_state_is_no_mutation(self) -> None:
        """`effects.state` byte-equal to the initial snapshot is a
        read-only no-op (e.g., the user touched the yielded state
        reference but mutated it back before `complete()`)."""
        state = self._state(title="Dr", name="Jonathan", adjective="best")
        initial_state_bytes = state.SerializeToString(deterministic=True)
        self.assertFalse(
            Effects(state=state).requires_exclusive(
                initial_state_bytes=initial_state_bytes,
            )
        )

    def test_changed_state_is_mutation(self) -> None:
        """`effects.state` whose bytes differ from the initial
        snapshot is a mutation."""
        initial_state = self._state(
            title="Dr", name="Jonathan", adjective="best"
        )
        initial_state_bytes = initial_state.SerializeToString(
            deterministic=True
        )
        modified_state = self._state(
            title="Dr", name="Jonathan", adjective="worst"
        )
        self.assertTrue(
            Effects(state=modified_state).requires_exclusive(
                initial_state_bytes=initial_state_bytes,
            )
        )

    def test_construction_is_mutation(self) -> None:
        """A non-`None` `effects.state` with no initial bytes means
        the state didn't exist yet — i.e., this is a constructor — and
        must persist to disk."""
        state = self._state(title="Dr", name="Jonathan", adjective="best")
        self.assertTrue(
            Effects(state=state).requires_exclusive(
                initial_state_bytes=None,
            )
        )

    def test_tasks_alone_is_mutation(self) -> None:
        """Scheduling a task is a write side effect that must be
        persisted even if the state is byte-identical."""
        state = self._state(title="Dr", name="Jonathan", adjective="best")
        initial_state_bytes = state.SerializeToString(deterministic=True)
        state_type = StateTypeName("tests.reboot.Greeter")
        task = TaskEffect(
            state_type=state_type,
            state_ref=StateRef.from_id(state_type, "test-1234"),
            method_name="MyCoolMethod",
            request=Empty(),
        )
        self.assertTrue(
            Effects(
                state=state,
                tasks=[task],
            ).requires_exclusive(initial_state_bytes=initial_state_bytes)
        )

    def test_colocated_upserts_alone_is_mutation(self) -> None:
        """Writing a colocated key is a write side effect that must
        be persisted even if the state is byte-identical."""
        state = self._state(title="Dr", name="Jonathan", adjective="best")
        initial_state_bytes = state.SerializeToString(deterministic=True)
        self.assertTrue(
            Effects(
                state=state,
                _colocated_upserts=[("key", b"value")],
            ).requires_exclusive(initial_state_bytes=initial_state_bytes)
        )


if __name__ == '__main__':
    unittest.main()
