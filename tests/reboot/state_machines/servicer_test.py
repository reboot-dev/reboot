import inspect
import unittest
from reboot.aio.contexts import (
    ReaderContext,
    TransactionContext,
    WorkflowContext,
)
from tests.reboot.state_machines import order_pb2
from tests.reboot.state_machines.order_rbt import Order
from typing import Optional, cast

# Stand-ins for the contexts that an application has: they are only
# passed on to the methods.
TRANSACTION_CONTEXT = cast(TransactionContext, object())
READER_CONTEXT = cast(ReaderContext, object())


class OrderServicer(Order.Servicer):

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
        self.state.owed_cents -= request.cents
        if self.state.owed_cents == 0:
            return order_pb2.Settled()
        return None

    async def void(self, context: TransactionContext) -> None:
        self.state.owed_cents = 0

    async def send_receipt(self, context: TransactionContext) -> None:
        self.state.receipt_sent = True

    async def stop_reminders(self, context: TransactionContext) -> None:
        pass


class OrderSingletonServicer(Order.singleton.Servicer):
    """As `OrderServicer`, but each method takes the state, as every
    method of a singleton servicer does."""

    async def is_settled(
        self,
        context: ReaderContext,
        state: Order.State,
        *,
        request: order_pb2.PayRequest | order_pb2.RefundRequest,
    ) -> bool:
        return request.cents >= state.owed_cents

    async def is_cancelled(self, state: Order.State) -> bool:
        return state.cancelled

    async def record_payment(
        self,
        context: TransactionContext,
        state: Order.State,
        *,
        request: order_pb2.PayRequest,
    ) -> Optional[order_pb2.Settled]:
        state.owed_cents -= request.cents
        if state.owed_cents == 0:
            return order_pb2.Settled()
        return None

    async def void(
        self,
        context: TransactionContext,
        state: Order.State,
    ) -> None:
        state.owed_cents = 0

    async def send_receipt(
        self,
        context: TransactionContext,
        state: Order.State,
    ) -> None:
        state.receipt_sent = True

    async def stop_reminders(
        self,
        context: TransactionContext,
        state: Order.State,
    ) -> None:
        pass


