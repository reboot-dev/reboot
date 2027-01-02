"""Which transition of a state machine fires, and which states taking it
exits and enters."""
import unittest
from typing import Any, cast
from google.protobuf import text_format
from google.protobuf.message import Message
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.contexts import ReaderContext
from reboot.state_machines.interpreter import (
    Rejected,
    maybe_on_transition,
    maybe_when_transition,
)
from reboot.state_machines.validation import (
    states_exited_and_entered_from_transition,
)
from tests.reboot.state_machines import shop_pb2

# A stand-in for the context that an application has: the interpreter
# only passes it on.
READER_CONTEXT = cast(ReaderContext, object())


class Servicer:
    """Has the guard and the condition that the state machines of the
    tests name. Each returns what the test says that it does."""

    def __init__(
        self,
        *,
        is_paid_in_full: bool = False,
        is_cancelled: bool = False,
    ) -> None:
        self._paid_in_full = is_paid_in_full
        self._cancelled = is_cancelled

    async def _call_state_machine_method(
        self,
        method: str,
        *,
        context: Any = None,
        state_id: str,
        state: None,
        **keywords: Any,
    ) -> Any:
        return await getattr(self, method)(state, **keywords)

    async def is_paid_in_full(
        self,
        state: None,
        *,
        event: Message,
    ) -> bool:
        return self._paid_in_full

    async def is_cancelled(self, state: None) -> bool:
        return self._cancelled


def make_state_machine(text: str) -> state_machine_pb2.StateMachine:
    """Returns the state machine written in `text`, in the protobuf text
    format."""
    return text_format.Parse(text, state_machine_pb2.StateMachine())


