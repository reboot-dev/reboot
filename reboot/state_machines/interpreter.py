"""Runs a state machine: starts it, and takes its transitions, one at a
time, by calling the methods of the servicer that the state machine
names and changing the state and the status."""
import copy
from dataclasses import dataclass
from google.protobuf import any_pb2, json_format, symbol_database
from google.protobuf.message import Message
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.api import Model, proto_to_pydantic, pydantic_to_proto
from reboot.pydantic_state_machine import model_of_name
from reboot.state_machines.validation import (
    accept_of_on,
    entry_of,
    errors_of_inline_guard,
    exit_of,
    hierarchical_state_name_and_superstate_names,
    initial_of,
    is_final,
    make_hierarchical_state_name,
    maybe_guard_of_on,
    states_by_hierarchical_state_name,
    substates_of,
    transitions_of,
)
from typing import Any, Iterable, Mapping, Optional, cast, overload


@dataclass(frozen=True)
class Accepted:
    """What `run` was given is accepted: a transition fired for it.
    `status` is the status that the state machine then has, or `None`
    if that is the one it had. `response` is the response of the call
    of an event method, or `None` if the transition has no
    `response`."""
    status: Optional[state_machine_pb2.Status]
    response: Optional[Message] = None


@dataclass(frozen=True)
class Rejected:
    """What `run` was given is rejected, and nothing changes. `error`
    is the declared error that the call fails with, by a `reject` or
    by a guard, or `None` if no transition fires for what was given."""
    error: Optional[Message | Model]


def _transitions(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
) -> list[state_machine_pb2.StateMachine.Transition]:
    """Returns each transition that the state of `state_machine` that has
    `hierarchical_state_name` has or inherits, in the order that they
    are looked at to find the one that fires.

    A state has its own transitions and inherits those of each state
    it is within, so that is the order, innermost state first, each in
    the order written. A final state has none and inherits none."""
    states = states_by_hierarchical_state_name(state_machine)

    if is_final(states[hierarchical_state_name]):
        return []

    transitions: list[state_machine_pb2.StateMachine.Transition] = []
    for active_hierarchical_state_name in (
        hierarchical_state_name_and_superstate_names(hierarchical_state_name)
    ):
        transitions.extend(
            transitions_of(states[active_hierarchical_state_name]),
        )

    return transitions


def maybe_when_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    servicer: Any,
    state_id: str,
    state: Any,
) -> Optional[state_machine_pb2.StateMachine.When]:
    """Returns the `when` transition of `state_machine` that fires, or
    `None` if none does: the first whose `condition` holds, of those
    that the innermost active state, which has
    `hierarchical_state_name`, has or inherits. `state_machine` has no
    problems.

    A `condition` is a method of `servicer` that is called for the
    state that has `state_id` with a copy of `state`, so that a change
    it makes is lost, and only if what it returns decides whether a
    transition fires."""
    for transition in _transitions(
        state_machine,
        hierarchical_state_name=hierarchical_state_name,
    ):
        if not transition.HasField("when"):
            continue
        if servicer._call_state_machine_method(
            transition.when.condition.inline.method,
            state_id=state_id,
            state=copy.deepcopy(state),
        ):
            return transition.when

    return None


