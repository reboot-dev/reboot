import inspect
import unittest
from rbt.v1alpha1 import errors_pb2
from google.protobuf import text_format
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.applications import Application
from reboot.aio.auth.authorizers import allow
from reboot.aio.contexts import (
    ReaderContext,
    TransactionContext,
    WriterContext,
)
from reboot.api import (
    API,
    Exclusive,
    Methods,
    Model,
    Transaction,
    Type,
    Writer,
)
from reboot.pydantic_api import api_of
from reboot.pydantic_state_machine import model_of_name, rename_events
from reboot.aio.tests import Reboot
from reboot.state_machines.interpreter import Accepted, Rejected
from tests.reboot.state_machines import door_api, door_api_pb2
from tests.reboot.state_machines.door_api import (
    Alarmed,
    AlreadyOpen,
    Closed,
    CreateRequest,
    DoorState,
    GetResponse,
    KnockRequest,
    KnockResponse,
    OpenRequest,
    Rang,
    RingsHeardResponse,
    RingsResponse,
    TimesSwitchedOffResponse,
    TooLoud,
)
from tests.reboot.state_machines.door_api_rbt import (
    Bell,
    Door,
    Light,
    Visitor,
)
from typing import Literal, Optional, cast

# Stand-ins for the contexts that an application has: they are only
# passed on to the methods.
TRANSACTION_CONTEXT = cast(TransactionContext, object())
READER_CONTEXT = cast(ReaderContext, object())


class DoorServicer(Door.singleton.Servicer):
    """A door that anyone but "nobody" is allowed to open. It keeps
    the name of each guard and call of the state machine that is given
    an event or a request, with what it is given. It is a singleton
    servicer, so each of those takes the state.

    It has `open`, which is an event method of the state machine, and
    `create`, which is its factory, and implements neither."""

    def __init__(self) -> None:
        super().__init__()
        self.called: list[tuple[str, Model]] = []

    async def starts_open(
        self,
        context: ReaderContext,
        state: DoorState,
        *,
        request: CreateRequest,
    ) -> bool:
        return request.starts_open

    async def get(
        self,
        context: ReaderContext,
        state: DoorState,
    ) -> GetResponse:
        return GetResponse(times_opened=state.times_opened)

    async def is_allowed(
        self,
        context: ReaderContext,
        state: DoorState,
        *,
        request: OpenRequest,
    ) -> bool:
        self.called.append(("is_allowed", request))
        return request.by != "nobody"

    async def is_quiet(
        self,
        context: ReaderContext,
        state: DoorState,
        *,
        request: KnockRequest,
    ) -> Literal[True] | TooLoud:
        if request.times > 3:
            return TooLoud(times=request.times)
        return True

    async def is_locked(self, state: DoorState) -> bool:
        return state.locked

    async def heard(
        self,
        state: DoorState,
        *,
        request: KnockRequest,
    ) -> KnockResponse:
        return KnockResponse(times=request.times)

    async def count(
        self,
        context: TransactionContext,
        state: DoorState,
        *,
        request: OpenRequest,
    ) -> Optional[Alarmed]:
        self.called.append(("count", request))
        state.times_opened += 1
        return Alarmed()

    async def sound(
        self,
        context: TransactionContext,
        state: DoorState,
        *,
        event: Alarmed,
    ) -> None:
        self.called.append(("sound", event))

    async def report(
        self,
        context: TransactionContext,
        state: DoorState,
    ) -> None:
        pass


class DoorPerStateServicer(Door.Servicer):
    """The door of `DoorServicer` as a servicer that has an instance for
    each state, so each guard, condition and call of the state machine
    reads and changes `self.state`."""

    def authorizer(self):
        return allow()

    async def starts_open(
        self,
        context: ReaderContext,
        *,
        request: CreateRequest,
    ) -> bool:
        return request.starts_open

    async def get(self, context: ReaderContext) -> GetResponse:
        return GetResponse(times_opened=self.state.times_opened)

    async def is_allowed(
        self,
        context: ReaderContext,
        *,
        request: OpenRequest,
    ) -> bool:
        # A change that a guard makes to the state is lost.
        self.state.times_opened += 100
        return request.by != "nobody"

    async def is_quiet(
        self,
        context: ReaderContext,
        *,
        request: KnockRequest,
    ) -> Literal[True] | TooLoud:
        if request.times > 3:
            return TooLoud(times=request.times)
        return True

    async def is_locked(self) -> bool:
        return self.state.locked

    async def heard(self, *, request: KnockRequest) -> KnockResponse:
        return KnockResponse(times=request.times)

    async def count(
        self,
        context: TransactionContext,
        *,
        request: OpenRequest,
    ) -> Optional[Alarmed]:
        self.state.times_opened += 1
        # A call changes another state with its context, in the
        # transaction that takes the transition.
        if request.bell_id != "":
            await Bell.ref(request.bell_id).ring(context)
        return Alarmed()

    async def sound(
        self,
        context: TransactionContext,
        *,
        event: Alarmed,
    ) -> None:
        pass

    async def report(self, context: TransactionContext) -> None:
        pass


