import unittest
from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.api import API, Methods, Type, Writer
from reboot.pydantic_api import api_of
from reboot.pydantic_state_machine import model_of_event, rename_events
from tests.reboot.state_machines import door_api, door_api_pb2
from tests.reboot.state_machines.door_api import Opened
from tests.reboot.state_machines.door_api_rbt import Door


class DoorTest(unittest.TestCase):
    """Tests the state machine that a state type of a Pydantic API is
    given, with the `Door` of `door_api.py`."""

    def test_event_that_is_named_as_model_is_imported_is_model(self) -> None:
        self.assertIs(
            Opened,
            model_of_event("tests.reboot.state_machines.door_api.Opened"),
        )

    def test_event_that_is_named_as_message_is_no_model(self) -> None:
        for event in [
            # A message.
            "google.protobuf.Empty",
            # What `door_api.py` has that is no model.
            "tests.reboot.state_machines.door_api.STATE_MACHINE",
            # What it does not have.
            "tests.reboot.state_machines.door_api.Knocked",
            "Opened",
        ]:
            self.assertIsNone(model_of_event(event))

    def test_state_type_of_api_has_state_machine_as_api_declares_it(
        self,
    ) -> None:
        (state_type,) = api_of(
            door_api.api,
            filename="tests/reboot/state_machines/door_api.py",
        ).state_types

        # Each event is still named as its model is.
        self.assertEqual(door_api.STATE_MACHINE, state_type.state_machine)

    def test_api_has_schema_of_model_of_each_event(self) -> None:
        api = api_of(
            door_api.api,
            filename="tests/reboot/state_machines/door_api.py",
        )

        # `Closed` and `Alarmed` are of no method.
        for event in api.state_types[0].state_machine.events:
            self.assertIn(event, api.schemas)

    def test_event_that_is_named_as_model_is_reexported_is_renamed(
        self,
    ) -> None:
        # `door_test.py` imports `Opened`, so it is also what
        # `tests.reboot.state_machines.door_test.Opened` is.
        state_machine = text_format.Parse(
            """
            events: "tests.reboot.state_machines.door_test.Opened"
            events: "google.protobuf.Empty"
            initial: "CLOSED"
            states {
              name: "CLOSED"
              transitions {
                on {
                  event: "tests.reboot.state_machines.door_test.Opened"
                }
              }
              transitions { on { event: "google.protobuf.Empty" } }
            }
            """,
            state_machine_pb2.StateMachine(),
        )

        (state_type,) = api_of(
            API(
                Door=Type(
                    state=door_api.DoorState,
                    state_machine=state_machine,
                    methods=Methods(
                        create=Writer(
                            request=None,
                            response=None,
                            factory=True,
                            mcp=None,
                        ),
                    ),
                ),
            ),
            filename="tests/reboot/state_machines/door_test.py",
        ).state_types

        # The model is named by the module that it is declared in, as
        # a `Reference` to it is, and what is no model is left as it
        # is.
        self.assertEqual(
            rename_events(
                state_machine,
                lambda event: {
                    "tests.reboot.state_machines.door_test.Opened":
                        "tests.reboot.state_machines.door_api.Opened",
                }.get(event, event),
            ),
            state_type.state_machine,
        )
        self.assertEqual(
            [
                "tests.reboot.state_machines.door_api.Opened",
                "google.protobuf.Empty",
            ],
            list(state_type.state_machine.events),
        )

    def test_message_is_generated_for_model_of_each_event(self) -> None:
        # `Opened` is also the request of `open`, and `Closed` and
        # `Alarmed` are of no method.
        self.assertEqual(
            ["by"],
            [field.name for field in door_api_pb2.Opened.DESCRIPTOR.fields],
        )
        self.assertEqual(
            ["by"],
            [field.name for field in door_api_pb2.Closed.DESCRIPTOR.fields],
        )
        self.assertEqual([], list(door_api_pb2.Alarmed.DESCRIPTOR.fields))

    def test_generated_servicer_has_state_machine_with_events_as_messages(
        self,
    ) -> None:
        # What `door_api.STATE_MACHINE` generates to: each event is the
        # message of its model, which is of the package of the API
        # file and has the name of the model.
        self.assertEqual(
            rename_events(
                door_api.STATE_MACHINE,
                lambda event: {
                    "tests.reboot.state_machines.door_api.Opened":
                        "tests.reboot.state_machines.Opened",
                    "tests.reboot.state_machines.door_api.Closed":
                        "tests.reboot.state_machines.Closed",
                    "tests.reboot.state_machines.door_api.Alarmed":
                        "tests.reboot.state_machines.Alarmed",
                }[event],
            ),
            Door.Servicer.__state_machine__,
        )
        self.assertEqual(
            [
                "tests.reboot.state_machines.Opened",
                "tests.reboot.state_machines.Closed",
                "tests.reboot.state_machines.Alarmed",
            ],
            list(Door.Servicer.__state_machine__.events),
        )
        self.assertEqual(
            "tests.reboot.state_machines.Closed",
            Door.Servicer.__state_machine__.states[1].entry[1].timer.enqueue.
            event,
        )

    def test_generated_servicer_has_methods_of_state_machine(self) -> None:
        for method in ["is_allowed", "is_locked", "count", "report", "watch"]:
            self.assertIn(method, Door.Servicer.__abstractmethods__)


if __name__ == "__main__":
    unittest.main()
