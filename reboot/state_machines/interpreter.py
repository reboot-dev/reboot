"""Runs a state machine: starts it, and then, for as long as there is a
transition that fires, takes it, by calling the methods of the
servicer that the state machine names and changing the state and the
status."""
from google.protobuf import json_format, symbol_database
from google.protobuf.message import Message
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.api import Model, proto_to_pydantic, pydantic_to_proto
from reboot.state_machines.validation import (
    accept_of_on,
    hierarchical_state_name_and_superstate_names,
    make_hierarchical_state_name,
    maybe_guard_of_on,
    states_by_hierarchical_state_name,
)
from typing import Any, Iterable, Mapping, Optional

# How many transitions a state machine may take in one `run`. A state
# machine that takes more has a transition that keeps firing, or events
# that keep being generated, and would never come to rest.
TRANSITION_LIMIT = 1000


def _transitions(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
) -> list[state_machine_pb2.StateMachine.Transition]:
    """Returns each transition that the state of `state_machine` that has
    `hierarchical_state_name` has or inherits, in the order that they
    are looked at to find the one that fires.

    A state has its own transitions and inherits those of each state
    it is within and of the state machine, so that is the order,
    innermost state first, each in the order written. A final state
    has none and inherits none."""
    states = states_by_hierarchical_state_name(state_machine)

    if states[hierarchical_state_name].final:
        return []

    transitions: list[state_machine_pb2.StateMachine.Transition] = []
    for active_hierarchical_state_name in (
        hierarchical_state_name_and_superstate_names(hierarchical_state_name)
    ):
        transitions.extend(states[active_hierarchical_state_name].transitions)
    transitions.extend(state_machine.transitions)

    return transitions


def maybe_when_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    servicer: Any,
    state: Any,
) -> Optional[state_machine_pb2.StateMachine.When]:
    """Returns the `when` transition of `state_machine` that fires, or
    `None` if none does: the first whose `condition` holds, of those
    that the innermost active state, which has
    `hierarchical_state_name`, has or inherits. `state_machine` has no
    problems.

    A `condition` is a method of `servicer` that is called with
    `state`, and only if what it returns decides whether a transition
    fires."""
    for transition in _transitions(
        state_machine,
        hierarchical_state_name=hierarchical_state_name,
    ):
        if not transition.HasField("when"):
            continue
        condition = getattr(servicer, transition.when.condition.inline.method)
        if condition(state):
            return transition.when

    return None


