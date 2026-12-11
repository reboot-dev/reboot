import asyncio
import unittest
import unittest.mock
import uuid
from google.protobuf import any_pb2
from reboot.aio.state_cache import (
    EVICTION_TARGET,
    MAX_EVICTION_CANDIDATES,
    STATE_CACHE_ENTRY_OVERHEAD_BYTES,
    EvictionStep,
    StateCache,
    StateCacheEntry,
    logger,
)
from reboot.aio.state_managers import IdempotentMutations
from reboot.aio.types import StateRef, StateTypeName

STATE_TYPE = StateTypeName("tests.reboot.Greeter")

# A capacity that the tests below never fill.
LARGE_CAPACITY_BYTES = 1 << 40


def key(state_id: str) -> StateCache.Key:
    return (STATE_TYPE, StateRef.from_id(STATE_TYPE, state_id))


def use(cache: StateCache, state_key: StateCache.Key) -> None:
    """Uses the state instance the way a call does, holding it only
    while the call is in flight."""
    cache.acquire(state_key)
    cache.release(state_key)


def evict(cache: StateCache) -> None:
    """Takes steps of eviction the way the eviction task of the cache
    does, until it has nothing more to evict right away."""
    while cache._evict_step().more:
        pass


def idempotent_mutations(state_id: str) -> IdempotentMutations:
    return IdempotentMutations(
        state_type_name=STATE_TYPE,
        state_ref=StateRef.from_id(STATE_TYPE, state_id),
        database_client=unittest.mock.Mock(),
        idempotent_mutations=[],
    )


