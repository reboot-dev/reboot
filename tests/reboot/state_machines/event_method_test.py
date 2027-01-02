import asyncio
import unittest
from google.protobuf.empty_pb2 import Empty
from rbt.v1alpha1 import errors_pb2
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.applications import Application
from reboot.aio.auth.authorizers import allow
from reboot.aio.contexts import (
    ReaderContext,
    TransactionContext,
    WriterContext,
)
from reboot.aio.tests import Reboot
from tests.reboot.state_machines import turnstile_pb2
from tests.reboot.state_machines.turnstile_rbt import (
    Shift,
    Ticket,
    Till,
    Turnstile,
)
from typing import Literal, Optional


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

    # Set once a `count` that is asked to hold is holding, and what it
    # waits for before it goes on.
    holding: asyncio.Event
    let_go: asyncio.Event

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
        context: ReaderContext,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> bool:
        return request.out_of_order

    async def starts_unlocked(
        self,
        context: ReaderContext,
        *,
        request: turnstile_pb2.CreateRequest,
    ) -> bool:
        return request.unlocked

    async def set_coins(
        self,
        context: TransactionContext,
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
        context: ReaderContext,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> bool:
        # A change that a guard makes to the state is lost.
        self.state.coins += 100
        # A guard reads another state with its context.
        if request.till_id != "":
            till = await Till.ref(request.till_id).Get(context)
            if till.closed:
                return False
        return request.cents >= 25

    async def is_gentle(
        self,
        context: ReaderContext,
        *,
        request: turnstile_pb2.PushRequest,
    ) -> Literal[True] | turnstile_pb2.TooHard:
        if request.force > 10:
            return turnstile_pb2.TooHard(force=request.force)
        return True

    async def count(
        self,
        context: TransactionContext,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> None:
        self.state.coins += 1
        if request.hold:
            TurnstileServicer.holding.set()
            await TurnstileServicer.let_go.wait()
        # A call changes another state with its context, in the
        # transaction that takes the transition.
        if request.till_id != "":
            await Till.ref(request.till_id).Add(context, coins=1)
        if request.jam:
            raise RuntimeError("The turnstile is jammed")

    async def counted(
        self,
        *,
        request: turnstile_pb2.InsertRequest,
    ) -> turnstile_pb2.InsertResponse:
        response = turnstile_pb2.InsertResponse(coins=self.state.coins)
        # A change that a response makes to the state is lost.
        self.state.coins += 100
        return response


class TillServicer(Till.Servicer):
    """A till that counts the coins that are added to it."""

    def authorizer(self):
        return allow()

    async def add(
        self,
        context: WriterContext,
        request: turnstile_pb2.AddRequest,
    ) -> Empty:
        self.state.coins += request.coins
        return Empty()

    async def close(
        self,
        context: WriterContext,
        request: Empty,
    ) -> Empty:
        self.state.closed = True
        return Empty()

    async def get(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> Till.State:
        return self.state


class TicketServicer(Ticket.Servicer):
    """A ticket whose state machine, which is in `turnstile.proto`, is
    `VALID` once it is issued and `EXPIRED` a tenth of a second
    later."""

    def authorizer(self):
        return allow()

    async def issue(
        self,
        context: WriterContext,
        request: Empty,
    ) -> Empty:
        return Empty()

    async def get(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> Ticket.State:
        return self.state

    async def status(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def expire(self, context: TransactionContext) -> None:
        self.state.expired = True


class ShiftServicer(Shift.Servicer):
    """A shift whose state machine, which is in `turnstile.proto`, is
    `WORKING` once it starts and `ENDED` once the till that has its id
    is closed."""

    # Set once `till_closed` has found the till open.
    found_till_open: asyncio.Event

    def authorizer(self):
        return allow()

    async def start(
        self,
        context: WriterContext,
        request: Empty,
    ) -> Empty:
        return Empty()

    async def get(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> Shift.State:
        return self.state

    async def status(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def till_closed(
        self,
        context: ReaderContext,
    ) -> Optional[turnstile_pb2.TillClosed]:
        till = await Till.ref(context.state_id).Get(context)

        if not till.closed:
            ShiftServicer.found_till_open.set()
            return None

        return turnstile_pb2.TillClosed(coins=till.coins)

    async def record_takings(
        self,
        context: TransactionContext,
        *,
        event: turnstile_pb2.TillClosed,
    ) -> None:
        self.state.takings = event.coins


class EventMethodTest(unittest.IsolatedAsyncioTestCase):
    """Tests the event methods of a state machine in an application,
    with the turnstile of `TurnstileServicer`."""

    async def asyncSetUp(self) -> None:
        TurnstileServicer.holding = asyncio.Event()
        TurnstileServicer.let_go = asyncio.Event()
        ShiftServicer.found_till_open = asyncio.Event()
        self.rbt = Reboot()
        await self.rbt.start()
        await self.rbt.up(
            Application(
                servicers=[
                    TurnstileServicer,
                    TillServicer,
                    TicketServicer,
                    ShiftServicer,
                ],
            ),
        )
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

    async def test_call_changes_another_state_with_its_context(self) -> None:
        till = Till.ref("till")
        await till.Add(self.context, coins=0)

        await self.turnstile.Insert(self.context, cents=25, till_id="till")

        self.assertEqual(1, (await till.Get(self.context)).coins)

    async def test_failure_undoes_change_of_another_state(self) -> None:
        till = Till.ref("till")
        await till.Add(self.context, coins=0)

        # `count` adds a coin to the till and then fails, which aborts
        # the transaction that takes the transition.
        with self.assertRaises(Turnstile.InsertAborted):
            await self.turnstile.Insert(
                self.context,
                cents=25,
                till_id="till",
                jam=True,
            )

        # Another context, since the one of the call that failed does
        # not know what the call did.
        context = self.rbt.create_external_context(name=f"{self.id()}-after")

        # Nothing changed: not the till, and not the turnstile.
        self.assertEqual(0, (await till.Get(context)).coins)
        self.assertEqual(
            state_machine_pb2.Status(active="LOCKED"),
            await self.turnstile.Status(context),
        )
        self.assertEqual(0, (await self.turnstile.Get(context)).coins)

    async def test_guard_reads_another_state_with_its_context(self) -> None:
        till = Till.ref("till")
        await till.Close(self.context)

        # The guard does not hold for a till that is closed, so no
        # transition fires for the call.
        with self.assertRaises(Turnstile.InsertAborted) as raised:
            await self.turnstile.Insert(self.context, cents=25, till_id="till")

        self.assertIsInstance(raised.exception.error, errors_pb2.EventRejected)
        self.assertEqual(0, (await till.Get(self.context)).coins)

    async def test_state_that_guard_read_is_held_until_transaction_finishes(
        self,
    ) -> None:
        till = Till.ref("till")
        await till.Add(self.context, coins=0)

        # The guard reads the till, and then `count` holds before it
        # puts the coin in, so the read of the guard is all that the
        # transaction has done with the till.
        insert = asyncio.create_task(
            self.turnstile.Insert(
                self.context,
                cents=25,
                till_id="till",
                hold=True,
            ),
        )
        await TurnstileServicer.holding.wait()

        # Another caller can not change the till, which would make
        # what the guard read stale, while the transaction is running.
        # This waits on a timeout since there is no state of Reboot
        # that says a call is waiting; a call that is not held back
        # finishes well within it, and fails the test.
        close = asyncio.create_task(
            till.Close(
                self.rbt.create_external_context(name=f"{self.id()}-close"),
            ),
        )
        done, _ = await asyncio.wait([close], timeout=2)
        self.assertEqual(set(), done)

        TurnstileServicer.let_go.set()
        await insert

        # The transition was taken with what the guard read, and only
        # then was the till closed.
        await close
        self.assertEqual(
            turnstile_pb2.Till(coins=1, closed=True),
            await till.Get(self.context),
        )

    async def test_after_transition_fires_once_its_duration_has_passed(
        self,
    ) -> None:
        ticket = Ticket.ref("ticket")
        await ticket.Issue(self.context)

        async for status, _ in ticket.reactively().Status(self.context):
            if status.active == "EXPIRED":
                break

        # The action of the transition ran, and no timer is left.
        self.assertTrue((await ticket.Get(self.context)).expired)
        self.assertEqual(
            state_machine_pb2.Status(active="EXPIRED"),
            await ticket.Status(self.context),
        )

    async def test_until_transition_fires_once_its_method_returns_event(
        self,
    ) -> None:
        till = Till.ref("shift")
        await till.Add(self.context, coins=3)
        shift = Shift.ref("shift")
        await shift.Start(self.context)

        # The method returns no event while the till is open, so the
        # shift goes on.
        await ShiftServicer.found_till_open.wait()
        self.assertEqual(
            "WORKING",
            (await shift.Status(self.context)).active,
        )

        # Closing the till, which the method read, runs it again.
        await till.Close(self.context)

        async for status, _ in shift.reactively().Status(self.context):
            if status.active == "ENDED":
                break

        # The action of the outcome was given the event, and no active
        # `until` is left.
        self.assertEqual(3, (await shift.Get(self.context)).takings)
        self.assertEqual(
            state_machine_pb2.Status(active="ENDED"),
            await shift.Status(self.context),
        )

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
