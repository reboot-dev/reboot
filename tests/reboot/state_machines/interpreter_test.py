import unittest
from datetime import timedelta
from google.protobuf import any_pb2, text_format
from google.protobuf.message import Message
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.contexts import ReaderContext, TransactionContext
from reboot.state_machines import interpreter
from tests.reboot.state_machines import order_pb2
from typing import Any, Literal, Optional, cast

# Stand-ins for the contexts that an application has: the interpreter
# only passes them on.
TRANSACTION_CONTEXT = cast(TransactionContext, object())
READER_CONTEXT = cast(ReaderContext, object())

# The state machine that the tests run. Its guard, its condition and
# each of its calls is a method of `Servicer` below.
#
# It starts in `OPEN/UNPAID`. There, a `Paid` of at least what is owed
# records the payment and closes the order, and so does the order
# being cancelled. Leaving `UNPAID` generates a `Settled`, and recording
# a payment of more than is owed generates a `Refunded` of the rest.
# `CLOSED` handles each event with a call and stays where it is.
STATE_MACHINE = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    events: "tests.reboot.state_machines.Refunded"
    events: "tests.reboot.state_machines.Settled"
    initial: "OPEN"
    states {
      interruptible {
        name: "OPEN"
        description: "The order is not finished yet."
        initial: "UNPAID"
        entry {
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_open" }
            }
          }
        }
        exit {
          actions {
            call {
              description: "Record the exit."
              inline { method: "exit_open" }
            }
          }
        }
        states {
          idle {
            name: "UNPAID"
            description: "The order is not paid yet."
            entry {
              actions {
                call {
                  description: "Record the entry."
                  inline { method: "enter_unpaid" }
                }
              }
            }
            exit {
              actions {
                call {
                  description: "Record the exit."
                  inline { method: "exit_unpaid" }
                }
              }
              actions {
                generate { event: "tests.reboot.state_machines.Settled" }
              }
            }
            transitions {
              on {
                event {
                  name: "tests.reboot.state_machines.Paid"
                  guard {
                    description: "The coin is at least the fare."
                    inline { method: "is_enough" }
                  }
                  accept {
                    actions {
                      call {
                        description: "Record the event."
                        inline {
                          method: "record"
                          generates: "tests.reboot.state_machines.Refunded"
                        }
                      }
                    }
                    to: "CLOSED"
                  }
                }
              }
            }
            transitions {
              when {
                description: "The order is cancelled."
                condition { inline { method: "is_cancelled" } }
                actions {
                  call {
                    description: "Void the order."
                    inline { method: "void" }
                  }
                }
                to: "CLOSED"
              }
            }
          }
        }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The order is finished."
        entry {
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_closed" }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Paid"
              accept {
                actions {
                  call {
                    description: "Record the late payment."
                    inline { method: "pay_late" }
                  }
                }
              }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Refunded"
              accept {
                actions {
                  call {
                    description: "Refund the payment."
                    inline { method: "refund" }
                  }
                }
              }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Settled"
              accept {
                actions {
                  call {
                    description: "Settle the payment."
                    inline { method: "settle" }
                  }
                }
              }
            }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


async def run_until_settled(
    *,
    servicer: Any,
    state: order_pb2.Order,
    status: state_machine_pb2.Status,
) -> state_machine_pb2.Status:
    """Takes each next transition of the state machine of `servicer`,
    one `run_next` at a time, until it has settled. Returns the status
    that it then has."""
    while not await interpreter.is_settled(
        servicer=servicer,
        state_id="order",
        state=state,
        status=status,
    ):
        status_after = await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
        )
        if status_after is not None:
            status = status_after

    return status


class Servicer:
    """Has each method that `STATE_MACHINE` names. Each call adds what it
    is, and the event that it was given if it was given one, to
    `called`. The guard and the condition add what they were asked to
    `asked`."""

    def __init__(
        self,
        *,
        state_machine: state_machine_pb2.StateMachine = STATE_MACHINE,
    ) -> None:
        self.__state_machine__ = state_machine
        self.called: list[tuple] = []
        self.asked: list[tuple] = []
        self.state_ids: list[str] = []
        # Each method that was called, with the context it was given.
        self.contexts: list[tuple[str, Any]] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> Any:
        self.state_ids.append(state_id)
        self.contexts.append((method, context))
        return await getattr(self, method)(state, **keywords)

    async def is_enough(
        self,
        state: order_pb2.Order,
        *,
        event: Optional[order_pb2.Paid] = None,
        request: Optional[order_pb2.PayRequest] = None,
    ) -> bool:
        # It is the guard of an event and of an event method, and is
        # given whichever triggers the transition.
        event_or_request = event if event is not None else request
        assert event_or_request is not None
        self.asked.append(("is_enough", event_or_request))
        return event_or_request.cents >= state.owed_cents

    async def pays_in_full(
        self,
        state: order_pb2.Order,
        *,
        request: order_pb2.PayRequest,
    ) -> Literal[True] | order_pb2.Underpaid:
        self.asked.append(("pays_in_full", request))
        if request.cents < state.owed_cents:
            return order_pb2.Underpaid(
                short_cents=state.owed_cents - request.cents,
            )
        return True

    async def is_cancelled(self, state: order_pb2.Order) -> bool:
        self.asked.append(("is_cancelled",))
        return state.cancelled

    async def record(
        self,
        state: order_pb2.Order,
        *,
        event: Optional[order_pb2.Paid] = None,
        request: Optional[order_pb2.PayRequest] = None,
    ) -> Optional[order_pb2.Refunded]:
        # It is an action for an event and for an event method, and
        # is given whichever triggers the transition.
        event_or_request = event if event is not None else request
        assert event_or_request is not None
        self.called.append(("record", event_or_request))
        overpaid_cents = event_or_request.cents - state.owed_cents
        state.owed_cents = 0
        if overpaid_cents > 0:
            return order_pb2.Refunded(cents=overpaid_cents)
        return None

    async def enter_open(self, state: order_pb2.Order) -> None:
        self.called.append(("enter_open",))

    async def exit_open(self, state: order_pb2.Order) -> None:
        self.called.append(("exit_open",))

    async def enter_unpaid(self, state: order_pb2.Order) -> None:
        self.called.append(("enter_unpaid",))

    async def exit_unpaid(self, state: order_pb2.Order) -> None:
        self.called.append(("exit_unpaid",))

    async def enter_closed(self, state: order_pb2.Order) -> None:
        self.called.append(("enter_closed",))

    async def void(self, state: order_pb2.Order) -> None:
        self.called.append(("void",))

    async def pay_late(
        self,
        state: order_pb2.Order,
        *,
        event: order_pb2.Paid,
    ) -> None:
        self.called.append(("pay_late", event))

    async def refund(
        self,
        state: order_pb2.Order,
        *,
        event: order_pb2.Refunded,
    ) -> None:
        self.called.append(("refund", event))

    async def settle(
        self,
        state: order_pb2.Order,
        *,
        event: order_pb2.Settled,
    ) -> None:
        self.called.append(("settle", event))


class RunTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE` and a `Servicer`."""

    async def test_state_machine_that_has_not_started_starts(self) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status()

        status_after = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=status,
        )

        self.assertEqual(
            state_machine_pb2.Status(active="OPEN/UNPAID"),
            status_after,
        )
        # The status that `run` was given is left as it was.
        self.assertEqual(state_machine_pb2.Status(), status)
        # The `entry` of each state that is entered, outermost first.
        self.assertEqual(
            [("enter_open",), ("enter_unpaid",)],
            servicer.called,
        )

    async def test_next_transition_starts_state_machine_that_has_not_started(
        self,
    ) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status()

        status_after = await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            # The `when` transition of `OPEN/UNPAID` would fire, and
            # is left for the next transition.
            state=order_pb2.Order(owed_cents=500, cancelled=True),
            status=status,
        )

        self.assertEqual(
            state_machine_pb2.Status(active="OPEN/UNPAID"),
            status_after,
        )
        self.assertEqual(
            [("enter_open",), ("enter_unpaid",)],
            servicer.called,
        )

    async def test_state_machine_without_states_does_nothing(self) -> None:
        state_machine = text_format.Parse(
            """
            events: "tests.reboot.state_machines.Paid"
            """,
            state_machine_pb2.StateMachine(),
        )
        status = state_machine_pb2.Status()

        accepted_or_rejected = await interpreter.run(
            servicer=Servicer(state_machine=state_machine),
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=status,
            event=order_pb2.Paid(cents=500),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )

    async def test_state_machine_with_nothing_to_do_is_left_as_it_is(
        self,
    ) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        status_after = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=status,
        )

        self.assertIsNone(status_after)
        self.assertEqual([], servicer.called)
        # It has settled: no event is queued, and the `when` transition
        # was looked at and does not fire.
        self.assertTrue(
            await interpreter.is_settled(
                servicer=servicer,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=status,
            ),
        )
        self.assertEqual([("is_cancelled",)], servicer.asked)

    async def test_event_is_handled_by_transition_that_fires_for_it(
        self,
    ) -> None:
        servicer = Servicer()
        state = order_pb2.Order(owed_cents=500)
        paid = order_pb2.Paid(cents=500)
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
            event=paid,
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        # Each `exit` of each state that is exited, innermost first, the
        # action of the transition, which is given the event, and each
        # `entry` of each state that is entered.
        self.assertEqual(
            [
                ("exit_unpaid",),
                ("exit_open",),
                ("record", paid),
                ("enter_closed",),
            ],
            servicer.called,
        )
        # The guard is given the state and the event.
        self.assertEqual([("is_enough", paid)], servicer.asked)
        self.assertEqual(0, state.owed_cents)
        # `OPEN` was last in `OPEN/UNPAID`. Only the one transition was
        # taken: the `Settled` that the `exit` of `UNPAID` generated is
        # queued.
        settled = any_pb2.Any()
        settled.Pack(order_pb2.Settled())
        self.assertEqual(
            state_machine_pb2.Status(
                active="CLOSED",
                history={"OPEN": "OPEN/UNPAID"},
                queued_events=[settled],
            ),
            accepted.status,
        )
        assert accepted.status is not None

        # The next transition is the one that handles it, in `CLOSED`.
        status_after = await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=accepted.status,
        )

        self.assertEqual(
            ("settle", order_pb2.Settled()),
            servicer.called[-1],
        )
        self.assertEqual(
            state_machine_pb2.Status(
                active="CLOSED",
                history={"OPEN": "OPEN/UNPAID"},
            ),
            status_after,
        )

    async def test_event_whose_guard_does_not_hold_is_rejected(self) -> None:
        servicer = Servicer()
        state = order_pb2.Order(owed_cents=500)
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
            event=order_pb2.Paid(cents=100),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.called)
        self.assertEqual(500, state.owed_cents)

    async def test_change_that_guard_makes_to_state_is_lost(self) -> None:

        class ServicerWhoseGuardChangesState(Servicer):

            async def is_enough(
                self,
                state: order_pb2.Order,
                *,
                event: Optional[order_pb2.Paid] = None,
                request: Optional[order_pb2.PayRequest] = None,
            ) -> bool:
                state.owed_cents = 0
                return False

        state = order_pb2.Order(owed_cents=500)

        accepted_or_rejected = await interpreter.run(
            servicer=ServicerWhoseGuardChangesState(),
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=state_machine_pb2.Status(active="OPEN/UNPAID"),
            event=order_pb2.Paid(cents=100),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        # The guard was given a copy of the state.
        self.assertEqual(500, state.owed_cents)

    async def test_change_that_condition_makes_to_state_is_lost(self) -> None:

        class ServicerWhoseConditionChangesState(Servicer):

            async def is_cancelled(
                self,
                state: order_pb2.Order,
            ) -> bool:
                state.owed_cents = 0
                return False

        state = order_pb2.Order(owed_cents=500)
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        status_after = await interpreter.run(
            servicer=ServicerWhoseConditionChangesState(),
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
        )

        self.assertIsNone(status_after)
        # The condition was given a copy of the state.
        self.assertEqual(500, state.owed_cents)

    async def test_each_method_is_called_with_state_id(self) -> None:
        servicer = Servicer()

        # Starts the state machine, which runs its `entry` actions, and
        # then asks `is_enough` for the event.
        await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order-1",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(),
            event=order_pb2.Paid(cents=100),
        )

        self.assertEqual(["order-1"] * 3, servicer.state_ids)

    async def test_event_that_state_has_no_transition_for_is_rejected(
        self,
    ) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=status,
            event=order_pb2.Refunded(cents=1),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.called)

    async def test_generated_events_are_handled_in_order_they_were_generated(
        self,
    ) -> None:
        servicer = Servicer()
        paid = order_pb2.Paid(cents=500)
        status = state_machine_pb2.Status(active="OPEN/UNPAID")
        # Less is owed than the `Paid` is of, so `record` returns a
        # `Refunded` of the rest.
        state = order_pb2.Order(owed_cents=300)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
            event=paid,
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        assert accepted_or_rejected.status is not None
        await run_until_settled(
            servicer=servicer,
            state=state,
            status=accepted_or_rejected.status,
        )

        # After the `Paid`: the `Settled` that the `exit` of `UNPAID`
        # generates and the `Refunded` that `record` returns, in the
        # order they were generated.
        self.assertEqual(
            [
                ("exit_unpaid",),
                ("exit_open",),
                ("record", paid),
                ("enter_closed",),
                ("settle", order_pb2.Settled()),
                ("refund", order_pb2.Refunded(cents=200)),
            ],
            servicer.called,
        )

    async def test_when_transition_fires_without_event(self) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status(active="OPEN/UNPAID")

        status_after = await run_until_settled(
            servicer=servicer,
            state=order_pb2.Order(owed_cents=500, cancelled=True),
            status=status,
        )

        # The `Settled` was generated.
        # The action of a `when` transition is given no event.
        self.assertEqual(
            [
                ("exit_unpaid",),
                ("exit_open",),
                ("void",),
                ("enter_closed",),
                ("settle", order_pb2.Settled()),
            ],
            servicer.called,
        )
        assert status_after is not None
        self.assertEqual("CLOSED", status_after.active)

    async def test_when_transition_fires_once_state_machine_has_started(
        self,
    ) -> None:
        servicer = Servicer()
        status = state_machine_pb2.Status()
        state = order_pb2.Order(owed_cents=500, cancelled=True)

        started_status = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=status,
        )

        # Starting takes no transition.
        self.assertEqual(
            state_machine_pb2.Status(active="OPEN/UNPAID"),
            started_status,
        )
        assert started_status is not None

        status_after = await run_until_settled(
            servicer=servicer,
            state=state,
            status=started_status,
        )

        self.assertEqual(
            [
                ("enter_open",),
                ("enter_unpaid",),
                ("exit_unpaid",),
                ("exit_open",),
                ("void",),
                ("enter_closed",),
                ("settle", order_pb2.Settled()),
            ],
            servicer.called,
        )
        assert status_after is not None
        self.assertEqual("CLOSED", status_after.active)

    async def test_fixed_event_that_is_generated_has_its_value(self) -> None:
        state_machine = text_format.Parse(
            """
            events: "tests.reboot.state_machines.Paid"
            initial: "OPEN"
            states {
              idle {
                name: "OPEN"
                description: "The order is not finished yet."
                entry {
                  actions {
                    generate {
                      event: "tests.reboot.state_machines.Paid"
                      value {
                        fields {
                          key: "cents"
                          value { number_value: 500 }
                        }
                      }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "tests.reboot.state_machines.Paid"
                      accept {
                        actions {
                          call {
                            description: "Record the late payment."
                            inline { method: "pay_late" }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
            """,
            state_machine_pb2.StateMachine(),
        )
        servicer = Servicer(state_machine=state_machine)
        state = order_pb2.Order()

        started_status = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=state_machine_pb2.Status(),
        )

        assert started_status is not None
        status_after = await run_until_settled(
            servicer=servicer,
            state=state,
            status=started_status,
        )

        self.assertEqual(
            [("pay_late", order_pb2.Paid(cents=500))],
            servicer.called,
        )
        self.assertEqual(state_machine_pb2.Status(active="OPEN"), status_after)

    async def test_transition_that_only_changes_state_leaves_status(
        self,
    ) -> None:
        # The `when` transition goes nowhere and its action generates
        # nothing, so taking it changes only the order.
        state_machine = text_format.Parse(
            """
            initial: "OPEN"
            states {
              idle {
                name: "OPEN"
                description: "The order is not finished yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    actions {
                      call {
                        description: "Void the order."
                        inline { method: "void" }
                      }
                    }
                  }
                }
              }
            }
            """,
            state_machine_pb2.StateMachine(),
        )

        class UncancellingServicer(Servicer):

            async def void(self, state: order_pb2.Order) -> None:
                await super().void(state)
                state.cancelled = False

        servicer = UncancellingServicer(state_machine=state_machine)
        state = order_pb2.Order(cancelled=True)

        status_after = await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=state_machine_pb2.Status(active="OPEN"),
        )

        self.assertIsNone(status_after)
        self.assertEqual([("void",)], servicer.called)
        self.assertFalse(state.cancelled)


# A state machine with the final state `CLOSED`, which a `Paid` takes
# `OPEN` to.
STATE_MACHINE_WITH_FINAL_STATE = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Paid"
              accept { to: "CLOSED" }
            }
          }
        }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The order is finished."
        final: true
        entry {
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_closed" }
            }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class RunFinalStateTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_WITH_FINAL_STATE` and a `Servicer`."""

    async def test_final_state_is_entered(self) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_FINAL_STATE)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="OPEN"),
            event=order_pb2.Paid(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        self.assertEqual([("enter_closed",)], servicer.called)

    async def test_final_state_rejects_event(self) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_FINAL_STATE)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="CLOSED"),
            event=order_pb2.Paid(cents=500),
        )

        # The `Paid` is rejected: a final state has no transitions.
        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.called)


# A state machine whose only way out of `OPEN` for a call of `pay` is
# the transition that `pay` triggers. A `PayRequest` that is handled
# as an event would go to `VOID`.
STATE_MACHINE_WITH_METHOD = text_format.Parse(
    """
    events: "tests.reboot.state_machines.PayRequest"
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.PayRequest"
              accept { to: "VOID" }
            }
          }
        }
        transitions {
          on {
            method {
              name: "pay"
              guard {
                description: "The payment is at least what is owed."
                inline { method: "is_enough" }
              }
              accept {
                to: "CLOSED"
                actions {
                  call {
                    description: "Record the event."
                    inline { method: "record" }
                  }
                }
              }
            }
          }
        }
      }
    }
    states { idle { name: "CLOSED" description: "The order is finished." } }
    states { idle { name: "VOID" description: "The order is void." } }
    """,
    state_machine_pb2.StateMachine(),
)


class MethodTest(unittest.IsolatedAsyncioTestCase):

    async def test_call_of_method_fires_transition_that_method_triggers(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_METHOD)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        # The guard and the action were given the request.
        self.assertEqual(
            [("is_enough", order_pb2.PayRequest(cents=500))],
            servicer.asked,
        )
        self.assertEqual(
            [("record", order_pb2.PayRequest(cents=500))],
            servicer.called,
        )

    async def test_guard_is_given_reader_context_and_call_transaction_context(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_METHOD)

        await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        self.assertEqual(
            [("is_enough", READER_CONTEXT), ("record", TRANSACTION_CONTEXT)],
            servicer.contexts,
        )

    async def test_condition_is_given_no_context(self) -> None:
        servicer = Servicer()

        await interpreter.is_settled(
            servicer=servicer,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN/UNPAID"),
        )

        self.assertEqual([("is_cancelled", None)], servicer.contexts)

    async def test_call_of_method_whose_guard_does_not_hold_is_rejected(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_METHOD)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=100),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.called)

    async def test_call_of_method_that_triggers_nothing_is_rejected(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_METHOD)

        # `CLOSED` has no transition that `pay` triggers.
        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="CLOSED"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.asked)

    async def test_event_does_not_fire_transition_that_method_triggers(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_WITH_METHOD)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            event=order_pb2.PayRequest(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="VOID"),
            accepted.status,
        )
        self.assertEqual([], servicer.asked)


# A state machine whose call of `pay` has a response. The transition
# for the call notes the payment, which generates a `Paid`, and
# enters `CLOSED`, which has an `entry` action and handles the `Paid`.
STATE_MACHINE_THAT_RESPONDS = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        transitions {
          on {
            method {
              name: "pay"
              accept {
                to: "CLOSED"
                actions {
                  call {
                    description: "Note the event."
                    inline {
                      method: "note"
                      generates: "tests.reboot.state_machines.Paid"
                    }
                  }
                }
                response {
                  description: "It says what is still owed."
                  inline { method: "still_owed" }
                }
              }
            }
          }
        }
        transitions { on { method { name: "refund" accept {} } } }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The order is finished."
        entry {
          actions {
            call { description: "Close the order." inline { method: "close" } }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Paid"
              accept {
                actions {
                  call {
                    description: "Thank the customer."
                    inline { method: "thank" }
                  }
                }
              }
            }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class ServicerThatResponds:
    """Has `STATE_MACHINE_THAT_RESPONDS`. Each method adds its name to
    `ran`."""

    def __init__(self) -> None:
        self.__state_machine__ = STATE_MACHINE_THAT_RESPONDS
        self.ran: list[str] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> Optional[Message]:
        self.ran.append(method)
        match method:
            case "note":
                state.owed_cents -= keywords["request"].cents
                return order_pb2.Paid(cents=keywords["request"].cents)
            case "still_owed":
                response = order_pb2.PayResponse(owed_cents=state.owed_cents)
                # A change that a response makes to the state is lost.
                state.owed_cents = 0
                return response
        return None


class ResponseTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_THAT_RESPONDS`."""

    async def test_response_is_made_once_transition_of_call_is_taken(
        self,
    ) -> None:
        servicer = ServicerThatResponds()
        state = order_pb2.Order(owed_cents=500)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=200),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            order_pb2.PayResponse(owed_cents=300),
            accepted.response,
        )
        # After the action of the transition and the `entry` action of
        # the state that it enters. The event that the action generated
        # is queued, and handled by the next transition.
        self.assertEqual(["note", "close", "still_owed"], servicer.ran)
        assert accepted.status is not None
        await run_until_settled(
            servicer=servicer,
            state=state,
            status=accepted.status,
        )
        self.assertEqual(
            ["note", "close", "still_owed", "thank"],
            servicer.ran,
        )
        # What the response changed is lost.
        self.assertEqual(300, state.owed_cents)

    async def test_call_whose_transition_has_no_response_has_none(
        self,
    ) -> None:
        accepted_or_rejected = await interpreter.run(
            servicer=ServicerThatResponds(),
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="refund",
            request=order_pb2.RefundRequest(cents=200),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertIsNone(accepted.response)


# A state machine whose guards combine guards. A call of `pay` in
# `OPEN` needs `a`, then `b` or `c`, then `d`, which has `errors`. A
# `Paid` there needs `a` or `b`.
STATE_MACHINE_THAT_COMBINES_GUARDS = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        transitions {
          on {
            method {
              name: "pay"
              guard {
                description: "All of them hold."
                all {
                  guards { description: "A holds." inline { method: "a" } }
                  guards {
                    description: "B or C holds."
                    any {
                      guards { description: "B holds." inline { method: "b" } }
                      guards { description: "C holds." inline { method: "c" } }
                    }
                  }
                  guards {
                    description: "D holds."
                    inline {
                      method: "d"
                      errors: "tests.reboot.state_machines.Underpaid"
                    }
                  }
                }
              }
              accept { to: "CLOSED" }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Paid"
              guard {
                description: "A or B holds."
                any {
                  guards { description: "A holds." inline { method: "a" } }
                  guards { description: "B holds." inline { method: "b" } }
                }
              }
              accept { to: "CLOSED" }
            }
          }
        }
      }
    }
    states { idle { name: "CLOSED" description: "The order is finished." } }
    """,
    state_machine_pb2.StateMachine(),
)


class ServicerThatAnswers:
    """Has `STATE_MACHINE_THAT_COMBINES_GUARDS`. Each guard returns
    what `answers` has for it, and adds its name to `ran`."""

    def __init__(self, **answers: bool | Message) -> None:
        self.__state_machine__ = STATE_MACHINE_THAT_COMBINES_GUARDS
        self.answers = answers
        self.ran: list[str] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> bool | Message:
        self.ran.append(method)
        return self.answers[method]


class CombinedGuardsTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_THAT_COMBINES_GUARDS`."""

    async def pay(
        self,
        servicer: ServicerThatAnswers,
    ) -> interpreter.Accepted | interpreter.Rejected:
        return await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=1),
        )

    async def test_all_holds_if_each_guard_holds(self) -> None:
        servicer = ServicerThatAnswers(a=True, b=True, c=True, d=True)

        accepted_or_rejected = await self.pay(servicer)

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        # The `any` did not run `c`, since `b` holds.
        self.assertEqual(["a", "b", "d"], servicer.ran)

    async def test_all_runs_no_guard_after_one_that_does_not_hold(
        self,
    ) -> None:
        servicer = ServicerThatAnswers(a=False, b=True, c=True, d=True)

        self.assertEqual(
            interpreter.Rejected(error=None),
            await self.pay(servicer),
        )
        self.assertEqual(["a"], servicer.ran)

    async def test_any_runs_each_guard_until_one_holds(self) -> None:
        servicer = ServicerThatAnswers(a=True, b=False, c=True, d=True)

        self.assertIsInstance(await self.pay(servicer), interpreter.Accepted)
        self.assertEqual(["a", "b", "c", "d"], servicer.ran)

    async def test_any_does_not_hold_if_no_guard_holds(self) -> None:
        servicer = ServicerThatAnswers(a=True, b=False, c=False, d=True)

        self.assertEqual(
            interpreter.Rejected(error=None),
            await self.pay(servicer),
        )
        self.assertEqual(["a", "b", "c"], servicer.ran)

    async def test_error_of_guard_within_all_rejects_call_with_it(
        self,
    ) -> None:
        servicer = ServicerThatAnswers(
            a=True,
            b=True,
            c=True,
            d=order_pb2.Underpaid(short_cents=4),
        )

        self.assertEqual(
            interpreter.Rejected(error=order_pb2.Underpaid(short_cents=4)),
            await self.pay(servicer),
        )
        self.assertEqual(["a", "b", "d"], servicer.ran)

    async def test_guard_of_event_combines_guards(self) -> None:
        servicer = ServicerThatAnswers(a=False, b=True)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="OPEN"),
            event=order_pb2.Paid(cents=1),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        self.assertEqual(["a", "b"], servicer.ran)