class StateCacheTest(unittest.TestCase):

    def test_get_or_create_returns_the_same_state(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)

        self.assertIsNone(cache.get(key("a")))

        entry = cache.get_or_create(key("a"))

        self.assertIs(cache.get_or_create(key("a")), entry)
        self.assertIs(cache.get(key("a")), entry)
        self.assertIs(cache.acquire(key("a")), entry)
        self.assertEqual(len(cache), 1)

    def test_evict_drops_an_idle_state(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        cache.get_or_create(key("a"))

        self.assertTrue(cache.evict(key("a")))

        self.assertNotIn(key("a"), cache)

    def test_evict_of_a_state_instance_that_is_not_held(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)

        self.assertTrue(cache.evict(key("a")))

    def test_evict_leaves_an_acquired_state_instance(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        entry = cache.acquire(key("a"))

        self.assertFalse(cache.evict(key("a")))
        self.assertIs(cache.get(key("a")), entry)

        cache.release(key("a"))

        self.assertTrue(cache.evict(key("a")))

    def test_evict_leaves_a_state_instance_that_is_in_use(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        entry = cache.get_or_create(key("a"))
        entry.load = asyncio.Event()

        self.assertFalse(cache.evict(key("a")))

        self.assertIs(cache.get(key("a")), entry)

    def test_release_more_than_acquired_fails(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        cache.acquire(key("a"))
        cache.release(key("a"))

        with self.assertRaises(AssertionError):
            cache.release(key("a"))

    def test_hold_keeps_a_state_instance_until_released(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        hold = cache.hold(key("a"))

        self.assertIs(cache.get(key("a")), hold.entry)
        self.assertFalse(cache.evict(key("a")))

        hold.release()

        self.assertTrue(cache.evict(key("a")))

    def test_hold_releases_at_the_end_of_a_with_block(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)

        with cache.hold(key("a")) as hold:
            self.assertEqual(hold.entry.reference_count, 1)

        self.assertEqual(hold.entry.reference_count, 0)
        self.assertTrue(cache.evict(key("a")))

    def test_release_a_hold_twice_fails(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        cache.acquire(key("a"))
        hold = cache.hold(key("a"))
        hold.release()

        with self.assertRaises(AssertionError):
            hold.release()

        self.assertEqual(hold.entry.reference_count, 1)


    def test_cache_within_capacity_never_evicts(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)

        for state_id in ("a", "b", "c"):
            use(cache, key(state_id))
        evict(cache)

        self.assertEqual(len(cache), 3)

    def test_capacity_must_be_a_number_of_bytes(self) -> None:
        with self.assertRaises(AssertionError):
            StateCache(capacity_bytes=None)  # type: ignore[arg-type]
        with self.assertRaises(AssertionError):
            StateCache(capacity_bytes=-1)

    def test_release_never_evicts(self) -> None:
        cache = StateCache(capacity_bytes=0)

        # A caller that uses a state instance again before yielding to
        # the event loop finds it, however full the cache is.
        use(cache, key("a"))
        use(cache, key("b"))

        self.assertIn(key("a"), cache)
        self.assertIn(key("b"), cache)

    def test_evicts_least_recently_used_when_over_capacity(self) -> None:
        cache = StateCache(capacity_bytes=2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES)

        for state_id in ("a", "b", "c"):
            use(cache, key(state_id))
        evict(cache)

        self.assertNotIn(key("a"), cache)
        self.assertIn(key("b"), cache)
        self.assertIn(key("c"), cache)
        self.assertEqual(
            cache.total_size_bytes,
            2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
        )

    def test_release_makes_a_state_instance_most_recently_used(self) -> None:
        cache = StateCache(capacity_bytes=2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES)

        cache.get_or_create(key("a"))
        cache.get_or_create(key("b"))
        use(cache, key("a"))

        use(cache, key("c"))
        evict(cache)

        self.assertIn(key("a"), cache)
        self.assertNotIn(key("b"), cache)
        self.assertIn(key("c"), cache)

    def test_release_measures_the_state_again(self) -> None:
        cache = StateCache(capacity_bytes=2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES)

        cache.get_or_create(key("a"))
        entry = cache.acquire(key("b"))

        self.assertEqual(
            cache.total_size_bytes,
            2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
        )

        # The message makes "b" bigger, which puts the cache over its
        # capacity and so has "a" evicted.
        entry.state = any_pb2.Any(value=b"x" * 100)
        cache.release(key("b"))
        evict(cache)

        self.assertNotIn(key("a"), cache)
        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES + entry.state.ByteSize(),
        )

    def test_release_measures_idempotent_mutations(self) -> None:
        cache = StateCache(
            capacity_bytes=100 * STATE_CACHE_ENTRY_OVERHEAD_BYTES
        )

        # Loading the idempotent mutations makes "a" bigger.
        entry = cache.acquire(key("a"))
        entry.idempotent_mutations = idempotent_mutations("a")
        cache.release(key("a"))

        loaded_size_bytes = cache.total_size_bytes
        self.assertEqual(
            loaded_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES +
            entry.idempotent_mutations.size_bytes(),
        )

        # So does their bloom filter adding another filter, which
        # leaves the entry with the same `IdempotentMutations` object.
        cache.acquire(key("a"))
        bloom_filter = entry.idempotent_mutations._bloom_filter
        while len(bloom_filter._filters) == 1:
            bloom_filter.add(uuid.uuid4().bytes)
        cache.release(key("a"))

        self.assertGreater(cache.total_size_bytes, loaded_size_bytes)
        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES +
            entry.idempotent_mutations.size_bytes(),
        )

    def test_release_measures_only_a_changed_state_instance(self) -> None:
        cache = StateCache(
            capacity_bytes=10 * STATE_CACHE_ENTRY_OVERHEAD_BYTES
        )

        entry = cache.get_or_create(key("a"))

        with unittest.mock.patch.object(
            StateCacheEntry,
            "size_bytes",
            autospec=True,
            side_effect=StateCacheEntry.size_bytes,
        ) as size_bytes:
            # Nothing has changed since the cache started holding "a".
            use(cache, key("a"))
            self.assertEqual(size_bytes.call_count, 0)

            # A store or a load assigns a new message.
            cache.acquire(key("a"))
            entry.state = any_pb2.Any(value=b"x" * 100)
            cache.release(key("a"))
            self.assertEqual(size_bytes.call_count, 1)

            # A reader leaves the message as it was.
            use(cache, key("a"))
            self.assertEqual(size_bytes.call_count, 1)

        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES + entry.state.ByteSize(),
        )

    def test_release_while_others_hold_measures_the_state(self) -> None:
        cache = StateCache(
            capacity_bytes=10 * STATE_CACHE_ENTRY_OVERHEAD_BYTES
        )

        # A streaming reader holds "a" while a call changes it.
        entry = cache.acquire(key("a"))
        cache.acquire(key("a"))
        entry.state = any_pb2.Any(value=b"x" * 100)
        cache.release(key("a"))

        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES + entry.state.ByteSize(),
        )
        self.assertFalse(cache.evict(key("a")))


    def test_acquired_state_is_kept_until_it_is_released(self) -> None:
        cache = StateCache(capacity_bytes=2 * STATE_CACHE_ENTRY_OVERHEAD_BYTES)

        cache.acquire(key("a"))
        cache.get_or_create(key("b"))
        use(cache, key("c"))
        evict(cache)

        # "b" is evicted because "a", which was used less recently,
        # is held.
        self.assertIn(key("a"), cache)
        self.assertNotIn(key("b"), cache)
        self.assertIn(key("c"), cache)

        # Being released makes "a" more recently used than "c", so
        # "c" is evicted before it.
        cache.release(key("a"))
        use(cache, key("d"))
        evict(cache)

        self.assertIn(key("a"), cache)
        self.assertNotIn(key("c"), cache)

        use(cache, key("e"))
        evict(cache)

        self.assertNotIn(key("a"), cache)

    def test_state_in_use_without_acquire_is_not_evicted(self) -> None:
        cache = StateCache(capacity_bytes=STATE_CACHE_ENTRY_OVERHEAD_BYTES)

        # "a" is in use, but by something that did not acquire it.
        cache.get_or_create(key("a")).load = asyncio.Event()
        cache.get_or_create(key("b"))

        with self.assertLogs(logger, level="ERROR"):
            evict(cache)

        # It is kept, and does not stop "b" from being evicted.
        self.assertIn(key("a"), cache)
        self.assertNotIn(key("b"), cache)

    def test_finished_preload_does_not_keep_a_state_instance(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        entry = cache.get_or_create(key("a"))
        loop = asyncio.new_event_loop()
        self.addCleanup(loop.close)

        entry.state_preload = loop.create_future()
        self.assertFalse(entry.is_idle())

        entry.state_preload.set_result(None)
        self.assertTrue(entry.is_idle())


    def test_data_of_a_preload_counts_until_it_is_taken(self) -> None:
        cache = StateCache(capacity_bytes=LARGE_CAPACITY_BYTES)
        loop = asyncio.new_event_loop()
        self.addCleanup(loop.close)

        # A preload holds the state instance until it has left its
        # data with it.
        entry = cache.acquire(key("a"))
        entry.state_preload = loop.create_future()
        entry.state_preload.set_result(b"x" * 1000)
        cache.release(key("a"))

        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES + 1000,
        )

        # A call takes the data to make the message from.
        entry = cache.acquire(key("a"))
        entry.state_preload = None
        cache.release(key("a"))

        self.assertEqual(
            cache.total_size_bytes,
            STATE_CACHE_ENTRY_OVERHEAD_BYTES,
        )

    def test_preload_without_data_counts_nothing(self) -> None:
        loop = asyncio.new_event_loop()
        self.addCleanup(loop.close)

        # A preload that the database has yet to answer.
        entry = StateCacheEntry()
        entry.state_preload = loop.create_future()
        self.assertEqual(entry.state_preload_size_bytes(), 0)

        # A preload of a state instance that is not constructed.
        entry.state_preload.set_result(None)
        self.assertEqual(entry.state_preload_size_bytes(), 0)


# Capacity of the caches below, in state instances without a message,
# and what eviction brings them down to.
CAPACITY = 8
TARGET = int(CAPACITY * EVICTION_TARGET)


class StateCacheEvictionStepTest(unittest.TestCase):

    def setUp(self) -> None:
        self.cache = StateCache(
            capacity_bytes=CAPACITY * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
            # Warnings are logged at most once per message, which
            # names the cache.
            name=self.id(),
        )

    def create(self, count: int, prefix: str) -> None:
        for index in range(count):
            self.cache.get_or_create(key(f"{prefix}{index}"))

    def test_evicts_least_recently_used_down_to_capacity(self) -> None:
        self.create(CAPACITY + 2, "a")

        self.assertFalse(self.cache._evict_step().more)

        self.assertEqual(len(self.cache), CAPACITY)
        self.assertNotIn(key("a0"), self.cache)
        self.assertNotIn(key("a1"), self.cache)

    def test_steps_are_bounded(self) -> None:
        self.create(CAPACITY + MAX_EVICTION_CANDIDATES + 1, "a")

        self.assertTrue(self.cache._evict_step().more)
        self.assertEqual(len(self.cache), CAPACITY + 1)

        self.assertFalse(self.cache._evict_step().more)
        self.assertEqual(len(self.cache), CAPACITY)

    def test_passes_over_no_state_instance_in_use(self) -> None:
        # The least recently used state instances are held, and there
        # are more of them than one step evicts.
        in_use_count = 10 * MAX_EVICTION_CANDIDATES
        for index in range(in_use_count):
            self.cache.acquire(key(f"in-use-{index}"))
        self.create(1, "idle")

        with self.assertLogs(logger, level="WARNING"):
            self.cache._evict_step()

        self.assertNotIn(key("idle0"), self.cache)
        for index in range(in_use_count):
            self.assertIn(key(f"in-use-{index}"), self.cache)
        self.assertEqual(len(self.cache), in_use_count)

    def test_warns_over_capacity_with_everything_in_use(self) -> None:
        for index in range(CAPACITY + 1):
            self.cache.acquire(key(f"a{index}"))

        with self.assertLogs(logger, level="WARNING"):
            self.assertEqual(self.cache._evict_step(), EvictionStep())
        self.assertEqual(len(self.cache), CAPACITY + 1)


class StateCacheEvictionTaskTest(unittest.IsolatedAsyncioTestCase):

    def make_cache(self) -> StateCache:
        cache = StateCache(
            capacity_bytes=CAPACITY * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
        )
        self.addAsyncCleanup(cache.stop)
        return cache

    def overfill(self, cache: StateCache) -> StateCache.Key:
        """Fills the cache with more idle state instances than one step
        evicts, and then has a call use the most recently created one,
        which it returns."""
        count = CAPACITY + 3 * MAX_EVICTION_CANDIDATES
        for index in range(count):
            cache.get_or_create(key(str(index)))
        last = key(str(count - 1))
        use(cache, last)
        return last

    async def wait_until_within_capacity(self, cache: StateCache) -> None:
        while len(cache) > CAPACITY:
            await asyncio.sleep(0.01)

    async def test_evicts_down_to_capacity_and_keeps_running(self) -> None:
        cache = self.make_cache()

        last = self.overfill(cache)

        # The call itself evicted nothing.
        self.assertEqual(len(cache), CAPACITY + 3 * MAX_EVICTION_CANDIDATES)

        await self.wait_until_within_capacity(cache)

        self.assertEqual(len(cache), CAPACITY)
        self.assertIn(last, cache)

        task = cache._eviction_task
        assert task is not None
        self.assertFalse(task.done())

    async def test_one_task_per_cache(self) -> None:
        caches = [self.make_cache(), self.make_cache()]

        for cache in caches:
            self.overfill(cache)

        for cache in caches:
            await self.wait_until_within_capacity(cache)

        tasks = [cache._eviction_task for cache in caches]
        self.assertIsNotNone(tasks[0])
        self.assertIsNotNone(tasks[1])
        self.assertIsNot(tasks[0], tasks[1])

    async def test_does_nothing_in_a_quiet_period(self) -> None:
        cache = self.make_cache()

        self.overfill(cache)
        await self.wait_until_within_capacity(cache)

        with unittest.mock.patch.object(
            StateCache,
            "_evict_step",
            autospec=True,
            side_effect=StateCache._evict_step,
        ) as evict_step:
            await asyncio.sleep(0.1)
            self.assertEqual(evict_step.call_count, 0)

            # A call that leaves the cache over its capacity wakes it.
            self.overfill(cache)
            await self.wait_until_within_capacity(cache)
            self.assertGreater(evict_step.call_count, 0)

    async def test_keeps_a_state_instance_that_comes_into_use(self) -> None:
        cache = self.make_cache()

        self.overfill(cache)

        # A call starts on the least recently used state instance
        # before the eviction task runs.
        in_use_key = next(iter(cache._idle))
        entry = cache.acquire(in_use_key)

        await self.wait_until_within_capacity(cache)

        self.assertIs(cache.get(in_use_key), entry)

        cache.release(in_use_key)

    async def test_keeps_running_after_steps_raise(self) -> None:
        cache = self.make_cache()

        evict_step = StateCache._evict_step
        failures = 2
        raised = 0

        def raise_at_first(cache: StateCache) -> EvictionStep:
            nonlocal raised
            if raised < failures:
                raised += 1
                raise RuntimeError(f"A bug in eviction {raised}")
            return evict_step(cache)

        with unittest.mock.patch.object(
            StateCache,
            "_evict_step",
            autospec=True,
            side_effect=raise_at_first,
        ):
            with self.assertLogs(logger, level="ERROR") as logs:
                for failure in range(1, failures + 1):
                    # A call that leaves the cache over its capacity
                    # wakes the task, which waits for the next wake
                    # after its step raises.
                    self.overfill(cache)
                    while raised < failure:
                        await asyncio.sleep(0.01)

            # Each failure is logged with its exception, in the message
            # and with its traceback.
            self.assertEqual(len(logs.records), failures)
            for failure, record in enumerate(logs.records, start=1):
                self.assertIn(
                    f"RuntimeError: A bug in eviction {failure}",
                    record.getMessage(),
                )
                assert record.exc_info is not None
                self.assertEqual(
                    str(record.exc_info[1]),
                    f"A bug in eviction {failure}",
                )

            task = cache._eviction_task
            assert task is not None
            self.assertFalse(task.done())
            self.assertGreater(len(cache), CAPACITY)

            self.overfill(cache)
            await self.wait_until_within_capacity(cache)

    async def test_stop(self) -> None:
        cache = self.make_cache()

        self.overfill(cache)
        task = cache._eviction_task
        assert task is not None

        await cache.stop()

        self.assertTrue(task.cancelled())

        # It does not start again.
        self.overfill(cache)
        self.assertIs(cache._eviction_task, task)


class FakeClock:

    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


class StateCacheEvictionGraceTest(unittest.TestCase):

    def setUp(self) -> None:
        self.clock = FakeClock()
        self.cache = StateCache(
            capacity_bytes=CAPACITY * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
            grace_seconds=10,
            clock=self.clock,
        )

    def create(self, count: int, prefix: str) -> None:
        for index in range(count):
            self.cache.get_or_create(key(f"{prefix}{index}"))

    def test_nothing_to_do_within_target(self) -> None:
        self.create(TARGET, "a")
        self.clock.now = 100

        self.assertEqual(self.cache._evict_step(), EvictionStep())
        self.assertEqual(len(self.cache), TARGET)

    def test_evicts_within_capacity_only_after_grace(self) -> None:
        # One state instance becomes idle at 0 and the rest at 5.
        self.create(1, "old")
        self.clock.now = 5
        self.create(CAPACITY - 1, "new")

        # The oldest has 10 seconds to go.
        self.clock.now = 0
        self.assertEqual(
            self.cache._evict_step(),
            EvictionStep(wait_seconds=10),
        )
        self.clock.now = 4
        self.assertEqual(
            self.cache._evict_step(),
            EvictionStep(wait_seconds=6),
        )
        self.assertEqual(len(self.cache), CAPACITY)

        # Once it is old enough it is evicted, and the next ones, still
        # needed to reach the target, have 5 seconds to go.
        self.clock.now = 10
        self.assertEqual(
            self.cache._evict_step(),
            EvictionStep(wait_seconds=5),
        )
        self.assertNotIn(key("old0"), self.cache)
        self.assertEqual(len(self.cache), CAPACITY - 1)

        self.clock.now = 15
        self.assertEqual(self.cache._evict_step(), EvictionStep())
        self.assertEqual(len(self.cache), TARGET)
        for index in range(CAPACITY - 1 - TARGET, CAPACITY - 1):
            self.assertIn(key(f"new{index}"), self.cache)

    def test_evicts_over_capacity_within_grace(self) -> None:
        self.create(CAPACITY + 2, "a")

        # Over its capacity the cache evicts even what was just used,
        # but within it waits for the grace period.
        self.assertEqual(
            self.cache._evict_step(),
            EvictionStep(wait_seconds=10),
        )
        self.assertEqual(len(self.cache), CAPACITY)


class StateCacheEvictionTargetTest(unittest.IsolatedAsyncioTestCase):

    async def test_evicts_to_the_target_after_grace(self) -> None:
        cache = StateCache(
            capacity_bytes=CAPACITY * STATE_CACHE_ENTRY_OVERHEAD_BYTES,
            grace_seconds=0.01,
        )
        self.addAsyncCleanup(cache.stop)

        for index in range(CAPACITY):
            use(cache, key(str(index)))

        # Within its capacity, nothing is evicted right away: the
        # eviction task does it once the grace period has passed,
        # keeping the most recently used.
        self.assertEqual(len(cache), CAPACITY)

        while len(cache) > TARGET:
            await asyncio.sleep(0.01)

        self.assertEqual(len(cache), TARGET)
        for index in range(CAPACITY - TARGET, CAPACITY):
            self.assertIn(key(str(index)), cache)


if __name__ == '__main__':
    unittest.main()