def maybe_on_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    servicer: Any,
    state_id: str,
    state: Any,
    event: Optional[Message] = None,
    method: Optional[str] = None,
    request: Optional[Message] = None,
) -> state_machine_pb2.StateMachine.On | Rejected:
    """Returns the `on` transition of `state_machine` that fires for
    `event`: the first for that
    event that has no `guard`, or whose `guard` holds, of those that
    the innermost active state, which has `hierarchical_state_name`,
    has or inherits. `state_machine` has no problems. Returns a
    `Rejected` instead if none fires, which then has no error, or, with
    the error, if that transition rejects the call or its `guard`
    fails the call.

    In place of `event`, `method` and `request` are given for a call
    of that method with that request, and the transition is then the
    first that the method triggers instead.

    A `guard` is a method of `servicer` that is called for the state
    that has `state_id` with a copy of `state`, so that a change it
    makes is lost, and with `event` or `request`, and only if what it
    returns decides whether a transition fires. A `guard` that has
    `errors` returns `True` or the error that the call fails with."""
    for transition in _transitions(
        state_machine,
        hierarchical_state_name=hierarchical_state_name,
    ):
        if not transition.HasField("on"):
            continue
        # A call of a method only fires a transition that the method
        # triggers, and an event only one that the event triggers.
        if method is not None:
            if (
                transition.on.WhichOneof("trigger") != "method" or
                transition.on.method.name != method
            ):
                continue
        elif (
            event is None or transition.on.WhichOneof("trigger") != "event" or
            transition.on.event.name != event.DESCRIPTOR.full_name
        ):
            continue
        guard = maybe_guard_of_on(transition.on)
        if guard is None:
            # A transition that rejects the call fails it with its
            # error.
            if transition.on.method.HasField("reject"):
                return Rejected(
                    error=_error_of_reject(transition.on.method.reject),
                )
            return transition.on
        # The guard is given the event or the request, as its model if
        # it has one.
        keywords: dict[str, Message | Model] = {}
        if event is not None:
            keywords["event"] = _maybe_to_model(event, servicer=servicer)
        if request is not None:
            keywords["request"] = _maybe_to_model(request, servicer=servicer)
        holds_or_error = _run_guard(
            guard,
            servicer=servicer,
            state_id=state_id,
            state=state,
            keywords=keywords,
        )
        # The guard fails the call with an error.
        if not isinstance(holds_or_error, bool):
            return Rejected(error=holds_or_error)
        if holds_or_error:
            # A transition that rejects the call fails it with its
            # error.
            if transition.on.method.HasField("reject"):
                return Rejected(
                    error=_error_of_reject(transition.on.method.reject),
                )
            return transition.on

    # No transition fires.
    return Rejected(error=None)


def maybe_factory(
    state_machine: state_machine_pb2.StateMachine,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    method: str,
    request: Message,
) -> state_machine_pb2.StateMachine.On.Method.Accept | Rejected:
    """Returns the `accept` of the factory of `state_machine` that
    decides a call of `method` with `request`: the first for that
    method that has no `guard`, or whose `guard` holds. `state_machine`
    has no problems. Returns a `Rejected` instead if none decides it,
    which then has no error, or, with the error, if that factory
    rejects the call or its `guard` fails the call.

    A `guard` is run as that of an `on` transition is."""
    for factory in state_machine.factories.methods:
        if factory.name != method:
            continue
        if factory.HasField("guard"):
            holds_or_error = _run_guard(
                factory.guard,
                servicer=servicer,
                state_id=state_id,
                state=state,
                keywords={
                    "request": _maybe_to_model(request, servicer=servicer),
                },
            )
            # The guard fails the call with an error.
            if not isinstance(holds_or_error, bool):
                return Rejected(error=holds_or_error)
            if not holds_or_error:
                continue
        # A factory that rejects the call fails it with its error.
        if factory.HasField("reject"):
            return Rejected(error=_error_of_reject(factory.reject))
        return factory.accept

    # No factory decides the call.
    return Rejected(error=None)