# A state machine that fails a call of `pay` with an error: in `OPEN`
# its guard, which has `errors`, fails a payment of less than what is
# owed, and in `CLOSED` a `reject` fails every payment.
STATE_MACHINE_THAT_REJECTS = text_format.Parse(
    """
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        transitions {
          on {
            method {
              name: "pay"
              guard {
                description: "The payment is at least what is owed."
                inline {
                  method: "pays_in_full"
                  errors: "tests.reboot.state_machines.Underpaid"
                }
              }
              accept {
                to: "CLOSED"
                actions {
                  call {
                    description: "Record the event."
                    inline { method: "record" }
                  }
                }
              }
            }
          }
        }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The order is finished."
        transitions {
          on {
            method {
              name: "pay"
              reject {
                error: "tests.reboot.state_machines.AlreadyClosed"
                value {
                  fields {
                    key: "reason"
                    value { string_value: "The order is paid" }
                  }
                }
              }
            }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class RejectTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_THAT_REJECTS`."""

    async def test_guard_that_has_errors_and_returns_true_fires_transition(
        self,
    ) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_THAT_REJECTS)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        self.assertEqual(
            [("record", order_pb2.PayRequest(cents=500))],
            servicer.called,
        )

    async def test_guard_that_returns_error_rejects_call_with_it(self) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_THAT_REJECTS)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN"),
            method="pay",
            request=order_pb2.PayRequest(cents=100),
        )

        self.assertEqual(
            interpreter.Rejected(error=order_pb2.Underpaid(short_cents=400)),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.called)

    async def test_guard_that_has_errors_and_returns_false_is_an_error(
        self,
    ) -> None:

        class ServicerWhoseGuardReturnsFalse(Servicer):

            async def pays_in_full(  # type: ignore[override]
                self,
                state: order_pb2.Order,
                *,
                request: order_pb2.PayRequest,
            ) -> bool:
                return False

        servicer = ServicerWhoseGuardReturnsFalse(
            state_machine=STATE_MACHINE_THAT_REJECTS,
        )

        with self.assertRaises(TypeError) as raised:
            await interpreter.run(
                servicer=servicer,
                transaction_context=TRANSACTION_CONTEXT,
                reader_context=READER_CONTEXT,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=state_machine_pb2.Status(active="OPEN"),
                method="pay",
                request=order_pb2.PayRequest(cents=100),
            )

        self.assertEqual(
            "The guard `pays_in_full` returned `False`, but it must return "
            "`True` or one of its errors: "
            "tests.reboot.state_machines.Underpaid",
            str(raised.exception),
        )

    async def test_guard_that_returns_undeclared_error_is_an_error(
        self,
    ) -> None:

        class ServicerWhoseGuardReturnsAlreadyClosed(Servicer):

            async def pays_in_full(  # type: ignore[override]
                self,
                state: order_pb2.Order,
                *,
                request: order_pb2.PayRequest,
            ) -> order_pb2.AlreadyClosed:
                return order_pb2.AlreadyClosed()

        servicer = ServicerWhoseGuardReturnsAlreadyClosed(
            state_machine=STATE_MACHINE_THAT_REJECTS,
        )

        with self.assertRaises(TypeError) as raised:
            await interpreter.run(
                servicer=servicer,
                transaction_context=TRANSACTION_CONTEXT,
                reader_context=READER_CONTEXT,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=state_machine_pb2.Status(active="OPEN"),
                method="pay",
                request=order_pb2.PayRequest(cents=100),
            )

        self.assertEqual(
            "The guard `pays_in_full` returned "
            "`tests.reboot.state_machines.AlreadyClosed`, but it must return "
            "`True` or one of its errors: "
            "tests.reboot.state_machines.Underpaid",
            str(raised.exception),
        )

    async def test_reject_rejects_call_with_its_error_and_value(self) -> None:
        servicer = Servicer(state_machine=STATE_MACHINE_THAT_REJECTS)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="CLOSED"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        self.assertEqual(
            interpreter.Rejected(
                error=order_pb2.AlreadyClosed(reason="The order is paid"),
            ),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.asked)
        self.assertEqual([], servicer.called)


