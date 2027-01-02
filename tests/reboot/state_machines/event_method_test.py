import unittest
from google.protobuf.empty_pb2 import Empty
from rbt.v1alpha1 import errors_pb2
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.applications import Application
from reboot.aio.auth.authorizers import allow
from reboot.aio.contexts import ReaderContext, TransactionContext
from reboot.aio.tests import Reboot
from tests.reboot.state_machines import turnstile_pb2
from tests.reboot.state_machines.turnstile_rbt import Turnstile
from typing import Literal


class TurnstileServicer(Turnstile.Servicer):
    """A turnstile whose state machine, which is in `turnstile.proto`,
    starts in `LOCKED`. An `insert` of at least 25 cents, which it
    counts, makes it `UNLOCKED`, and a `push` then makes it `LOCKED`
    again. While it is `UNLOCKED` an `insert` is rejected with
    `AlreadyUnlocked`, and a `push` of a force of more than 10 fails
    with `TooHard`.

    It has `insert` and `push`, which are the event methods of the
    state machine, and `create`, which is its factory, and implements
    none of them."""

    def authorizer(self):
        return allow()

    async def get(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> Turnstile.State:
        return self.state

    async def status(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def is_out_of_order(
        self,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> bool:
        return request.out_of_order

    async def starts_unlocked(
        self,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> bool:
        return request.unlocked

    async def set_coins(
        self,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> None:
        self.state.coins = request.coins

    async def has_coins(
        self,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> turnstile_pb2.CreateResponse:
        return turnstile_pb2.CreateResponse(coins=self.state.coins)

    async def is_enough(
        self,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> bool:
        # A change that a guard makes to the state is lost.
        self.state.coins += 100
        return request.cents >= 25

    async def is_gentle(
        self,
        *,
        request: turnstile_pb2.PushRequest,
    ) -> Literal[True] | turnstile_pb2.TooHard:
        if request.force > 10:
            return turnstile_pb2.TooHard(force=request.force)
        return True

    async def count(
        self,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> None:
        self.state.coins += 1

    async def counted(
        self,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> turnstile_pb2.InsertResponse:
        response = turnstile_pb2.InsertResponse(coins=self.state.coins)
        # A change that a response makes to the state is lost.
        self.state.coins += 100
        return response


class EventMethodTest(unittest.IsolatedAsyncioTestCase):
    """Tests the event methods of a state machine in an application,
    with the turnstile of `TurnstileServicer`."""

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        await self.rbt.up(Application(servicers=[TurnstileServicer]))
        self.context = self.rbt.create_external_context(name=self.id())
        self.turnstile, _ = await Turnstile.Create(self.context, "turnstile")

    async def asyncTearDown(self) -> None:
        await self.rbt.stop()

    async def test_factory_starts_state_machine_at_its_to(self) -> None:
        # The factory that `setUp` called has no guard that holds.
        self.assertEqual(
            state_machine_pb2.Status(active="LOCKED"),
            await self.turnstile.Status(self.context),
        )

        # The guard of this one does.
        unlocked, _ = await Turnstile.Create(
            self.context,
            "unlocked",
            unlocked=True,
        )

        self.assertEqual(
            state_machine_pb2.Status(active="UNLOCKED"),
            await unlocked.Status(self.context),
        )

    async def test_factory_runs_its_actions_and_returns_response(
        self,
    ) -> None:
        used, response = await Turnstile.Create(self.context, "used", coins=7)

        # `set_coins`, the action of the factory, is given the request,
        # and the response is made after it.
        self.assertEqual(turnstile_pb2.CreateResponse(coins=7), response)
        self.assertEqual(7, (await used.Get(self.context)).coins)

    async def test_factory_fails_with_error_of_reject(self) -> None:
        with self.assertRaises(Turnstile.CreateAborted) as raised:
            await Turnstile.Create(self.context, "broken", out_of_order=True)

        self.assertEqual(turnstile_pb2.OutOfOrder(), raised.exception.error)

    async def test_event_method_fires_transition_and_returns_response(
        self,
    ) -> None:
        response = await self.turnstile.Insert(self.context, cents=25)

        # The response is made after `count`, the action of the
        # transition.
        self.assertEqual(turnstile_pb2.InsertResponse(coins=1), response)

        status = await self.turnstile.Status(self.context)

        self.assertEqual("UNLOCKED", status.active)
        # The action of the transition changed the state, and what the
        # guard and the response changed is lost.
        self.assertEqual(1, (await self.turnstile.Get(self.context)).coins)

    async def test_event_method_fails_if_it_triggers_no_transition(
        self,
    ) -> None:
        # `LOCKED` has no transition that `push` triggers.
        with self.assertRaises(Turnstile.PushAborted) as raised:
            await self.turnstile.Push(self.context)

        self.assertIsInstance(
            raised.exception.error,
            errors_pb2.EventRejected,
        )
        self.assertIn(
            "No transition of the state machine of "
            "'tests.reboot.state_machines.Turnstile' fires for a call of "
            "'push' in the state 'LOCKED'",
            str(raised.exception),
        )

        # Nothing changed.
        self.assertEqual(
            state_machine_pb2.Status(active="LOCKED"),
            await self.turnstile.Status(self.context),
        )

    async def test_event_method_fails_if_guard_does_not_hold(self) -> None:
        with self.assertRaises(Turnstile.InsertAborted) as raised:
            await self.turnstile.Insert(self.context, cents=5)

        self.assertIsInstance(
            raised.exception.error,
            errors_pb2.EventRejected,
        )
        self.assertEqual(
            state_machine_pb2.Status(active="LOCKED"),
            await self.turnstile.Status(self.context),
        )
        self.assertEqual(0, (await self.turnstile.Get(self.context)).coins)

    async def test_event_method_fails_with_error_of_reject(self) -> None:
        await self.turnstile.Insert(self.context, cents=25)

        # `UNLOCKED` rejects an `insert`.
        with self.assertRaises(Turnstile.InsertAborted) as raised:
            await self.turnstile.Insert(self.context, cents=25)

        self.assertEqual(
            turnstile_pb2.AlreadyUnlocked(hint="Push to enter"),
            raised.exception.error,
        )

        # Nothing changed.
        self.assertEqual(
            state_machine_pb2.Status(active="UNLOCKED"),
            await self.turnstile.Status(self.context),
        )
        self.assertEqual(1, (await self.turnstile.Get(self.context)).coins)

    async def test_event_method_fails_with_error_that_guard_returns(
        self,
    ) -> None:
        await self.turnstile.Insert(self.context, cents=25)

        with self.assertRaises(Turnstile.PushAborted) as raised:
            await self.turnstile.Push(self.context, force=50)

        self.assertEqual(
            turnstile_pb2.TooHard(force=50),
            raised.exception.error,
        )

        # Nothing changed.
        self.assertEqual(
            state_machine_pb2.Status(active="UNLOCKED"),
            await self.turnstile.Status(self.context),
        )

    async def test_event_method_fires_if_guard_that_has_errors_returns_true(
        self,
    ) -> None:
        await self.turnstile.Insert(self.context, cents=25)

        await self.turnstile.Push(self.context, force=5)

        self.assertEqual(
            state_machine_pb2.Status(active="LOCKED"),
            await self.turnstile.Status(self.context),
        )


class EventMethodImplementationTest(unittest.TestCase):
    """Tests that a servicer may not implement an event method, whose
    implementation is provided."""

    def test_servicer_that_implements_event_method_is_refused(self) -> None:
        with self.assertRaises(TypeError) as raised:

            class TurnstileServicerWithInsert(TurnstileServicer):

                async def insert(
                    self,
                    context: TransactionContext,
                    request: turnstile_pb2.InsertRequest,
                ) -> turnstile_pb2.InsertResponse:
                    return turnstile_pb2.InsertResponse()

        self.assertEqual(
            "'TurnstileServicerWithInsert' implements 'insert', which is an "
            "event method of the state machine of "
            "'tests.reboot.state_machines.Turnstile'; the implementation of "
            "an event method is provided",
            str(raised.exception),
        )

    def test_servicer_that_implements_other_method_is_defined(self) -> None:

        class TurnstileServicerWithGet(TurnstileServicer):

            async def get(
                self,
                context: ReaderContext,
                request: Empty,
            ) -> Turnstile.State:
                return self.state

        self.assertTrue(
            issubclass(TurnstileServicerWithGet, Turnstile.Servicer),
        )


if __name__ == "__main__":
    unittest.main()
