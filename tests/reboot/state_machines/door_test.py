import inspect
import unittest
from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.contexts import WriterContext
from reboot.api import API, Methods, Model, Type, Writer
from reboot.pydantic_api import api_of
from reboot.pydantic_state_machine import model_of_event, rename_events
from tests.reboot.state_machines import door_api, door_api_pb2
from tests.reboot.state_machines.door_api import (
    Alarmed,
    Closed,
    DoorState,
    Opened,
)
from tests.reboot.state_machines.door_api_rbt import Door
from typing import Optional


class DoorServicer(Door.Servicer):
    """A door that anyone but "nobody" is allowed to open. It keeps
    the name of each guard and call of the state machine that is given
    an event, with the event."""

    def __init__(self) -> None:
        super().__init__()
        self.called: list[tuple[str, Model]] = []

    async def create(self, context: WriterContext, state: DoorState) -> None:
        pass

    async def open(self, context: WriterContext, request: Opened) -> None:
        pass

    def is_allowed(self, state: DoorState, event: Opened) -> bool:
        self.called.append(("is_allowed", event))
        return event.by != "nobody"

    def is_locked(self, state: DoorState) -> bool:
        return state.locked

    def count(self, state: DoorState, event: Opened) -> Optional[Alarmed]:
        self.called.append(("count", event))
        state.times_opened += 1
        return Alarmed()

    def sound(self, state: DoorState, event: Alarmed) -> None:
        self.called.append(("sound", event))

    def report(self, state: DoorState) -> None:
        pass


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
                  event {
                    name: "tests.reboot.state_machines.door_test.Opened"
                  }
                }
              }
              transitions { on { event { name: "google.protobuf.Empty" } } }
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

    def test_generated_servicer_has_methods_of_state_machine(self) -> None:
        for method in ["is_allowed", "is_locked", "count", "sound", "report"]:
            self.assertIn(method, Door.Servicer.__abstractmethods__)

    def test_generated_servicer_has_model_of_each_event(self) -> None:
        self.assertIs(Opened, Door.Opened)
        self.assertIs(Closed, Door.Closed)
        self.assertIs(Alarmed, Door.Alarmed)

    def test_generated_servicer_has_model_of_each_event_by_message(
        self,
    ) -> None:
        self.assertEqual(
            {
                door_api_pb2.Opened: Opened,
                door_api_pb2.Closed: Closed,
                door_api_pb2.Alarmed: Alarmed,
            },
            Door.Servicer.__state_machine_event_models__,
        )

    def test_guard_takes_event_as_model(self) -> None:
        parameters = inspect.signature(Door.Servicer.is_allowed).parameters

        self.assertEqual("Door.Opened", parameters["event"].annotation)

    def test_call_takes_and_returns_event_as_model(self) -> None:
        signature = inspect.signature(Door.Servicer.count)

        self.assertEqual(
            "Door.Opened",
            signature.parameters["event"].annotation,
        )
        self.assertEqual(
            "IMPORT_typing.Optional[Door.Alarmed]",
            signature.return_annotation,
        )

    def test_guard_and_call_are_given_event_as_model(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)

        # Starts the state machine, which is `CLOSED` then.
        state_machine._run(servicer=servicer, state=state)

        accepted = state_machine._run(
            servicer=servicer,
            state=state,
            event=door_api_pb2.Opened(by="ada"),
        )

        self.assertTrue(accepted)
        # Each is given the `Opened` as its model. The `Alarmed` that
        # `count` returned as a model is handled, and `sound` is given
        # it as a model.
        self.assertEqual(
            [
                ("is_allowed", Opened(by="ada")),
                ("count", Opened(by="ada")),
                ("sound", Alarmed()),
            ],
            servicer.called,
        )
        self.assertEqual(1, state.times_opened)
        self.assertEqual("OPEN/QUIET", state_machine.status().active)

    def test_event_whose_guard_does_not_hold_is_not_accepted(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        state_machine._run(servicer=servicer, state=state)

        accepted = state_machine._run(
            servicer=servicer,
            state=state,
            event=door_api_pb2.Opened(by="nobody"),
        )

        self.assertFalse(accepted)
        self.assertEqual(
            [("is_allowed", Opened(by="nobody"))],
            servicer.called,
        )
        self.assertEqual("CLOSED", state_machine.status().active)


if __name__ == "__main__":
    unittest.main()