STATE_MACHINE_WITH_ACTIONS_OF_ENTRY_AND_EXIT = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    initial: "OPEN"
    states {
      idle {
        name: "OPEN"
        description: "The order is not finished yet."
        entry {
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_open" }
            }
          }
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_unpaid" }
            }
          }
        }
        exit {
          actions {
            call {
              description: "Record the exit."
              inline { method: "exit_unpaid" }
            }
          }
          actions {
            call {
              description: "Record the exit."
              inline { method: "exit_open" }
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Paid"
              accept { to: "CLOSED" }
            }
          }
        }
      }
    }
    states { idle { name: "CLOSED" description: "The order is finished." } }
    """,
    state_machine_pb2.StateMachine(),
)


class ActionsOfEntryAndExitTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_WITH_ACTIONS_OF_ENTRY_AND_EXIT`, whose
    state `OPEN` has two actions in its `entry` and two in its `exit`."""

    async def test_actions_of_entry_run_in_order(self) -> None:
        servicer = Servicer(
            state_machine=STATE_MACHINE_WITH_ACTIONS_OF_ENTRY_AND_EXIT,
        )

        status_after = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(),
        )

        self.assertEqual(state_machine_pb2.Status(active="OPEN"), status_after)
        self.assertEqual(
            [("enter_open",), ("enter_unpaid",)],
            servicer.called,
        )

    async def test_actions_of_exit_run_in_order(self) -> None:
        servicer = Servicer(
            state_machine=STATE_MACHINE_WITH_ACTIONS_OF_ENTRY_AND_EXIT,
        )

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=state_machine_pb2.Status(active="OPEN"),
            event=order_pb2.Paid(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        self.assertEqual(
            [("exit_unpaid",), ("exit_open",)],
            servicer.called,
        )


# A state machine that a factory starts. A call of `create` is given a
# first payment as its request. One that pays what is owed starts the
# state machine at `CLOSED`, one of nothing is rejected, and any other
# is noted, which generates a `Paid`, and starts it at `OPEN/UNPAID`,
# which handles the `Paid`.
STATE_MACHINE_WITH_FACTORIES = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    factories {
      methods {
        name: "create"
        guard {
          description: "The payment is of what is owed."
          inline { method: "pays_in_full" }
        }
        accept { to: "CLOSED" }
      }
      methods {
        name: "create"
        guard {
          description: "The payment is of nothing."
          inline { method: "pays_nothing" }
        }
        reject {
          error: "tests.reboot.state_machines.Underpaid"
          value {
            fields {
              key: "short_cents"
              value { number_value: 500 }
            }
          }
        }
      }
      methods {
        name: "create"
        accept {
          to: "OPEN/UNPAID"
          actions {
            call {
              description: "Note the event."
              inline {
                method: "note"
                generates: "tests.reboot.state_machines.Paid"
              }
            }
          }
          response {
            description: "It says what is still owed."
            inline { method: "still_owed" }
          }
        }
      }
    }
    states {
      interruptible {
        name: "OPEN"
        description: "The order is not finished yet."
        initial: "UNPAID"
        entry {
          actions {
            call {
              description: "Record the entry."
              inline { method: "enter_open" }
            }
          }
        }
        states {
          idle {
            name: "UNPAID"
            description: "The order is not paid yet."
            entry {
              actions {
                call {
                  description: "Record the entry."
                  inline { method: "enter_unpaid" }
                }
              }
            }
            transitions {
              on {
                event {
                  name: "tests.reboot.state_machines.Paid"
                  accept {
                    actions {
                      call {
                        description: "Thank the customer."
                        inline { method: "thank" }
                      }
                    }
                  }
                }
              }
            }
            transitions { on { method { name: "pay" accept {} } } }
          }
        }
      }
    }
    states {
      idle {
        name: "CLOSED"
        description: "The order is finished."
        entry {
          actions {
            call { description: "Close the order." inline { method: "close" } }
          }
        }
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class ServicerWithFactories:
    """Has `STATE_MACHINE_WITH_FACTORIES`. Each method adds its name to
    `ran`."""

    def __init__(self) -> None:
        self.__state_machine__ = STATE_MACHINE_WITH_FACTORIES
        self.ran: list[str] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> Optional[bool | Message]:
        self.ran.append(method)
        match method:
            case "pays_in_full":
                return keywords["request"].cents >= state.owed_cents
            case "pays_nothing":
                return keywords["request"].cents == 0
            case "note":
                state.owed_cents -= keywords["request"].cents
                return order_pb2.Paid(cents=keywords["request"].cents)
            case "still_owed":
                return order_pb2.PayResponse(owed_cents=state.owed_cents)
        return None


class FactoryTest(unittest.IsolatedAsyncioTestCase):
    """Tests `run` with `STATE_MACHINE_WITH_FACTORIES`."""

    async def test_factory_whose_guard_holds_starts_state_machine_at_its_to(
        self,
    ) -> None:
        servicer = ServicerWithFactories()

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(),
            method="create",
            request=order_pb2.PayRequest(cents=500),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        self.assertEqual(
            state_machine_pb2.Status(active="CLOSED"),
            accepted.status,
        )
        # No factory after the first that decides the call is tried.
        self.assertEqual(["pays_in_full", "close"], servicer.ran)
        self.assertIsNone(accepted.response)

    async def test_next_transition_does_not_start_state_machine_with_factories(
        self,
    ) -> None:
        servicer = ServicerWithFactories()

        status_after = await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(),
        )

        self.assertIsNone(status_after)
        self.assertEqual([], servicer.ran)

    async def test_factory_runs_its_actions_and_then_enters_down_to_its_to(
        self,
    ) -> None:
        servicer = ServicerWithFactories()
        state = order_pb2.Order(owed_cents=500)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=state,
            status=state_machine_pb2.Status(),
            method="create",
            request=order_pb2.PayRequest(cents=200),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        accepted = accepted_or_rejected
        assert accepted.status is not None
        self.assertEqual("OPEN/UNPAID", accepted.status.active)
        # The action of the factory is given the request and runs
        # before a state is entered. The response is made once the
        # state machine has started. The event that the action
        # generated is queued.
        self.assertEqual(
            [
                "pays_in_full",
                "pays_nothing",
                "note",
                "enter_open",
                "enter_unpaid",
                "still_owed",
            ],
            servicer.ran,
        )
        self.assertEqual(1, len(accepted.status.queued_events))
        self.assertEqual(
            order_pb2.PayResponse(owed_cents=300),
            accepted.response,
        )
        self.assertEqual(300, state.owed_cents)

        # The next transition handles it.
        status_after = await run_until_settled(
            servicer=servicer,
            state=state,
            status=accepted.status,
        )

        self.assertEqual("thank", servicer.ran[-1])
        self.assertEqual(
            state_machine_pb2.Status(active="OPEN/UNPAID"),
            status_after,
        )

    async def test_factory_that_rejects_leaves_state_machine_not_started(
        self,
    ) -> None:
        servicer = ServicerWithFactories()

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(),
            method="create",
            request=order_pb2.PayRequest(cents=0),
        )

        self.assertEqual(
            interpreter.Rejected(error=order_pb2.Underpaid(short_cents=500)),
            accepted_or_rejected,
        )
        self.assertEqual(["pays_in_full", "pays_nothing"], servicer.ran)

    async def test_nothing_but_factory_starts_state_machine(self) -> None:
        servicer = ServicerWithFactories()

        # A method that returns, an event, and a call of a method that
        # is no factory.
        self.assertIsNone(
            await interpreter.run(
                servicer=servicer,
                transaction_context=TRANSACTION_CONTEXT,
                reader_context=READER_CONTEXT,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=state_machine_pb2.Status(),
            ),
        )
        self.assertEqual(
            interpreter.Rejected(error=None),
            await interpreter.run(
                servicer=servicer,
                transaction_context=TRANSACTION_CONTEXT,
                reader_context=READER_CONTEXT,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=state_machine_pb2.Status(),
                event=order_pb2.Paid(cents=500),
            ),
        )
        self.assertEqual(
            interpreter.Rejected(error=None),
            await interpreter.run(
                servicer=servicer,
                transaction_context=TRANSACTION_CONTEXT,
                reader_context=READER_CONTEXT,
                state_id="order",
                state=order_pb2.Order(owed_cents=500),
                status=state_machine_pb2.Status(),
                method="pay",
                request=order_pb2.PayRequest(cents=500),
            ),
        )
        self.assertEqual([], servicer.ran)

    async def test_call_of_factory_once_started_is_rejected(self) -> None:
        servicer = ServicerWithFactories()

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN/UNPAID"),
            method="create",
            request=order_pb2.PayRequest(cents=500),
        )

        self.assertEqual(
            interpreter.Rejected(error=None),
            accepted_or_rejected,
        )
        self.assertEqual([], servicer.ran)

    async def test_state_machine_that_factory_started_handles_call(
        self,
    ) -> None:
        accepted_or_rejected = await interpreter.run(
            servicer=ServicerWithFactories(),
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=500),
            status=state_machine_pb2.Status(active="OPEN/UNPAID"),
            method="pay",
            request=order_pb2.PayRequest(cents=500),
        )

        self.assertIsInstance(accepted_or_rejected, interpreter.Accepted)


