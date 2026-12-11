from __future__ import annotations

import bitarray  # type: ignore[import]
import hashlib
import math
from struct import pack, unpack

# Estimate of the memory held for a `BloomFilter` on top of its bit
# array, which is mostly the salted hash objects that it hashes keys
# with. Python has no cheap way to ask an object for everything it
# holds, least of all for memory that a C library allocated, so this
# is the measured growth of the heap per filter, less the bit array.
#
# Adding keys to a filter allocates nothing, so the overhead stays
# what it was when the filter was made. It measures the same for bit
# arrays of up to 42 KB. For the bit arrays of hundreds of KB and more
# that a `ScalableBloomFilter` adds after 11,100 keys it measures 2 to
# 3 KB higher, because the allocator rounds an array of that size up
# to whole pages; that is left out, as it is less than 1% of such a
# filter.
BLOOM_FILTER_OVERHEAD_BYTES = 1400


class BloomFilter:
    """
    Copied from https://github.com/richard-rogers/pybloom3. We're not
    using pybloom3 (or one of its forks) because they are scantly
    maintained and we need to modify it sufficiently enough that
    extending it is not trivial.

    TODO: move this into a generic place if/when we determine that it
    is not overly specific to our use for idempotent mutations.
    """

    def __init__(self, capacity: int, error_rate: float):
        if not capacity > 0:
            raise ValueError("`capacity` must be > 0")
        self._capacity = capacity

        if not (0 < error_rate < 1):
            raise ValueError("`error_rate` must be between 0 and 1")
        self._error_rate = error_rate

        # Given:
        #
        # M = num_bits
        # k = num_slices
        # P = error_rate
        # n = capacity
        # k = log2(1/P)
        #
        # Solving for m = bits_per_slice:
        #
        # n ~= M * ((ln(2) ** 2) / abs(ln(P)))
        # n ~= (k * m) * ((ln(2) ** 2) / abs(ln(P)))
        # m ~= n * abs(ln(P)) / (k * (ln(2) ** 2))
        num_slices = int(math.ceil(math.log(1.0 / error_rate, 2)))
        bits_per_slice = int(
            math.ceil(
                (capacity * abs(math.log(error_rate))) /
                (num_slices * (math.log(2)**2))
            )
        )

        self._num_slices = num_slices
        self._bits_per_slice = bits_per_slice
        self._num_bits = num_slices * bits_per_slice

        self._count = 0

        self._make_hashes = BloomFilter.make_hashfuncs(
            self._num_slices,
            self._bits_per_slice,
        )

        self._bitarray = bitarray.bitarray(self._num_bits, endian="little")
        self._bitarray.setall(0)

    @classmethod
    def make_hashfuncs(cls, num_slices: int, num_bits: int):
        if num_bits >= (1 << 31):
            fmt_code, chunk_size = 'Q', 8
        elif num_bits >= (1 << 15):
            fmt_code, chunk_size = 'I', 4
        else:
            fmt_code, chunk_size = 'H', 2
        total_hash_bits = 8 * num_slices * chunk_size
        if total_hash_bits > 384:
            hashfn = hashlib.sha512
        elif total_hash_bits > 256:
            hashfn = hashlib.sha384
        elif total_hash_bits > 160:
            hashfn = hashlib.sha256
        elif total_hash_bits > 128:
            hashfn = hashlib.sha1
        else:
            hashfn = hashlib.md5
        fmt = fmt_code * (hashfn().digest_size // chunk_size)
        num_salts, extra = divmod(num_slices, len(fmt))
        if extra:
            num_salts += 1
        salts = tuple(
            hashfn(hashfn(pack('I', i)).digest()) for i in range(num_salts)
        )

        def _make_hashfuncs(key: bytes):
            assert isinstance(key, bytes)
            i = 0
            for salt in salts:
                h = salt.copy()
                h.update(key)
                for uint in unpack(fmt, h.digest()):
                    yield uint % num_bits
                    i += 1
                    if i >= num_slices:
                        return

        return _make_hashfuncs

    def __contains__(self, key: bytes):
        """Tests a key's membership in this bloom filter."""
        hashes = self._make_hashes(key)
        offset = 0
        for k in hashes:
            if not self._bitarray[offset + k]:
                return False
            offset += self._bits_per_slice
        return True

    def __len__(self):
        """Return the number of keys stored by this bloom filter."""
        return self._count

    def size_bytes(self) -> int:
        """Returns an estimate of the memory held for this bloom
        filter: its bit array, whose size is fixed by its capacity and
        error rate, plus a fixed overhead.
        """
        return BLOOM_FILTER_OVERHEAD_BYTES + self._num_bits // 8

    @property
    def capacity(self):
        """Return the capacity of this bloom filter."""
        return self._capacity

    @property
    def error_rate(self):
        """Return the error rate of this bloom filter."""
        return self._error_rate

    def add(self, key: bytes, *, skip_check: bool = False):
        """
        Adds a key to this bloom filter. If the key already exists in this
        filter it will return True. Otherwise False.
        """
        # If we're not checking for presence while adding then we need
        # to prematurely fail if we're at capacity, even if the item
        # we're adding may already be present. If we are checking for
        # presence, then we can defer failing until we determine that
        # we are indeed adding to the filter.
        if skip_check and self._count == self._capacity:
            raise IndexError("`BloomFilter` is at capacity")

        hashes = self._make_hashes(key)
        found_all_bits = True
        offset = 0

        for k in hashes:
            if (
                not skip_check and found_all_bits and
                not self._bitarray[offset + k]
            ):
                found_all_bits = False
                if self._count == self._capacity:
                    raise IndexError("`BloomFilter` is at capacity")
            self._bitarray[offset + k] = True
            offset += self._bits_per_slice

        if skip_check or not found_all_bits:
            self._count += 1
            return False
        else:
            return True


class ScalableBloomFilter:

    # We'll scale up the bloom filters to maximum 1,000,000 entries
    # with an error rate of 0.0000001 (which will provide a
    # probability of 1 in 9,994,083) since that is ~4MB which is a
    # good size for reading/writing rocksdb values.
    MAX_CAPACITY = 1_000_000
    INITIAL_CAPACITY = 100
    ERROR_RATE = 0.0000001
    # In order to have an error rate of 0.0000001 even as we add bloom
    # filters we need to adjust the error rate of each added bloom
    # filter so that the sum of the error rates converge to
    # 0.0000001. We do that with a gentle tightening ratio of 0.9
    # because we're not sure how many filters we may need to add.
    TIGHTENING_RATIO = 0.9

    def __init__(self):
        self._filters = [
            BloomFilter(
                capacity=self.INITIAL_CAPACITY,
                error_rate=self.ERROR_RATE,
            )
        ]

    def __contains__(self, key: bytes):
        for filter in reversed(self._filters):
            if key in filter:
                return True
        return False

    def size_bytes(self) -> int:
        """Returns an estimate of the memory held for the bloom filters
        added so far, which grows each time another one is added.
        """
        return sum(filter.size_bytes() for filter in self._filters)

    def add(self, key: bytes):
        if key in self:
            return True

        filter = self._filters[-1]

        # Add another filter if we've run out of capacity.
        if len(filter) == filter.capacity:
            filter = BloomFilter(
                # Increase the capacity 10x, unless we're already at
                # 1,000,000 entries, in which case keep it that size.
                capacity=(
                    filter.capacity if filter.capacity == self.MAX_CAPACITY
                    else filter.capacity * 10
                ),
                # Adjust the error rate with a tightening ratio so we
                # converge on our desired overall error rate.
                error_rate=filter.error_rate * self.TIGHTENING_RATIO,
            )
            self._filters.append(filter)

        filter.add(
            key,
            # We skip the check because we know that the key is not in
            # the filter (or this is a brand new _empty_ filter).
            skip_check=True,
        )

        return False