class TransitionTest(unittest.IsolatedAsyncioTestCase):

    async def test_an_on_of_the_active_state_fires(self) -> None:
        # `OPEN/PAYING` and `OPEN/SHIPPING` are both within `OPEN`, which
        # is kept.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                  }
                }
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
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            event=shop_pb2.Paid(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            transition=on,
            history={},
        )
        self.assertEqual(on.event.accept.to, "OPEN/SHIPPING")
        self.assertEqual(exited, ["OPEN/PAYING"])
        self.assertEqual(entered, ["OPEN/SHIPPING"])

    async def test_an_event_that_no_on_is_for_fires_no_transition(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                  }
                }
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
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/SHIPPING",
            event=shop_pb2.Paid(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        self.assertEqual(Rejected(error=None), on_or_rejected)

    async def test_a_state_inherits_the_transitions_of_the_state_it_is_within(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                  }
                }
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
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/SHIPPING",
            event=shop_pb2.Cancelled(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/SHIPPING",
            transition=on,
            history={},
        )
        self.assertEqual(on.event.accept.to, "CANCELLED")
        self.assertEqual(exited, ["OPEN/SHIPPING", "OPEN"])
        self.assertEqual(entered, ["CANCELLED"])

    async def test_only_state_within_an_interruptible_inherits_its_transitions(
        self,
    ) -> None:
        # `CHARGING` is beside `OPEN`, so it inherits nothing from it.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                  }
                }
              }
            }
            states {
              idle {
                name: "CHARGING"
                description: "The card is being charged."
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
        )

        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            event=shop_pb2.Cancelled(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["OPEN/PAYING", "OPEN"])
        self.assertEqual(entered, ["CANCELLED"])

        self.assertEqual(
            Rejected(error=None),
            await maybe_on_transition(
                state_machine,
                hierarchical_state_name="CHARGING",
                event=shop_pb2.Cancelled(),
                servicer=Servicer(),
                reader_context=READER_CONTEXT,
                state_id="order",
                state=None,
            ),
        )

    async def test_a_final_state_inherits_no_transition(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                  }
                }
                states {
                  idle {
                    name: "DELIVERED"
                    description: "The order is delivered."
                    final: true
                  }
                }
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
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/DELIVERED",
            event=shop_pb2.Cancelled(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        self.assertEqual(Rejected(error=None), on_or_rejected)

    async def test_an_on_whose_guard_holds_fires(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      guard {
                        description: "The order has been paid in full."
                        inline { method: "is_paid_in_full" }
                      }
                      accept { to: "SHIPPING" }
                    }
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "PARTLY_PAID" } }
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "REFUNDING" } }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
              }
            }
            states {
              idle {
                name: "PARTLY_PAID"
                description: "The order is paid in part."
              }
            }
            states {
              idle {
                name: "REFUNDING"
                description: "The order is being refunded."
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            event=shop_pb2.Paid(),
            servicer=Servicer(is_paid_in_full=True),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["PENDING"])
        self.assertEqual(entered, ["SHIPPING"])

    async def test_an_on_whose_guard_does_not_hold_leaves_it_to_the_next(
        self,
    ) -> None:
        # The second `on` for the event has no `guard`, so it fires, and
        # the third never does.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      guard {
                        description: "The order has been paid in full."
                        inline { method: "is_paid_in_full" }
                      }
                      accept { to: "SHIPPING" }
                    }
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "PARTLY_PAID" } }
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "REFUNDING" } }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
              }
            }
            states {
              idle {
                name: "PARTLY_PAID"
                description: "The order is paid in part."
              }
            }
            states {
              idle {
                name: "REFUNDING"
                description: "The order is being refunded."
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            event=shop_pb2.Paid(),
            servicer=Servicer(is_paid_in_full=False),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["PENDING"])
        self.assertEqual(entered, ["PARTLY_PAID"])

    async def test_no_on_whose_guard_holds_fires_no_transition(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      guard {
                        description: "The order has been paid in full."
                        inline { method: "is_paid_in_full" }
                      }
                      accept { to: "SHIPPING" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            event=shop_pb2.Paid(),
            servicer=Servicer(is_paid_in_full=False),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        self.assertEqual(Rejected(error=None), on_or_rejected)

    async def test_the_on_of_the_innermost_state_fires_first(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Cancelled"
            events: "shop.v1.Paid"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event { name: "shop.v1.Cancelled" accept { to: "CLOSED" } }
                  }
                }
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Cancelled"
                          accept { to: "REFUNDING" }
                        }
                      }
                    }
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                  }
                }
              }
            }
            states {
              idle {
                name: "REFUNDING"
                description: "The order is being refunded."
              }
            }
            states {
              idle { name: "CLOSED" description: "The order is finished." }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            event=shop_pb2.Cancelled(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["OPEN/PAYING", "OPEN"])
        self.assertEqual(entered, ["REFUNDING"])

    async def test_a_transition_without_a_to_exits_and_enters_nothing(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      accept {
                        actions {
                          call {
                            description: "Record the payment."
                            inline { method: "record_payment" }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            event=shop_pb2.Paid(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            transition=on,
            history={},
        )
        self.assertEqual(
            on.event.accept.actions[0].call.inline.method,
            "record_payment",
        )
        self.assertEqual(exited, [])
        self.assertEqual(entered, [])

    async def test_a_state_that_has_states_is_entered_at_each_initial(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Reopened"
            events: "shop.v1.Restarted"
            events: "shop.v1.Retried"
            events: "shop.v1.Charging"
            initial: "CLOSED"
            states {
              idle {
                name: "CLOSED"
                description: "The order is finished."
                transitions {
                  on {
                    event { name: "shop.v1.Reopened" accept { to: "OPEN" } }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event { name: "shop.v1.Restarted" accept { to: "OPEN" } }
                  }
                }
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Retried"
                          accept { to: "OPEN/PAYING/WAITING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="CLOSED",
            event=shop_pb2.Reopened(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="CLOSED",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["CLOSED"])
        self.assertEqual(
            entered,
            ["OPEN", "OPEN/PAYING", "OPEN/PAYING/WAITING"],
        )

    async def test_a_to_that_is_the_active_state_exits_and_enters_it(
        self,
    ) -> None:
        # `OPEN` and `OPEN/PAYING` are kept.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Reopened"
            events: "shop.v1.Restarted"
            events: "shop.v1.Retried"
            events: "shop.v1.Charging"
            initial: "CLOSED"
            states {
              idle {
                name: "CLOSED"
                description: "The order is finished."
                transitions {
                  on {
                    event { name: "shop.v1.Reopened" accept { to: "OPEN" } }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event { name: "shop.v1.Restarted" accept { to: "OPEN" } }
                  }
                }
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Retried"
                          accept { to: "OPEN/PAYING/WAITING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING/WAITING",
            event=shop_pb2.Retried(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING/WAITING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["OPEN/PAYING/WAITING"])
        self.assertEqual(entered, ["OPEN/PAYING/WAITING"])

    async def test_a_to_that_the_active_state_is_within_exits_and_enters_it(
        self,
    ) -> None:
        # `OPEN` is the `to`, so it is exited and entered at its
        # `initial`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Reopened"
            events: "shop.v1.Restarted"
            events: "shop.v1.Retried"
            events: "shop.v1.Charging"
            initial: "CLOSED"
            states {
              idle {
                name: "CLOSED"
                description: "The order is finished."
                transitions {
                  on {
                    event { name: "shop.v1.Reopened" accept { to: "OPEN" } }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                transitions {
                  on {
                    event { name: "shop.v1.Restarted" accept { to: "OPEN" } }
                  }
                }
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Retried"
                          accept { to: "OPEN/PAYING/WAITING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING/CHARGING",
            event=shop_pb2.Restarted(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="OPEN/PAYING/CHARGING",
            transition=on,
            history={},
        )
        self.assertEqual(
            exited,
            ["OPEN/PAYING/CHARGING", "OPEN/PAYING", "OPEN"],
        )
        self.assertEqual(
            entered,
            ["OPEN", "OPEN/PAYING", "OPEN/PAYING/WAITING"],
        )

    async def test_a_when_whose_condition_holds_fires_without_an_event(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "SHIPPING" } }
                  }
                }
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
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
        )
        transition = await maybe_when_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            servicer=Servicer(is_cancelled=True),
            state_id="order",
            state=None,
        )
        assert transition is not None
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            transition=transition,
            history={},
        )
        assert isinstance(transition, state_machine_pb2.StateMachine.When)
        self.assertEqual(
            transition.description,
            "The order is cancelled.",
        )
        self.assertEqual(exited, ["PENDING"])
        self.assertEqual(entered, ["CANCELLED"])

    async def test_a_when_whose_condition_does_not_hold_fires_no_transition(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "SHIPPING" } }
                  }
                }
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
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
        )
        transition = await maybe_when_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            servicer=Servicer(is_cancelled=False),
            state_id="order",
            state=None,
        )
        self.assertIsNone(transition)

    async def test_a_when_is_passed_over_for_an_event(self) -> None:
        # The `when` transition of `PENDING` is not one that an event
        # fires, whatever its `condition`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "SHIPPING" } }
                  }
                }
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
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
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            event=shop_pb2.Paid(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            transition=on,
            history={},
        )
        self.assertEqual(exited, ["PENDING"])
        self.assertEqual(entered, ["SHIPPING"])

    async def test_an_on_is_passed_over_without_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event { name: "shop.v1.Paid" accept { to: "SHIPPING" } }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
              }
            }
            """,
        )
        transition = await maybe_when_transition(
            state_machine,
            hierarchical_state_name="PENDING",
            servicer=Servicer(),
            state_id="order",
            state=None,
        )
        self.assertIsNone(transition)

    async def test_a_transition_that_has_resume_enters_each_last_substate(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Resumed"
            events: "shop.v1.Charging"
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
            initial: "PAUSED"
            states {
              idle {
                name: "PAUSED"
                description: "The order is paused."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Resumed"
                      accept { to: "OPEN" resume: true }
                    }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
                states {
                  interruptible {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                    initial: "PACKING"
                    states {
                      idle {
                        name: "PACKING"
                        description: "The order is being packed."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Packed"
                              accept { to: "OPEN/SHIPPING/LABELLING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "LABELLING"
                        description: "The order is being labelled."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            event=shop_pb2.Resumed(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            transition=on,
            history={
                "OPEN": "OPEN/SHIPPING",
                "OPEN/SHIPPING": "OPEN/SHIPPING/LABELLING",
            },
        )
        self.assertEqual(exited, ["PAUSED"])
        self.assertEqual(
            entered,
            ["OPEN", "OPEN/SHIPPING", "OPEN/SHIPPING/LABELLING"],
        )

    async def test_resume_enters_initial_of_a_state_without_a_last_substate(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Resumed"
            events: "shop.v1.Charging"
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
            initial: "PAUSED"
            states {
              idle {
                name: "PAUSED"
                description: "The order is paused."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Resumed"
                      accept { to: "OPEN" resume: true }
                    }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
                states {
                  interruptible {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                    initial: "PACKING"
                    states {
                      idle {
                        name: "PACKING"
                        description: "The order is being packed."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Packed"
                              accept { to: "OPEN/SHIPPING/LABELLING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "LABELLING"
                        description: "The order is being labelled."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            event=shop_pb2.Resumed(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            transition=on,
            history={"OPEN": "OPEN/SHIPPING"},
        )
        self.assertEqual(exited, ["PAUSED"])
        self.assertEqual(
            entered,
            ["OPEN", "OPEN/SHIPPING", "OPEN/SHIPPING/PACKING"],
        )

    async def test_a_transition_without_resume_enters_each_initial(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Resumed"
            events: "shop.v1.Charging"
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
            initial: "PAUSED"
            states {
              idle {
                name: "PAUSED"
                description: "The order is paused."
                transitions {
                  on { event { name: "shop.v1.Resumed" accept { to: "OPEN" } } }
                }
              }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                states {
                  interruptible {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                    initial: "WAITING"
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Paid"
                          accept { to: "OPEN/SHIPPING" }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "WAITING"
                        description: "It is waiting."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Charging"
                              accept { to: "OPEN/PAYING/CHARGING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "CHARGING"
                        description: "The card is being charged."
                      }
                    }
                  }
                }
                states {
                  interruptible {
                    name: "SHIPPING"
                    description: "The order is being shipped."
                    initial: "PACKING"
                    states {
                      idle {
                        name: "PACKING"
                        description: "The order is being packed."
                        transitions {
                          on {
                            event {
                              name: "shop.v1.Packed"
                              accept { to: "OPEN/SHIPPING/LABELLING" }
                            }
                          }
                        }
                      }
                    }
                    states {
                      idle {
                        name: "LABELLING"
                        description: "The order is being labelled."
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            event=shop_pb2.Resumed(),
            servicer=Servicer(),
            reader_context=READER_CONTEXT,
            state_id="order",
            state=None,
        )
        assert isinstance(on_or_rejected, state_machine_pb2.StateMachine.On)
        on = on_or_rejected
        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name="PAUSED",
            transition=on,
            history={
                "OPEN": "OPEN/SHIPPING",
                "OPEN/SHIPPING": "OPEN/SHIPPING/LABELLING",
            },
        )
        self.assertEqual(exited, ["PAUSED"])
        self.assertEqual(
            entered,
            ["OPEN", "OPEN/PAYING", "OPEN/PAYING/WAITING"],
        )


if __name__ == "__main__":
    unittest.main()