# `OPEN/UNPAID` reminds after a minute and stays, and `OPEN` expires
# after an hour, wherever the state machine is within it.
STATE_MACHINE_WITH_AFTER = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    events: "tests.reboot.state_machines.Refunded"
    initial: "OPEN"
    states {
      interruptible {
        name: "OPEN"
        description: "The order is not finished yet."
        initial: "UNPAID"
        states {
          idle {
            name: "UNPAID"
            description: "The order is not paid yet."
            transitions {
              after {
                name: "REMIND"
                description: "The order is still not paid."
                duration { seconds: 60 }
                actions {
                  call {
                    description: "Remind the customer."
                    inline { method: "remind" }
                  }
                }
              }
            }
            transitions {
              on {
                event {
                  name: "tests.reboot.state_machines.Paid"
                  accept { to: "OPEN/PAID" }
                }
              }
            }
          }
        }
        states {
          idle {
            name: "PAID"
            description: "The order is paid."
            transitions {
              on {
                event {
                  name: "tests.reboot.state_machines.Refunded"
                  accept { to: "OPEN/UNPAID" }
                }
              }
            }
          }
        }
        transitions {
          after {
            name: "CLOSE"
            description: "It is too late."
            duration { seconds: 3600 }
            actions {
              call { description: "Void the order." inline { method: "void" } }
            }
            to: "CLOSED"
          }
        }
      }
    }
    states {
      idle { name: "CLOSED" description: "The order is finished." final: true }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class ServicerWithAfter:
    """Has each method that `STATE_MACHINE_WITH_AFTER` names. Each call
    adds what it is to `called`."""

    def __init__(self) -> None:
        self.__state_machine__ = STATE_MACHINE_WITH_AFTER
        self.called: list[tuple] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> Any:
        return await getattr(self, method)(state, **keywords)

    async def remind(self, state: order_pb2.Order) -> None:
        self.called.append(("remind",))

    async def void(self, state: order_pb2.Order) -> None:
        self.called.append(("void",))


class AfterTest(unittest.IsolatedAsyncioTestCase):
    """Tests `after` transitions with `STATE_MACHINE_WITH_AFTER` and a
    `ServicerWithAfter`."""

    async def run_next(
        self,
        servicer: ServicerWithAfter,
        status: state_machine_pb2.Status,
        *,
        active_after_task_uuid: Optional[bytes] = None,
    ) -> Optional[state_machine_pb2.Status]:
        return await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=status,
            active_after_task_uuid=active_after_task_uuid,
        )

    async def run_event(
        self,
        servicer: ServicerWithAfter,
        status: state_machine_pb2.Status,
        event: Message,
    ) -> state_machine_pb2.Status:
        """Returns the status after `event`, which is accepted."""
        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(),
            status=status,
            event=event,
        )
        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        assert accepted_or_rejected.status is not None
        return accepted_or_rejected.status

    async def started(
        self,
        servicer: ServicerWithAfter,
    ) -> state_machine_pb2.Status:
        """Returns the status of the state machine once it has started,
        in `OPEN/UNPAID`."""
        status = await self.run_next(servicer, state_machine_pb2.Status())
        assert status is not None
        return status

    async def test_timer_of_after_starts_when_its_state_is_entered(
        self,
    ) -> None:
        servicer = ServicerWithAfter()

        status = await self.started(servicer)

        self.assertEqual("OPEN/UNPAID", status.active)
        # One timer for each `after` of each state that was entered,
        # outermost first.
        self.assertEqual(
            [("OPEN", "CLOSE", False), ("OPEN/UNPAID", "REMIND", False)],
            [
                (active_after.state, active_after.name, active_after.elapsed)
                for active_after in status.active_afters
            ],
        )
        (active_after_of_open, active_after_of_unpaid) = status.active_afters
        self.assertNotEqual(
            active_after_of_open.task_uuid,
            active_after_of_unpaid.task_uuid,
        )
        # Each is to be scheduled, for the duration of its transition.
        self.assertEqual(
            [
                (active_after_of_open.task_uuid, timedelta(hours=1)),
                (active_after_of_unpaid.task_uuid, timedelta(minutes=1)),
            ],
            interpreter.active_afters_started(
                STATE_MACHINE_WITH_AFTER,
                status_before=state_machine_pb2.Status(),
                status_after=status,
            ),
        )
        # A timer that has not elapsed leaves the state machine settled.
        self.assertTrue(
            await interpreter.is_settled(
                servicer=servicer,
                state_id="order",
                state=order_pb2.Order(),
                status=status,
            ),
        )

    async def test_after_whose_timer_elapsed_fires_and_stays(self) -> None:
        servicer = ServicerWithAfter()
        status = await self.started(servicer)
        (active_after_of_open, active_after_of_unpaid) = status.active_afters

        status_after = await self.run_next(
            servicer,
            status,
            active_after_task_uuid=active_after_of_unpaid.task_uuid,
        )

        assert status_after is not None
        self.assertEqual([("remind",)], servicer.called)
        # The state machine is where it was, and the timer is spent.
        self.assertEqual("OPEN/UNPAID", status_after.active)
        self.assertEqual(
            [active_after_of_open],
            list(status_after.active_afters),
        )

        # The task of a timer that is spent does nothing.
        self.assertIsNone(
            await self.run_next(
                servicer,
                status_after,
                active_after_task_uuid=active_after_of_unpaid.task_uuid,
            ),
        )
        self.assertEqual([("remind",)], servicer.called)

    async def test_after_whose_timer_elapsed_fires_and_leaves(self) -> None:
        servicer = ServicerWithAfter()
        status = await self.started(servicer)
        (active_after_of_open, _) = status.active_afters

        # The `after` of `OPEN` is inherited by `OPEN/UNPAID`.
        status_after = await self.run_next(
            servicer,
            status,
            active_after_task_uuid=active_after_of_open.task_uuid,
        )

        assert status_after is not None
        self.assertEqual([("void",)], servicer.called)
        self.assertEqual("CLOSED", status_after.active)
        # The timer of each state that was exited is dropped.
        self.assertEqual([], list(status_after.active_afters))

    async def test_timer_is_dropped_when_its_state_is_exited(self) -> None:
        servicer = ServicerWithAfter()
        status = await self.started(servicer)
        (active_after_of_open, active_after_of_unpaid) = status.active_afters

        status = await self.run_event(servicer, status, order_pb2.Paid())

        # `OPEN/UNPAID` was exited, and `OPEN` was not.
        self.assertEqual("OPEN/PAID", status.active)
        self.assertEqual([active_after_of_open], list(status.active_afters))

        # The task of the timer that was dropped does nothing.
        self.assertIsNone(
            await self.run_next(
                servicer,
                status,
                active_after_task_uuid=active_after_of_unpaid.task_uuid,
            ),
        )
        self.assertEqual([], servicer.called)

    async def test_timer_of_earlier_entry_of_state_does_nothing(self) -> None:
        servicer = ServicerWithAfter()
        status = await self.started(servicer)
        (_, earlier_of_unpaid) = status.active_afters

        # Leave `OPEN/UNPAID` and enter it again.
        status = await self.run_event(servicer, status, order_pb2.Paid())
        status = await self.run_event(servicer, status, order_pb2.Refunded())

        self.assertEqual("OPEN/UNPAID", status.active)
        (_, active_after_of_unpaid) = status.active_afters
        self.assertEqual("OPEN/UNPAID", active_after_of_unpaid.state)
        self.assertNotEqual(
            earlier_of_unpaid.task_uuid,
            active_after_of_unpaid.task_uuid,
        )
        # Only the timer that started on the later entry is new.
        self.assertEqual(
            [(active_after_of_unpaid.task_uuid, timedelta(minutes=1))],
            interpreter.active_afters_started(
                STATE_MACHINE_WITH_AFTER,
                status_before=state_machine_pb2.Status(
                    active_afters=[status.active_afters[0]],
                ),
                status_after=status,
            ),
        )

        self.assertIsNone(
            await self.run_next(
                servicer,
                status,
                active_after_task_uuid=earlier_of_unpaid.task_uuid,
            ),
        )
        self.assertEqual([], servicer.called)

        status_after = await self.run_next(
            servicer,
            status,
            active_after_task_uuid=active_after_of_unpaid.task_uuid,
        )

        assert status_after is not None
        self.assertEqual([("remind",)], servicer.called)

    async def test_queued_event_is_handled_before_after_that_elapsed(
        self,
    ) -> None:
        servicer = ServicerWithAfter()
        status = await self.started(servicer)
        (active_after_of_open, _) = status.active_afters
        paid = any_pb2.Any()
        paid.Pack(order_pb2.Paid())
        status.queued_events.append(paid)

        # The timer of `OPEN` elapses while an event is queued: the
        # event is handled, and the `after` waits.
        status_after = await self.run_next(
            servicer,
            status,
            active_after_task_uuid=active_after_of_open.task_uuid,
        )

        assert status_after is not None
        self.assertEqual([], servicer.called)
        self.assertEqual("OPEN/PAID", status_after.active)
        self.assertEqual(0, len(status_after.queued_events))
        (elapsed_active_after_of_open,) = status_after.active_afters
        self.assertEqual(
            active_after_of_open.task_uuid,
            elapsed_active_after_of_open.task_uuid,
        )
        self.assertTrue(elapsed_active_after_of_open.elapsed)
        # An `after` that is to be taken leaves the state machine not
        # settled.
        self.assertFalse(
            await interpreter.is_settled(
                servicer=servicer,
                state_id="order",
                state=order_pb2.Order(),
                status=status_after,
            ),
        )

        # The next transition is the `after`.
        status_after = await self.run_next(servicer, status_after)

        assert status_after is not None
        self.assertEqual([("void",)], servicer.called)
        self.assertEqual("CLOSED", status_after.active)


