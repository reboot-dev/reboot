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
    OpenRequest,
)
from tests.reboot.state_machines.door_api_rbt import Door
from typing import Optional


class DoorServicer(Door.Servicer):
    """A door that anyone but "nobody" is allowed to open. It keeps
    the name of each guard and call of the state machine that is given
    an event or a request, with what it is given.

    It has `open`, which is an event method of the state machine, and
    does not implement it."""

    def __init__(self) -> None:
        super().__init__()
        self.called: list[tuple[str, Model]] = []

    async def create(self, context: WriterContext, state: DoorState) -> None:
        pass

    def is_allowed(self, state: DoorState, request: OpenRequest) -> bool:
        self.called.append(("is_allowed", request))
        return request.by != "nobody"

    def is_locked(self, state: DoorState) -> bool:
        return state.locked

    def count(
        self,
        state: DoorState,
        request: OpenRequest,
    ) -> Optional[Alarmed]:
        self.called.append(("count", request))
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
            Closed,
            model_of_event("tests.reboot.state_machines.door_api.Closed"),
        )

    def test_event_that_is_named_as_message_is_no_model(self) -> None:
        for event in [
            # A message.
            "google.protobuf.Empty",
            # What `door_api.py` has that is no model.
            "tests.reboot.state_machines.door_api.STATE_MACHINE",
            # What it does not have.
            "tests.reboot.state_machines.door_api.Knocked",
            "Closed",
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
        # `door_test.py` imports `Closed`, so it is also what
        # `tests.reboot.state_machines.door_test.Closed` is.
        state_machine = text_format.Parse(
            """
            events: "tests.reboot.state_machines.door_test.Closed"
            events: "google.protobuf.Empty"
            initial: "CLOSED"
            states {
              name: "CLOSED"
              transitions {
                on {
                  event {
                    name: "tests.reboot.state_machines.door_test.Closed"
                    accept {}
                  }
                }
              }
              transitions {
                on { event { name: "google.protobuf.Empty" accept {} } }
              }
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
                    "tests.reboot.state_machines.door_test.Closed":
                        "tests.reboot.state_machines.door_api.Closed",
                }.get(event, event),
            ),
            state_type.state_machine,
        )
        self.assertEqual(
            [
                "tests.reboot.state_machines.door_api.Closed",
                "google.protobuf.Empty",
            ],
            list(state_type.state_machine.events),
        )

    def test_message_is_generated_for_model_of_each_event(self) -> None:
        # `Closed` and `Alarmed` are of no method.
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
                "tests.reboot.state_machines.Closed",
                "tests.reboot.state_machines.Alarmed",
            ],
            list(Door.Servicer.__state_machine__.events),
        )

    def test_generated_servicer_has_methods_of_state_machine(self) -> None:
        for method in ["is_allowed", "is_locked", "count", "sound", "report"]:
            self.assertIn(method, Door.Servicer.__abstractmethods__)

    def test_generated_servicer_has_model_of_each_event(self) -> None:
        self.assertIs(Closed, Door.Closed)
        self.assertIs(Alarmed, Door.Alarmed)

    def test_generated_servicer_has_each_model_by_message(self) -> None:
        # The model of each event, and of the request of `open`, which
        # is an event method.
        self.assertEqual(
            {
                door_api_pb2.Closed: Closed,
                door_api_pb2.Alarmed: Alarmed,
                door_api_pb2.DoorOpenRequest: OpenRequest,
            },
            Door.Servicer.__state_machine_models__,
        )

    def test_guard_takes_request_as_model(self) -> None:
        parameters = inspect.signature(Door.Servicer.is_allowed).parameters

        self.assertEqual(
            "Door.OpenRequest",
            parameters["event_or_request"].annotation,
        )

    def test_call_takes_request_and_returns_event_as_models(self) -> None:
        signature = inspect.signature(Door.Servicer.count)

        self.assertEqual(
            "Door.OpenRequest",
            signature.parameters["event_or_request"].annotation,
        )
        self.assertEqual(
            "IMPORT_typing.Optional[Door.Alarmed]",
            signature.return_annotation,
        )

    def test_guard_and_call_are_given_request_as_model(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)

        # Starts the state machine, which is `CLOSED` then.
        state_machine._run(servicer=servicer, state=state)

        accepted = state_machine._run(
            servicer=servicer,
            state=state,
            method="open",
            event_or_request=door_api_pb2.DoorOpenRequest(by="ada"),
        )

        self.assertTrue(accepted)
        # Each is given the request as its model. The `Alarmed` that
        # `count` returned as a model is handled, and `sound` is given
        # it as a model.
        self.assertEqual(
            [
                ("is_allowed", OpenRequest(by="ada")),
                ("count", OpenRequest(by="ada")),
                ("sound", Alarmed()),
            ],
            servicer.called,
        )
        self.assertEqual(1, state.times_opened)
        self.assertEqual("OPEN/QUIET", state_machine.status().active)

    def test_call_whose_guard_does_not_hold_is_not_accepted(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        state_machine._run(servicer=servicer, state=state)

        accepted = state_machine._run(
            servicer=servicer,
            state=state,
            method="open",
            event_or_request=door_api_pb2.DoorOpenRequest(by="nobody"),
        )

        self.assertFalse(accepted)
        self.assertEqual(
            [("is_allowed", OpenRequest(by="nobody"))],
            servicer.called,
        )
        self.assertEqual("CLOSED", state_machine.status().active)


if __name__ == "__main__":
    unittest.main()