def _run_guard(
    guard: (
        state_machine_pb2.StateMachine.On.Event.Guard |
        state_machine_pb2.StateMachine.On.Method.Guard
    ),
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    keywords: dict[str, Message | Model],
) -> bool | Message | Model:
    """Returns whether `guard` holds, or the error that it fails the
    call with. An `inline` guard is a method of `servicer`, which is
    called for the state that has `state_id` with a copy of `state`
    and with `keywords`."""
    match guard.WhichOneof("guard"):
        case "all":
            # Stop at the first that does not hold or that fails the
            # call.
            for guard_within in guard.all.guards:
                holds_or_error = _run_guard(
                    guard_within,
                    servicer=servicer,
                    state_id=state_id,
                    state=state,
                    keywords=keywords,
                )
                if holds_or_error is not True:
                    return holds_or_error
            return True
        case "any":
            # Stop at the first that holds or that fails the call.
            for guard_within in guard.any.guards:
                holds_or_error = _run_guard(
                    guard_within,
                    servicer=servicer,
                    state_id=state_id,
                    state=state,
                    keywords=keywords,
                )
                if holds_or_error is not False:
                    return holds_or_error
            return False

    result = servicer._call_state_machine_method(
        guard.inline.method,
        state_id=state_id,
        state=copy.deepcopy(state),
        **keywords,
    )
    # A guard that has `errors`, which only that of an event method
    # does, returns `True` or one of them.
    errors = errors_of_inline_guard(guard.inline)
    if len(errors) == 0:
        return bool(result)
    # A guard that has `errors` never returns `False`.
    if result is False:
        raise TypeError(
            f"The guard `{guard.inline.method}` returned "
            "`False`, but it must return `True` or one of its errors: "
            f"{', '.join(errors)}",
        )
    if result is True:
        return True
    # The name that `errors` has for what the guard returned: the full
    # name of a message, or a model as it is imported.
    error_name = None
    if isinstance(result, Message):
        error_name = result.DESCRIPTOR.full_name
    elif isinstance(result, Model):
        error_name = f"{type(result).__module__}.{type(result).__name__}"
    if error_name not in errors:
        raise TypeError(
            f"The guard `{guard.inline.method}` "
            f"returned `{error_name or repr(result)}`, but it must "
            "return `True` or one of its errors: "
            f"{', '.join(errors)}",
        )
    return result


def _entered_substates(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    resume: bool,
    history: Mapping[str, str],
) -> list[str]:
    """Returns the hierarchical state name of each state within the
    one that has `hierarchical_state_name` that is entered when it is,
    outermost first.

    A state that has states within it is entered at its `initial`, or,
    with `resume`, at the substate that `history` has for its
    hierarchical state name, if it has one."""
    states = states_by_hierarchical_state_name(state_machine)

    entered: list[str] = []
    state = states[hierarchical_state_name]
    while len(substates_of(state)) > 0:
        substate = make_hierarchical_state_name(
            initial_of(state),
            hierarchical_superstate_name=hierarchical_state_name,
        )
        if resume:
            substate = history.get(hierarchical_state_name, substate)
        entered.append(substate)
        hierarchical_state_name = substate
        state = states[hierarchical_state_name]

    return entered


def states_exited_and_entered_from_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    transition: (
        state_machine_pb2.StateMachine.On | state_machine_pb2.StateMachine.When
    ),
    history: Mapping[str, str],
) -> tuple[list[str], list[str]]:
    """Returns the hierarchical state name of each state that taking
    `transition` exits, innermost first, and of each state that it
    enters, outermost first. `hierarchical_state_name` is that of the
    innermost active state. `state_machine` has no problems.

    A transition without a `to` exits and enters nothing. One with a
    `to` keeps the states that both the innermost active state and
    the `to` are within, exits the rest, and enters down to the `to`
    and on into the states within it. The `to` itself is always
    entered, and exited first if it is active.

    `history` has, by the hierarchical state name of a state, that of
    the substate it was last in. A transition that has `resume` enters
    a state from its history in place of at its `initial`."""
    # The `to` and the `resume` of the transition, which are those of
    # its accept if it is an `on`.
    accept_or_when = (
        accept_of_on(transition)
        if isinstance(transition, state_machine_pb2.StateMachine.On) else
        transition
    )
    to = accept_or_when.to if accept_or_when.HasField("to") else None
    resume = accept_or_when.resume

    if to is None:
        return ([], [])

    # Innermost first.
    active = hierarchical_state_name_and_superstate_names(
        hierarchical_state_name,
    )
    to_and_superstates = hierarchical_state_name_and_superstate_names(
        to,
    )

    # The states that both the innermost active state and the `to` are
    # within. The `to` itself is never one of them.
    kept = [
        hierarchical_superstate_name
        for hierarchical_superstate_name in to_and_superstates[1:]
        if hierarchical_superstate_name in active
    ]

    exited = [
        active_hierarchical_state_name
        for active_hierarchical_state_name in active
        if active_hierarchical_state_name not in kept
    ]

    entered = [
        entered_hierarchical_state_name
        for entered_hierarchical_state_name in reversed(to_and_superstates)
        if entered_hierarchical_state_name not in kept
    ] + _entered_substates(
        state_machine,
        to,
        resume=resume,
        history=history,
    )

    return (exited, entered)