# `CHARGING` waits until the payment settles: for a payment of all that
# is owed it goes to `PAID`, and for a smaller one to `PARTLY_PAID`.
STATE_MACHINE_WITH_UNTIL = text_format.Parse(
    """
    events: "tests.reboot.state_machines.Paid"
    events: "tests.reboot.state_machines.Refunded"
    initial: "CHARGING"
    states {
      idle {
        name: "CHARGING"
        description: "The card is being charged."
        transitions {
          until {
            description: "The payment settles."
            method: "payment_settled"
            generates: "tests.reboot.state_machines.Paid"
            outcomes {
              events: "tests.reboot.state_machines.Paid"
              guard {
                description: "The payment is at least what is owed."
                inline { method: "is_enough" }
              }
              to: "PAID"
              actions {
                call {
                  description: "Record the payment."
                  inline { method: "record_payment" }
                }
              }
            }
            outcomes {
              events: "tests.reboot.state_machines.Paid"
              to: "PARTLY_PAID"
            }
          }
        }
        transitions {
          on {
            event {
              name: "tests.reboot.state_machines.Refunded"
              accept { to: "CANCELLED" }
            }
          }
        }
      }
    }
    states {
      idle { name: "PAID" description: "The order is paid." final: true }
    }
    states {
      idle {
        name: "PARTLY_PAID"
        description: "The order is paid in part."
        final: true
      }
    }
    states {
      idle {
        name: "CANCELLED"
        description: "The order is cancelled."
        final: true
      }
    }
    """,
    state_machine_pb2.StateMachine(),
)


