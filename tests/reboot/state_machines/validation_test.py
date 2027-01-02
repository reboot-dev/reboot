"""The rules that a `StateMachine` message can break on its own."""
import unittest
from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.state_machines.validation import check_state_machine


def make_state_machine(text: str) -> state_machine_pb2.StateMachine:
    """Returns the state machine written in `text`, in the protobuf text
    format."""
    return text_format.Parse(text, state_machine_pb2.StateMachine())


def make_state_machine_with_transitions_of_charging(
    transitions: str,
) -> state_machine_pb2.StateMachine:
    """Returns a state machine whose state `CHARGING` has
    `transitions`, in the protobuf text format, and that also has the
    final states `PAID` and `FAILED` and the events `shop.v1.Captured`
    and `shop.v1.Declined`."""
    return make_state_machine(
        f"""
        events: "shop.v1.Captured"
        events: "shop.v1.Declined"
        initial: "CHARGING"
        states {{
          idle {{
            name: "CHARGING"
            description: "The card is being charged."
            {transitions}
          }}
        }}
        states {{
          idle {{
            name: "PAID"
            description: "The order is paid."
            final: true
          }}
        }}
        states {{
          idle {{
            name: "FAILED"
            description: "The payment failed."
            final: true
          }}
        }}
        """,
    )


def make_state_machine_with_activity_of_charging(
    activity: str,
) -> state_machine_pb2.StateMachine:
    """Returns a state machine whose state `CHARGING` is `activity`,
    a `read` or a `write` in the protobuf text format, and that also
    has the final states `PAID` and `FAILED` and the events
    `shop.v1.Captured` and `shop.v1.Declined`."""
    return make_state_machine(
        f"""
        events: "shop.v1.Captured"
        events: "shop.v1.Declined"
        initial: "CHARGING"
        states {{
          activity {{
            {activity}
          }}
        }}
        states {{
          idle {{
            name: "PAID"
            description: "The order is paid."
            final: true
          }}
        }}
        states {{
          idle {{
            name: "FAILED"
            description: "The payment failed."
            final: true
          }}
        }}
        """,
    )


