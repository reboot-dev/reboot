"""The rules that a `StateMachine` message can break on its own."""
import unittest
from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.state_machines.validation import check_state_machine


def make_state_machine(text: str) -> state_machine_pb2.StateMachine:
    """Returns the state machine written in `text`, in the protobuf text
    format."""
    return text_format.Parse(text, state_machine_pb2.StateMachine())


class ValidationTest(unittest.TestCase):

    def test_a_state_machine_without_states_has_no_problems(self) -> None:
        self.assertEqual(
            check_state_machine(state_machine_pb2.StateMachine()),
            [],
        )

    def test_states_that_each_have_an_initial_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            events: "shop.v1.Shipped"
            initial: "OPEN"
            states {
              name: "OPEN"
              initial: "PENDING"
              states {
                name: "PENDING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Paid"
                      accept { to: "OPEN/SHIPPING" }
                    }
                  }
                }
              }
              states { name: "SHIPPING" }
              transitions {
                on {
                  event { name: "shop.v1.Shipped" accept { to: "SHIPPED" } }
                }
              }
            }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_state_machine_with_states_has_an_initial(self) -> None:
        state_machine = make_state_machine(
            """
            states { name: "PENDING" }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the state machine has states but no `initial`"],
        )

    def test_a_state_with_states_has_an_initial(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              name: "OPEN"
              states { name: "PENDING" }
              states { name: "SHIPPING" }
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
            states { name: "PENDING" }
            states { name: "SHIPPED" }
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
              name: "OPEN"
              initial: "SHIPPED"
              states { name: "PENDING" }
            }
            states { name: "SHIPPED" }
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
            states { name: "PENDING" initial: "NEW" }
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
            states { name: "PENDING" }
            states {}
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
            states { name: "PENDING" }
            states { name: "PENDING" }
            states { name: "SHIPPED" }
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
              name: "OPEN"
              initial: "PENDING"
              states { name: "PENDING" }
              states { name: "PENDING" }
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
              name: "OPEN"
              initial: "WAITING"
              states { name: "WAITING" }
              transitions {
                on { event { name: "shop.v1.Closed" accept { to: "CLOSED" } } }
              }
            }
            states {
              name: "CLOSED"
              initial: "WAITING"
              states { name: "WAITING" }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
              }
            }
            states {
              name: "PENDING"
              transitions {
                on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
              }
            }
            states { name: "SHIPPED" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_transition_of_a_state_machine_is_an_on_or_a_when(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            transitions {}
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a transition of the state machine is neither an `on` nor a "
                "`when`"
            ],
        )

    def test_a_transition_of_a_state_is_an_on_or_a_when(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
              }
              transitions {}
            }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "a transition of state `PENDING` is neither an `on` nor a "
                "`when`"
            ],
        )

    def test_an_on_of_a_state_machine_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            transitions { on { event { accept { to: "CANCELLED" } } } }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `on` transition of the state machine has no `event`"],
        )

    def test_an_on_of_a_state_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions { on { event { accept { to: "SHIPPED" } } } }
            }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["an `on` transition of state `PENDING` has no `event`"],
        )

    def test_a_when_of_a_state_machine_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            transitions {
              when {
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["a `when` transition of the state machine has no `description`"],
        )

    def test_a_when_of_a_state_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                when {
                  description: "  "
                  condition { inline { method: "is_paid" } }
                  to: "SHIPPED"
                }
              }
            }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["a `when` transition of state `PENDING` has no `description`"],
        )

    def test_a_when_of_a_state_machine_has_a_condition(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            transitions { when { description: "Cancelled" to: "CANCELLED" } }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["a `when` transition of the state machine has no `condition`"],
        )

    def test_a_when_of_a_state_has_a_condition(self) -> None:
        # A `condition` that does not say how it is evaluated is no
        # condition.
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                when { description: "Paid" condition {} to: "SHIPPED" }
              }
            }
            states { name: "SHIPPED" }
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
              name: "PENDING"
              transitions {
                when {
                  description: "Paid"
                  condition { inline {} }
                  to: "SHIPPED"
                }
              }
            }
            states { name: "SHIPPED" }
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
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid in full"
                    inline { method: "paid_in_full" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept { to: "SHIPPED" }
                  }
                }
              }
            }
            states { name: "SHIPPED" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_the_guard_of_an_on_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on {
                  guard { inline { method: "paid_in_full" } }
                  event {
                    name: "shop.v1.Paid"
                    accept { to: "SHIPPED" }
                  }
                }
              }
            }
            states { name: "SHIPPED" }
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
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid in full"
                    inline {}
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept { to: "SHIPPED" }
                  }
                }
              }
            }
            states { name: "SHIPPED" }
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
            transitions {
              on {
                guard {}
                event { name: "shop.v1.Cancelled" accept { to: "CANCELLED" } }
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `guard` of an `on` transition of the state machine has no "
                "`description`",
                "the `guard` of an `on` transition of the state machine has no "
                "`method`",
            ],
        )

    def test_entries_that_say_what_they_do_have_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Opened"
            initial: "PENDING"
            transitions { on { event { name: "shop.v1.Opened" accept {} } } }
            entry {
              actions {
                call { description: "Open" inline { method: "open" } }
              }
            }
            states {
              name: "PENDING"
              entry { actions { generate { event: "shop.v1.Opened" } } }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_each_action_of_an_entry_and_of_an_exit_is_checked(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              entry {
                actions {
                  call { description: "Open" inline { method: "open" } }
                }
                actions { call { description: "Count" inline {} } }
              }
              exit {
                actions {
                  call { description: "Close" inline { method: "close" } }
                }
                actions { generate {} }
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

    def test_an_entry_of_a_state_machine_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            entry { actions {} }
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of the `entry` of the state machine is neither a "
                "`call` nor a `generate`"
            ],
        )

    def test_an_entry_of_a_state_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              entry { actions {} }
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
            transitions { on { event { name: "shop.v1.Left" accept {} } } }
            exit {
              actions {
                call { description: "Close" inline { method: "close" } }
              }
            }
            states {
              name: "PENDING"
              exit { actions { generate { event: "shop.v1.Left" } } }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_exit_of_a_state_machine_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            exit { actions {} }
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of the `exit` of the state machine is neither a "
                "`call` nor a `generate`"
            ],
        )

    def test_an_exit_of_a_state_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              exit { actions {} }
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
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
                actions { generate { event: "shop.v1.Refunded" } }
              }
            }
            states {
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      to: "CANCELLED"
                      actions {
                        call {
                          description: "Record the payment"
                          inline { method: "record_payment" }
                        }
                      }
                    }
                  }
                }
              }
            }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_action_of_an_on_says_what_it_does(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept { to: "SHIPPED" actions {} }
                  }
                }
              }
            }
            states { name: "SHIPPED" }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
                actions {}
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an action of a `when` transition of the state machine is "
                "neither a `call` nor a `generate`"
            ],
        )

    def test_a_call_in_an_entry_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              entry { actions { call { inline { method: "open" } } } }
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
            exit {
              actions { call { description: " " inline { method: "close" } } }
            }
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in an `exit` of the state machine: the `call` has no "
                "`description`"
            ],
        )

    def test_a_call_in_an_on_has_a_description(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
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
            states { name: "SHIPPED" }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
                actions { call { inline { method: "refund" } } }
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in a `when` transition of the state machine: the `call` has "
                "no `description`"
            ],
        )

    def test_a_call_has_a_method(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              entry { actions { call { description: "Open" inline {} } } }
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
            exit { actions { call { description: "Close" } } }
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["in an `exit` of the state machine: the `call` has no `method`"],
        )

    def test_a_generate_in_an_entry_has_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              entry { actions { generate {} } }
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
              name: "PENDING"
              exit { actions { generate {} } }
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
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept { to: "SHIPPED" actions { generate {} } }
                  }
                }
              }
            }
            states { name: "SHIPPED" }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
                actions { generate {} }
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "in a `when` transition of the state machine: the `generate` "
                "has no `event`"
            ],
        )

    def test_a_final_state_that_only_acts_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "SHIPPED"
            states {
              name: "SHIPPED"
              final: true
              entry {
                actions {
                  call { description: "Thank" inline { method: "thank" } }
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
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            states {
              name: "CANCELLED"
              final: true
              entry { actions { generate { event: "shop.v1.Refunded" } } }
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
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            states {
              name: "CANCELLED"
              final: true
              entry {
                actions {
                  call {
                    description: "Refund"
                    inline { method: "refund" generates: "shop.v1.Refunded" }
                  }
                }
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
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            states {
              name: "CANCELLED"
              final: true
              entry {
                actions { generate { event: "shop.v1.Refunded" } }
                actions {
                  call {
                    description: "Refund"
                    inline { method: "refund" generates: "shop.v1.Refunded" }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot generate an event"],
        )

    def test_the_state_machine_has_no_exit_that_generates(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            exit { actions { generate { event: "shop.v1.Refunded" } } }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine cannot generate an event in an `exit`: it "
                "is in a final state by then, so no transition fires for "
                "the event"
            ],
        )

    def test_the_state_machine_has_no_exit_with_call_that_may_generate(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Refunded"
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Refunded" accept {} } } }
            exit {
              actions {
                call {
                  description: "Refund"
                  inline { method: "refund" generates: "shop.v1.Refunded" }
                }
              }
            }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine cannot generate an event in an `exit`: it "
                "is in a final state by then, so no transition fires for "
                "the event"
            ],
        )

    def test_a_final_state_has_no_exit(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "CANCELLED"
            states {
              name: "CANCELLED"
              final: true
              exit {
                actions {
                  call {
                    description: "Release stock"
                    inline { method: "release_stock" }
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
            initial: "CANCELLED"
            transitions { on { event { name: "shop.v1.Left" accept {} } } }
            states {
              name: "CANCELLED"
              final: true
              exit {
                actions {
                  call {
                    description: "Release stock"
                    inline { method: "release_stock" }
                  }
                }
                actions { generate { event: "shop.v1.Left" } }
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
            states { name: "PENDING" }
            states {
              name: "CANCELLED"
              final: true
              transitions {
                on {
                  event { name: "shop.v1.Reopened" accept { to: "PENDING" } }
                }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CANCELLED` is final and cannot have transitions"],
        )

    def test_a_final_state_has_no_states(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "OPEN"
            states {
              name: "OPEN"
              initial: "CLOSED"
              states {
                name: "CLOSED"
                final: true
                initial: "GONE"
                states { name: "GONE" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `OPEN/CLOSED` is final and cannot have states"],
        )

    def test_an_event_of_an_on_is_one_of_the_events(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Shipped"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
              }
            }
            states { name: "SHIPPED" }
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
            transitions { on { event { name: "shop.v1.Left" accept {} } } }
            states {
              name: "PENDING"
              exit { actions { generate { event: "shop.v1.Left" } } }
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
            transitions {
              on { event { name: "shop.v1.PaidInFull" accept {} } }
            }
            states {
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      actions {
                        call {
                          description: "Record the payment"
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
            transitions {
              on {
                event { name: "shop.v1.Cancelled" accept { to: "CANCELLED" } }
              }
            }
            states {
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Cancelled"
                    accept { to: "CANCELLED" }
                  }
                }
              }
            }
            states { name: "CANCELLED" }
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
              name: "FOO"
              initial: "CREATING"
              states { name: "CREATING" }
              states {
                name: "WAITING"
                states { name: "PATIENTLY" }
              }
            }
            states {
              name: "BAR"
              initial: "WAITING"
              states { name: "WAITING" }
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
            states { name: "FOO/WAITING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has a state named 'FOO/WAITING', but a "
                "state's name cannot contain `/`"
            ],
        )

    def test_the_name_of_a_substate_has_no_separator(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "FOO"
            states {
              name: "FOO"
              initial: "NOT/YET"
              states { name: "NOT/YET" }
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
            states { name: "PENDING" }
            states {}
            states {}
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
              name: "FOO"
              initial: "CREATING"
              states {
                name: "CREATING"
                transitions {
                  on {
                    event {
                      name: "shop.v1.Created"
                      accept { to: "FOO/WAITING" }
                    }
                  }
                }
              }
              states {
                name: "WAITING"
                transitions {
                  on {
                    event { name: "shop.v1.Finished" accept { to: "BAR" } }
                  }
                }
              }
            }
            states { name: "BAR" }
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
              name: "FOO"
              initial: "CREATING"
              states {
                name: "CREATING"
                transitions {
                  on {
                    event { name: "shop.v1.Created" accept { to: "WAITING" } }
                  }
                }
              }
              states { name: "WAITING" }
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
              name: "PENDING"
              transitions {
                on { event { name: "shop.v1.Paid" accept { to: "SHIPING" } } }
              }
            }
            states { name: "SHIPPING" }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELED"
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "`to: \"CANCELED\"` of a `when` transition of the "
                "state machine is not the hierarchical state name of a state"
            ],
        )

    def test_a_transition_without_a_to_has_no_problems(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions { on { event { name: "shop.v1.Paid" accept {} } } }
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
              name: "PENDING"
              exit { actions { generate { event: "shop.v1.Left" } } }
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
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      actions {
                        call {
                          description: "Record the payment"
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
              name: "PENDING"
              exit { actions { generate { event: "shop.v1.TimedOut" } } }
              transitions {
                on {
                  event { name: "shop.v1.Closed" accept { to: "CLOSING" } }
                }
              }
            }
            states {
              name: "CLOSING"
              initial: "EXPIRING"
              states {
                name: "EXPIRING"
                transitions {
                  on { event { name: "shop.v1.TimedOut" accept {} } }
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
              name: "PENDING"
              exit { actions { generate { event: "shop.v1.Left" } } }
            }
            states {
              name: "SHIPPING"
              exit { actions { generate { event: "shop.v1.Left" } } }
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

    def test_a_method_is_not_both_a_guard_and_a_call(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid"
                    inline { method: "pay" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      actions {
                        call {
                          description: "Record the payment"
                          inline { method: "pay" }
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
              name: "PENDING"
              exit {
                actions {
                  call { description: "Close" inline { method: "close" } }
                }
              }
              transitions {
                on {
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      actions {
                        call {
                          description: "Record the payment"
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
                  description: "Cancelled"
                  condition { inline { method: "is_cancelled" } }
                  actions {
                    call { description: "Close" inline { method: "close" } }
                  }
                  to: "PAID"
                }
              }
            }
            states {
              name: "PAID"
              entry {
                actions {
                  call { description: "Record" inline { method: "record" } }
                }
                actions {
                  call { description: "Close" inline { method: "close" } }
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
                "`exit` or a `when` transition, which is given no event",
            ],
        )

    def test_an_on_that_an_event_method_triggers_has_no_problem(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid in full"
                    inline { method: "is_paid_in_full" }
                  }
                  method {
                    name: "pay"
                    accept {
                      to: "PAID"
                      actions {
                        call {
                          description: "Record"
                          inline { method: "record" }
                        }
                      }
                    }
                  }
                }
              }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_event_method_has_a_name_and_an_accept(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions { on { method { accept {} } } }
              transitions { on { method { name: "refund" } } }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `method` of an `on` transition of state `PENDING` has "
                "no `name`",
                "the `method` of an `on` transition of state `PENDING` has "
                "no `accept`",
            ],
        )

    def test_an_event_that_triggers_an_on_has_an_accept(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions { on { event { name: "shop.v1.Paid" } } }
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
              name: "PENDING"
              transitions { on { method { name: "Pay" accept {} } } }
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
              name: "PENDING"
              transitions {
                on { method { name: "pay" accept { to: "PAYED" } } }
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
              name: "PENDING"
              transitions {
                on { method { name: "pay" accept { to: "PAID" } } }
              }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_action_of_an_accept_may_generate_an_event(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Paid"
            initial: "PENDING"
            states {
              name: "PENDING"
              transitions {
                on {
                  method {
                    name: "pay"
                    accept { actions { generate { event: "shop.v1.Paid" } } }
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
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid"
                    inline { method: "pay" }
                  }
                  method { name: "pay" accept {} }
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
              name: "PENDING"
              entry {
                actions {
                  call { description: "Check" inline { method: "check" } }
                }
              }
              exit {
                actions {
                  call { description: "Check" inline { method: "check" } }
                }
              }
              transitions {
                on {
                  guard {
                    description: "The order is in order"
                    inline { method: "check" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept {}
                  }
                }
              }
              transitions {
                when {
                  description: "Checked"
                  condition { inline { method: "check" } }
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
              name: "PENDING"
              entry {
                actions {
                  call { description: "Notify" inline { method: "notify" } }
                }
              }
              exit {
                actions {
                  call { description: "Notify" inline { method: "notify" } }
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
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The shop is open"
                    inline { method: "is_open" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept {}
                  }
                }
              }
              transitions {
                on {
                  guard {
                    description: "The shop is open"
                    inline { method: "is_open" }
                  }
                  event {
                    name: "shop.v1.Refunded"
                    accept {}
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
              name: "PENDING"
              transitions {
                on { event { name: "shop.v1.Paid" accept { to: "SHIPPED" } } }
              }
            }
            states {
              name: "PACKING"
              transitions {
                on {
                  event { name: "shop.v1.Packed" accept { to: "SHIPPED" } }
                }
              }
            }
            states { name: "SHIPPED" final: true }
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
              name: "OPEN"
              initial: "PAYING"
              states {
                name: "PAYING"
                initial: "WAITING"
                states { name: "WAITING" }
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
              name: "PENDING"
              transitions {
                on {
                  event {
                    name: "shop.v1.Cancelled"
                    accept { to: "CLOSED/REFUNDING" }
                  }
                }
              }
            }
            states {
              name: "CLOSED"
              initial: "ARCHIVING"
              states { name: "ARCHIVING" }
              states { name: "REFUNDING" }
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
            states { name: "PENDING" }
            states {
              name: "PACKING"
              transitions {
                on {
                  event { name: "shop.v1.Packed" accept { to: "SHIPPED" } }
                }
              }
            }
            states { name: "SHIPPED" }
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
            states { name: "PENDING" }
            states {
              name: "CLOSED"
              initial: "ARCHIVING"
              states { name: "ARCHIVING" }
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

    def test_a_transition_of_the_state_machine_leads_to_a_state(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "PENDING"
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
              }
            }
            states { name: "PENDING" }
            states { name: "CANCELLED" final: true }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_a_final_state_inherits_no_transition_of_the_state_machine(
        self,
    ) -> None:
        # The state machine is only ever in `DONE`, which is final, so
        # its `when` transition never fires.
        state_machine = make_state_machine(
            """
            initial: "DONE"
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
                to: "CANCELLED"
              }
            }
            states { name: "DONE" final: true }
            states { name: "CANCELLED" final: true }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "state `CANCELLED` is unreachable: no `initial` and no "
                "transition that can fire leads to it",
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
              name: "CLOSED"
              initial: "ARCHIVED"
              states { name: "ARCHIVED" final: true }
              transitions {
                on { event { name: "shop.v1.Reopened" accept { to: "OPEN" } } }
              }
            }
            states { name: "OPEN" }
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
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid in full"
                    inline { method: "IsPaidInFull" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept {}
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "isCancelled" } }
              }
            }
            states { name: "PENDING" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `condition` of a `when` transition of the state machine "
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
              name: "PENDING"
              entry {
                actions {
                  call { description: "Open" inline { method: "2nd_open" } }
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
              name: "PENDING"
              entry {
                actions {
                  call { description: "Pass" inline { method: "pass" } }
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
            transitions {
              when {
                description: "Cancelled"
                condition { inline { method: "is_cancelled" } }
              }
            }
            states {
              name: "PENDING"
              transitions {
                on {
                  guard {
                    description: "The order has been paid in full"
                    inline { method: "is_paid_in_full" }
                  }
                  event {
                    name: "shop.v1.Paid"
                    accept {
                      actions {
                        call {
                          description: "Record the payment"
                          inline { method: "record_payment" }
                        }
                      }
                    }
                  }
                }
              }
            }
            """,
        )
        self.assertEqual(check_state_machine(state_machine), [])

    def test_an_activity_state_left_by_its_events_has_no_problems(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            events: "shop.v1.Declined"
            initial: "CHARGING"
            events: "shop.v1.Noted"
            states {
              name: "CHARGING"
              activity {
                description: "Charge the card"
                inline {
                  method: "charge"
                  generates: "shop.v1.Charged"
                  generates: "shop.v1.Declined"
                }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
              transitions {
                on {
                  event { name: "shop.v1.Declined" accept { to: "FAILED" } }
                }
              }
              transitions { on { event { name: "shop.v1.Noted" accept {} } } }
            }
            states { name: "PAID" }
            states { name: "FAILED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [],
        )

    def test_an_activity_says_what_it_does_has_a_method_and_generates(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            initial: "CHARGING"
            states {
              name: "CHARGING"
              activity { inline {} }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `activity` of state `CHARGING` has no `description`",
                "the `activity` of state `CHARGING` has no `method`",
                "the `activity` of state `CHARGING` generates no event",
            ],
        )

    def test_a_final_state_has_no_activity(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            initial: "CHARGING"
            transitions { on { event { name: "shop.v1.Charged" accept {} } } }
            states {
              name: "CHARGING"
              final: true
              activity {
                description: "Charge the card"
                inline { method: "charge" generates: "shop.v1.Charged" }
              }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CHARGING` is final and cannot have an `activity`"],
        )

    def test_an_activity_state_has_no_states(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            initial: "CHARGING"
            states {
              name: "CHARGING"
              initial: "WAITING"
              activity {
                description: "Charge the card"
                inline { method: "charge" generates: "shop.v1.Charged" }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
              states { name: "WAITING" }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["state `CHARGING` has an `activity` and cannot have states"],
        )

    def test_only_an_event_of_its_activity_leaves_an_activity_state(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            events: "shop.v1.Declined"
            initial: "CHARGING"
            events: "shop.v1.Cancelled"
            states {
              name: "CHARGING"
              activity {
                description: "Charge the card"
                inline {
                  method: "charge"
                  generates: "shop.v1.Charged"
                  generates: "shop.v1.Declined"
                }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
              transitions {
                on {
                  event { name: "shop.v1.Declined" accept { to: "FAILED" } }
                }
              }
              transitions {
                on {
                  event { name: "shop.v1.Cancelled" accept { to: "FAILED" } }
                }
              }
              transitions {
                on { method { name: "cancel" accept { to: "FAILED" } } }
              }
              transitions {
                when {
                  description: "The order is void"
                  condition { inline { method: "is_void" } }
                  to: "FAILED"
                }
              }
            }
            states { name: "PAID" }
            states { name: "FAILED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition for the event `shop.v1.Cancelled` leaves "
                "state `CHARGING`, which has an `activity`: only an `on` "
                "transition for an event that the `activity` generates can "
                "leave it",
                "an `on` transition for the method `cancel` leaves state "
                "`CHARGING`, which has an `activity`: only an `on` transition "
                "for an event that the `activity` generates can leave it",
                "a `when` transition leaves state `CHARGING`, which has an "
                "`activity`: only an `on` transition for an event that the "
                "`activity` generates can leave it",
            ],
        )

    def test_an_inherited_transition_does_not_leave_an_activity_state(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            events: "shop.v1.Declined"
            events: "shop.v1.Cancelled"
            initial: "OPEN"
            states {
              name: "OPEN"
              initial: "CHARGING"
              transitions {
                on {
                  event { name: "shop.v1.Cancelled" accept { to: "FAILED" } }
                }
              }
              states {
                name: "CHARGING"
                activity {
                  description: "Charge the card"
                  inline {
                    method: "charge"
                    generates: "shop.v1.Charged"
                    generates: "shop.v1.Declined"
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Charged" accept { to: "PAID" } }
                  }
                }
                transitions {
                  on {
                    event { name: "shop.v1.Declined" accept { to: "FAILED" } }
                  }
                }
              }
            }
            states { name: "PAID" }
            states { name: "FAILED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "an `on` transition for the event `shop.v1.Cancelled` leaves "
                "state `OPEN/CHARGING`, which has an `activity`: only an "
                "`on` transition for an event that the `activity` generates "
                "can leave it",
            ],
        )

    def test_an_activity_state_has_an_on_for_each_event_of_its_activity(
        self,
    ) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            events: "shop.v1.Declined"
            initial: "CHARGING"
            states {
              name: "CHARGING"
              activity {
                description: "Charge the card"
                inline {
                  method: "charge"
                  generates: "shop.v1.Charged"
                  generates: "shop.v1.Declined"
                }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the `activity` of state `CHARGING` generates the event "
                "`shop.v1.Declined`, but state `CHARGING` has no `on` "
                "transition for it",
            ],
        )

    def test_nothing_else_generates_an_event_of_an_activity(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            events: "shop.v1.Declined"
            initial: "CHARGING"
            states {
              name: "CHARGING"
              activity {
                description: "Charge the card"
                inline {
                  method: "charge"
                  generates: "shop.v1.Charged"
                  generates: "shop.v1.Declined"
                }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
              transitions {
                on {
                  event { name: "shop.v1.Declined" accept { to: "FAILED" } }
                }
              }
            }
            states {
              name: "PAID"
              entry { actions { generate { event: "shop.v1.Declined" } } }
            }
            states { name: "FAILED" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the event `shop.v1.Declined` is generated by the `activity` "
                "of state `CHARGING` and cannot also be generated by a "
                "`call` or a `generate`",
            ],
        )

    def test_an_event_of_an_activity_is_one_of_the_events(self) -> None:
        state_machine = make_state_machine(
            """
            initial: "CHARGING"
            states {
              name: "CHARGING"
              activity {
                description: "Charge the card"
                inline { method: "charge" generates: "shop.v1.Charged" }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine mentions the event `shop.v1.Charged`, "
                "which is not one of its `events`",
            ],
        )

    def test_a_method_is_not_both_an_activity_and_a_call(self) -> None:
        state_machine = make_state_machine(
            """
            events: "shop.v1.Charged"
            initial: "CHARGING"
            states {
              name: "CHARGING"
              entry {
                actions {
                  call { description: "Charge" inline { method: "charge" } }
                }
              }
              activity {
                description: "Charge the card"
                inline { method: "charge" generates: "shop.v1.Charged" }
              }
              transitions {
                on { event { name: "shop.v1.Charged" accept { to: "PAID" } } }
              }
            }
            states { name: "PAID" }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            ["the method `charge` is both a `call` and an `activity`"],
        )

    def test_every_problem_is_returned(self) -> None:
        state_machine = make_state_machine(
            """
            states {
              name: "OPEN"
              states { name: "PENDING" }
            }
            """,
        )
        self.assertEqual(
            check_state_machine(state_machine),
            [
                "the state machine has states but no `initial`",
                "state `OPEN` has states but no `initial`",
            ],
        )


if __name__ == "__main__":
    unittest.main()
