import unittest
import uuid
from reboot.aio.idempotency import Idempotency, IdempotencyManager
from reboot.aio.types import ServiceName, StateRef, StateTypeName


class CheckpointTestCase(unittest.TestCase):
    """
    Tests that an `IdempotencyManager` can be restored to the same
    checkpoint any number of times, as a control loop does at the end
    of every iteration.
    """

    SEED = uuid.UUID(int=0xCAFEBABE_CAFEBABE_CAFEBABE_CAFEBABE)
    STATE_TYPE_NAME = StateTypeName("test.v1.Counter")
    SERVICE_NAME = ServiceName("test.v1.CounterMethods")

    def _increment(self, manager: IdempotencyManager):
        """An `Increment` with a generated idempotency key."""
        return manager.idempotently(
            state_type_name=self.STATE_TYPE_NAME,
            state_ref=StateRef.from_id(self.STATE_TYPE_NAME, "counter"),
            service_name=self.SERVICE_NAME,
            method="Increment",
            mutation=True,
            request=None,
            metadata=None,
            idempotency=Idempotency(),
            aborted_type=None,
        )

    def test_restore_forgets_calls_made_since_checkpoint(self):
        manager = IdempotencyManager(seed=self.SEED)
        checkpoint = manager.checkpoint()

        for _ in range(3):
            with self._increment(manager):
                pass

            # A call with a generated idempotency key may be made only
            # once per context.
            with self.assertRaises(ValueError):
                with self._increment(manager):
                    pass

            # Restoring the checkpoint forgets the call, so that it can
            # be made again.
            manager.restore(checkpoint)

        self.assertEqual(checkpoint.aliases, {})
        self.assertEqual(checkpoint.rpcs, {})


if __name__ == '__main__':
    unittest.main()