def maybe_on_transition(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
    event_or_request: Message,
    servicer: Any,
    state: Any,
    method: Optional[str] = None,
) -> Optional[state_machine_pb2.StateMachine.On]:
    """Returns the `on` transition of `state_machine` that fires for
    `event_or_request`, or `None` if none does: the first for that
    event that has no `guard`, or whose `guard` holds, of those that
    the innermost active state, which has `hierarchical_state_name`,
    has or inherits. `state_machine` has no problems.

    `event_or_request` is an event, or, if `method` is given, the
    request of a call of that method, and the transition is then the
    first that the method triggers instead.

    A `guard` is a method of `servicer` that is called with `state`
    and `event_or_request`, and only if what it returns decides
    whether a transition fires."""
    for transition in _transitions(
        state_machine,
        hierarchical_state_name=hierarchical_state_name,
    ):
        if not transition.HasField("on"):
            continue
        # A call of a method only fires a transition that the method
        # triggers, and an event only one that the event triggers.
        # With a `method`, `event_or_request` is its request.
        if method is not None:
            if (
                transition.on.WhichOneof("trigger") != "method" or
                transition.on.method.name != method
            ):
                continue
        elif (
            transition.on.WhichOneof("trigger") != "event" or
            transition.on.event.name != event_or_request.DESCRIPTOR.full_name
        ):
            continue
        guard = maybe_guard_of_on(transition.on)
        if guard is None:
            return transition.on
        guard_method = getattr(servicer, guard.inline.method)
        # The guard gets the event or the request as its model, if it
        # has one.
        if guard_method(
            state,
            _maybe_to_model(event_or_request, servicer=servicer),
        ):
            return transition.on

    return None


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
    while len(state.states) > 0:
        substate = make_hierarchical_state_name(
            state.initial,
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
    """Returns the model of each event and of each request that has
    one, by its message: the `__state_machine_models__` of `servicer`,
    which a servicer of a Pydantic API has."""
    return getattr(servicer, "__state_machine_models__", {})


def _maybe_to_model(event: Message, *, servicer: Any) -> Message | Model:
    """Returns `event` as its model, or `event` itself if it has no
    model."""
    model = _models(servicer).get(type(event))

    if model is None:
        return event

    return proto_to_pydantic(event, model)


def _maybe_to_message(event: Message | Model, *, servicer: Any) -> Message:
    """Returns `event`, which is a message or the model of an event,
    as a message."""
    for message, model in _models(servicer).items():
        if isinstance(event, model):
            return pydantic_to_proto(event, model, message)

    assert isinstance(event, Message)

    return event


def _run_call(
    call: state_machine_pb2.StateMachine.Call,
    *,
    servicer: Any,
    state: Any,
    event_or_request: Optional[Message],
) -> Optional[Message]:
    """Calls the method of `servicer` that `call` names with `state`,
    and with `event_or_request` if the call is given one. Returns the
    event that the method generates by returning it, if it returns
    one."""
    method = getattr(servicer, call.inline.method)

    if event_or_request is None:
        generated_event = method(state)
    else:
        # The method gets the event or the request as its model, if
        # it has one.
        generated_event = method(
            state,
            _maybe_to_model(event_or_request, servicer=servicer),
        )

    if generated_event is None:
        return None

    # The method returns an event that has a model as its model.
    return _maybe_to_message(generated_event, servicer=servicer)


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


def _run_action(
    action: (
        state_machine_pb2.StateMachine.Entry.Action |
        state_machine_pb2.StateMachine.Exit.Action |
        state_machine_pb2.StateMachine.Action
    ),
    *,
    servicer: Any,
    state: Any,
    event_or_request: Optional[Message],
) -> Optional[Message]:
    """Runs `action`, which is a `call` or a `generate`: an action of
    an `entry` or an `exit` of a state, or of a transition. A
    `call` is given `event_or_request` if there is one. Returns the
    event that the action generated, if it generated one."""
    if action.HasField("call"):
        return _run_call(
            action.call,
            servicer=servicer,
            state=state,
            event_or_request=event_or_request,
        )

    assert action.HasField("generate")

    return _run_generate(action.generate)


def _run_actions(
    actions: Iterable[state_machine_pb2.StateMachine.Entry.Action |
                      state_machine_pb2.StateMachine.Exit.Action |
                      state_machine_pb2.StateMachine.Action],
    *,
    servicer: Any,
    state: Any,
    event_or_request: Optional[Message],
) -> list[Message]:
    """Runs each of `actions`, in order. Returns each event that an
    action generated."""
    generated_events: list[Message] = []

    for action in actions:
        generated_event = _run_action(
            action,
            servicer=servicer,
            state=state,
            event_or_request=event_or_request,
        )
        if generated_event is not None:
            generated_events.append(generated_event)

    return generated_events


def _enter_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    state: Any,
) -> list[Message]:
    """Enters the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `entry`, in
    order. If it is a final state of the state machine itself, the
    state machine is then exited. Returns each event that an action
    generated."""
    generated_events = _run_actions(
        states_by_hierarchical_state_name(state_machine)
        [hierarchical_state_name].entry.actions,
        servicer=servicer,
        state=state,
        event_or_request=None,
    )

    if _is_final_state_of_state_machine(
        state_machine,
        hierarchical_state_name,
    ):
        # No action of a final state returns an event, so there is
        # nothing left for the state machine to do.
        assert len(generated_events) == 0

        # Exit the state machine: run each action of its `exit`, in
        # order. None of them returns an event.
        generated_events = _run_actions(
            state_machine.exit.actions,
            servicer=servicer,
            state=state,
            event_or_request=None,
        )

        assert len(generated_events) == 0

    return generated_events


def _exit_state(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
    *,
    servicer: Any,
    state: Any,
) -> list[Message]:
    """Exits the state of `state_machine` that has
    `hierarchical_state_name`: runs each action of its `exit`, in
    order. Returns each event that an action generated."""
    return _run_actions(
        states_by_hierarchical_state_name(state_machine)
        [hierarchical_state_name].exit.actions,
        servicer=servicer,
        state=state,
        event_or_request=None,
    )


def _is_final_state_of_state_machine(
    state_machine: state_machine_pb2.StateMachine,
    hierarchical_state_name: str,
) -> bool:
    """Returns whether the state that has `hierarchical_state_name` is
    a final state of `state_machine` itself, rather than one within
    another state."""
    superstate_names = hierarchical_state_name_and_superstate_names(
        hierarchical_state_name,
    )[1:]

    states = states_by_hierarchical_state_name(state_machine)

    return len(superstate_names) == 0 and states[hierarchical_state_name].final