class ServicerTest(unittest.IsolatedAsyncioTestCase):
    """Tests the methods that a servicer has for the state machine of
    its state. The state machine is that of `Order` in `order.proto`:
    the guard `is_settled` is on a transition that `pay` triggers and
    on one that `refund` triggers, and `is_cancelled` is a condition.
    Of its calls, `record_payment` is an action of a transition that
    `pay` triggers and generates `Settled`, `void` is an action of a
    `when` transition,
    `send_receipt` is an `entry` and `stop_reminders` is an `exit`."""

    async def test_singleton_servicer_implements_methods_of_state_machine(
        self,
    ) -> None:
        servicer = OrderSingletonServicer()

        self.assertTrue(
            await servicer.is_settled(
                READER_CONTEXT,
                Order.State(owed_cents=500),
                request=order_pb2.PayRequest(cents=500),
            ),
        )
        self.assertFalse(
            await servicer.is_settled(
                READER_CONTEXT,
                Order.State(owed_cents=500),
                request=order_pb2.RefundRequest(cents=200),
            ),
        )
        self.assertTrue(
            await servicer.is_cancelled(Order.State(cancelled=True)),
        )
        self.assertFalse(await servicer.is_cancelled(Order.State()))

        state = Order.State(owed_cents=500)
        self.assertIsNone(
            await servicer.record_payment(
                TRANSACTION_CONTEXT,
                state,
                request=order_pb2.PayRequest(cents=200),
            ),
        )
        self.assertEqual(300, state.owed_cents)
        self.assertEqual(
            order_pb2.Settled(),
            await servicer.record_payment(
                TRANSACTION_CONTEXT,
                state,
                request=order_pb2.PayRequest(cents=300),
            ),
        )
        self.assertEqual(0, state.owed_cents)

        await servicer.send_receipt(TRANSACTION_CONTEXT, state)
        self.assertTrue(state.receipt_sent)

    async def test_singleton_servicer_calls_method_with_state(self) -> None:
        servicer = OrderSingletonServicer()
        state = Order.State(owed_cents=500)

        # The generated method that the state machine is run with.
        self.assertIsNone(
            await servicer._call_state_machine_method(
                "record_payment",
                context=TRANSACTION_CONTEXT,
                state_id="order",
                state=state,
                request=order_pb2.PayRequest(cents=200),
            ),
        )

        self.assertEqual(300, state.owed_cents)

    def test_guard_takes_each_request_it_is_for_as_keyword(self) -> None:
        # The generated code defers the evaluation of its annotations,
        # so each is the string that was generated.
        parameters = inspect.signature(Order.Servicer.is_settled).parameters

        self.assertEqual(["self", "context", "request"], list(parameters))
        self.assertEqual(
            inspect.Parameter.KEYWORD_ONLY,
            parameters["request"].kind,
        )
        self.assertEqual(
            "tests.reboot.state_machines.order_pb2.PayRequest | "
            "tests.reboot.state_machines.order_pb2.RefundRequest",
            parameters["request"].annotation,
        )

    def test_guard_of_singleton_servicer_takes_state_first(self) -> None:
        parameters = inspect.signature(
            Order.singleton.Servicer.is_settled,
        ).parameters

        self.assertEqual(
            ["self", "context", "state", "request"],
            list(parameters),
        )
        self.assertEqual("Order.State", parameters["state"].annotation)
        self.assertEqual(
            inspect.Parameter.KEYWORD_ONLY,
            parameters["request"].kind,
        )

    def test_condition_takes_nothing(self) -> None:
        parameters = inspect.signature(
            Order.Servicer.is_cancelled,
        ).parameters

        self.assertEqual(["self"], list(parameters))

    def test_condition_of_singleton_servicer_takes_state(self) -> None:
        parameters = inspect.signature(
            Order.singleton.Servicer.is_cancelled,
        ).parameters

        self.assertEqual(["self", "state"], list(parameters))
        self.assertEqual("Order.State", parameters["state"].annotation)

    def test_call_of_on_transition_takes_request_as_keyword(self) -> None:
        signature = inspect.signature(Order.Servicer.record_payment)

        self.assertEqual(
            ["self", "context", "request"],
            list(signature.parameters),
        )
        self.assertEqual(
            inspect.Parameter.KEYWORD_ONLY,
            signature.parameters["request"].kind,
        )
        self.assertEqual(
            "tests.reboot.state_machines.order_pb2.PayRequest",
            signature.parameters["request"].annotation,
        )
        self.assertEqual(
            "IMPORT_typing.Optional[tests.reboot.state_machines.order_pb2."
            "Settled]",
            signature.return_annotation,
        )

    def test_call_that_is_not_of_on_transition_takes_only_context(
        self,
    ) -> None:
        # An action of a `when` transition, an `entry` and an `exit`.
        for call in [
            Order.Servicer.void,
            Order.Servicer.send_receipt,
            Order.Servicer.stop_reminders,
        ]:
            signature = inspect.signature(call)

            self.assertEqual(["self", "context"], list(signature.parameters))
            self.assertEqual("None", signature.return_annotation)

    def test_servicer_that_defines_generated_method_is_refused(self) -> None:
        with self.assertRaises(TypeError) as raised:

            class OrderServicerWithGeneratedMethod(OrderServicer):

                def _call_state_machine_method(  # type: ignore[override]
                    self,
                ) -> None:
                    pass

        self.assertEqual(
            "'OrderServicerWithGeneratedMethod' defines "
            "'_call_state_machine_method', which is generated for the state "
            "machine of 'tests.reboot.state_machines.Order'; rename your "
            "method",
            str(raised.exception),
        )

    def test_servicer_has_state_machine_only_within_method(self) -> None:
        # The context of a reader, which a servicer is only given by
        # an application that is running.
        context = ReaderContext.__new__(ReaderContext)

        with self.assertRaises(RuntimeError) as raised:
            OrderServicer().state_machine(context)

        self.assertEqual(
            "A servicer has the state machine of its state only within a "
            "reader, a writer or a transaction",
            str(raised.exception),
        )

    def test_servicer_has_no_state_machine_for_context_of_workflow(
        self,
    ) -> None:
        # The context of a workflow, which a servicer is only given
        # by an application that is running.
        context = WorkflowContext.__new__(WorkflowContext)

        with self.assertRaises(TypeError) as raised:
            OrderServicer().state_machine(
                context,  # type: ignore[call-overload]
            )

        self.assertEqual(
            "reboot.aio.contexts.WorkflowContext is not an instance or "
            "subclass of one of the expected type(s): "
            "['reboot.aio.contexts.ReaderContext', "
            "'reboot.aio.contexts.WriterContext', "
            "'reboot.aio.contexts.TransactionContext']; a servicer has the "
            "state machine of its state within a reader, a writer or a "
            "transaction, which have the state",
            str(raised.exception),
        )

    def test_servicer_without_a_method_is_not_instantiated(self) -> None:
        for method in [
            "is_settled",
            "is_cancelled",
            "record_payment",
            "void",
            "send_receipt",
            "stop_reminders",
        ]:
            # `OrderServicer` but for `method`, which is as `Order`
            # declares it: abstract.
            servicer_type = type(
                "OrderServicerWithout",
                (OrderServicer,),
                {method: inspect.getattr_static(Order.Servicer, method)},
            )

            with self.assertRaises(TypeError) as raised:
                servicer_type()

            self.assertIn(method, str(raised.exception))


if __name__ == "__main__":
    unittest.main()