class ValidationTest(unittest.TestCase):

    def test_a_state_machine_without_states_has_no_problems(self) -> None:
        self.assertEqual(
            check_state_machine(state_machine_pb2.StateMachine()),
            [],
        )

    def test_an_uninterruptible_with_each_kind_within_has_no_problems(
        self,
    ) -> None:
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
                      accept { to: "CHARGING" }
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
              uninterruptible {
                name: "CHARGING"
                description: "The card is being charged."
                initial: "WAITING"
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_state_says_what_kind_it_is(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PAYING"
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
                  }
                }
                states {}
              }
            }
            states {}
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has a state with no kind: it must be an "
                "`idle`, an `interruptible`, an `uninterruptible` or an "
                "`activity`",
                "state `OPEN` has a state with no kind: it must be an "
                "`idle`, an `interruptible` or an `activity`",
            ],
        )

    def test_an_interruptible_and_an_uninterruptible_have_states(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
              }
            }
            states {
              uninterruptible {
                name: "CLOSED"
                description: "The order is finished."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `OPEN` is an `interruptible` but has no states",
                "state `CLOSED` is an `uninterruptible` but has no states",
            ],
        )

    def test_a_state_of_each_kind_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                initial: "PAYING"
                states { idle { name: "PAYING" description: " " } }
              }
            }
            states {
              uninterruptible {
                name: "CHARGING"
                initial: "WAITING"
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `OPEN` has no `description`",
                "state `OPEN/PAYING` has no `description`",
                "state `CHARGING` has no `description`",
            ],
        )

    def test_states_that_each_have_an_initial_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Shipped"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PENDING"
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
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
                transitions {
                  on {
                    event { name: "shop.v1.Shipped" accept { to: "SHIPPED" } }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_state_machine_with_states_has_an_initial(self) -> None:
        state_machine = make_state_machine(
            """
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has states but no `initial` and no "
                "`factories`",
            ],
        )

    def test_a_state_with_states_has_an_initial(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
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
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `OPEN` has states but no `initial`"],
        )

    def test_an_initial_is_one_of_the_states(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDNG"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                '`initial: "PENDNG"` of the state machine is not one of its '
                'states',
            ],
        )

    def test_an_initial_is_one_of_a_states_own_states(self) -> None:
        # `SHIPPED` is a state, but of the state machine and not of
        # `OPEN`.
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "SHIPPED"
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`initial: \"SHIPPED\"` of state `OPEN` is not one of its "
                "states"
            ],
        )

    def test_a_state_without_states_has_no_initial(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              interruptible {
                name: "PENDING"
                description: "The order is not handled yet."
                initial: "NEW"
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ['state `PENDING` has `initial: "NEW"` but no states'],
        )

    def test_a_state_has_a_name(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states { idle {} }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the state machine has a state without a `name`"],
        )

    def test_the_states_of_a_state_machine_have_different_names(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the state machine has more than one state named 'PENDING'"],
        )

    def test_the_substates_of_a_state_have_different_names(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "PENDING"
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
                  }
                }
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `OPEN` has more than one state named 'PENDING'"],
        )

    def test_states_that_are_not_siblings_can_share_a_name(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Closed"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "WAITING"
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Closed" accept { to: "CLOSED" } }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "CLOSED"
                description: "The order is finished."
                initial: "WAITING"
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_transitions_that_are_an_on_or_a_when_have_no_problems(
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
                  on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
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
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_transition_of_a_state_is_an_on_a_when_an_after_or_an_until(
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
                  on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
                }
                transitions {}
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a transition of state `PENDING` is neither an `on`, a "
                "`when`, an `after` nor an `until`"
            ],
        )

    def test_an_on_of_a_state_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { event { accept { to: "SHIPPED" } } } }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `on` transition of state `PENDING` has no `event`"],
        )

    def test_a_when_of_a_state_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "  "
                    condition { inline { method: "is_paid" } }
                    to: "SHIPPED"
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["a `when` transition of state `PENDING` has no `description`"],
        )

    def test_a_when_of_a_state_has_a_condition(self) -> None:
        # A `condition` that does not say how it is evaluated is no
        # condition.
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is paid."
                    condition { }
                    to: "SHIPPED"
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["a `when` transition of state `PENDING` has no `condition`"],
        )

    def test_the_condition_of_a_when_has_a_method(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is paid."
                    condition { inline {} }
                    to: "SHIPPED"
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `condition` of a `when` transition of state `PENDING` "
                "has no `method`"
            ],
        )

    def test_an_on_with_a_guard_that_has_a_method_has_no_problems(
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
                      guard {
                        description: "The order has been paid in full."
                        inline { method: "paid_in_full" }
                      }
                      accept { to: "SHIPPED" }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_the_guard_of_an_on_has_a_description(self) -> None:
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
                      guard { inline { method: "paid_in_full" } }
                      accept { to: "SHIPPED" }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`description`"
            ],
        )

    def test_the_guard_of_an_on_has_a_method(self) -> None:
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
                        inline {}
                      }
                      accept { to: "SHIPPED" }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`method`"
            ],
        )

    def test_a_guard_that_is_empty_has_no_description_and_no_method(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Cancelled"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      guard {}
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`description`",
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`method`",
            ],
        )

    def test_entries_that_say_what_they_do_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Opened"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call {
                      description: "Open the order."
                      inline { method: "open" }
                    }
                  }
                  actions { generate { event: "shop.v1.Opened" } }
                }
                transitions {
                  on { event { name: "shop.v1.Opened" accept {} } }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_each_action_of_an_entry_and_of_an_exit_is_checked(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call {
                      description: "Open the order."
                      inline { method: "open" }
                    }
                  }
                  actions { call { description: "Count it." inline {} } }
                }
                exit {
                  actions {
                    call {
                      description: "Close the order."
                      inline { method: "close" }
                    }
                  }
                  actions { generate {} }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `entry` of state `PENDING`: the `call` has no `method`",
                "in an `exit` of state `PENDING`: the `generate` has no "
                "`event`",
            ],
        )

    def test_an_entry_of_a_state_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry { actions {} }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of the `entry` of state `PENDING` is neither a "
                "`call` nor a `generate`"
            ],
        )

    def test_exits_that_say_what_they_do_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Left"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit {
                  actions {
                    call {
                      description: "Close the order."
                      inline { method: "close" }
                    }
                  }
                  actions { generate { event: "shop.v1.Left" } }
                }
                transitions { on { event { name: "shop.v1.Left" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_exit_of_a_state_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions {} }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of the `exit` of state `PENDING` is neither a "
                "`call` nor a `generate`"
            ],
        )

    def test_actions_that_say_what_they_do_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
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
                        to: "CANCELLED"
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
                transitions {
                  on { event { name: "shop.v1.Refunded" accept {} } }
                }
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                    actions { generate { event: "shop.v1.Refunded" } }
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_action_of_an_on_says_what_it_does(self) -> None:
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
                      accept { to: "SHIPPED" actions {} }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of an `on` transition of state `PENDING` is "
                "neither a `call` nor a `generate`"
            ],
        )

    def test_an_action_of_a_when_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                    actions {}
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of a `when` transition of state `PENDING` is "
                "neither a `call` nor a `generate`"
            ],
        )

    def test_a_call_in_an_entry_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry { actions { call { inline { method: "open" } } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `entry` of state `PENDING`: the `call` has no "
                "`description`"
            ],
        )

    def test_a_call_in_an_exit_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit {
                  actions {
                    call { description: " " inline { method: "close" } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `exit` of state `PENDING`: the `call` has no "
                "`description`"
            ],
        )

    def test_a_call_in_an_on_has_a_description(self) -> None:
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
                        to: "SHIPPED"
                        actions { call { inline { method: "record_payment" } } }
                      }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `on` transition of state `PENDING`: the `call` has no "
                "`description`"
            ],
        )

    def test_a_call_in_a_when_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                    actions { call { inline { method: "refund" } } }
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in a `when` transition of state `PENDING`: the `call` has "
                "no `description`"
            ],
        )

    def test_a_call_has_a_method(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call { description: "Open the order." inline { } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["in an `entry` of state `PENDING`: the `call` has no `method`"],
        )

    def test_a_call_that_says_nothing_of_how_has_no_method(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { call { description: "Close the order." } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["in an `exit` of state `PENDING`: the `call` has no `method`"],
        )

    def test_a_generate_in_an_entry_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry { actions { generate {} } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `entry` of state `PENDING`: the `generate` has no "
                "`event`"
            ],
        )

    def test_a_generate_in_an_exit_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { generate {} } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `exit` of state `PENDING`: the `generate` has no "
                "`event`"
            ],
        )

    def test_a_generate_in_an_on_has_an_event(self) -> None:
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
                      accept { to: "SHIPPED" actions { generate {} } }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `on` transition of state `PENDING`: the `generate` "
                "has no `event`"
            ],
        )

    def test_a_generate_in_a_when_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELLED"
                    actions { generate {} }
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in a `when` transition of state `PENDING`: the `generate` "
                "has no `event`"
            ],
        )

    def test_a_final_state_that_only_acts_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "SHIPPED"
            states {
              idle {
                name: "SHIPPED"
                description: "The order has shipped."
                final: true
                entry {
                  actions {
                    call {
                      description: "Thank the customer."
                      inline { method: "thank" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_final_state_has_no_generate(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
            initial: "PAYING"
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Refunded"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                entry { actions { generate { event: "shop.v1.Refunded" } } }
                final: true
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot generate an event"],
        )

    def test_a_final_state_has_no_call_that_may_generate(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
            initial: "PAYING"
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Refunded"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                entry {
                  actions {
                    call {
                      description: "Refund the payment."
                      inline { method: "refund" generates: "shop.v1.Refunded" }
                    }
                  }
                }
                final: true
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot generate an event"],
        )

    def test_a_final_state_that_generates_twice_is_a_problem_once(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
            initial: "PAYING"
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Refunded"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                entry {
                  actions { generate { event: "shop.v1.Refunded" } }
                  actions {
                    call {
                      description: "Refund the payment."
                      inline { method: "refund" generates: "shop.v1.Refunded" }
                    }
                  }
                }
                final: true
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot generate an event"],
        )

    def test_a_final_state_has_no_exit(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "CANCELLED"
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                final: true
                exit {
                  actions {
                    call {
                      description: "Release the stock."
                      inline { method: "release_stock" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot have an `exit`"],
        )

    def test_a_final_state_with_two_exits_is_a_problem_once(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Left"
            initial: "PAYING"
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Left"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                exit {
                  actions {
                    call {
                      description: "Release the stock."
                      inline { method: "release_stock" }
                    }
                  }
                  actions { generate { event: "shop.v1.Left" } }
                }
                final: true
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot have an `exit`"],
        )

    def test_a_final_state_has_no_transitions(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Reopened"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle {
                name: "CANCELLED"
                description: "The order is cancelled."
                final: true
                transitions {
                  on {
                    event { name: "shop.v1.Reopened" accept { to: "PENDING" } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot have transitions"],
        )

    def test_an_event_of_an_on_is_one_of_the_events(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Shipped"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Paid`, which is "
                "not one of its `events`"
            ],
        )

    def test_an_event_of_a_generate_is_one_of_the_events(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { generate { event: "shop.v1.Left" } } }
                transitions { on { event { name: "shop.v1.Left" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Left`, which is "
                "not one of its `events`"
            ],
        )

    def test_an_event_a_call_may_generate_is_one_of_the_events(self) -> None:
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
                            inline {
                              method: "record_payment"
                              generates: "shop.v1.PaidInFull"
                            }
                          }
                        }
                      }
                    }
                  }
                }
                transitions {
                  on { event { name: "shop.v1.PaidInFull" accept {} } }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.PaidInFull`, "
                "which is not one of its `events`"
            ],
        )

    def test_an_event_that_is_not_listed_is_a_problem_once(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CANCELLED" }
                    }
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Cancelled`, "
                "which is not one of its `events`"
            ],
        )

    def test_a_state_is_called_by_its_hierarchical_state_name(self) -> None:
        # Two states are named `WAITING`. The one with the problem is
        # the one within `FOO`.
        state_machine = make_state_machine(
            """
            initial: "FOO"
            states {
              interruptible {
                name: "FOO"
                description: "It is foo."
                initial: "CREATING"
                states {
                  idle {
                    name: "CREATING"
                    description: "The order is being created."
                  }
                }
                states {
                  interruptible {
                    name: "WAITING"
                    description: "It is waiting."
                    states {
                      idle {
                        name: "PATIENTLY"
                        description: "It waits patiently."
                      }
                    }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "BAR"
                description: "It is bar."
                initial: "WAITING"
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `FOO/WAITING` has states but no `initial`"],
        )

    def test_the_name_of_a_state_of_a_state_machine_has_no_separator(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "FOO/WAITING"
            states {
              idle { name: "FOO/WAITING" description: "It is waiting." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has a state named 'FOO/WAITING', but a "
                "state's name cannot contain `/`"
            ],
        )

    def test_the_name_of_a_state_is_in_screaming_snake_case(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "Waiting"
            states { idle { name: "Waiting" description: "It is waiting." } }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has a state named 'Waiting', but a "
                "state's name must be in screaming snake case, like "
                "`PAID_IN_FULL`",
            ],
        )

    def test_the_name_of_a_substate_has_no_separator(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "FOO"
            states {
              interruptible {
                name: "FOO"
                description: "It is foo."
                initial: "NOT/YET"
                states {
                  idle {
                    name: "NOT/YET"
                    description: "The order is not ready yet."
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `FOO` has a state named 'NOT/YET', but a state's name "
                "cannot contain `/`"
            ],
        )

    def test_states_without_a_name_are_one_problem(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states { idle {} }
            states { idle {} }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the state machine has a state without a `name`"],
        )

    def test_a_to_that_is_a_hierarchical_state_name_has_no_problems(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Created"
            events: "shop.v1.Finished"
            initial: "FOO"
            states {
              interruptible {
                name: "FOO"
                description: "It is foo."
                initial: "CREATING"
                states {
                  idle {
                    name: "CREATING"
                    description: "The order is being created."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Created"
                          accept { to: "FOO/WAITING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle {
                    name: "WAITING"
                    description: "It is waiting."
                    transitions {
                      on {
                        event { name: "shop.v1.Finished" accept { to: "BAR" } }
                      }
                    }
                  }
                }
              }
            }
            states { idle { name: "BAR" description: "It is bar." } }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_to_is_not_just_the_name_of_a_substate(self) -> None:
        # `WAITING` is within `FOO`, so it is `FOO/WAITING`, also for a
        # transition of another state within `FOO`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Created"
            initial: "FOO"
            states {
              interruptible {
                name: "FOO"
                description: "It is foo."
                initial: "CREATING"
                states {
                  idle {
                    name: "CREATING"
                    description: "The order is being created."
                    transitions {
                      on {
                        event {
                          name: "shop.v1.Created"
                          accept { to: "WAITING" }
                        }
                      }
                    }
                  }
                }
                states {
                  idle { name: "WAITING" description: "It is waiting." }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"WAITING\"` of an `on` transition of state "
                "`FOO/CREATING` is not the hierarchical state name of a state"
            ],
        )

    def test_a_to_of_an_on_is_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { event { name: "shop.v1.Paid" accept { to: "SHIPING" } } }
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
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"SHIPING\"` of an `on` transition of state `PENDING` "
                "is not the hierarchical state name of a state"
            ],
        )

    def test_a_to_of_a_when_is_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                    to: "CANCELED"
                  }
                }
              }
            }
            states {
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"CANCELED\"` of a `when` transition of state "
                "`PENDING` is not the hierarchical state name of a state"
            ],
        )

    def test_a_transition_without_a_to_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { event { name: "shop.v1.Paid" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_generated_event_has_an_on(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Left"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { generate { event: "shop.v1.Left" } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Left`, but "
                "has no `on` transition for it"
            ],
        )

    def test_an_event_a_call_may_generate_has_an_on(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.PaidInFull"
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
                            inline {
                              method: "record_payment"
                              generates: "shop.v1.PaidInFull"
                            }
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
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.PaidInFull`, "
                "but has no `on` transition for it"
            ],
        )

    def test_an_on_of_any_state_is_an_on_for_an_event(self) -> None:
        # `PENDING` generates `shop.v1.TimedOut` and `EXPIRING`, a state
        # within another state, has the `on` transition for it.
        state_machine = make_state_machine(
            """
            events: "shop.v1.TimedOut"
            events: "shop.v1.Closed"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { generate { event: "shop.v1.TimedOut" } } }
                transitions {
                  on {
                    event { name: "shop.v1.Closed" accept { to: "CLOSING" } }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "CLOSING"
                description: "The order is closing."
                initial: "EXPIRING"
                states {
                  idle {
                    name: "EXPIRING"
                    description: "The order is expiring."
                    transitions {
                      on { event { name: "shop.v1.TimedOut" accept {} } }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_event_without_an_on_is_a_problem_once(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Left"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit { actions { generate { event: "shop.v1.Left" } } }
              }
            }
            states {
              idle {
                name: "SHIPPING"
                description: "The order is being shipped."
                exit { actions { generate { event: "shop.v1.Left" } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Left`, but "
                "has no `on` transition for it"
            ],
        )

    def test_a_guard_that_combines_guards_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock, and paid or sold."
                        all {
                          guards {
                            description: "The order is in stock."
                            inline { method: "is_in_stock" }
                          }
                          guards {
                            description: "The order is paid or sold."
                            any {
                              guards {
                                description: "The order is paid."
                                inline { method: "is_paid" }
                              }
                              guards {
                                description: "The order is sold."
                                inline {
                                  method: "is_sold"
                                  errors: "shop.v1.SoldOut"
                                }
                              }
                            }
                          }
                        }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [],
        )

    def test_an_all_or_an_any_of_a_guard_has_two_guards(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock."
                        all {
                          guards {
                            description: "The order is in stock."
                            inline { method: "is_in_stock" }
                          }
                        }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `all` of the `guard` of an `on` transition of state "
                "`PENDING` has fewer than two `guards`",
            ],
        )

    def test_a_guard_within_a_guard_has_a_description_and_a_method(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock or paid."
                        any {
                          guards {
                            description: "The order is in stock."
                            inline { method: "is_in_stock" }
                          }
                          guards {}
                        }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`description`",
                "the `guard` of an `on` transition of state `PENDING` has no "
                "`method`",
            ],
        )

    def test_a_guard_that_has_errors_is_the_last_of_an_any(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is sold or paid."
                        any {
                          guards {
                            description: "The order is sold."
                            inline {
                              method: "is_sold"
                              errors: "shop.v1.SoldOut"
                            }
                          }
                          guards {
                            description: "The order is paid."
                            inline { method: "is_paid" }
                          }
                        }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `any` of the `guard` of an `on` transition of state "
                "`PENDING` has a guard that has `errors` and is not the last "
                "of its `guards`",
            ],
        )

    def test_nothing_comes_after_an_any_whose_last_guard_has_errors(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is paid or sold."
                        any {
                          guards {
                            description: "The order is paid."
                            inline { method: "is_paid" }
                          }
                          guards {
                            description: "The order is sold."
                            inline {
                              method: "is_sold"
                              errors: "shop.v1.SoldOut"
                            }
                          }
                        }
                      }
                      accept {}
                    }
                  }
                }
                transitions { on { method { name: "pay" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition of state `PENDING` for the method `pay` "
                "is never reached: it comes after one whose `guard` has "
                "`errors`",
            ],
        )

    def test_a_method_of_a_guard_within_a_guard_is_not_also_a_call(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock and paid."
                        all {
                          guards {
                            description: "The order is in stock."
                            inline { method: "is_in_stock" }
                          }
                          guards {
                            description: "The order is paid."
                            inline { method: "is_paid" }
                          }
                        }
                      }
                      accept {}
                    }
                  }
                }
                transitions {
                  on {
                    method {
                      name: "refund"
                      accept {
                        actions {
                          call {
                            description: "Record that the order is paid."
                            inline { method: "is_paid" }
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
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `is_paid` is both a `guard` and a `call`",
            ],
        )

    def test_a_response_that_has_a_method_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      accept {
                        response {
                          description: "It says what is still owed."
                          inline { method: "still_owed" }
                        }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [],
        )

    def test_a_response_has_a_description_and_a_method(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      accept { response {} }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `response` of an `on` transition of state `PENDING` has "
                "no `description`",
                "the `response` of an `on` transition of state `PENDING` has "
                "no `method`",
            ],
        )

    def test_a_method_is_not_both_a_guard_and_a_response(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "Something is owed."
                        inline { method: "owed" }
                      }
                      accept {
                        response {
                          description: "It says what is still owed."
                          inline { method: "owed" }
                        }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `owed` is both a `guard` and a `response`",
            ],
        )

    def test_a_method_is_not_both_a_guard_and_a_call(self) -> None:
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
                        description: "The order has been paid."
                        inline { method: "pay" }
                      }
                      accept {
                        actions {
                          call {
                            description: "Record the payment."
                            inline { method: "pay" }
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
        self.assertEqual(
            check_state_machine(state_machine),
            ["the method `pay` is both a `guard` and a `call`"],
        )

    def test_a_call_is_not_both_given_the_event_and_given_no_event(
        self,
    ) -> None:
        # `record` is an action of an `on`, which is given the event,
        # and an `entry`, which is given no event. `close` is an
        # `entry`, an `exit` and an action of a `when`, none of which
        # is given an event.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                exit {
                  actions {
                    call {
                      description: "Close the order."
                      inline { method: "close" }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      accept {
                        actions {
                          call {
                            description: "Record the payment."
                            inline { method: "record" }
                          }
                        }
                        to: "PAID"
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
                        description: "Close the order."
                        inline { method: "close" }
                      }
                    }
                    to: "PAID"
                  }
                }
              }
            }
            states {
              idle {
                name: "PAID"
                description: "The order is paid."
                entry {
                  actions {
                    call {
                      description: "Record the event."
                      inline { method: "record" }
                    }
                  }
                  actions {
                    call {
                      description: "Close the order."
                      inline { method: "close" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `record` is a `call` of an `on` transition, "
                "which is given the event, and a `call` of an `entry`, an "
                "`exit`, or a `when` or an `after` transition, which is "
                "given no event",
            ],
        )

    def test_an_on_that_an_event_method_triggers_has_no_problem(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order has been paid in full."
                        inline { method: "is_paid_in_full" }
                      }
                      accept {
                        to: "PAID"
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
            states { idle { name: "PAID" description: "The order is paid." } }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_event_method_has_a_name_and_an_accept(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { method { accept {} } } }
                transitions { on { method { name: "refund" } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `method` of an `on` transition of state `PENDING` has "
                "no `name`",
                "the `method` of an `on` transition of state `PENDING` has "
                "neither an `accept` nor a `reject`",
            ],
        )

    def test_a_reject_and_a_guard_that_has_errors_have_no_problems(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock."
                        inline {
                          method: "is_in_stock"
                          errors: "shop.v1.SoldOut"
                        }
                      }
                      accept { to: "PAID" }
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
                    method {
                      name: "pay"
                      guard {
                        description: "The order has shipped."
                        inline { method: "has_shipped" }
                      }
                      reject {
                        error: "shop.v1.Shipped"
                        value {
                          fields {
                            key: "carrier"
                            value { string_value: "post" }
                          }
                        }
                      }
                    }
                  }
                }
                transitions {
                  on { method { name: "pay" reject { error: "shop.v1.Paid" } } }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_reject_has_an_error(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { method { name: "pay" reject {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `reject` of an `on` transition of state `PENDING` has "
                "no `error`",
            ],
        )

    def test_an_error_of_a_guard_is_not_empty(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock."
                        inline { method: "is_in_stock" errors: "" }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has "
                "an error in `errors` that is empty",
            ],
        )

    def test_nothing_comes_after_a_guard_that_has_errors(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock."
                        inline {
                          method: "is_in_stock"
                          errors: "shop.v1.SoldOut"
                        }
                      }
                      accept {}
                    }
                  }
                }
                transitions { on { method { name: "refund" accept {} } } }
                transitions { on { method { name: "pay" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition of state `PENDING` for the method `pay` "
                "is never reached: it comes after one whose `guard` has "
                "`errors`",
            ],
        )

    def test_nothing_comes_after_a_reject_that_has_no_guard(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { method { name: "pay" reject { error: "shop.v1.Paid" } } }
                }
                transitions { on { method { name: "pay" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition of state `PENDING` for the method `pay` "
                "is never reached: it comes after a `reject` that has no "
                "`guard`",
            ],
        )

    def test_a_guard_has_errors_wherever_it_is_named(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order is in stock."
                        inline {
                          method: "is_in_stock"
                          errors: "shop.v1.SoldOut"
                        }
                      }
                      accept {}
                    }
                  }
                }
                transitions {
                  on {
                    method {
                      name: "reserve"
                      guard {
                        description: "The order is in stock."
                        inline { method: "is_in_stock" }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `is_in_stock` is a `guard` that has `errors` on "
                "one transition and a `guard` that has none on another",
            ],
        )

    def test_an_event_that_triggers_an_on_has_an_accept(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { event { name: "shop.v1.Paid" } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `event` of an `on` transition of state `PENDING` has "
                "no `accept`",
            ],
        )

    def test_an_event_method_is_in_snake_case(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions { on { method { name: "Pay" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition of state `PENDING` has the method `Pay`, "
                "which is not in snake case, as `is_paid_in_full` is"
            ],
        )

    def test_the_to_of_an_accept_is_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { method { name: "pay" accept { to: "PAYED" } } }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"PAYED\"` of an `on` transition of state `PENDING` "
                "is not the hierarchical state name of a state"
            ],
        )

    def test_a_state_that_only_an_accept_goes_to_is_reachable(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { method { name: "pay" accept { to: "PAID" } } }
                }
              }
            }
            states { idle { name: "PAID" description: "The order is paid." } }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_action_of_an_accept_may_generate_an_event(self) -> None:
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
                    method {
                      name: "pay"
                      accept { actions { generate { event: "shop.v1.Paid" } } }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Paid`, but "
                "has no `on` transition for it"
            ],
        )

    def test_an_event_method_is_not_also_a_guard(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    method {
                      name: "pay"
                      guard {
                        description: "The order has been paid."
                        inline { method: "pay" }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition specifies a method named `pay` which "
                "conflicts with a `guard` with the same name"
            ],
        )

    def test_a_method_named_in_three_ways_is_a_problem_for_each_two(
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
                entry {
                  actions {
                    call {
                      description: "Check the order."
                      inline { method: "check" }
                    }
                  }
                }
                exit {
                  actions {
                    call {
                      description: "Check the order."
                      inline { method: "check" }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      guard {
                        description: "The order is in order."
                        inline { method: "check" }
                      }
                      accept {}
                    }
                  }
                }
                transitions {
                  when {
                    description: "The order is checked."
                    condition { inline { method: "check" } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `check` is both a `condition` and a `guard`",
                "the method `check` is both a `condition` and a `call`",
                "the method `check` is both a `guard` and a `call`",
            ],
        )

    def test_a_method_named_by_two_calls_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call {
                      description: "Notify the customer."
                      inline { method: "notify" }
                    }
                  }
                }
                exit {
                  actions {
                    call {
                      description: "Notify the customer."
                      inline { method: "notify" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_method_named_by_two_guards_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Refunded"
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
                        description: "The shop is open."
                        inline { method: "is_open" }
                      }
                      accept {}
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Refunded"
                      guard {
                        description: "The shop is open."
                        inline { method: "is_open" }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_state_that_nothing_leads_to_is_unreachable(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
                }
              }
            }
            states {
              idle {
                name: "PACKING"
                description: "The order is being packed."
                transitions {
                  on {
                    event { name: "shop.v1.Packed" accept { to: "SHIPPED" } }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHIPPED"
                description: "The order has shipped."
                final: true
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `PACKING` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
            ],
        )

    def test_a_state_is_reachable_through_each_initial(self) -> None:
        # `OPEN` is the `initial` of the state machine, `OPEN/PAYING`
        # that of `OPEN`, and `OPEN/PAYING/WAITING` that of
        # `OPEN/PAYING`.
        state_machine = make_state_machine(
            """
            initial: "OPEN"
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
                    states {
                      idle { name: "WAITING" description: "It is waiting." }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_going_to_a_state_reaches_those_it_is_within(self) -> None:
        # Going to `CLOSED/REFUNDING` reaches `CLOSED`, but never
        # `CLOSED/ARCHIVING`, the `initial` of `CLOSED`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Cancelled"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept { to: "CLOSED/REFUNDING" }
                    }
                  }
                }
              }
            }
            states {
              interruptible {
                name: "CLOSED"
                description: "The order is finished."
                initial: "ARCHIVING"
                states {
                  idle {
                    name: "ARCHIVING"
                    description: "The order is being archived."
                  }
                }
                states {
                  idle {
                    name: "REFUNDING"
                    description: "The order is being refunded."
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `CLOSED/ARCHIVING` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
            ],
        )

    def test_a_transition_of_an_unreachable_state_leads_nowhere(
        self,
    ) -> None:
        # Only `PACKING` goes to `SHIPPED`, and nothing leads to
        # `PACKING`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Packed"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              idle {
                name: "PACKING"
                description: "The order is being packed."
                transitions {
                  on {
                    event { name: "shop.v1.Packed" accept { to: "SHIPPED" } }
                  }
                }
              }
            }
            states {
              idle { name: "SHIPPED" description: "The order has shipped." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `PACKING` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
                "state `SHIPPED` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
            ],
        )

    def test_a_state_within_an_unreachable_state_is_unreachable(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
              }
            }
            states {
              interruptible {
                name: "CLOSED"
                description: "The order is finished."
                initial: "ARCHIVING"
                states {
                  idle {
                    name: "ARCHIVING"
                    description: "The order is being archived."
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `CLOSED` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
                "state `CLOSED/ARCHIVING` is unreachable: no `initial` and "
                "no transition that can fire leads to it",
            ],
        )

    def test_a_final_state_inherits_no_transition_of_a_state(self) -> None:
        # `CLOSED` is only ever in `CLOSED/ARCHIVED`, which is final,
        # so the `on` transition of `CLOSED` never fires.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Reopened"
            initial: "CLOSED"
            states {
              interruptible {
                name: "CLOSED"
                description: "The order is finished."
                initial: "ARCHIVED"
                states {
                  idle {
                    name: "ARCHIVED"
                    description: "The order is archived."
                    final: true
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Reopened" accept { to: "OPEN" } }
                  }
                }
              }
            }
            states {
              idle {
                name: "OPEN"
                description: "The order is not finished yet."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `OPEN` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
            ],
        )

    def test_the_method_of_a_guard_is_in_snake_case(self) -> None:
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
                        inline { method: "IsPaidInFull" }
                      }
                      accept {}
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of state `PENDING` has "
                "the method `IsPaidInFull`, which is not in snake case, as "
                "`is_paid_in_full` is",
            ],
        )

    def test_the_method_of_a_condition_is_in_snake_case(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "isCancelled" } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `condition` of a `when` transition of state `PENDING` "
                "has the method `isCancelled`, which is not in snake case, "
                "as `is_paid_in_full` is",
            ],
        )

    def test_the_method_of_a_call_is_in_snake_case(self) -> None:
        # A name in snake case starts with a letter.
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call {
                      description: "Open the order."
                      inline { method: "2nd_open" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `entry` of state `PENDING`: the `call` has the "
                "method `2nd_open`, which is not in snake case, as "
                "`is_paid_in_full` is",
            ],
        )

    def test_a_method_is_not_a_python_keyword(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry {
                  actions {
                    call {
                      description: "Let it pass."
                      inline { method: "pass" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `entry` of state `PENDING`: the `call` has the "
                "method `pass`, which is a Python keyword",
            ],
        )

    def test_methods_in_snake_case_have_no_problems(self) -> None:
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
                transitions {
                  when {
                    description: "The order is cancelled."
                    condition { inline { method: "is_cancelled" } }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_every_problem_is_returned(self) -> None:
        state_machine = make_state_machine(
            """
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                states {
                  idle {
                    name: "PENDING"
                    description: "The order is not handled yet."
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has states but no `initial` and no "
                "`factories`",
                "state `OPEN` has states but no `initial`",
            ],
        )

    def test_factories_that_start_the_state_machine_have_no_problems(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Created"
            factories {
              methods {
                name: "create"
                guard {
                  description: "It is paid for."
                  inline { method: "is_prepaid" errors: "shop.v1.Refused" }
                }
                accept { to: "SHIPPING" }
              }
              methods {
                name: "restore"
                reject { error: "shop.v1.Refused" }
              }
              methods {
                name: "reorder"
                accept {
                  to: "PAYING"
                  actions {
                    call {
                      description: "Copy the order."
                      inline { method: "copy" }
                    }
                  }
                  actions { generate { event: "shop.v1.Created" } }
                  response {
                    description: "It says what is owed."
                    inline { method: "owed" }
                  }
                }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions {
                  on { event { name: "shop.v1.Created" accept {} } }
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
        self.assertEqual(check_state_machine(state_machine), [])

    def test_factories_have_a_factory(self) -> None:
        state_machine = make_state_machine(
            """
            factories {}
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has `factories` but no factory",
            ],
        )

    def test_a_factory_has_a_method_in_snake_case(self) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods { accept { to: "PAYING" } }
              methods { name: "createOrder" accept { to: "PAYING" } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a factory has no `name`",
                "a factory has the method `createOrder`, which is not in "
                "snake case, as `is_paid_in_full` is",
            ],
        )

    def test_a_factory_has_an_accept_or_a_reject_that_has_an_error(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods { name: "create" }
              methods { name: "restore" reject {} }
              methods { name: "reorder" accept { to: "PAYING" } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the factory `create` has neither an `accept` nor a `reject`",
                "the `reject` of the factory `restore` has no `error`",
            ],
        )

    def test_the_accept_of_a_factory_has_no_resume(self) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods { name: "create" accept { to: "PAYING" resume: true } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `accept` of the factory `create` has `resume`, but a "
                "factory starts the state machine, so there is nothing to "
                "resume",
            ],
        )

    def test_the_accept_of_a_factory_has_a_to_that_is_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods { name: "create" accept {} }
              methods { name: "restore" accept { to: "PAID" } }
              methods { name: "reorder" accept { to: "PAYING" } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `accept` of the factory `create` has no `to`",
                "`to: \"PAID\"` of the factory `restore` is not the "
                "hierarchical state name of a state",
            ],
        )

    def test_the_guard_of_a_factory_has_a_description_and_a_method(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                guard { inline {} }
                accept { to: "PAYING" }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of the factory `create` has no `description`",
                "the `guard` of the factory `create` has no `method`",
            ],
        )

    def test_the_response_of_a_factory_has_a_description_and_a_method(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                accept { to: "PAYING" response { inline {} } }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `response` of the factory `create` has no `description`",
                "the `response` of the factory `create` has no `method`",
            ],
        )

    def test_an_action_of_a_factory_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                accept {
                  to: "PAYING"
                  actions {}
                  actions { call { inline { method: "copy" } } }
                  actions { generate {} }
                }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of the factory `create` is neither a `call` nor a "
                "`generate`",
                "in the factory `create`: the `call` has no `description`",
                "in the factory `create`: the `generate` has no `event`",
            ],
        )

    def test_a_factory_after_one_that_always_decides_is_never_reached(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                reject { error: "shop.v1.Refused" }
              }
              methods { name: "create" accept { to: "PAYING" } }
              methods { name: "restore" accept { to: "PAYING" } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a factory for the method `create` is never reached: it "
                "comes after a `reject` that has no `guard`",
            ],
        )

    def test_a_factory_method_is_no_other_method_of_the_state_machine(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                guard {
                  description: "It is paid for."
                  inline { method: "pay" }
                }
                accept { to: "PAYING" }
              }
              methods { name: "pay" accept { to: "PAYING" } }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                transitions { on { method { name: "create" accept {} } } }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a factory specifies a method named `create` which conflicts "
                "with an `on` transition that specifies the same method",
                "a factory specifies a method named `pay` which conflicts "
                "with a `guard` with the same name",
            ],
        )

    def test_a_call_of_a_factory_is_given_the_request(self) -> None:
        state_machine = make_state_machine(
            """
            factories {
              methods {
                name: "create"
                accept {
                  to: "PAYING"
                  actions {
                    call {
                      description: "Copy the order."
                      inline { method: "copy" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
                entry {
                  actions {
                    call {
                      description: "Copy the order."
                      inline { method: "copy" }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `copy` is a `call` of a factory, which is "
                "given the request, and a `call` of an `entry`, an `exit`, "
                "or a `when` or an `after` transition, which is given no "
                "request",
            ],
        )

    def test_an_event_that_a_factory_generates_has_an_on(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Created"
            factories {
              methods {
                name: "create"
                accept {
                  to: "PAYING"
                  actions { generate { event: "shop.v1.Created" } }
                }
              }
            }
            states {
              idle {
                name: "PAYING"
                description: "The order is waiting for payment."
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Created`, "
                "but has no `on` transition for it",
            ],
        )

    def test_a_state_that_no_factory_leads_to_is_unreachable(self) -> None:
        # The factory starts the state machine at `OPEN/PAYING`, and
        # not at the `initial` of `OPEN`.
        state_machine = make_state_machine(
            """
            factories {
              methods { name: "create" accept { to: "OPEN/PAYING" } }
            }
            states {
              interruptible {
                name: "OPEN"
                description: "The order is not finished yet."
                initial: "SHIPPING"
                states {
                  idle {
                    name: "PAYING"
                    description: "The order is waiting for payment."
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
              idle { name: "CANCELLED" description: "The order is cancelled." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `OPEN/SHIPPING` is unreachable: no `initial`, no "
                "factory and no transition that can fire leads to it",
                "state `CANCELLED` is unreachable: no `initial`, no factory "
                "and no transition that can fire leads to it",
            ],
        )

    def test_events_that_always_generate_each_other_never_settle(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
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
                        actions { generate { event: "shop.v1.Packed" } }
                      }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Packed"
                      accept {
                        actions { generate { event: "shop.v1.Paid" } }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine never settles: in `PENDING`, "
                "`shop.v1.Paid` always generates `shop.v1.Packed`, and in "
                "`PENDING`, `shop.v1.Packed` always generates `shop.v1.Paid`",
            ],
        )

    def test_event_that_entry_always_generates_again_never_settles(
        self,
    ) -> None:
        # A `Paid` in `PACKING` goes to `PENDING`, whose `entry`
        # generates a `Paid`, which goes to `PACKING`, whose `entry`
        # generates a `Paid`.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                entry { actions { generate { event: "shop.v1.Paid" } } }
                transitions {
                  on { event { name: "shop.v1.Paid" accept { to: "PACKING" } } }
                }
              }
            }
            states {
              idle {
                name: "PACKING"
                description: "The order is being packed."
                entry { actions { generate { event: "shop.v1.Paid" } } }
                transitions {
                  on { event { name: "shop.v1.Paid" accept { to: "PENDING" } } }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine never settles: in `PENDING`, "
                "`shop.v1.Paid` always generates `shop.v1.Paid`, and in "
                "`PACKING`, `shop.v1.Paid` always generates `shop.v1.Paid`",
            ],
        )

    def test_events_that_guard_may_stop_generating_may_settle(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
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
                        description: "More is owed."
                        inline { method: "owes_more" }
                      }
                      accept {
                        actions { generate { event: "shop.v1.Packed" } }
                      }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Packed"
                      accept {
                        actions { generate { event: "shop.v1.Paid" } }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_events_that_call_may_stop_generating_may_settle(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Packed"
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
                            description: "Pack the order."
                            inline {
                              method: "pack"
                              generates: "shop.v1.Packed"
                            }
                          }
                        }
                      }
                    }
                  }
                }
                transitions {
                  on {
                    event {
                      name: "shop.v1.Packed"
                      accept {
                        actions { generate { event: "shop.v1.Paid" } }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_events_that_when_transition_may_interrupt_may_settle(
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
                        actions { generate { event: "shop.v1.Paid" } }
                      }
                    }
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
                name: "CANCELLED"
                description: "The order is cancelled."
                final: true
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_after_transition_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    actions {
                      call {
                        description: "Release the stock."
                        inline { method: "release" }
                      }
                    }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_after_of_a_state_has_a_name(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `after` transition of state `PENDING` has no `name`"],
        )

    def test_the_name_of_an_after_is_in_screaming_snake_case(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "Expire"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `PENDING` has an `after` transition named 'Expire', "
                "but its name must be in screaming snake case, like "
                "`EXPIRE_SOON`",
            ],
        )

    def test_the_name_of_an_after_is_unique_in_its_state(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    to: "EXPIRED"
                  }
                }
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Still nobody paid."
                    duration { seconds: 1209600 }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `PENDING` has more than one `after` transition named "
                "'EXPIRE'",
            ],
        )

    def test_an_after_of_a_state_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "  "
                    duration { seconds: 604800 }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `after` transition of state `PENDING` has no `description`"],
        )

    def test_an_after_of_a_state_has_a_duration(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `after` transition of state `PENDING` has no `duration`"],
        )

    def test_the_duration_of_an_after_is_more_than_zero(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration {}
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `duration` of an `after` transition of state `PENDING` "
                "must be more than zero"
            ],
        )

    def test_a_to_of_an_after_is_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    to: "EXPIERD"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"EXPIERD\"` of an `after` transition of state "
                "`PENDING` is not the hierarchical state name of a state"
            ],
        )

    def test_a_call_in_an_after_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    actions { call { inline { method: "release" } } }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `after` transition of state `PENDING`: the `call` has "
                "no `description`"
            ],
        )

    def test_an_event_that_an_after_generates_has_an_on_transition(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    actions { generate { event: "shop.v1.Expired" } }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Expired`, "
                "which is not one of its `events`",
                "the state machine generates the event `shop.v1.Expired`, "
                "but has no `on` transition for it",
            ],
        )

    def test_a_call_of_an_after_is_given_no_event(self) -> None:
        # `release` is an action of an `on`, which is given the event,
        # and of an `after`, which is given no event.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Cancelled"
            initial: "PENDING"
            states {
              idle {
                name: "PENDING"
                description: "The order is not handled yet."
                transitions {
                  on {
                    event {
                      name: "shop.v1.Cancelled"
                      accept {
                        actions {
                          call {
                            description: "Release the stock."
                            inline { method: "release" }
                          }
                        }
                        to: "EXPIRED"
                      }
                    }
                  }
                }
                transitions {
                  after {
                    name: "EXPIRE"
                    description: "Nobody paid."
                    duration { seconds: 604800 }
                    actions {
                      call {
                        description: "Release the stock."
                        inline { method: "release" }
                      }
                    }
                    to: "EXPIRED"
                  }
                }
              }
            }
            states {
              idle { name: "EXPIRED" description: "The order has expired." }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `release` is a `call` of an `on` transition, "
                "which is given the event, and a `call` of an `entry`, an "
                "`exit`, or a `when` or an `after` transition, which is "
                "given no event",
            ],
        )


    def test_an_until_transition_has_no_problems(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  guard {
                    description: "The payment is in full."
                    inline { method: "is_in_full" }
                  }
                  to: "PAID"
                  actions {
                    call {
                      description: "Thank the customer."
                      inline { method: "thank" }
                    }
                  }
                }
                outcomes {
                  events: "shop.v1.Captured"
                  events: "shop.v1.Declined"
                  to: "FAILED"
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_until_of_a_state_has_a_description(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                method: "payment_settled"
                generates: "shop.v1.Captured"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
              }
            }
            transitions {
              until {
                description: "The payment fails."
                method: "payment_failed"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `until` transition of state `CHARGING` has no `description`"],
        )

    def test_an_until_of_a_state_has_a_method(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `until` transition of state `CHARGING` has no `method`"],
        )

    def test_the_method_of_an_until_is_in_snake_case(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "paymentSettled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `until` transition of state `CHARGING` has the method "
                "`paymentSettled`, which is not in snake case, as "
                "`is_paid_in_full` is",
            ],
        )

    def test_the_method_of_an_until_is_unique_in_its_state(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment is captured."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
              }
            }
            transitions {
              until {
                description: "The payment is declined."
                method: "payment_settled"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `CHARGING` has more than one `until` transition with "
                "the method `payment_settled`",
            ],
        )

    def test_an_until_of_a_state_has_generates(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
              }
            }
            transitions {
              until {
                description: "The payment is over."
                method: "payment_is_over"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `until` transition of state `CHARGING` has no `generates`"],
        )

    def test_an_outcome_of_an_until_has_events(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { to: "PAID" }
                outcomes {
                  events: "shop.v1.Captured"
                  events: "shop.v1.Declined"
                  to: "FAILED"
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of an `until` transition of state `CHARGING` has "
                "no `events`",
            ],
        )

    def test_an_event_of_an_outcome_is_one_the_until_generates(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of an `until` transition of state `CHARGING` has "
                "the event `shop.v1.Declined`, which is not one of the "
                "`generates` of the transition",
            ],
        )

    def test_each_event_of_an_until_has_an_outcome_without_a_guard(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  guard {
                    description: "The payment is in full."
                    inline { method: "is_in_full" }
                  }
                  to: "PAID"
                }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `until` transition of state `CHARGING` generates the "
                "event `shop.v1.Captured`, but has no outcome without a "
                "`guard` for it",
            ],
        )

    def test_nothing_comes_after_an_outcome_without_a_guard_for_an_event(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes {
                  events: "shop.v1.Captured"
                  events: "shop.v1.Declined"
                  to: "FAILED"
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of an `until` transition of state `CHARGING` has "
                "the event `shop.v1.Captured` and is never taken for it, "
                "because an outcome before it has the event and no `guard`",
            ],
        )

    def test_an_outcome_of_an_until_has_a_to(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" }
              }
            }
            transitions {
              until {
                description: "The payment fails."
                method: "payment_failed"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of an `until` transition of state `CHARGING` has "
                "no `to`",
            ],
        )

    def test_a_to_of_an_outcome_of_an_until_is_a_state(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PIAD" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"PIAD\"` of an outcome of an `until` transition of "
                "state `CHARGING` is not the hierarchical state name of a "
                "state",
            ],
        )

    def test_a_guard_of_an_outcome_of_an_until_has_a_description(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  guard { inline { method: "is_in_full" } }
                  to: "PAID"
                }
                outcomes {
                  events: "shop.v1.Captured"
                  events: "shop.v1.Declined"
                  to: "FAILED"
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an outcome of an `until` transition of state "
                "`CHARGING` has no `description`",
            ],
        )

    def test_a_call_of_an_outcome_of_an_until_has_a_description(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  to: "PAID"
                  actions { call { inline { method: "thank" } } }
                }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an outcome of an `until` transition of state `CHARGING`: "
                "the `call` has no `description`",
            ],
        )

    def test_an_event_that_an_until_generates_is_one_of_the_events(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Refunded"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Refunded" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Refunded`, "
                "which is not one of its `events`",
            ],
        )

    def test_an_event_that_an_until_generates_is_not_one_an_action_generates(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            entry { actions { generate { event: "shop.v1.Declined" } } }
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Declined`, "
                "but has no `on` transition for it",
                "the event `shop.v1.Declined` is one that an `until` "
                "transition generates and also one that an action generates",
            ],
        )

    def test_an_event_that_an_until_generates_has_no_on_transition(
        self,
    ) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              on { event { name: "shop.v1.Declined" accept { to: "FAILED" } } }
            }
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the event `shop.v1.Declined` is one that an `until` "
                "transition generates and also the event of an `on` "
                "transition",
            ],
        )

    def test_the_method_of_an_until_is_not_also_a_call(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  to: "PAID"
                  actions {
                    call {
                      description: "Settle the payment."
                      inline { method: "payment_settled" }
                    }
                  }
                }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the method `payment_settled` is both a `call` and an `until`"],
        )

    def test_the_method_of_an_until_is_not_also_an_event_method(self) -> None:
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            transitions {
              on {
                method { name: "payment_settled" accept { to: "PAID" } }
              }
            }
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes { events: "shop.v1.Captured" to: "PAID" }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition specifies a method named "
                "`payment_settled` which conflicts with an `until` with the "
                "same name",
            ],
        )

    def test_a_call_of_an_outcome_of_an_until_is_given_the_event(
        self,
    ) -> None:
        # `record` is an action of an outcome of an `until`, which is
        # given the event, and an `entry`, which is given no event.
        state_machine = make_state_machine_with_transitions_of_charging(
            """
            entry {
              actions {
                call {
                  description: "Record the event."
                  inline { method: "record" }
                }
              }
            }
            transitions {
              until {
                description: "The payment settles."
                method: "payment_settled"
                generates: "shop.v1.Captured"
                generates: "shop.v1.Declined"
                outcomes {
                  events: "shop.v1.Captured"
                  to: "PAID"
                  actions {
                    call {
                      description: "Record the event."
                      inline { method: "record" }
                    }
                  }
                }
                outcomes { events: "shop.v1.Declined" to: "FAILED" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `record` is a `call` of an `until` transition, "
                "which is given the event, and a `call` of an `entry`, an "
                "`exit`, or a `when` or an `after` transition, which is "
                "given no event",
            ],
        )

    def test_a_read_activity_has_no_problems(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                guard {
                  description: "The payment is in full."
                  inline { method: "is_in_full" }
                }
                to: "PAID"
                actions {
                  call {
                    description: "Thank the customer."
                    inline { method: "thank" }
                  }
                }
              }
              outcomes {
                events: "shop.v1.Captured"
                events: "shop.v1.Declined"
                to: "FAILED"
              }
              failed {
                to: "FAILED"
                actions {
                  call {
                    description: "Tell the customer."
                    inline { method: "tell" }
                  }
                }
              }
              transitions {
                on {
                  method {
                    name: "cancel"
                    accept { to: "FAILED" }
                  }
                }
              }
              retries: 3
              backoff { initial_backoff_seconds: 2 }
              per_attempt_timeout { seconds: 30 }
              skip_effect_validation_reason: "Each call is billed."
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_at_least_once_write_activity_has_no_problems(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
              at_least_once { retries: 0 }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_at_most_once_write_activity_has_no_problems(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
              at_most_once { interrupted { to: "FAILED" } }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_activity_is_a_read_or_a_write(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """

            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has an `activity` that is neither a `read` "
                "nor a `write`",
                "`initial: \"CHARGING\"` of the state machine is not one of "
                "its states",
            ],
        )

    def test_an_activity_has_a_name(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has a state without a `name`",
                "`initial: \"CHARGING\"` of the state machine is not one of "
                "its states",
            ],
        )

    def test_an_activity_has_a_description(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `CHARGING` has no `description`",
            ],
        )

    def test_an_activity_has_a_method(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has no `method`",
            ],
        )

    def test_the_method_of_an_activity_is_in_snake_case(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "chargeCard"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has the method "
                "`chargeCard`, which is not in snake case, as "
                "`is_paid_in_full` is",
            ],
        )

    def test_an_activity_has_generates(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has no `generates`",
            ],
        )

    def test_an_outcome_of_an_activity_has_events(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              outcomes { to: "FAILED" }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of the activity of state `CHARGING` has no "
                "`events`",
            ],
        )

    def test_an_event_of_an_outcome_is_one_the_activity_generates(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              outcomes { events: "shop.v1.Refunded" to: "FAILED" }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of the activity of state `CHARGING` has the event "
                "`shop.v1.Refunded`, which is not one of the `generates` of "
                "the activity",
            ],
        )

    def test_each_event_of_an_activity_has_an_outcome_without_a_guard(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                guard {
                  description: "The payment is in full."
                  inline { method: "is_in_full" }
                }
                to: "PAID"
              }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` generates the event "
                "`shop.v1.Captured`, but has no outcome without a `guard` for "
                "it",
            ],
        )

    def test_an_outcome_after_one_without_a_guard_is_never_taken(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              outcomes { events: "shop.v1.Captured" to: "FAILED" }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of the activity of state `CHARGING` has the event "
                "`shop.v1.Captured` and is never taken for it, because an "
                "outcome before it has the event and no `guard`",
            ],
        )

    def test_an_outcome_of_an_activity_has_a_to(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an outcome of the activity of state `CHARGING` has no `to`",
            ],
        )

    def test_a_to_of_an_outcome_of_an_activity_is_a_state(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "REFUNDED" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"REFUNDED\"` of an outcome of the activity of state "
                "`CHARGING` is not the hierarchical state name of a state",
            ],
        )

    def test_a_guard_of_an_outcome_of_an_activity_has_a_description(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                guard { inline { method: "is_in_full" } }
                to: "PAID"
              }
              outcomes {
                events: "shop.v1.Captured"
                events: "shop.v1.Declined"
                to: "FAILED"
              }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an outcome of the activity of state "
                "`CHARGING` has no `description`",
            ],
        )

    def test_a_call_of_an_outcome_of_an_activity_has_a_description(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                to: "PAID"
                actions { call { inline { method: "thank" } } }
              }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an outcome of the activity of state `CHARGING`: the "
                "`call` has no `description`",
            ],
        )

    def test_an_activity_has_a_failed(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has no `failed`",
            ],
        )

    def test_the_failed_of_an_activity_has_a_to(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed {}
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `failed` of the activity of state `CHARGING` has no `to`",
            ],
        )

    def test_a_to_of_the_failed_of_an_activity_is_a_state(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "REFUNDED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"REFUNDED\"` of the `failed` of the activity of state "
                "`CHARGING` is not the hierarchical state name of a state",
            ],
        )

    def test_a_call_of_the_failed_of_an_activity_has_a_description(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed {
                to: "FAILED"
                actions { call { inline { method: "tell" } } }
              }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in the `failed` of the activity of state `CHARGING`: the "
                "`call` has no `description`",
            ],
        )

    def test_a_read_activity_says_its_retries(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has no `retries`: write "
                "`retries: 0` for none",
            ],
        )

    def test_an_at_least_once_write_activity_says_its_retries(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
              at_least_once {}
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` has no `retries`: write "
                "`retries: 0` for none",
            ],
        )

    def test_a_skip_effect_validation_reason_is_not_empty(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              skip_effect_validation_reason: " "
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `skip_effect_validation_reason` of the activity of state "
                "`CHARGING` is empty",
            ],
        )

    def test_a_per_attempt_timeout_of_a_read_activity_is_more_than_zero(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              per_attempt_timeout {}
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `per_attempt_timeout` of the activity of state "
                "`CHARGING` must be more than zero",
            ],
        )

    def test_a_write_activity_has_a_per_attempt_timeout(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              at_least_once { retries: 0 }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` is a write activity and has "
                "no `per_attempt_timeout`",
            ],
        )

    def test_a_per_attempt_timeout_of_a_write_activity_is_more_than_zero(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout {}
              at_least_once { retries: 0 }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `per_attempt_timeout` of the activity of state "
                "`CHARGING` must be more than zero",
            ],
        )

    def test_a_write_activity_is_at_least_once_or_at_most_once(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` is a write activity and is "
                "neither `at_least_once` nor `at_most_once`",
            ],
        )

    def test_an_at_most_once_write_activity_has_an_interrupted(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
              at_most_once {}
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the activity of state `CHARGING` is at most once and has no "
                "`interrupted`",
            ],
        )

    def test_the_interrupted_of_an_activity_has_a_to(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            write {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              per_attempt_timeout { seconds: 30 }
              at_most_once { interrupted {} }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `interrupted` of the activity of state `CHARGING` has no "
                "`to`",
            ],
        )

    def test_a_transition_of_a_read_activity_is_checked(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              transitions {
                when {
                  condition { inline { method: "is_cancelled" } }
                  to: "FAILED"
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a `when` transition of state `CHARGING` has no `description`",
            ],
        )

    def test_an_event_of_an_activity_is_not_one_an_action_generates(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed {
                to: "FAILED"
                actions { generate { event: "shop.v1.Declined" } }
              }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine generates the event `shop.v1.Declined`, "
                "but has no `on` transition for it",
                "the event `shop.v1.Declined` is one that an activity "
                "generates and also one that an action generates",
            ],
        )

    def test_an_event_that_an_activity_generates_has_no_on_transition(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              transitions {
                on {
                  event {
                    name: "shop.v1.Declined"
                    accept { to: "FAILED" }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the event `shop.v1.Declined` is one that an activity "
                "generates and also the event of an `on` transition",
            ],
        )

    def test_the_method_of_an_activity_is_not_also_a_call(self) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                to: "PAID"
                actions {
                  call {
                    description: "Charge the card."
                    inline { method: "charge" }
                  }
                }
              }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `charge` is both a `call` and an `activity`",
            ],
        )

    def test_the_method_of_an_activity_is_not_also_an_event_method(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              transitions {
                on {
                  method {
                    name: "charge"
                    accept { to: "FAILED" }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition specifies a method named `charge` which "
                "conflicts with an `activity` with the same name",
            ],
        )

    def test_a_call_of_an_outcome_of_an_activity_is_given_the_event(
        self,
    ) -> None:
        # `record` is an action of an outcome of an activity, which is
        # given the event, and an `entry`, which is given no event.
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Declined"
              outcomes {
                events: "shop.v1.Captured"
                to: "PAID"
                actions {
                  call {
                    description: "Record the event."
                    inline { method: "record" }
                  }
                }
              }
              outcomes { events: "shop.v1.Declined" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
              entry {
                actions {
                  call {
                    description: "Record the event."
                    inline { method: "record" }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the method `record` is a `call` of an outcome of an "
                "activity, which is given the event, and a `call` of an "
                "`entry`, an `exit`, or a `when` or an `after` transition, "
                "which is given no event",
            ],
        )

    def test_an_event_that_an_activity_generates_is_one_of_the_events(
        self,
    ) -> None:
        state_machine = make_state_machine_with_activity_of_charging(
            """
            read {
              name: "CHARGING"
              description: "The card is being charged."
              method: "charge"
              generates: "shop.v1.Captured"
              generates: "shop.v1.Refunded"
              outcomes { events: "shop.v1.Captured" to: "PAID" }
              outcomes { events: "shop.v1.Refunded" to: "FAILED" }
              failed { to: "FAILED" }
              retries: 0
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Refunded`, "
                "which is not one of its `events`",
            ],
        )

    def test_a_read_activity_within_an_interruptible_has_no_problems(
        self,
    ) -> None:
        # Within an `interruptible` an `activity` is a read activity,
        # and `cancel` of `OPEN` interrupts it.
        state_machine = make_state_machine(
            """
            events: "shop.v1.Captured"
            initial: "OPEN"
            states {
              interruptible {
                name: "OPEN"
                description: "The order is open."
                initial: "CHARGING"
                states {
                  activity {
                    name: "CHARGING"
                    description: "The card is being charged."
                    method: "charge"
                    generates: "shop.v1.Captured"
                    outcomes { events: "shop.v1.Captured" to: "PAID" }
                    failed { to: "FAILED" }
                    retries: 0
                  }
                }
                transitions {
                  on {
                    method {
                      name: "cancel"
                      accept { to: "FAILED" }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "PAID"
                description: "The order is paid."
                final: true
              }
            }
            states {
              idle {
                name: "FAILED"
                description: "The payment failed."
                final: true
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_state_that_only_an_interrupted_leads_to_is_reachable(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Captured"
            initial: "CHARGING"
            states {
              activity {
                write {
                  name: "CHARGING"
                  description: "The card is being charged."
                  method: "charge"
                  generates: "shop.v1.Captured"
                  outcomes { events: "shop.v1.Captured" to: "PAID" }
                  failed { to: "FAILED" }
                  per_attempt_timeout { seconds: 30 }
                  at_most_once { interrupted { to: "UNKNOWN" } }
                }
              }
            }
            states {
              idle {
                name: "PAID"
                description: "The order is paid."
                final: true
              }
            }
            states {
              idle {
                name: "FAILED"
                description: "The payment failed."
                final: true
              }
            }
            states {
              idle {
                name: "UNKNOWN"
                description: "Nobody knows whether the card was charged."
                final: true
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])


if __name__ == "__main__":
    unittest.main()
