import unittest
from google.protobuf.empty_pb2 import Empty
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.applications import Application
from reboot.aio.auth.authorizers import allow
from reboot.aio.contexts import (
    ReaderContext,
    TransactionContext,
    WorkflowContext,
    WriterContext,
)
from reboot.aio.tests import Reboot
from tests.reboot.state_machines import order_pb2
from tests.reboot.state_machines.order_rbt import Order
from typing import Optional


class OrderServicer(Order.Servicer):
    """An order that owes 500 cents when it is created.

    Its state machine, which is in `order.proto`, starts in `OPEN`.
    There, a `pay` or a `refund` of at least what is owed closes the
    order, as does a `settle`, and as does the order being cancelled; a
    `pay` of less is taken off what is owed. `CLOSED` has no
    transitions. Each call of the state machine adds its name to the
    `calls` of the order.

    It has `pay`, `refund` and `settle`, which are the event methods
    of the state machine, and implements none of them."""

    def authorizer(self):
        return allow()

    async def create(
        self,
        context: WriterContext,
        request: Empty,
    ) -> Empty:
        self.state.owed_cents = 500
        return Empty()

    async def cancel(
        self,
        context: WriterContext,
        request: Empty,
    ) -> Empty:
        self.state.cancelled = True
        return Empty()

    async def cancel_in_transaction(
        self,
        context: TransactionContext,
        request: Empty,
    ) -> Empty:
        self.state.cancelled = True
        return Empty()

    @classmethod
    async def cancel_from_workflow(
        cls,
        context: WorkflowContext,
        request: Empty,
    ) -> Empty:

        async def cancel(
            state: Order.State,
            state_machine: Order.StateMachine,
        ) -> None:
            state.cancelled = True

        await Order.ref().write(context, cancel)
        return Empty()

    @classmethod
    async def status_from_workflow(
        cls,
        context: WorkflowContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        state, state_machine = await Order.ref().read(context)
        return state_machine.status()

    async def get(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> Order.State:
        return self.state

    async def status_from_reader(
        self,
        context: ReaderContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def status_from_writer(
        self,
        context: WriterContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def status_from_transaction(
        self,
        context: TransactionContext,
        request: Empty,
    ) -> state_machine_pb2.Status:
        return self.state_machine(context).status()

    async def is_settled(
        self,
        context: ReaderContext,
        *,
        request: order_pb2.PayRequest | order_pb2.RefundRequest,
    ) -> bool:
        return request.cents >= self.state.owed_cents

    async def is_cancelled(self) -> bool:
        return self.state.cancelled

    async def record_payment(
        self,
        context: TransactionContext,
        *,
        request: order_pb2.PayRequest,
    ) -> Optional[order_pb2.Settled]:
        self.state.calls.append("record_payment")
        self.state.owed_cents -= request.cents
        return None

    async def void(self, context: TransactionContext) -> None:
        self.state.calls.append("void")
        self.state.owed_cents = 0

    async def send_receipt(self, context: TransactionContext) -> None:
        self.state.calls.append("send_receipt")
        self.state.receipt_sent = True

    async def stop_reminders(self, context: TransactionContext) -> None:
        self.state.calls.append("stop_reminders")


OPEN = state_machine_pb2.Status(active="OPEN")
CLOSED = state_machine_pb2.Status(active="CLOSED")


class StateMachineTest(unittest.IsolatedAsyncioTestCase):
    """Tests the state machine of a state in an application, with the
    order of `OrderServicer`: what a method reads of it, and that it is
    run when a method that can change the order returns."""

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        await self.rbt.up(Application(servicers=[OrderServicer]))
        self.context = self.rbt.create_external_context(name=self.id())
        self.order, _ = await Order.Create(self.context, "order")

        # `Create` is a writer, so the state machine is started by a
        # transaction of its own, once `Create` has returned.
        async for status, _ in self.order.reactively().StatusFromReader(
            self.context,
        ):
            if status == OPEN:
                break

    async def asyncTearDown(self) -> None:
        await self.rbt.stop()

    async def until_closed(self) -> None:
        """Returns once the order is `CLOSED`, which it is once the
        transaction that takes the next transition has run."""
        async for status, _ in self.order.reactively().StatusFromReader(
            self.context,
        ):
            if status == CLOSED:
                break

    async def test_constructing_state_starts_its_state_machine(self) -> None:
        self.assertEqual(OPEN, await self.order.StatusFromReader(self.context))

    async def test_reader_writer_and_transaction_read_status(self) -> None:
        for status in [
            await self.order.StatusFromReader(self.context),
            await self.order.StatusFromWriter(self.context),
            await self.order.StatusFromTransaction(self.context),
        ]:
            self.assertEqual(OPEN, status)

    async def test_event_method_fires_transition_it_triggers(self) -> None:
        await self.order.Pay(self.context, cents=500)

        # The payment is of what is owed, so the order is closed.
        self.assertEqual(
            CLOSED,
            await self.order.StatusFromReader(self.context),
        )

        order = await self.order.Get(self.context)
        # The `exit` of `OPEN`, and then the `entry` of `CLOSED`.
        self.assertEqual(["stop_reminders", "send_receipt"], order.calls)
        self.assertTrue(order.receipt_sent)

    async def test_guard_that_does_not_hold_leaves_next_transition(
        self,
    ) -> None:
        await self.order.Pay(self.context, cents=200)

        # The payment is of less than is owed, so the transition that
        # closes the order does not fire and the one that records the
        # payment does.
        self.assertEqual(OPEN, await self.order.StatusFromReader(self.context))

        order = await self.order.Get(self.context)
        self.assertEqual(["record_payment"], order.calls)
        self.assertEqual(300, order.owed_cents)

    async def test_event_method_without_fields_fires_transition(
        self,
    ) -> None:
        await self.order.Settle(self.context)

        self.assertEqual(
            CLOSED,
            await self.order.StatusFromReader(self.context),
        )

    async def test_call_that_no_transition_fires_for_changes_nothing(
        self,
    ) -> None:
        # A refund of less than is owed, which `OPEN` has no
        # transition that fires for.
        with self.assertRaises(Order.RefundAborted):
            await self.order.Refund(self.context, cents=100)

        self.assertEqual(OPEN, await self.order.StatusFromReader(self.context))
        self.assertEqual([], (await self.order.Get(self.context)).calls)

        await self.order.Pay(self.context, cents=500)

        # And a payment for an order that is closed.
        with self.assertRaises(Order.PayAborted):
            await self.order.Pay(self.context, cents=1)

        self.assertEqual(
            CLOSED,
            await self.order.StatusFromReader(self.context),
        )
        self.assertEqual(
            ["stop_reminders", "send_receipt"],
            (await self.order.Get(self.context)).calls,
        )

    async def test_when_transition_fires_for_change_of_writer(self) -> None:
        # `Cancel` makes the condition of the `when` transition of
        # `OPEN` hold. The transition is taken by a transaction of its
        # own, once `Cancel` has returned.
        await self.order.Cancel(self.context)

        await self.until_closed()

        # The `exit` of `OPEN`, the action of the transition, and then
        # the `entry` of `CLOSED`.
        self.assertEqual(
            ["stop_reminders", "void", "send_receipt"],
            (await self.order.Get(self.context)).calls,
        )

    async def test_when_transition_fires_for_change_of_transaction(
        self,
    ) -> None:
        await self.order.CancelInTransaction(self.context)

        await self.until_closed()

    async def test_when_transition_fires_for_change_of_inline_writer(
        self,
    ) -> None:
        await (await self.order.spawn().CancelFromWorkflow(self.context))

        await self.until_closed()

        # Once, however often the workflow ran.
        self.assertEqual(
            ["stop_reminders", "void", "send_receipt"],
            (await self.order.Get(self.context)).calls,
        )

    async def test_workflow_reads_status_with_inline_reader(self) -> None:
        self.assertEqual(
            OPEN,
            await (await self.order.spawn().StatusFromWorkflow(self.context)),
        )

        await self.order.Pay(self.context, cents=500)

        self.assertEqual(
            CLOSED,
            await (await self.order.spawn().StatusFromWorkflow(self.context)),
        )

    async def test_reactive_reader_gets_what_state_machine_does(self) -> None:
        statuses = self.order.reactively().StatusFromReader(self.context)

        status, _ = await anext(statuses)
        self.assertEqual(OPEN, status)

        await self.order.Pay(self.context, cents=500)

        async for status, _ in statuses:
            if status == CLOSED:
                break


if __name__ == "__main__":
    unittest.main()