class BellServicer(Bell.Servicer):
    """A bell that counts how many times it was rung."""

    def authorizer(self):
        return allow()

    async def ring(self, context: WriterContext) -> None:
        self.state.rings += 1

    async def rings(self, context: ReaderContext) -> RingsResponse:
        return RingsResponse(rings=self.state.rings)


class LightServicer(Light.Servicer):
    """A light that counts how many times it was switched off."""

    def authorizer(self):
        return allow()

    async def switch_on(self, context: WriterContext) -> None:
        pass

    async def times_switched_off(
        self,
        context: ReaderContext,
    ) -> TimesSwitchedOffResponse:
        return TimesSwitchedOffResponse(times=self.state.times_switched_off)

    async def count_off(self, context: TransactionContext) -> None:
        self.state.times_switched_off += 1


class VisitorServicer(Visitor.Servicer):
    """A visitor who is let in once the bell that has their id has
    rung twice."""

    def authorizer(self):
        return allow()

    async def arrive(self, context: WriterContext) -> None:
        pass

    async def rings_heard(self, context: ReaderContext) -> RingsHeardResponse:
        return RingsHeardResponse(rings=self.state.rings_heard)

    async def bell_rang_twice(self, context: ReaderContext) -> Optional[Rang]:
        response = await Bell.ref(context.state_id).rings(context)

        if response.rings < 2:
            return None

        return Rang(rings=response.rings)

    async def note_rings(
        self,
        context: TransactionContext,
        *,
        event: Rang,
    ) -> None:
        self.state.rings_heard = event.rings