class ServicerWithUntil:
    """Has each method that `STATE_MACHINE_WITH_UNTIL` names. Its
    `payment_settled` returns `settled`. Each call adds what it is to
    `called`, and the context it was given to `contexts`."""

    def __init__(self, settled: Optional[Message] = None) -> None:
        self.__state_machine__ = STATE_MACHINE_WITH_UNTIL
        self.settled = settled
        self.called: list[tuple] = []
        self.contexts: list[tuple[str, Any]] = []

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: order_pb2.Order,
        **keywords: Any,
    ) -> Any:
        self.contexts.append((method, context))
        return await getattr(self, method)(state, **keywords)

    async def payment_settled(
        self,
        state: order_pb2.Order,
    ) -> Optional[Message]:
        self.called.append(("payment_settled",))
        # A change that the method makes to the state is lost.
        state.owed_cents = 0
        return self.settled

    async def is_enough(
        self,
        state: order_pb2.Order,
        *,
        event: order_pb2.Paid,
    ) -> bool:
        self.called.append(("is_enough", event.cents))
        return event.cents >= state.owed_cents

    async def record_payment(
        self,
        state: order_pb2.Order,
        *,
        event: order_pb2.Paid,
    ) -> None:
        self.called.append(("record_payment", event.cents))


class UntilTest(unittest.IsolatedAsyncioTestCase):
    """Tests `until` transitions with `STATE_MACHINE_WITH_UNTIL` and a
    `ServicerWithUntil`. The order owes 100 cents."""

    async def run_next(
        self,
        servicer: ServicerWithUntil,
        status: state_machine_pb2.Status,
    ) -> Optional[state_machine_pb2.Status]:
        return await interpreter.run_next(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=100),
            status=status,
        )

    async def is_settled(
        self,
        servicer: ServicerWithUntil,
        status: state_machine_pb2.Status,
    ) -> bool:
        return await interpreter.is_settled(
            servicer=servicer,
            state_id="order",
            state=order_pb2.Order(owed_cents=100),
            status=status,
        )

    async def started(
        self,
        servicer: ServicerWithUntil,
    ) -> state_machine_pb2.Status:
        """Returns the status of the state machine once it has started,
        in `CHARGING`."""
        status = await self.run_next(servicer, state_machine_pb2.Status())
        assert status is not None
        return status

    async def ready(
        self,
        servicer: ServicerWithUntil,
    ) -> state_machine_pb2.Status:
        """Returns the status of the state machine once it has started
        and its `until` is active and ready."""
        status = await self.started(servicer)
        (active_until,) = status.active_untils
        return interpreter.maybe_active_until_ready(
            status,
            task_uuid=active_until.task_uuid,
        )

    async def test_until_is_active_once_its_state_is_entered(
        self,
    ) -> None:
        servicer = ServicerWithUntil()

        status = await self.started(servicer)

        self.assertEqual("CHARGING", status.active)
        (active_until,) = status.active_untils
        self.assertEqual("CHARGING", active_until.state)
        self.assertEqual("payment_settled", active_until.method)
        self.assertEqual(16, len(active_until.task_uuid))
        self.assertFalse(active_until.ready)
        # Its task is to be scheduled.
        self.assertEqual(
            [active_until.task_uuid],
            interpreter.active_untils_started(
                status_before=state_machine_pb2.Status(),
                status_after=status,
            ),
        )
        self.assertEqual(
            [],
            interpreter.active_untils_started(
                status_before=status,
                status_after=status,
            ),
        )
        # Starting runs no method, and an active `until` that is not
        # ready leaves the state machine settled.
        self.assertEqual([], servicer.called)
        self.assertTrue(await self.is_settled(servicer, status))

    async def test_ready_active_until_leaves_state_machine_not_settled(
        self,
    ) -> None:
        servicer = ServicerWithUntil()
        status = await self.started(servicer)
        (active_until,) = status.active_untils

        status_after = interpreter.maybe_active_until_ready(
            status,
            task_uuid=active_until.task_uuid,
        )

        # The status that was given is left as it is.
        self.assertFalse(active_until.ready)
        (ready_active_until,) = status_after.active_untils
        self.assertTrue(ready_active_until.ready)
        self.assertFalse(await self.is_settled(servicer, status_after))
        # One that is ready already is left as it is.
        self.assertIs(
            status_after,
            interpreter.maybe_active_until_ready(
                status_after,
                task_uuid=active_until.task_uuid,
            ),
        )

    async def test_active_until_that_was_dropped_is_not_made_ready(
        self,
    ) -> None:
        servicer = ServicerWithUntil()
        status = await self.started(servicer)

        self.assertIs(
            status,
            interpreter.maybe_active_until_ready(status, task_uuid=b"other"),
        )

    async def test_until_takes_first_outcome_whose_guard_holds(self) -> None:
        servicer = ServicerWithUntil(settled=order_pb2.Paid(cents=100))
        status = await self.ready(servicer)

        status_after = await self.run_next(servicer, status)

        assert status_after is not None
        # The method is run again, then the guard, and the action is
        # given the event.
        self.assertEqual(
            [
                ("payment_settled",),
                ("is_enough", 100),
                ("record_payment", 100),
            ],
            servicer.called,
        )
        # The method and the guard may only read other states.
        self.assertEqual(
            [
                ("payment_settled", READER_CONTEXT),
                ("is_enough", READER_CONTEXT),
                ("record_payment", TRANSACTION_CONTEXT),
            ],
            servicer.contexts,
        )
        self.assertEqual("PAID", status_after.active)
        self.assertEqual(0, len(status_after.active_untils))
        # The event is not queued.
        self.assertEqual(0, len(status_after.queued_events))

    async def test_until_takes_next_outcome_if_guard_does_not_hold(
        self,
    ) -> None:
        servicer = ServicerWithUntil(settled=order_pb2.Paid(cents=40))
        status = await self.ready(servicer)

        status_after = await self.run_next(servicer, status)

        assert status_after is not None
        self.assertEqual(
            [("payment_settled",), ("is_enough", 40)],
            servicer.called,
        )
        self.assertEqual("PARTLY_PAID", status_after.active)
        self.assertEqual(0, len(status_after.active_untils))

    async def test_until_whose_method_returns_no_event_goes_on_waiting(
        self,
    ) -> None:
        # The method returned an event to the task that waits, but
        # returns none in the transaction.
        servicer = ServicerWithUntil(settled=None)
        status = await self.ready(servicer)

        status_after = await self.run_next(servicer, status)

        assert status_after is not None
        self.assertEqual([("payment_settled",)], servicer.called)
        self.assertEqual("CHARGING", status_after.active)
        (active_until,) = status_after.active_untils
        self.assertEqual(
            status.active_untils[0].task_uuid,
            active_until.task_uuid,
        )
        self.assertFalse(active_until.ready)
        self.assertTrue(await self.is_settled(servicer, status_after))

    async def test_active_until_is_dropped_when_its_state_is_exited(
        self,
    ) -> None:
        servicer = ServicerWithUntil(settled=order_pb2.Paid(cents=100))
        status = await self.ready(servicer)

        accepted_or_rejected = await interpreter.run(
            servicer=servicer,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            state_id="order",
            state=order_pb2.Order(owed_cents=100),
            status=status,
            event=order_pb2.Refunded(cents=100),
        )

        assert isinstance(accepted_or_rejected, interpreter.Accepted)
        assert accepted_or_rejected.status is not None
        self.assertEqual("CANCELLED", accepted_or_rejected.status.active)
        self.assertEqual(0, len(accepted_or_rejected.status.active_untils))
        self.assertEqual([], servicer.called)

    async def test_until_whose_method_returns_other_event_raises(
        self,
    ) -> None:
        servicer = ServicerWithUntil(settled=order_pb2.Refunded(cents=100))
        status = await self.ready(servicer)

        with self.assertRaises(TypeError) as raised:
            await self.run_next(servicer, status)

        self.assertEqual(
            "The method `payment_settled` returned "
            "`tests.reboot.state_machines.Refunded`, but it must return "
            "`None` or one of its events: tests.reboot.state_machines.Paid",
            str(raised.exception),
        )


if __name__ == "__main__":
    unittest.main()
