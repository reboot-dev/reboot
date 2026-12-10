import ctypes
import ctypes.util
import gc
import os
import unittest
import unittest.mock
import uuid
from google.protobuf import any_pb2
from google.protobuf.message import Message
from rbt.v1alpha1 import database_pb2
from reboot.aio.bloom_filter import BloomFilter, ScalableBloomFilter
from reboot.aio.state_cache import StateCache
from reboot.aio.state_managers import IdempotentMutations
from reboot.aio.types import StateRef, StateTypeName
from reboot.memoize.v1.memoize_rbt import Memoize
from typing import Any, Callable, Optional

STATE_TYPE = StateTypeName("reboot.memoize.v1.Memoize")

# How far an estimate may be from the measured size, as a fraction of
# the measured size. Sizes differ a little between versions of Python
# and of the libraries that the measured objects allocate through.
TOLERANCE = 0.15


class _Mallinfo2(ctypes.Structure):
    _fields_ = [
        (name, ctypes.c_size_t) for name in (
            "arena",
            "ordblks",
            "smblks",
            "hblks",
            "hblkhd",
            "usmblks",
            "fsmblks",
            "uordblks",
            "fordblks",
            "keepcost",
        )
    ]


def _mallinfo2() -> Optional[Callable[[], _Mallinfo2]]:
    """Returns glibc's `mallinfo2()`, or `None` where the C library
    has no such function."""
    name = ctypes.util.find_library("c")
    if name is None:
        return None
    mallinfo2 = getattr(ctypes.CDLL(name), "mallinfo2", None)
    if mallinfo2 is None:
        return None
    mallinfo2.restype = _Mallinfo2
    return mallinfo2


MALLINFO2 = _mallinfo2()


def heap_bytes_in_use() -> int:
    assert MALLINFO2 is not None
    gc.collect()
    info = MALLINFO2()
    # `uordblks` counts the allocations within the heap and `hblkhd`
    # the ones big enough to get a mapping of their own, such as a
    # large bit array.
    return info.uordblks + info.hblkhd


def state_ref() -> StateRef:
    # A state ID of the length that `memoize()` generates.
    return StateRef.from_id(
        STATE_TYPE,
        f"{uuid.uuid4()}/iteration-12/{uuid.uuid4()}",
    )


def idempotent_mutations(count: int) -> IdempotentMutations:
    return IdempotentMutations(
        state_type_name=STATE_TYPE,
        state_ref=state_ref(),
        database_client=unittest.mock.sentinel.database_client,
        idempotent_mutations=[
            database_pb2.IdempotentMutation(key=uuid.uuid4().bytes)
            for _ in range(count)
        ],
    )


def idempotent_mutations_tracking(
    *,
    workflows: int,
    iterations: int,
) -> IdempotentMutations:
    """Returns idempotent mutations that track that many workflows and
    that many iterations of one workflow as recovered, the way that
    looking up a mutation for each of them leaves them."""
    mutations = idempotent_mutations(0)
    for _ in range(workflows):
        mutations._recovered_workflow_ids.add(uuid.uuid4())
    workflow_id = uuid.uuid4()
    for iteration in range(iterations):
        # Every lookup comes with a workflow ID of its own, parsed
        # from the headers of its call.
        mutations._recovered_workflow_iterations.add(
            (uuid.UUID(bytes=workflow_id.bytes), iteration)
        )
    return mutations


def bloom_filter(index: int) -> BloomFilter:
    """Returns a filter like the one that a `ScalableBloomFilter` adds
    at `index`."""
    return BloomFilter(
        capacity=ScalableBloomFilter.INITIAL_CAPACITY * 10**index,
        error_rate=(
            ScalableBloomFilter.ERROR_RATE *
            ScalableBloomFilter.TIGHTENING_RATIO**index
        ),
    )