class DoorTest(unittest.IsolatedAsyncioTestCase):
    """Tests the state machine that a state type of a Pydantic API is
    given, with the `Door` of `door_api.py`."""

    def test_event_that_is_named_as_model_is_imported_is_model(self) -> None:
        self.assertIs(
            Closed,
            model_of_name("tests.reboot.state_machines.door_api.Closed"),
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
            self.assertIsNone(model_of_name(event))

    def test_state_type_of_api_has_state_machine_as_api_declares_it(
        self,
    ) -> None:
        # The door, and the bell and the light, which are not looked
        # at.
        (state_type, _, _) = api_of(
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
              idle {
                name: "CLOSED"
                description: "The door is closed."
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

    def test_event_of_until_is_renamed(self) -> None:
        state_machine = text_format.Parse(
            """
            events: "door_test.Closed"
            initial: "OPEN"
            states {
              idle {
                name: "OPEN"
                description: "The door is open."
                transitions {
                  until {
                    description: "The wind shuts it."
                    method: "wind_shut_it"
                    generates: "door_test.Closed"
                    outcomes {
                      events: "door_test.Closed"
                      to: "SHUT"
                      actions {
                        call {
                          description: "Ring the bell."
                          inline {
                            method: "ring"
                            generates: "door_test.Closed"
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
            states { idle { name: "SHUT" description: "The door is shut." } }
            """,
            state_machine_pb2.StateMachine(),
        )

        renamed_state_machine = rename_events(
            state_machine,
            lambda event: {"door_test.Closed": "door_api.Closed"}[event],
        )

        # Everywhere that the `until` names the event.
        (transition,) = renamed_state_machine.states[0].idle.transitions
        (outcome,) = transition.until.outcomes
        (action,) = outcome.actions
        self.assertEqual(["door_api.Closed"], transition.until.generates)
        self.assertEqual(["door_api.Closed"], outcome.events)
        self.assertEqual(
            ["door_api.Closed"],
            action.call.inline.generates,
        )

    def test_event_of_activity_is_renamed(self) -> None:
        state_machine = text_format.Parse(
            """
            events: "door_test.Closed"
            events: "door_test.Alarmed"
            initial: "CLOSING"
            states {
              activity {
                write {
                  name: "CLOSING"
                  description: "The motor is closing the door."
                  method: "run_motor"
                  generates: "door_test.Closed"
                  outcomes { events: "door_test.Closed" to: "SHUT" }
                  failed {
                    to: "SHUT"
                    actions { generate { event: "door_test.Alarmed" } }
                  }
                  per_attempt_timeout { seconds: 30 }
                  at_most_once {
                    interrupted {
                      to: "SHUT"
                      actions { generate { event: "door_test.Alarmed" } }
                    }
                  }
                }
              }
            }
            states {
              idle {
                name: "SHUT"
                description: "The door is shut."
                transitions {
                  on {
                    event { name: "door_test.Alarmed" accept {} }
                  }
                }
              }
            }
            """,
            state_machine_pb2.StateMachine(),
        )

        renamed_state_machine = rename_events(
            state_machine,
            lambda event: {
                "door_test.Closed": "door_api.Closed",
                "door_test.Alarmed": "door_api.Alarmed",
            }[event],
        )

        # Everywhere that the activity names an event.
        write = renamed_state_machine.states[0].activity.write
        (outcome,) = write.outcomes
        (failed_action,) = write.failed.actions
        (interrupted_action,) = write.at_most_once.interrupted.actions
        self.assertEqual(["door_api.Closed"], write.generates)
        self.assertEqual(["door_api.Closed"], outcome.events)
        self.assertEqual("door_api.Alarmed", failed_action.generate.event)
        self.assertEqual(
            "door_api.Alarmed",
            interrupted_action.generate.event,
        )

    def test_error_that_is_named_as_model_is_reexported_is_renamed(
        self,
    ) -> None:
        # `door_test.py` imports `AlreadyOpen` and `TooLoud`.
        state_machine = text_format.Parse(
            """
            initial: "OPEN"
            states {
              idle {
                name: "OPEN"
                description: "The door is open."
                transitions {
                  on {
                    method {
                      name: "knock"
                      guard {
                        description: "The knock is quiet."
                        inline {
                          method: "is_quiet"
                          errors: "tests.reboot.state_machines.door_test.TooLoud"
                        }
                      }
                      accept {}
                    }
                  }
                }
                transitions {
                  on {
                    method {
                      name: "open"
                      reject {
                        error:
                          "tests.reboot.state_machines.door_test.AlreadyOpen"
                      }
                    }
                  }
                }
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
                        open=Transaction(
                            request=OpenRequest,
                            response=None,
                            mode=Exclusive(),
                            errors=[AlreadyOpen],
                            mcp=None,
                        ),
                        knock=Transaction(
                            request=KnockRequest,
                            response=None,
                            mode=Exclusive(),
                            errors=[TooLoud],
                            mcp=None,
                        ),
                    ),
                ),
            ),
            filename="tests/reboot/state_machines/door_test.py",
        ).state_types

        # Each model is named by the module that it is declared in, as
        # the method that declares it names it.
        (knock, open_) = state_type.state_machine.states[0].idle.transitions
        self.assertEqual(
            ["tests.reboot.state_machines.door_api.TooLoud"],
            list(knock.on.method.guard.inline.errors),
        )
        self.assertEqual(
            "tests.reboot.state_machines.door_api.AlreadyOpen",
            open_.on.method.reject.error,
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
        for method in [
            "starts_open",
            "is_allowed",
            "is_quiet",
            "is_locked",
            "count",
            "sound",
            "report",
        ]:
            self.assertIn(method, Door.Servicer.__abstractmethods__)

    def test_generated_servicer_has_model_of_each_event(self) -> None:
        self.assertIs(Closed, Door.Closed)
        self.assertIs(Alarmed, Door.Alarmed)

    def test_generated_servicer_has_each_model_by_message(self) -> None:
        # The model of each event, of the request of `create`, which is
        # a factory, and of `open` and of `knock`, which are event
        # methods, and of the response of `knock`, which has a
        # `response`.
        self.assertEqual(
            {
                door_api_pb2.Closed: Closed,
                door_api_pb2.Alarmed: Alarmed,
                door_api_pb2.DoorCreateRequest: CreateRequest,
                door_api_pb2.DoorOpenRequest: OpenRequest,
                door_api_pb2.DoorKnockRequest: KnockRequest,
                door_api_pb2.DoorKnockResponse: KnockResponse,
            },
            Door.Servicer.__state_machine_models__,
        )

    def test_guard_takes_request_as_model(self) -> None:
        parameters = inspect.signature(Door.Servicer.is_allowed).parameters

        self.assertEqual("Door.OpenRequest", parameters["request"].annotation)

    def test_guard_that_has_errors_returns_true_or_error_as_model(
        self,
    ) -> None:
        signature = inspect.signature(Door.Servicer.is_quiet)

        self.assertEqual(
            "IMPORT_typing.Literal[True] | "
            "tests.reboot.state_machines.door_api.TooLoud",
            signature.return_annotation,
        )

    def test_call_takes_request_and_returns_event_as_models(self) -> None:
        signature = inspect.signature(Door.Servicer.count)

        self.assertEqual(
            "Door.OpenRequest",
            signature.parameters["request"].annotation,
        )
        self.assertEqual(
            "IMPORT_typing.Optional[Door.Alarmed]",
            signature.return_annotation,
        )

    async def test_guard_and_call_are_given_request_as_model(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)

        # The factory starts the state machine, which is `CLOSED` then.
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )

        accepted_or_rejected = await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="open",
            request=door_api_pb2.DoorOpenRequest(by="ada"),
        )

        self.assertIsInstance(accepted_or_rejected, Accepted)

        # The next transition handles the `Alarmed` that `count`
        # returned as a model.
        await state_machine._run_next(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
        )

        # Each is given the request as its model, and `sound` is given
        # the `Alarmed` as a model.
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

    async def test_state_machine_has_not_settled_while_event_is_queued(
        self,
    ) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )

        self.assertTrue(
            await state_machine._is_settled(
                servicer=servicer,
                state_id="door",
                state=state,
            ),
        )

        # `count` returns an `Alarmed`, which is queued.
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="open",
            request=door_api_pb2.DoorOpenRequest(by="ada"),
        )

        self.assertFalse(
            await state_machine._is_settled(
                servicer=servicer,
                state_id="door",
                state=state,
            ),
        )

        # The next transition handles it.
        await state_machine._run_next(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
        )

        self.assertTrue(
            await state_machine._is_settled(
                servicer=servicer,
                state_id="door",
                state=state,
            ),
        )

    async def test_call_whose_guard_does_not_hold_is_rejected(self) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )

        accepted_or_rejected = await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="open",
            request=door_api_pb2.DoorOpenRequest(by="nobody"),
        )

        self.assertEqual(Rejected(error=None), accepted_or_rejected)
        self.assertEqual(
            [("is_allowed", OpenRequest(by="nobody"))],
            servicer.called,
        )
        self.assertEqual("CLOSED", state_machine.status().active)

    async def test_call_that_reject_rejects_fails_with_error_as_model(
        self,
    ) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="open",
            request=door_api_pb2.DoorOpenRequest(by="ada"),
        )

        # `OPEN` rejects an `open`.
        accepted_or_rejected = await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="open",
            request=door_api_pb2.DoorOpenRequest(by="bob"),
        )

        self.assertEqual(
            Rejected(error=AlreadyOpen(hint="Walk in")),
            accepted_or_rejected,
        )
        # Nothing changed.
        self.assertEqual(1, state.times_opened)
        self.assertEqual("OPEN/QUIET", state_machine.status().active)

    async def test_call_that_guard_fails_fails_with_error_as_model(
        self,
    ) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )

        accepted_or_rejected = await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="knock",
            request=door_api_pb2.DoorKnockRequest(times=9),
        )

        self.assertEqual(
            Rejected(error=TooLoud(times=9)),
            accepted_or_rejected,
        )
        self.assertEqual("CLOSED", state_machine.status().active)

    async def test_call_whose_guard_that_has_errors_returns_true_is_accepted(
        self,
    ) -> None:
        servicer = DoorServicer()
        state = DoorState()
        state_machine = Door.StateMachine(status=None)
        await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="create",
            request=door_api_pb2.DoorCreateRequest(),
        )

        accepted_or_rejected = await state_machine._run(
            servicer=servicer,
            state_id="door",
            state=state,
            transaction_context=TRANSACTION_CONTEXT,
            reader_context=READER_CONTEXT,
            method="knock",
            request=door_api_pb2.DoorKnockRequest(times=2),
        )

        assert isinstance(accepted_or_rejected, Accepted)
        accepted = accepted_or_rejected
        # The response that `heard` returned as a model, as its
        # message.
        self.assertEqual(
            door_api_pb2.DoorKnockResponse(times=2),
            accepted.response,
        )

    def test_aborted_of_event_method_takes_error_as_model(self) -> None:
        # What the event method raises for the error of a `reject` or
        # of a guard.
        self.assertEqual(
            AlreadyOpen(hint="Walk in"),
            Door.OpenAborted(AlreadyOpen(hint="Walk in")).error,
        )
        self.assertEqual(
            TooLoud(times=9),
            Door.KnockAborted(TooLoud(times=9)).error,
        )


class DoorApplicationTest(unittest.IsolatedAsyncioTestCase):
    """Tests the state machine of a state type of a Pydantic API in an
    application, with the door of `DoorPerStateServicer`."""

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()
        await self.rbt.up(
            Application(
                servicers=[
                    DoorPerStateServicer,
                    BellServicer,
                    LightServicer,
                    VisitorServicer,
                ],
            ),
        )
        self.context = self.rbt.create_external_context(name=self.id())
        self.door, _ = await Door.create(
            self.context,
            "door",
            starts_open=False,
        )

    async def asyncTearDown(self) -> None:
        await self.rbt.stop()

    async def test_factory_starts_state_machine_at_its_to(self) -> None:
        open_door, _ = await Door.create(
            self.context,
            "open door",
            starts_open=True,
        )

        # The door is `OPEN`, which rejects an `open`.
        with self.assertRaises(Door.OpenAborted) as raised:
            await open_door.open(self.context, by="ada")

        self.assertEqual(AlreadyOpen(hint="Walk in"), raised.exception.error)

    async def test_call_changes_state_and_change_of_guard_is_lost(
        self,
    ) -> None:
        await self.door.open(self.context, by="ada")

        # `count` added 1, and the 100 that `is_allowed` added is lost.
        self.assertEqual(
            GetResponse(times_opened=1),
            await self.door.get(self.context),
        )

        # The door is `OPEN`, which rejects an `open`. The first `open`
        # left an `Alarmed` queued, and a call before it is handled
        # fails with an error that is retried, so this call is handled
        # once the state machine has settled.
        with self.assertRaises(Door.OpenAborted) as raised:
            await self.door.open(self.context, by="ada")

        self.assertEqual(AlreadyOpen(hint="Walk in"), raised.exception.error)

    async def test_call_changes_another_state_with_its_context(self) -> None:
        await self.door.open(self.context, by="ada", bell_id="bell")

        self.assertEqual(
            RingsResponse(rings=1),
            await Bell.ref("bell").rings(self.context),
        )

    async def test_after_transition_fires_once_its_duration_has_passed(
        self,
    ) -> None:
        light = Light.ref("light")
        await light.switch_on(self.context)

        # The action of the transition counts.
        async for response, _ in light.reactively().times_switched_off(
            self.context,
        ):
            if response.times == 1:
                break

    async def test_until_transition_fires_once_its_method_returns_event(
        self,
    ) -> None:
        bell = Bell.ref("visitor")
        await bell.ring(self.context)
        visitor = Visitor.ref("visitor")
        await visitor.arrive(self.context)

        # The second ring of the bell, which the method read, runs it
        # again, and the action of the outcome is given the event.
        await bell.ring(self.context)

        async for response, _ in visitor.reactively().rings_heard(
            self.context,
        ):
            if response.rings == 2:
                break

    async def test_call_whose_guard_does_not_hold_is_rejected(self) -> None:
        with self.assertRaises(Door.OpenAborted) as raised:
            await self.door.open(self.context, by="nobody")

        self.assertIsInstance(
            raised.exception.error,
            errors_pb2.EventRejected,
        )

        # Nothing changed.
        self.assertEqual(
            GetResponse(times_opened=0),
            await self.door.get(self.context),
        )

    async def test_call_that_guard_fails_fails_with_error_as_model(
        self,
    ) -> None:
        with self.assertRaises(Door.KnockAborted) as raised:
            await self.door.knock(self.context, times=9)

        self.assertEqual(TooLoud(times=9), raised.exception.error)

    async def test_call_returns_response_as_model(self) -> None:
        self.assertEqual(
            KnockResponse(times=2),
            await self.door.knock(self.context, times=2),
        )


if __name__ == "__main__":
    unittest.main()
