"""Runs a state machine: starts it, and takes its transitions, one at a
time, by calling the methods of the servicer that the state machine
names and changing the state and the status."""
import copy
import uuid
from dataclasses import dataclass
from datetime import timedelta
from google.protobuf import any_pb2, json_format, symbol_database
from google.protobuf.message import Message
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.aio.contexts import ReaderContext, TransactionContext
from reboot.api import Model, proto_to_pydantic, pydantic_to_proto
from reboot.pydantic_state_machine import model_of_name
from reboot.state_machines.validation import (
    accept_of_on,
    entered_substates,
    entry_of,
    errors_of_inline_guard,
    exit_of,
    hierarchical_state_name_and_superstate_names,
    initial_of,
    is_final,
    make_hierarchical_state_name,
    maybe_guard_of_on,
    states_by_hierarchical_state_name,
    states_exited_and_entered_from_transition,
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


async def maybe_when_transition(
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
        if await servicer._call_state_machine_method(
            transition.when.condition.inline.method,
            state_id=state_id,
            state=copy.deepcopy(state),
        ):
            return transition.when

    return None


async def maybe_on_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    servicer: Any,
    reader_context: ReaderContext,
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
        holds_or_error = await _run_guard(
            guard,
            servicer=servicer,
            reader_context=reader_context,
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


async def maybe_factory(
    state_machine: state_machine_pb2.StateMachine,
    *,
    servicer: Any,
    reader_context: ReaderContext,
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
            holds_or_error = await _run_guard(
                factory.guard,
                servicer=servicer,
                reader_context=reader_context,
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


async def _run_guard(
    guard: (
        state_machine_pb2.StateMachine.On.Event.Guard |
        state_machine_pb2.StateMachine.On.Method.Guard
    ),
    *,
    servicer: Any,
    reader_context: ReaderContext,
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
                holds_or_error = await _run_guard(
                    guard_within,
                    servicer=servicer,
                    reader_context=reader_context,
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
                holds_or_error = await _run_guard(
                    guard_within,
                    servicer=servicer,
                    reader_context=reader_context,
                    state_id=state_id,
                    state=state,
                    keywords=keywords,
                )
                if holds_or_error is not False:
                    return holds_or_error
            return False

    result = await servicer._call_state_machine_method(
        guard.inline.method,
        # A guard may only read other states.
        context=reader_context,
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


async def _run_call(
    call: state_machine_pb2.StateMachine.Call,
    *,
    servicer: Any,
    transaction_context: TransactionContext,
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

    generated_event = await servicer._call_state_machine_method(
        call.inline.method,
        # A call may change other states, in the transaction that
        # takes the transition.
        context=transaction_context,
        state_id=state_id,
        state=state,
        **keywords,
    )

    if generated_event is None:
        return None

    # The method returns an event that has a model as its model.
    return _maybe_to_message(generated_event, servicer=servicer)


async def _run_response(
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
        await servicer._call_state_machine_method(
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


async def _run_action(
    action: (
        state_machine_pb2.StateMachine.Entry.Action |
        state_machine_pb2.StateMachine.Exit.Action |
        state_machine_pb2.StateMachine.Action
    ),
    *,
    servicer: Any,
    transaction_context: TransactionContext,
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
        return await _run_call(
            action.call,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        )

    assert action.HasField("generate")

    return _run_generate(action.generate)


async def _run_actions(
    actions: Iterable[state_machine_pb2.StateMachine.Entry.Action |
                      state_machine_pb2.StateMachine.Exit.Action |
                      state_machine_pb2.StateMachine.Action],
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    state_id: str,
    state: Any,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> list[Message]:
    """Runs each of `actions`, in order. Returns each event that an
    action generated."""
    generated_events: list[Message] = []

    for action in actions:
        generated_event = await _run_action(
            action,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        )
        if generated_event is not None:
            generated_events.append(generated_event)

    return generated_events


async def _enter_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    state_id: str,
    state: Any,
) -> list[Message]:
    """Enters the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `entry`, in
    order. Returns each event that an action generated."""
    return await _run_actions(
        entry_of(
            states_by_hierarchical_state_name(state_machine)
            [hierarchical_state_name],
        ).actions,
        servicer=servicer,
        transaction_context=transaction_context,
        state_id=state_id,
        state=state,
    )


async def _exit_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    state_id: str,
    state: Any,
) -> list[Message]:
    """Exits the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `exit`, in
    order. Returns each event that an action generated."""
    return await _run_actions(
        exit_of(
            states_by_hierarchical_state_name(state_machine)
            [hierarchical_state_name],
        ).actions,
        servicer=servicer,
        transaction_context=transaction_context,
        state_id=state_id,
        state=state,
    )


async def _start(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    transaction_context: TransactionContext,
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
    ) + entered_substates(
        state_machine,
        hierarchical_state_name,
        resume=False,
        history=status.history,
    )

    generated_events: list[Message] = []
    for hierarchical_state_name in entered:
        generated_events.extend(
            await _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                transaction_context=transaction_context,
                state_id=state_id,
                state=state,
            ),
        )

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    status.active = entered[-1]

    status = _start_active_afters(state_machine, status, entered)
    status = _start_active_untils(state_machine, status, entered)

    return status, generated_events


async def _take_transition(
    state_machine: state_machine_pb2.StateMachine,
    transition: (
        state_machine_pb2.StateMachine.On |
        state_machine_pb2.StateMachine.When |
        state_machine_pb2.StateMachine.After |
        state_machine_pb2.StateMachine.Until.Outcome
    ),
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    event: Optional[Message] = None,
    request: Optional[Message] = None,
) -> tuple[state_machine_pb2.Status, list[Message]]:
    """Takes `transition`, which has fired, for `event` or `request` if
    it is an `on` transition, or for `event` if it is an outcome of an
    `until` transition: exits each state that it exits,
    innermost first, runs each of its actions, and enters each state
    that it enters, outermost first. Only an action of an `on`
    transition or of an outcome is given `event` or `request`.

    Returns the status that the state machine then has, which is
    `status` itself if the transition left it as it is: that of
    `status`, with the innermost of the states that were entered as the
    state that is active and with each state that was exited as what
    the state it is within was last in. The timer of each `after`
    transition of a state that was exited is dropped, and that of one
    that was entered starts. So is the active `until` of each `until`
    transition. Also returns each event that an action generated."""
    # The actions of the transition, which are those of its accept if
    # it is an `on`.
    actions = (
        accept_of_on(transition).actions
        if isinstance(transition, state_machine_pb2.StateMachine.On) else
        transition.actions
    )

    exited, entered = states_exited_and_entered_from_transition(
        state_machine,
        hierarchical_state_name=status.active,
        transition=transition,
        history=status.history,
    )

    generated_events: list[Message] = []

    for hierarchical_state_name in exited:
        generated_events.extend(
            await _exit_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                transaction_context=transaction_context,
                state_id=state_id,
                state=state,
            ),
        )

    generated_events.extend(
        await _run_actions(
            actions,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            event=event,
            request=request,
        ),
    )

    for hierarchical_state_name in entered:
        generated_events.extend(
            await _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
                transaction_context=transaction_context,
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

    # A timer runs only while its state is active.
    status = _drop_active_afters(status, exited)
    status = _start_active_afters(state_machine, status, entered)

    # An `until` is active only while its state is.
    status = _drop_active_untils(status, exited)
    status = _start_active_untils(state_machine, status, entered)

    return status, generated_events


def _start_active_afters(
    state_machine: state_machine_pb2.StateMachine,
    status: state_machine_pb2.Status,
    entered: list[str],
) -> state_machine_pb2.Status:
    """Returns `status` with the timer of each `after` transition of
    each state of `state_machine` that was entered, which `entered` has
    the hierarchical state name of."""
    states = states_by_hierarchical_state_name(state_machine)

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    for hierarchical_state_name in entered:
        for transition in transitions_of(states[hierarchical_state_name]):
            if transition.HasField("after"):
                status.active_afters.add(
                    state=hierarchical_state_name,
                    name=transition.after.name,
                    # The uuid of the task that is scheduled for when
                    # the timer elapses.
                    task_uuid=uuid.uuid4().bytes,
                )

    return status


def _drop_active_afters(
    status: state_machine_pb2.Status,
    exited: list[str],
) -> state_machine_pb2.Status:
    """Returns `status` without the timer of each `after` transition
    of each state that was exited, which `exited` has the hierarchical
    state name of."""
    active_afters = [
        active_after for active_after in status.active_afters
        if active_after.state not in exited
    ]

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    del status.active_afters[:]
    status.active_afters.extend(active_afters)

    return status


def _maybe_elapsed_active_after(
    state_machine: state_machine_pb2.StateMachine,
    status: state_machine_pb2.Status,
) -> Optional[state_machine_pb2.Status.ActiveAfter]:
    """Returns the timer of the `after` transition of `state_machine`
    that fires, or `None` if none does: the first whose timer has
    elapsed, of those that the innermost active state has or inherits,
    in the order that transitions are looked at."""
    states = states_by_hierarchical_state_name(state_machine)

    # A final state has no transitions and inherits none.
    if is_final(states[status.active]):
        return None

    for hierarchical_state_name in (
        hierarchical_state_name_and_superstate_names(status.active)
    ):
        for transition in transitions_of(states[hierarchical_state_name]):
            if not transition.HasField("after"):
                continue
            for active_after in status.active_afters:
                if (
                    active_after.state == hierarchical_state_name and
                    active_after.name == transition.after.name and
                    active_after.elapsed
                ):
                    return active_after

    return None


def _after_of(
    state_machine: state_machine_pb2.StateMachine,
    active_after: state_machine_pb2.Status.ActiveAfter,
) -> state_machine_pb2.StateMachine.After:
    """Returns the `after` transition of `state_machine` that
    `active_after` is of."""
    states = states_by_hierarchical_state_name(state_machine)
    state = states[active_after.state]

    # A timer has the name of its transition, which is unique among the
    # `after` transitions of its state.
    (after,) = [
        transition.after
        for transition in transitions_of(state)
        if transition.HasField("after") and
        transition.after.name == active_after.name
    ]

    return after


def _start_active_untils(
    state_machine: state_machine_pb2.StateMachine,
    status: state_machine_pb2.Status,
    entered: list[str],
) -> state_machine_pb2.Status:
    """Returns `status` with an active `until` for each `until`
    transition of each state of `state_machine` that was entered, which
    `entered` has the hierarchical state name of."""
    states = states_by_hierarchical_state_name(state_machine)

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    for hierarchical_state_name in entered:
        for transition in transitions_of(states[hierarchical_state_name]):
            if transition.HasField("until"):
                status.active_untils.add(
                    state=hierarchical_state_name,
                    method=transition.until.method,
                    # The uuid of the task that waits.
                    task_uuid=uuid.uuid4().bytes,
                )

    return status


def _drop_active_untils(
    status: state_machine_pb2.Status,
    exited: list[str],
) -> state_machine_pb2.Status:
    """Returns `status` without the active `until` of each `until`
    transition of each state that was exited, which `exited` has the
    hierarchical state name of."""
    active_untils = [
        active_until for active_until in status.active_untils
        if active_until.state not in exited
    ]

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    del status.active_untils[:]
    status.active_untils.extend(active_untils)

    return status


def _maybe_ready_active_until(
    state_machine: state_machine_pb2.StateMachine,
    status: state_machine_pb2.Status,
) -> Optional[state_machine_pb2.Status.ActiveUntil]:
    """Returns the active `until` of the `until` transition of
    `state_machine` whose method is to be run again, or `None` if
    there is none: the first that is ready, of those that the innermost
    active state has or inherits, in the order that transitions are
    looked at."""
    states = states_by_hierarchical_state_name(state_machine)

    # A final state has no transitions and inherits none.
    if is_final(states[status.active]):
        return None

    for hierarchical_state_name in (
        hierarchical_state_name_and_superstate_names(status.active)
    ):
        for transition in transitions_of(states[hierarchical_state_name]):
            if not transition.HasField("until"):
                continue
            for active_until in status.active_untils:
                if (
                    active_until.state == hierarchical_state_name and
                    active_until.method == transition.until.method and
                    active_until.ready
                ):
                    return active_until

    return None


def _until_of(
    state_machine: state_machine_pb2.StateMachine,
    active_until: state_machine_pb2.Status.ActiveUntil,
) -> state_machine_pb2.StateMachine.Until:
    """Returns the `until` transition of `state_machine` that
    `active_until` is of."""
    states = states_by_hierarchical_state_name(state_machine)
    state = states[active_until.state]

    # An active `until` has the method of its transition, which is
    # unique among the `until` transitions of its state.
    (until,) = [
        transition.until
        for transition in transitions_of(state)
        if transition.HasField("until") and
        transition.until.method == active_until.method
    ]

    return until


def maybe_active_until_ready(
    status: state_machine_pb2.Status,
    *,
    task_uuid: bytes,
) -> state_machine_pb2.Status:
    """Returns `status` with the active `until` that has `task_uuid`
    ready: its method returned an event to the task that waits. That
    is `status` itself if it has none with that uuid, which has then
    been dropped, or if that one is ready already."""
    if not any(
        active_until.task_uuid == task_uuid and not active_until.ready
        for active_until in status.active_untils
    ):
        return status

    status_copy = state_machine_pb2.Status()
    status_copy.CopyFrom(status)
    status = status_copy

    for active_until in status.active_untils:
        if active_until.task_uuid == task_uuid:
            active_until.ready = True

    return status


async def _maybe_outcome_of_until(
    until: state_machine_pb2.StateMachine.Until,
    *,
    servicer: Any,
    reader_context: ReaderContext,
    state_id: str,
    state: Any,
) -> Optional[tuple[state_machine_pb2.StateMachine.Until.Outcome, Message]]:
    """Runs the method of `until`, which is a method of `servicer`
    that is called for the state that has `state_id` with a copy of
    `state`. Returns the outcome that is taken for the event that the
    method returned, and that event: the first outcome that has the
    event and that has no `guard`, or whose `guard` holds. Returns
    `None` if the method returned no event yet."""
    returned_event = await servicer._call_state_machine_method(
        until.method,
        # The method may only read other states.
        context=reader_context,
        state_id=state_id,
        state=copy.deepcopy(state),
    )

    if returned_event is None:
        return None

    # The method returns an event that has a model as its model.
    event = _maybe_to_message(returned_event, servicer=servicer)

    if event.DESCRIPTOR.full_name not in until.generates:
        raise TypeError(
            f"The method `{until.method}` returned "
            f"`{event.DESCRIPTOR.full_name}`, but it must return `None` "
            f"or one of its events: {', '.join(until.generates)}",
        )

    for outcome in until.outcomes:
        if event.DESCRIPTOR.full_name not in outcome.events:
            continue
        if not outcome.HasField("guard"):
            return outcome, event
        # The guard is given the event, as its model if it has one.
        if await _run_guard(
            outcome.guard,
            servicer=servicer,
            reader_context=reader_context,
            state_id=state_id,
            state=state,
            keywords={"event": _maybe_to_model(event, servicer=servicer)},
        ):
            return outcome, event

    # Each event of `generates` has an outcome without a `guard`.
    raise AssertionError(
        f"No outcome of the `until` with the method `{until.method}` is "
        f"taken for the event `{event.DESCRIPTOR.full_name}`",
    )


def active_afters_started(
    state_machine: state_machine_pb2.StateMachine,
    *,
    status_before: state_machine_pb2.Status,
    status_after: state_machine_pb2.Status,
) -> list[tuple[bytes, timedelta]]:
    """Returns, for each timer of an `after` transition of
    `state_machine` that `status_after` has and `status_before` has
    not, the uuid of its task and the duration of its transition, which
    is how long from now the task is to run."""
    task_uuids_before = {
        active_after.task_uuid for active_after in status_before.active_afters
    }

    started: list[tuple[bytes, timedelta]] = []
    for active_after in status_after.active_afters:
        if active_after.task_uuid not in task_uuids_before:
            after = _after_of(state_machine, active_after)
            started.append(
                (active_after.task_uuid, after.duration.ToTimedelta()),
            )

    return started


def active_untils_started(
    *,
    status_before: state_machine_pb2.Status,
    status_after: state_machine_pb2.Status,
) -> list[bytes]:
    """Returns, for each active `until` that `status_after` has and
    `status_before` has not, the uuid of its task, which is to be
    scheduled."""
    task_uuids_before = {
        active_until.task_uuid for active_until in status_before.active_untils
    }

    return [
        active_until.task_uuid
        for active_until in status_after.active_untils
        if active_until.task_uuid not in task_uuids_before
    ]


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
async def run(
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    reader_context: ReaderContext,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> Optional[state_machine_pb2.Status]:
    ...


@overload
async def run(
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    reader_context: ReaderContext,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    event: Message,
) -> Accepted | Rejected:
    ...


@overload
async def run(
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    reader_context: ReaderContext,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    method: str,
    request: Message,
) -> Accepted | Rejected:
    ...


async def run(
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    reader_context: ReaderContext,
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
    `state`, which a call may change. A call is given
    `transaction_context`, which is that of the transaction that the
    state machine is run in, and a guard is given `reader_context`.
    The state machine has no problems."""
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

        accept_or_rejected = await maybe_factory(
            state_machine,
            servicer=servicer,
            reader_context=reader_context,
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
        queued_events = await _run_actions(
            accept.actions,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            request=request,
        )
        status, generated_events = await _start(
            state_machine,
            accept.to,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            status=status,
        )
        queued_events = queued_events + generated_events
        started_by_factory = True

        # Make the response now that the state machine has started,
        # before any event that was generated is handled.
        if accept.HasField("response"):
            response = await _run_response(
                accept.response,
                servicer=servicer,
                state_id=state_id,
                state=state,
                request=request,
            )
    elif not status.HasField("active"):
        status, generated_events = await _start(
            state_machine,
            state_machine.initial,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            status=status,
        )
        queued_events = generated_events + queued_events

    # Handle the event or the request we were given: take the
    # transition that fires for it. The request of a factory has been
    # handled already.
    if (event is not None or request is not None) and not started_by_factory:
        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            servicer=servicer,
            reader_context=reader_context,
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

        status, generated_events = await _take_transition(
            state_machine,
            on,
            servicer=servicer,
            transaction_context=transaction_context,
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
            response = await _run_response(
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


async def run_next(
    *,
    servicer: Any,
    transaction_context: TransactionContext,
    reader_context: ReaderContext,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
    active_after_task_uuid: Optional[bytes] = None,
) -> Optional[state_machine_pb2.Status]:
    """Takes the next transition of the state machine of `servicer`,
    which is that of `state` and is where `status` says, if there is
    one: a `when` transition that fires or, if there is none, the `on`
    transition that fires for the next queued event or, if no event
    is queued, an `after` transition whose timer has elapsed or, if
    there is none, an `until` transition that is active and ready. That
    event is taken from the queue; one that no transition fires for is
    dropped. Each event that an action generated is queued.

    The method of an active `until` that is ready is run again, here
    in the transaction, and the outcome for the event it returns is
    taken. If it returns no event now, it is ready no longer, and the
    task that waits goes on.

    A state machine that has not started and has an `initial` starts
    there, and takes no transition.

    Given `active_after_task_uuid`, which the task of the timer of an
    `after` transition gives, that timer has elapsed. If `status` has
    no timer with that uuid, the timer has been dropped, and nothing is
    done.

    Returns the status that the state machine then has, or `None` if
    that is `status`, which is left as it is."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    if not status.HasField("active"):
        # Only a call of a factory starts a state machine that has
        # factories, and one without states has nothing to start.
        if state_machine.WhichOneof("start") != "initial":
            return None

        status, generated_events = await _start(
            state_machine,
            state_machine.initial,
            servicer=servicer,
            transaction_context=transaction_context,
            state_id=state_id,
            state=state,
            status=status,
        )

        return _queue_events(status, generated_events)

    given_status = status

    if active_after_task_uuid is not None:
        # The timer of a state that has been exited, or that has been
        # entered again since, has been dropped.
        if not any(
            active_after.task_uuid == active_after_task_uuid
            for active_after in status.active_afters
        ):
            return None

        # The timer has elapsed.
        status_copy = state_machine_pb2.Status()
        status_copy.CopyFrom(status)
        status = status_copy

        for active_after in status.active_afters:
            if active_after.task_uuid == active_after_task_uuid:
                active_after.elapsed = True

    when = await maybe_when_transition(
        state_machine,
        hierarchical_state_name=status.active,
        servicer=servicer,
        state_id=state_id,
        state=state,
    )

    if when is not None:
        status, generated_events = await _take_transition(
            state_machine,
            when,
            servicer=servicer,
            transaction_context=transaction_context,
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

        on_or_rejected = await maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            event=next_event,
            servicer=servicer,
            reader_context=reader_context,
            state_id=state_id,
            state=state,
        )

        # An event that no transition fires for is dropped.
        if not isinstance(on_or_rejected, Rejected):
            on = cast(state_machine_pb2.StateMachine.On, on_or_rejected)
            status, generated_events = await _take_transition(
                state_machine,
                on,
                servicer=servicer,
                transaction_context=transaction_context,
                state_id=state_id,
                state=state,
                status=status,
                event=next_event,
            )
            status = _queue_events(status, generated_events)
    else:
        elapsed_active_after = _maybe_elapsed_active_after(
            state_machine,
            status,
        )

        if elapsed_active_after is not None:
            after = _after_of(state_machine, elapsed_active_after)

            # The timer is spent: its transition is taken once.
            status_copy = state_machine_pb2.Status()
            status_copy.CopyFrom(status)
            status = status_copy

            status.active_afters.remove(elapsed_active_after)

            status, generated_events = await _take_transition(
                state_machine,
                after,
                servicer=servicer,
                transaction_context=transaction_context,
                state_id=state_id,
                state=state,
                status=status,
            )
            status = _queue_events(status, generated_events)
        else:
            ready_active_until = _maybe_ready_active_until(
                state_machine,
                status,
            )

            if ready_active_until is not None:
                outcome_and_event = await _maybe_outcome_of_until(
                    _until_of(state_machine, ready_active_until),
                    servicer=servicer,
                    reader_context=reader_context,
                    state_id=state_id,
                    state=state,
                )

                status_copy = state_machine_pb2.Status()
                status_copy.CopyFrom(status)
                status = status_copy

                if outcome_and_event is None:
                    # The method returns no event now: the task that
                    # waits goes on.
                    task_uuid = ready_active_until.task_uuid
                    for active_until in status.active_untils:
                        if active_until.task_uuid == task_uuid:
                            active_until.ready = False
                else:
                    outcome, event = outcome_and_event

                    # Its transition is taken once.
                    status.active_untils.remove(ready_active_until)

                    status, generated_events = await _take_transition(
                        state_machine,
                        outcome,
                        servicer=servicer,
                        transaction_context=transaction_context,
                        state_id=state_id,
                        state=state,
                        status=status,
                        event=event,
                    )
                    status = _queue_events(status, generated_events)

    return status if status is not given_status else None


async def is_settled(
    *,
    servicer: Any,
    state_id: str,
    state: Any,
    status: state_machine_pb2.Status,
) -> bool:
    """Returns whether the state machine of `servicer`, which is that
    of `state` and is where `status` says, has settled: no event is
    queued, no `when` transition fires, no timer of an `after`
    transition has elapsed and no active `until` is ready, so
    `run_next` would do nothing."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    if not status.HasField("active"):
        return True

    if len(status.queued_events) > 0:
        return False

    if _maybe_elapsed_active_after(state_machine, status) is not None:
        return False

    if _maybe_ready_active_until(state_machine, status) is not None:
        return False

    return await maybe_when_transition(
        state_machine,
        hierarchical_state_name=status.active,
        servicer=servicer,
        state_id=state_id,
        state=state,
    ) is None