@unittest.skipUnless(
    MALLINFO2 is not None and os.environ.get("PYTHONMALLOC") == "malloc",
    "Measuring the heap needs glibc and `PYTHONMALLOC=malloc`.",
)
class StateCacheSizeTest(unittest.TestCase):
    """Tests that the sizes that a `StateCache` evicts by are close to
    the memory that is really held, by making many of an object and
    comparing the growth of the heap with the estimate."""

    def assert_estimate_is_close(
        self,
        *,
        make: Callable[[], Any],
        estimate: Callable[[Any], int],
        count: int = 1000,
    ) -> None:
        # Make a few first, so that allocations that only the first
        # ones cause are left out of the measurement.
        warm_up = [make() for _ in range(20)]

        before = heap_bytes_in_use()
        made = [make() for _ in range(count)]
        measured = (heap_bytes_in_use() - before) / count

        estimated = estimate(made[0])

        self.assertAlmostEqual(
            estimated,
            measured,
            delta=TOLERANCE * measured,
            msg=(
                f"Estimated {estimated} bytes but measured {measured:.0f} "
                "bytes; has something changed what is held in memory?"
            ),
        )

        del warm_up

    def assert_cached_estimate_is_close(
        self,
        *,
        state: Callable[[], Message],
        mutation_count: Optional[int],
        count: int = 1000,
    ) -> None:
        """Checks the estimate for a state instance that a cache holds
        with a message from `state()` and, unless `mutation_count` is
        `None`, idempotent mutations loaded with that many mutations.
        """
        cache = StateCache(capacity_bytes=1 << 50)

        def make() -> StateCache.Key:
            key = (STATE_TYPE, state_ref())
            entry = cache.acquire(key)
            entry.state = state()
            if mutation_count is not None:
                entry.idempotent_mutations = idempotent_mutations(
                    mutation_count
                )
            cache.release(key)
            return key

        def estimate(key: StateCache.Key) -> int:
            entry = cache.get(key)
            assert entry is not None
            return entry.size_bytes()

        self.assert_estimate_is_close(
            make=make,
            estimate=estimate,
            count=count,
        )

    def test_bloom_filter(self) -> None:
        # The first three filters that a `ScalableBloomFilter` adds:
        # the fixed overhead is most of the first and little of the
        # third.
        for index, count in [(0, 1000), (1, 1000), (2, 200)]:
            with self.subTest(index=index):
                self.assert_estimate_is_close(
                    make=lambda: bloom_filter(index),
                    estimate=lambda filter: filter.size_bytes(),
                    count=count,
                )

    def test_idempotent_mutations(self) -> None:
        # With none, with enough to fill part of the first filter, and
        # with enough to have added a second filter.
        for mutation_count, count in [(0, 1000), (50, 1000), (500, 200)]:
            with self.subTest(mutation_count=mutation_count):
                self.assert_estimate_is_close(
                    make=lambda: idempotent_mutations(mutation_count),
                    estimate=lambda mutations: mutations.size_bytes(),
                    count=count,
                )

    def test_idempotent_mutations_tracking_workflows(self) -> None:
        for workflows, iterations in [(20, 0), (500, 0), (0, 20), (0, 500)]:
            with self.subTest(workflows=workflows, iterations=iterations):
                self.assert_estimate_is_close(
                    make=lambda: idempotent_mutations_tracking(
                        workflows=workflows,
                        iterations=iterations,
                    ),
                    estimate=lambda mutations: mutations.size_bytes(),
                    count=200,
                )

    def test_state_instance_that_was_only_read(self) -> None:
        self.assert_cached_estimate_is_close(
            state=lambda: Memoize.State(stored=True, data=b"x" * 60),
            mutation_count=None,
        )

    def test_state_instance_that_was_written(self) -> None:
        self.assert_cached_estimate_is_close(
            state=lambda: Memoize.State(stored=True, data=b"x" * 60),
            mutation_count=1,
        )

    def test_state_instance_with_a_large_message(self) -> None:
        self.assert_cached_estimate_is_close(
            state=lambda: any_pb2.Any(value=b"x" * 100_000),
            mutation_count=1,
            count=100,
        )


if __name__ == '__main__':
    unittest.main()