def _models(servicer: Any) -> Mapping[type[Message], type[Model]]:
    """Returns the model of each event, and of each request and
    response of an event method, that has one, by its message: the
    `__state_machine_models__` of `servicer`, which a servicer of a
    Pydantic API has."""
    return getattr(servicer, "__state_machine_models__", {})


def _maybe_to_model(event: Message, *, servicer: Any) -> Message | Model:
    """Returns `event` as its model, or `event` itself if it has no
    model."""
    model = _models(servicer).get(type(event))

    if model is None:
        return event

    return proto_to_pydantic(event, model)


def _maybe_to_message(
    message_or_model: Message | Model,
    *,
    servicer: Any,
) -> Message:
    """Returns `message_or_model` as a message, converting it if it
    is a model."""
    for message, model in _models(servicer).items():
        if isinstance(message_or_model, model):
            return pydantic_to_proto(message_or_model, model, message)

    assert isinstance(message_or_model, Message)

    return message_or_model


def _run_call(
    call: state_machine_pb2.StateMachine.Call,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> Optional[Message]:
    """Calls the method of `servicer` that `call` names for the state
    that has `state_id` with `state`,
    and with `event` or `request` if the call is given one. Returns the
    event that the method generates by returning it, if it returns
    one."""
    # The call is given the event or the request, as its model if it
    # has one.
    keywords: dict[str, Message | Model] = {}
    if event is not None:
        keywords["event"] = _maybe_to_model(event, servicer=servicer)
    if request is not None:
        keywords["request"] = _maybe_to_model(request, servicer=servicer)

    generated_event = servicer._call_state_machine_method(
        call.inline.method,
        state_id=state_id,
        state=state,
        **keywords,
    )

    if generated_event is None:
        return None

    # The method returns an event that has a model as its model.
    return _maybe_to_message(generated_event, servicer=servicer)


def _run_response(
    response: state_machine_pb2.StateMachine.On.Method.Accept.Response,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    request: Message,
) -> Message:
    """Returns the response of a call of an event method with
    `request`: what the method of `servicer` that `response` names
    returns for the state that has `state_id`. The method is given a
    copy of `state`, so that a change it makes is lost."""
    # The method is given the request, and returns the response, as
    # its model if it has one.
    return _maybe_to_message(
        servicer._call_state_machine_method(
            response.inline.method,
            state_id=state_id,
            state=copy.deepcopy(state),
            request=_maybe_to_model(request, servicer=servicer),
        ),
        servicer=servicer,
    )


def _run_generate(
    generate: state_machine_pb2.StateMachine.Generate,
) -> Message:
    """Returns the event of `generate`. The module that the message of
    the event is generated in has been imported."""
    event = symbol_database.Default().GetSymbol(generate.event)()

    if generate.HasField("value"):
        json_format.ParseDict(
            json_format.MessageToDict(generate.value),
            event,
        )

    return event


def _error_of_reject(
    reject: state_machine_pb2.StateMachine.On.Method.Reject,
) -> Message | Model:
    """Returns the error of `reject`, which is a model if its name is
    that of a model, and a message otherwise. The module that the
    message of the error is generated in has been imported."""
    # An error of a Pydantic API is named as its model is imported.
    model = model_of_name(reject.error)

    if model is not None:
        return model.model_validate(json_format.MessageToDict(reject.value))

    error = symbol_database.Default().GetSymbol(reject.error)()

    if reject.HasField("value"):
        json_format.ParseDict(
            json_format.MessageToDict(reject.value),
            error,
        )

    return error


def _run_action(
    action: (
        state_machine_pb2.StateMachine.Entry.Action |
        state_machine_pb2.StateMachine.Exit.Action |
        state_machine_pb2.StateMachine.Action
    ),
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> Optional[Message]:
    """Runs `action`, which is a `call` or a `generate`: an action of
    an `entry` or an `exit` of a state, or of a transition. A
    `call` is given `event` or `request` if there is one. Returns the
    event that the action generated, if it generated one."""
    if action.HasField("call"):
        return _run_call(
            action.call,
            servicer=servicer,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        )

    assert action.HasField("generate")

    return _run_generate(action.generate)


def _run_actions(
    actions: Iterable[state_machine_pb2.StateMachine.Entry.Action |
                      state_machine_pb2.StateMachine.Exit.Action |
                      state_machine_pb2.StateMachine.Action],
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> list[Message]:
    """Runs each of `actions`, in order. Returns each event that an
    action generated."""
    generated_events: list[Message] = []

    for action in actions:
        generated_event = _run_action(
            action,
            servicer=servicer,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        )
        if generated_event is not None:
            generated_events.append(generated_event)

    return generated_events


def _enter_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
) -> list[Message]:
    """Enters the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `entry`, in
    order. Returns each event that an action generated."""
    return _run_actions(
        entry_of(
            states_by_hierarchical_state_name(state_machine)
            [hierarchical_state_name],
        ).actions,
        servicer=servicer,
        state_id=state_id,
        state=state,
    )


def _exit_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
) -> list[Message]:
    """Exits the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `exit`, in
    order. Returns each event that an action generated."""
    return _run_actions(
        exit_of(
            states_by_hierarchical_state_name(state_machine)
            [hierarchical_state_name],
        ).actions,
        servicer=servicer,
        state_id=state_id,
        state=state,
    )


def _start(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> tuple[state_machine_pb2.Status, list[Message]]:
    """Starts `state_machine`, which has states and, as `status` says, has
    not started, at the state that has `hierarchical_state_name`:
    enters each state that it is within, then it, and on into the
    states within it, outermost first.

    Returns the status that the state machine then has, which is that
    of `status` with the innermost of the states that were entered as
    the state that is active, and each event that an action generated.
    """
    entered = list(
        reversed(
            hierarchical_state_name_and_superstate_names(
                hierarchical_state_name,
            ),
        ),
    ) + _entered_substates(
        state_machine,
        hierarchical_state_name,
        resume=False,
        history=status.history,
    )

    generated_events: list[Message] = []
    for hierarchical_state_name in entered:
        generated_events.extend(
            _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                state_id=state_id,
                state=state,
            ),
        )

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    status.active = entered[-1]

    return status, generated_events


def _take_transition(
    state_machine: state_machine_pb2.StateMachine,
    transition: (
        state_machine_pb2.StateMachine.On | state_machine_pb2.StateMachine.When
    ),
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> tuple[state_machine_pb2.Status, list[Message]]:
    """Takes `transition`, which has fired, for `event` or `request` if
    it is an `on` transition: exits each state that it exits,
    innermost first, runs each of its actions, and enters each state
    that it enters, outermost first. Only an action of an `on`
    transition is given `event` or `request`.

    Returns the status that the state machine then has, which is
    `status` itself if the transition left it as it is: that of
    `status`, with the innermost of the states that were entered as the
    state that is active and with each state that was exited as what
    the state it is within was last in. Also returns each event that
    an action generated."""
    # The actions of the transition, which are those of its accept if
    # it is an `on`.
    accept_or_when = (
        accept_of_on(transition)
        if isinstance(transition, state_machine_pb2.StateMachine.On) else
        transition
    )
    actions = accept_or_when.actions

    exited, entered = states_exited_and_entered_from_transition(
        state_machine,
        hierarchical_state_name=status.active,
        transition=transition,
        history=status.history,
    )

    generated_events: list[Message] = []

    for hierarchical_state_name in exited:
        generated_events.extend(
            _exit_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                state_id=state_id,
                state=state,
            ),
        )

    generated_events.extend(
        _run_actions(
            actions,
            servicer=servicer,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        ),
    )

    for hierarchical_state_name in entered:
        generated_events.extend(
            _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                state_id=state_id,
                state=state,
            ),
        )

    # A transition that exits and enters nothing leaves the status as
    # it is.
    if len(exited) == 0 and len(entered) == 0:
        return status, generated_events

    history = dict(status.history)
    for hierarchical_state_name in exited:
        # The state that this one is within, if it is within one, was
        # last in this one.
        superstate_names = hierarchical_state_name_and_superstate_names(
            hierarchical_state_name,
        )[1:]
        if len(superstate_names) > 0:
            history[superstate_names[0]] = hierarchical_state_name

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    if len(entered) > 0:
        status.active = entered[-1]

    status.history.clear()
    status.history.update(history)

    return status, generated_events