def _start(
    state_machine: state_machine_pb2.StateMachine,
    *,
    servicer: Any,
    state: Any,
    status: state_machine_pb2.Status,
) -> tuple[state_machine_pb2.Status, list[Message]]:
    """Starts `state_machine`, which has states and, as `status` says, has
    not started: enters the state machine, and then its `initial` and on
    into the states within that, outermost first. A state machine that
    has entered a final state of its own by then is exited.

    Returns the status that the state machine then has, which is that
    of `status` with the innermost of the states that were entered as
    the state that is active, and each event that an action generated.
    """
    generated_events = _run_actions(
        state_machine.entry.actions,
        servicer=servicer,
        state=state,
        event_or_request=None,
    )

    entered = [state_machine.initial] + _entered_substates(
        state_machine,
        state_machine.initial,
        resume=False,
        history=status.history,
    )

    for hierarchical_state_name in entered:
        generated_events.extend(
            _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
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
    state: Any,
    status: state_machine_pb2.Status,
    event_or_request: Optional[Message],
) -> tuple[state_machine_pb2.Status, list[Message]]:
    """Takes `transition`, which has fired, for `event_or_request` if
    it is an `on` transition: exits each state that it exits,
    innermost first, runs each of its actions, and enters each state
    that it enters, outermost first. Only an action of an `on`
    transition is given `event_or_request`. A state machine that has
    entered a final state of its own by then is exited.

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
                state=state,
            ),
        )

    generated_events.extend(
        _run_actions(
            actions,
            servicer=servicer,
            state=state,
            event_or_request=event_or_request,
        ),
    )

    for hierarchical_state_name in entered:
        generated_events.extend(
            _enter_state(
                state_machine,
                hierarchical_state_name,
                servicer=servicer,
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


def run(
    *,
    servicer: Any,
    state: Any,
    status: state_machine_pb2.Status,
    method: Optional[str] = None,
    event_or_request: Optional[Message] = None,
) -> tuple[Optional[state_machine_pb2.Status], bool]:
    """Runs the state machine of `servicer`, which is that of `state`
    and is where `status` says, until it has nothing left to do. Returns
    the status that the state machine then has, or `None` if that is
    `status`, which is left as it is, and whether `event_or_request` was
    accepted: whether a transition fired for it.

    A state machine that has not started starts. Then
    `event_or_request`, if there is one, is handled: the `on`
    transition that fires for it, if any, is taken. Then each event
    that an action generated is
    handled, in order, those of the latest transition first: the `on`
    transition that fires for it, if any, is taken; an event that no
    transition fires for is dropped. Before the first of those events
    and after each one, every `when` transition that fires is taken.

    `event_or_request` is an event, or, if `method` is given, the
    request of a call of that method, and what is taken for it is then
    the `on` transition that the method triggers and that fires.

    `servicer` has the state machine as its `__state_machine__`, and
    the methods that the state machine names, each of which is called
    with `state`, which it may change. The state machine has no
    problems."""
    state_machine: state_machine_pb2.StateMachine = (
        servicer.__state_machine__
    )

    # A state machine without states has nothing to start, and nothing
    # that could fire.
    if len(state_machine.states) == 0:
        return None, False

    # The status that we were given, to tell at the end whether the
    # state machine has come to another: nothing changes a status, so
    # the state machine is where it was if and only if `status` is still
    # this one.
    given_status = status

    # The events that actions generated and that have yet to be
    # handled, the next one first.
    queued_events: list[Message] = []

    if not status.HasField("active"):
        status, generated_events = _start(
            state_machine,
            servicer=servicer,
            state=state,
            status=status,
        )
        queued_events = generated_events + queued_events

    transitions_taken = 0

    def count_transition_or_fail_if_possible_infinite_loop() -> None:
        nonlocal transitions_taken
        transitions_taken += 1
        if transitions_taken > TRANSITION_LIMIT:
            raise RuntimeError(
                f"A state machine has taken more than {TRANSITION_LIMIT} "
                "transitions without coming to rest; does it have a `when` "
                "transition whose condition keeps holding, or events that "
                "keep being generated?",
            )

    # Handle the event or the request we were given first: take the
    # transition that fires for it, if any. The loop below does
    # whatever follows.
    accepted = False

    if event_or_request is not None:
        on = maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            event_or_request=event_or_request,
            servicer=servicer,
            state=state,
            method=method,
        )

        if on is not None:
            status, generated_events = _take_transition(
                state_machine,
                on,
                servicer=servicer,
                state=state,
                status=status,
                event_or_request=event_or_request,
            )
            queued_events = generated_events + queued_events
            count_transition_or_fail_if_possible_infinite_loop()
            accepted = True

    while True:
        while (
            when := maybe_when_transition(
                state_machine,
                hierarchical_state_name=status.active,
                servicer=servicer,
                state=state,
            )
        ) is not None:
            status, generated_events = _take_transition(
                state_machine,
                when,
                servicer=servicer,
                state=state,
                status=status,
                event_or_request=None,
            )
            queued_events = generated_events + queued_events
            count_transition_or_fail_if_possible_infinite_loop()

        if len(queued_events) == 0:
            break

        # Take the next queued event.
        next_event = queued_events.pop(0)

        on = maybe_on_transition(
            state_machine,
            hierarchical_state_name=status.active,
            event_or_request=next_event,
            servicer=servicer,
            state=state,
        )

        if on is not None:
            status, generated_events = _take_transition(
                state_machine,
                on,
                servicer=servicer,
                state=state,
                status=status,
                event_or_request=next_event,
            )
            queued_events = generated_events + queued_events
            count_transition_or_fail_if_possible_infinite_loop()

    return status if status is not given_status else None, accepted