def _queue_events(
    status: state_machine_pb2.Status,
    generated_events: list[Message],
) -> state_machine_pb2.Status:
    """Returns the status that has each of `generated_events` queued,
    in order, ahead of each event that `status` has queued, so that
    the events of the latest transition are handled first. That is
    `status` itself if there is none."""
    if len(generated_events) == 0:
        return status

    queued_events: list[any_pb2.Any] = []
    for event in generated_events:
        queued_event = any_pb2.Any()
        queued_event.Pack(event)
        queued_events.append(queued_event)
    queued_events.extend(status.queued_events)

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    del status.queued_events[:]
    status.queued_events.extend(queued_events)

    return status


def _unpack_event(queued_event: any_pb2.Any) -> Message:
    """Returns the event that `queued_event` is, as its own message."""
    event = symbol_database.Default().GetSymbol(queued_event.TypeName())()
    queued_event.Unpack(event)
    return event


@overload
def run(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> Optional[state_machine_pb2.Status]:
    ...


@overload
def run(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    event: Message,
) -> Accepted | Rejected:
    ...


@overload
def run(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    method: str,
    request: Message,
) -> Accepted | Rejected:
    ...


def run(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    event: Optional[Message] = None,
    method: Optional[str] = None,
    request: Optional[Message] = None,
) -> Optional[state_machine_pb2.Status] | Accepted | Rejected:
    """Runs the state machine of `servicer`, which is that of `state`
    and is where `status` says, for what it is given, and takes at
    most one transition.

    Given neither `event` nor `request`, returns the status that the
    state machine then has, or `None` if that is `status`, which is
    left as it is. Given one, returns an `Accepted` with that status
    and with the response of the call if its transition has one, or a
    `Rejected` if no transition fires for it or the call fails with an
    error, and then nothing else is done.

    A state machine that has not started starts, at its `initial`. One
    that has factories starts only by a call of one of them, which is
    then what `method` and `request` are of: its actions are run, and
    the state machine starts at its `to`. Then `event` or `request`,
    if there is one, is handled: the `on` transition that fires for
    it, if any, is taken. Each event that an action generated is
    queued in the status that is returned, and is left for `run_next`.

    `request` is the request of a call of `method`, and what is taken
    for it is the `on` transition that the method triggers and that
    fires.

    `servicer` has the state machine as its `__state_machine__`, and
    a `_call_state_machine_method`, which calls a method that the
    state machine names for the state that has `state_id` with
    `state`, which a call may change. The state machine has no
    problems."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    # A state machine without states has nothing to start, and nothing
    # that could fire.
    if len(state_machine.states) == 0:
        if event is not None or request is not None:
            return Rejected(error=None)
        return None

    # The status that we were given, to tell at the end whether the
    # state machine has come to another: nothing changes a status, so
    # the state machine is where it was if and only if `status` is still
    # this one.
    given_status = status

    # The events that actions generated, the next one first, which
    # are queued in the status at the end.
    queued_events: list[Message] = []

    # The response of the call, if what accepts it has one.
    response: Optional[Message] = None

    # Whether the call is one of a factory, which then started the
    # state machine.
    started_by_factory = False

    if (
        not status.HasField("active") and
        state_machine.WhichOneof("start") == "factories"
    ):
        # Nothing but a call of a factory starts the state machine.
        if method is None or request is None:
            if event is not None:
                return Rejected(error=None)
            return None

        accept_or_rejected = maybe_factory(
            state_machine,
            servicer=servicer,
            state_id=state_id,
            state=state,
            method=method,
            request=request,
        )

        # No factory decides the call, or it fails with an error.
        if isinstance(accept_or_rejected, Rejected):
            return accept_or_rejected

        accept = cast(
            state_machine_pb2.StateMachine.On.Method.Accept,
            accept_or_rejected,
        )

        # Run the actions of the factory, and then start where it says.
        queued_events = _run_actions(
            accept.actions,
            servicer=servicer,
            state_id=state_id,
            state=state,
            request=request,
        )
        status, generated_events = _start(
            state_machine,
            accept.to,
            servicer=servicer,
            state_id=state_id,
            state=state,
            status=status,
        )
        queued_events = queued_events + generated_events
        started_by_factory = True

        # Make the response now that the state machine has started,
        # before any event that was generated is handled.
        if accept.HasField("response"):
            response = _run_response(
                accept.response,
                servicer=servicer,
                state_id=state_id,
                state=state,
                request=request,
            )
    elif not status.HasField("active"):
        status, generated_events = _start(
            state_machine,
            state_machine.initial,
            servicer=servicer,
            state_id=state_id,
            state=state,
            status=status,
        )
        queued_events = generated_events + queued_events

    # Handle the event or the request we were given: take the
    # transition that fires for it. The request of a factory has been
    # handled already.
    if (event is not None or request is not None) and not started_by_factory:
        on_or_rejected = maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            servicer=servicer,
            state_id=state_id,
            state=state,
            event=event,
            method=method,
            request=request,
        )

        # No transition fires for it, or the call fails with an error.
        if isinstance(on_or_rejected, Rejected):
            return on_or_rejected

        on = cast(state_machine_pb2.StateMachine.On, on_or_rejected)

        status, generated_events = _take_transition(
            state_machine,
            on,
            servicer=servicer,
            state_id=state_id,
            state=state,
            status=status,
            event=event,
            request=request,
        )
        queued_events = generated_events + queued_events

        # Make the response now that the transition has been taken,
        # before any event that it generated is handled.
        if request is not None and on.method.accept.HasField("response"):
            response = _run_response(
                on.method.accept.response,
                servicer=servicer,
                state_id=state_id,
                state=state,
                request=request,
            )

    # Queue each event that was generated, for `run_next` to handle.
    status = _queue_events(status, queued_events)

    status_if_changed = status if status is not given_status else None

    # What we were given was accepted.
    if event is not None or request is not None:
        return Accepted(status=status_if_changed, response=response)

    return status_if_changed


def run_next(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> Optional[state_machine_pb2.Status]:
    """Takes the next transition of the state machine of `servicer`,
    which is that of `state` and is where `status` says, if there is
    one: a `when` transition that fires or, if there is none, the `on`
    transition that fires for the next queued event. That event is
    taken from the queue; one that no transition fires for is dropped.
    Each event that an action generated is queued.

    Returns the status that the state machine then has, or `None` if
    that is `status`, which is left as it is."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    # A state machine that has not started has nothing that could
    # fire.
    if not status.HasField("active"):
        return None

    given_status = status

    when = maybe_when_transition(
        state_machine,
        hierarchical_state_name=status.active,
        servicer=servicer,
        state_id=state_id,
        state=state,
    )

    if when is not None:
        status, generated_events = _take_transition(
            state_machine,
            when,
            servicer=servicer,
            state_id=state_id,
            state=state,
            status=status,
        )
        status = _queue_events(status, generated_events)
    elif len(status.queued_events) > 0:
        # Take the next queued event from the queue.
        next_event = _unpack_event(status.queued_events[0])

        status_copy = state_machine_pb2.Status()
        status_copy.CopyFrom(status)
        status = status_copy

        del status.queued_events[0]

        on_or_rejected = maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            event=next_event,
            servicer=servicer,
            state_id=state_id,
            state=state,
        )

        # An event that no transition fires for is dropped.
        if not isinstance(on_or_rejected, Rejected):
            on = cast(state_machine_pb2.StateMachine.On, on_or_rejected)
            status, generated_events = _take_transition(
                state_machine,
                on,
                servicer=servicer,
                state_id=state_id,
                state=state,
                status=status,
                event=next_event,
            )
            status = _queue_events(status, generated_events)

    return status if status is not given_status else None


def is_settled(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> bool:
    """Returns whether the state machine of `servicer`, which is that
    of `state` and is where `status` says, has settled: no event is
    queued and no `when` transition fires, so `run_next` would do
    nothing."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    if not status.HasField("active"):
        return True

    if len(status.queued_events) > 0:
        return False

    return maybe_when_transition(
        state_machine,
        hierarchical_state_name=status.active,
        servicer=servicer,
        state_id=state_id,
        state=state,
    ) is None
