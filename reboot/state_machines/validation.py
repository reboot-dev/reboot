"""Checks a `rbt.v1alpha1.state_machines.StateMachine` message against the
rules that the message alone can break, without running anything.

A state is identified by its hierarchical state name: the names of the
states it is within, outermost first, and then its own name, separated
by `/`. The state `WAITING` within the state `FOO` is `FOO/WAITING`,
and a state of the state machine itself is just its own name.
"""
from __future__ import annotations

import itertools
import keyword
import re
from rbt.v1alpha1.state_machines import state_machine_pb2
from typing import Iterable, Iterator, Optional, overload

# What separates the names in a hierarchical state name, as in
# "FOO/WAITING".
_HIERARCHICAL_STATE_NAME_SEPARATOR = "/"


def make_hierarchical_state_name(
    state_name: str,
    *,
    hierarchical_superstate_name: Optional[str],
) -> str:
    """Returns the hierarchical state name of the state named
    `state_name`. `hierarchical_superstate_name` is the hierarchical
    state name of the state that it is a substate of, or `None` if it
    is a state of the state machine itself."""
    if hierarchical_superstate_name is None:
        return state_name
    return (
        f"{hierarchical_superstate_name}"
        f"{_HIERARCHICAL_STATE_NAME_SEPARATOR}{state_name}"
    )


def _hierarchical_state_names(
    states: Iterable[state_machine_pb2.StateMachine.State],
    *,
    hierarchical_superstate_name: Optional[str],
) -> list[str]:
    """Returns the hierarchical state name of each of `states`, and of
    every state within them. `hierarchical_superstate_name` is the
    hierarchical state name of the state that `states` are the
    substates of, or `None` if they are the states of the state machine
    itself."""
    hierarchical_state_names: list[str] = []

    for state in states:
        hierarchical_state_name = make_hierarchical_state_name(
            state.name,
            hierarchical_superstate_name=hierarchical_superstate_name,
        )
        hierarchical_state_names.append(hierarchical_state_name)
        hierarchical_state_names.extend(
            _hierarchical_state_names(
                state.states,
                hierarchical_superstate_name=hierarchical_state_name,
            ),
        )

    return hierarchical_state_names


# A name in snake case: words of lower case letters and digits that are
# joined by `_`, the first of which starts with a letter, as in
# "is_paid_in_full".
_SNAKE_CASE = re.compile(r"[a-z][a-z0-9]*(_[a-z0-9]+)*")


def _method_name_problem(method: str) -> Optional[str]:
    """Returns what is wrong with `method` as the name of a method of
    a state type's implementation, to follow "which" in a message, or
    `None` if nothing is. A state machine names a method the way that it
    is implemented in Python."""
    if _SNAKE_CASE.fullmatch(method) is None:
        return "is not in snake case, as `is_paid_in_full` is"
    if keyword.iskeyword(method):
        return "is a Python keyword"
    return None


def _check_call(call: state_machine_pb2.StateMachine.Call) -> list[str]:
    """Returns every problem with `call`: it has a description, and it
    names a method, by a name that a method can have."""
    problems: list[str] = []

    if not call.description.strip():
        problems.append("the `call` has no `description`")

    if not call.inline.method:
        problems.append("the `call` has no `method`")
    else:
        problem = _method_name_problem(call.inline.method)
        if problem is not None:
            problems.append(
                f"the `call` has the method `{call.inline.method}`, which "
                f"{problem}",
            )

    return problems


def _check_generate(
    generate: state_machine_pb2.StateMachine.Generate,
) -> list[str]:
    """Returns every problem with `generate`: it has an event."""
    problems: list[str] = []

    if not generate.event:
        problems.append("the `generate` has no `event`")

    return problems


@overload
def _check_initial(
    *,
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    ...


@overload
def _check_initial(
    *,
    state: state_machine_pb2.StateMachine.State,
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_initial(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: Optional[state_machine_pb2.StateMachine.State] = None,
    hierarchical_state_name: Optional[str] = None,
) -> list[str]:
    """Returns every problem with where `state_machine`, or `state`, and
    every state within it, is entered: one that has substates has an
    `initial` that names one of them, and one without has none.
    `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        initial = state_machine.initial
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        initial = state.initial
        substates = state.states

    problems: list[str] = []

    substate_names = [substate.name for substate in substates]
    if len(substate_names) == 0:
        if initial:
            problems.append(
                f"{subject} has `initial: \"{initial}\"` but no states",
            )
    elif not initial:
        problems.append(f"{subject} has states but no `initial`")
    elif initial not in substate_names:
        problems.append(
            f"`initial: \"{initial}\"` of {subject} is not one of its states",
        )

    for substate in substates:
        problems.extend(
            _check_initial(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


@overload
def _check_state_names(
    *,
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    ...


@overload
def _check_state_names(
    *,
    state: state_machine_pb2.StateMachine.State,
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_state_names(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: Optional[state_machine_pb2.StateMachine.State] = None,
    hierarchical_state_name: Optional[str] = None,
) -> list[str]:
    """Returns every problem with the names of the substates of
    `state_machine`, or of `state`, and of every state within it: each
    substate has a name, which does not contain `/`, and no two
    substates of one state have the same name.
    `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        substates = state.states

    problems: list[str] = []

    # How many substates have each name.
    count_by_name: dict[str, int] = {}
    for substate in substates:
        count_by_name[substate.name
                     ] = (count_by_name.get(substate.name, 0) + 1)

    for name, count in count_by_name.items():
        if name == "":
            # However many substates have no name, that is one problem,
            # and the checks of a name below do not apply.
            problems.append(f"{subject} has a state without a `name`")
            continue
        if _HIERARCHICAL_STATE_NAME_SEPARATOR in name:
            # Otherwise the state `B` within the state `A` and a state
            # named "A/B" would have the same hierarchical state name.
            problems.append(
                f"{subject} has a state named '{name}', but a state's "
                f"name cannot contain `{_HIERARCHICAL_STATE_NAME_SEPARATOR}`",
            )
        if count > 1:
            problems.append(
                f"{subject} has more than one state named '{name}'",
            )

    for substate in substates:
        problems.extend(
            _check_state_names(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


@overload
def _check_transitions(
    *,
    state_machine: state_machine_pb2.StateMachine,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    ...


@overload
def _check_transitions(
    *,
    state: state_machine_pb2.StateMachine.State,
    hierarchical_state_name: str,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    ...


def _check_transitions(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: Optional[state_machine_pb2.StateMachine.State] = None,
    hierarchical_state_name: Optional[str] = None,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    """Returns every problem with the transitions of `state_machine`, or
    of `state`, and of every state within it: each transition is an
    `on` or a `when`, an `on` has an event and its guard, if it has
    one, names a method, a `when` has a description and a condition
    that names a method, each by a name that a method can have, each
    action of either is a `call` or a
    `generate`, and the `to` of either, if it has one, is the
    hierarchical state name of a state. `hierarchical_state_name` is
    that of `state`, and `all_hierarchical_state_names` are those of
    every state of the state machine."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        transitions = state_machine.transitions
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        transitions = state.transitions
        substates = state.states

    problems: list[str] = []

    for transition in transitions:
        match transition.WhichOneof("transition"):
            case "on":
                # What triggers the transition: an event or a method.
                if transition.on.WhichOneof("trigger") == "method":
                    method = transition.on.method
                    if not method.name:
                        problems.append(
                            f"the `method` of an `on` transition of {subject} "
                            "has no `name`",
                        )
                    else:
                        problem = _method_name_problem(method.name)
                        if problem is not None:
                            problems.append(
                                f"an `on` transition of {subject} has the "
                                f"method `{method.name}`, which {problem}",
                            )
                    if method.WhichOneof("outcome") is None:
                        problems.append(
                            f"the `method` of an `on` transition of {subject} "
                            "has no `accept`",
                        )
                elif not transition.on.event.name:
                    problems.append(
                        f"an `on` transition of {subject} has no `event`",
                    )
                elif not transition.on.event.HasField("accept"):
                    problems.append(
                        f"the `event` of an `on` transition of {subject} "
                        "has no `accept`",
                    )
                # What the transition does once it has fired.
                accept = accept_of_on(transition.on)
                if transition.on.HasField("guard"):
                    if not transition.on.guard.description.strip():
                        problems.append(
                            "the `guard` of an `on` transition of "
                            f"{subject} has no `description`",
                        )
                    guard_method = transition.on.guard.inline.method
                    if not guard_method:
                        problems.append(
                            "the `guard` of an `on` transition of "
                            f"{subject} has no `method`",
                        )
                    else:
                        problem = _method_name_problem(guard_method)
                        if problem is not None:
                            problems.append(
                                "the `guard` of an `on` transition of "
                                f"{subject} has the method "
                                f"`{guard_method}`, which {problem}",
                            )
                if (
                    accept.HasField("to") and
                    accept.to not in all_hierarchical_state_names
                ):
                    problems.append(
                        f"`to: \"{accept.to}\"` of an `on` "
                        f"transition of {subject} is not the hierarchical "
                        "state name of a state",
                    )
                for action in accept.actions:
                    match action.WhichOneof("action"):
                        case "call":
                            for problem in _check_call(action.call):
                                problems.append(
                                    f"in an `on` transition of {subject}: "
                                    f"{problem}",
                                )
                        case "generate":
                            for problem in _check_generate(action.generate):
                                problems.append(
                                    f"in an `on` transition of {subject}: "
                                    f"{problem}",
                                )
                        case _:
                            problems.append(
                                "an action of an `on` transition of "
                                f"{subject} is neither a `call` nor a "
                                "`generate`",
                            )
            case "when":
                if not transition.when.description.strip():
                    problems.append(
                        f"a `when` transition of {subject} has no "
                        "`description`",
                    )
                match transition.when.condition.WhichOneof("condition"):
                    case "inline":
                        condition_method = (
                            transition.when.condition.inline.method
                        )
                        if not condition_method:
                            problems.append(
                                "the `condition` of a `when` transition of "
                                f"{subject} has no `method`",
                            )
                        else:
                            problem = _method_name_problem(condition_method)
                            if problem is not None:
                                problems.append(
                                    "the `condition` of a `when` transition "
                                    f"of {subject} has the method "
                                    f"`{condition_method}`, which {problem}",
                                )
                    case _:
                        problems.append(
                            f"a `when` transition of {subject} has no "
                            "`condition`",
                        )
                if (
                    transition.when.HasField("to") and
                    transition.when.to not in all_hierarchical_state_names
                ):
                    problems.append(
                        f"`to: \"{transition.when.to}\"` of a `when` "
                        f"transition of {subject} is not the hierarchical "
                        "state name of a state",
                    )
                for action in transition.when.actions:
                    match action.WhichOneof("action"):
                        case "call":
                            for problem in _check_call(action.call):
                                problems.append(
                                    f"in a `when` transition of {subject}: "
                                    f"{problem}",
                                )
                        case "generate":
                            for problem in _check_generate(action.generate):
                                problems.append(
                                    f"in a `when` transition of {subject}: "
                                    f"{problem}",
                                )
                        case _:
                            problems.append(
                                "an action of a `when` transition of "
                                f"{subject} is neither a `call` nor a "
                                "`generate`",
                            )
            case _:
                problems.append(
                    f"a transition of {subject} is neither an `on` nor a "
                    "`when`",
                )

    for substate in substates:
        problems.extend(
            _check_transitions(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
                all_hierarchical_state_names=all_hierarchical_state_names,
            ),
        )

    return problems


@overload
def _check_entry(
    *,
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    ...


@overload
def _check_entry(
    *,
    state: state_machine_pb2.StateMachine.State,
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_entry(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: Optional[state_machine_pb2.StateMachine.State] = None,
    hierarchical_state_name: Optional[str] = None,
) -> list[str]:
    """Returns every problem with the `entry` of `state_machine`, or of
    `state`, and of every state within it: each action of it is a
    `call` or a `generate`. `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        entry_actions = state_machine.entry.actions
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        entry_actions = state.entry.actions
        substates = state.states

    problems: list[str] = []

    for action in entry_actions:
        match action.WhichOneof("action"):
            case "call":
                for problem in _check_call(action.call):
                    problems.append(f"in an `entry` of {subject}: {problem}")
            case "generate":
                for problem in _check_generate(action.generate):
                    problems.append(f"in an `entry` of {subject}: {problem}")
            case _:
                problems.append(
                    f"an action of the `entry` of {subject} is neither a "
                    "`call` nor a `generate`",
                )

    for substate in substates:
        problems.extend(
            _check_entry(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


@overload
def _check_exit(
    *,
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    ...


@overload
def _check_exit(
    *,
    state: state_machine_pb2.StateMachine.State,
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_exit(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: Optional[state_machine_pb2.StateMachine.State] = None,
    hierarchical_state_name: Optional[str] = None,
) -> list[str]:
    """Returns every problem with the `exit` of `state_machine`, or of
    `state`, and of every state within it: each action of it is a
    `call` or a `generate`, and none of the state machine's own
    generates an event.
    `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        exit_actions = state_machine.exit.actions
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        exit_actions = state.exit.actions
        substates = state.states

    problems: list[str] = []

    for action in exit_actions:
        match action.WhichOneof("action"):
            case "call":
                for problem in _check_call(action.call):
                    problems.append(f"in an `exit` of {subject}: {problem}")
            case "generate":
                for problem in _check_generate(action.generate):
                    problems.append(f"in an `exit` of {subject}: {problem}")
            case _:
                problems.append(
                    f"an action of the `exit` of {subject} is neither a "
                    "`call` nor a `generate`",
                )

    # The state machine is exited when it has entered a final state of
    # its own, and a final state has no transitions: none would fire
    # for an event that is generated then.
    if state_machine is not None and any(
        action.HasField("generate") or
        (action.HasField("call") and len(action.call.inline.generates) > 0)
        for action in exit_actions
    ):
        problems.append(
            "the state machine cannot generate an event in an `exit`: it is "
            "in a final state by then, so no transition fires for the event",
        )

    for substate in substates:
        problems.extend(
            _check_exit(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _check_final(
    state: state_machine_pb2.StateMachine.State,
    *,
    hierarchical_state_name: str,
) -> list[str]:
    """Returns every problem with `state`, and with every state within
    it, being final: a final state has no `generate`, no `call` that may
    generate, no `exit`, no transitions and no substates.
    `hierarchical_state_name` is that of `state`."""
    problems: list[str] = []

    if state.final:
        # An event that is generated on entering a final state is
        # handled in that state, which has no transitions, so it is
        # dropped.
        if any(
            action.WhichOneof("action") == "generate" or (
                action.WhichOneof("action") == "call" and
                len(action.call.inline.generates) > 0
            ) for action in state.entry.actions
        ):
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot "
                "generate an event",
            )
        # A final state is never left, so an `exit` of one never runs.
        if state.HasField("exit"):
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot have "
                "an `exit`",
            )
        if len(state.transitions) > 0:
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot have "
                "transitions",
            )
        if len(state.states) > 0:
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot "
                "have states",
            )

    for substate in state.states:
        problems.extend(
            _check_final(
                substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    substate.name,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _states_and_substates(
    states: Iterable[state_machine_pb2.StateMachine.State],
) -> Iterator[state_machine_pb2.StateMachine.State]:
    """Yields each of `states`, and every state within them."""
    for state in states:
        yield state
        yield from _states_and_substates(state.states)


def states_by_hierarchical_state_name(
    state_machine: state_machine_pb2.StateMachine,
) -> dict[str, state_machine_pb2.StateMachine.State]:
    """Returns each state of `state_machine`, and every state within
    them, by its hierarchical state name."""
    # `_hierarchical_state_names` and `_states_and_substates` both go
    # through the states in the order they are written, each state
    # before the states within it, so the two line up.
    return dict(
        zip(
            _hierarchical_state_names(
                state_machine.states,
                hierarchical_superstate_name=None,
            ),
            _states_and_substates(state_machine.states),
        ),
    )


def hierarchical_state_name_and_superstate_names(
    hierarchical_state_name: str,
) -> list[str]:
    """Returns `hierarchical_state_name` and that of each state it is
    within, innermost first: "FOO/BAR/BAZ", "FOO/BAR", then "FOO"."""
    hierarchical_state_names = [hierarchical_state_name]
    while _HIERARCHICAL_STATE_NAME_SEPARATOR in hierarchical_state_names[-1]:
        hierarchical_state_names.append(
            hierarchical_state_names[-1].rpartition(
                _HIERARCHICAL_STATE_NAME_SEPARATOR,
            )[0],
        )
    return hierarchical_state_names


def _entry_actions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Entry.Action]:
    """Yields every action of the `entry` of `state_machine` and of
    every state within it."""
    yield from state_machine.entry.actions
    for state in _states_and_substates(state_machine.states):
        yield from state.entry.actions


def _exit_actions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Exit.Action]:
    """Yields every action of the `exit` of `state_machine` and of
    every state within it."""
    yield from state_machine.exit.actions
    for state in _states_and_substates(state_machine.states):
        yield from state.exit.actions


def _transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Transition]:
    """Yields every transition of `state_machine` and of every state
    within it."""
    yield from state_machine.transitions
    for state in _states_and_substates(state_machine.states):
        yield from state.transitions


def on_transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.On]:
    """Yields every `on` transition of `state_machine` and of every state
    within it."""
    for transition in _transitions(state_machine):
        if transition.WhichOneof("transition") == "on":
            yield transition.on


def accept_of_on(
    on: state_machine_pb2.StateMachine.On,
) -> (
    state_machine_pb2.StateMachine.On.Event.Accept |
    state_machine_pb2.StateMachine.On.Method.Accept
):
    """Returns what `on` does once it has fired, which has its `to`,
    its `actions` and its `resume`: the `accept` of its `method` if a
    method triggers it, and that of its `event` if an event does."""
    if on.WhichOneof("trigger") == "method":
        return on.method.accept

    return on.event.accept


def event_methods(
    state_machine: state_machine_pb2.StateMachine,
) -> set[str]:
    """Returns each event method of `state_machine`: each method that
    triggers an `on` transition of it or of a state within it."""
    return {
        on.method.name
        for on in on_transitions(state_machine)
        if on.WhichOneof("trigger") == "method"
    }


def when_transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.When]:
    """Yields every `when` transition of `state_machine` and of every
    state within it."""
    for transition in _transitions(state_machine):
        if transition.WhichOneof("transition") == "when":
            yield transition.when


def _entry_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an `entry`."""
    for action in _entry_actions(state_machine):
        if action.WhichOneof("action") == "call":
            yield action.call


def _exit_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an `exit`."""
    for action in _exit_actions(state_machine):
        if action.WhichOneof("action") == "call":
            yield action.call


def _on_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an action of an `on` transition."""
    for on in on_transitions(state_machine):
        for action in accept_of_on(on).actions:
            if action.WhichOneof("action") == "call":
                yield action.call


def _when_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an action of a `when` transition."""
    for when in when_transitions(state_machine):
        for action in when.actions:
            if action.WhichOneof("action") == "call":
                yield action.call


def calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it: each one that is an `entry`, an `exit`, or an action of an
    `on` or a `when` transition."""
    yield from _entry_calls(state_machine)
    yield from _exit_calls(state_machine)
    yield from _on_calls(state_machine)
    yield from _when_calls(state_machine)


def _generates(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Generate]:
    """Yields every `generate` of `state_machine` and of every state within
    it: each one that is an `entry`, an `exit`, or an action of an
    `on` or a `when` transition."""
    for entry_action in _entry_actions(state_machine):
        if entry_action.WhichOneof("action") == "generate":
            yield entry_action.generate

    for exit_action in _exit_actions(state_machine):
        if exit_action.WhichOneof("action") == "generate":
            yield exit_action.generate

    for on in on_transitions(state_machine):
        for action in accept_of_on(on).actions:
            if action.WhichOneof("action") == "generate":
                yield action.generate

    for when in when_transitions(state_machine):
        for action in when.actions:
            if action.WhichOneof("action") == "generate":
                yield action.generate


def _own_and_inherited_transitions(
    state_machine: state_machine_pb2.StateMachine,
    *,
    hierarchical_state_name: str,
) -> list[state_machine_pb2.StateMachine.Transition]:
    """Returns each transition of the state of `state_machine` that has
    `hierarchical_state_name`: its own, and those it inherits from
    every state it is within and from the state machine."""
    states = states_by_hierarchical_state_name(state_machine)

    transitions: list[state_machine_pb2.StateMachine.Transition] = []
    for name in hierarchical_state_name_and_superstate_names(
        hierarchical_state_name,
    ):
        transitions.extend(states[name].transitions)
    transitions.extend(state_machine.transitions)

    return transitions


def _check_activities(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with the activities of `state_machine`:
    each says what it does, has a method and generates an event, a
    state that has one is not final and has no states, only an `on`
    transition for an event that it generates leaves the state, the
    state has an `on` transition for each event that it generates, and
    nothing else generates one of those events."""
    problems: list[str] = []

    # Each event that a `generate` generates or a `call` may generate.
    generated_events = {
        generate.event for generate in _generates(state_machine)
    }
    for call in calls(state_machine):
        generated_events.update(call.inline.generates)

    for hierarchical_state_name, state in states_by_hierarchical_state_name(
        state_machine,
    ).items():
        if not state.HasField("activity"):
            continue

        subject = f"state `{hierarchical_state_name}`"
        activity = state.activity
        events_of_activity = set(activity.inline.generates)

        if activity.description.strip() == "":
            problems.append(
                f"the `activity` of {subject} has no `description`",
            )
        if activity.inline.method == "":
            problems.append(f"the `activity` of {subject} has no `method`")
        # An activity ends by generating an event.
        if len(events_of_activity) == 0:
            problems.append(f"the `activity` of {subject} generates no event")

        # A final state is where the state machine has nothing left to
        # do.
        if state.final:
            problems.append(
                f"{subject} is final and cannot have an `activity`",
            )
        if len(state.states) > 0:
            problems.append(
                f"{subject} has an `activity` and cannot have states",
            )

        # Only an event that the activity generates leaves the state,
        # so that the activity is never left running after its state
        # was exited.
        events_of_on_transitions: set[str] = set()
        for transition in _own_and_inherited_transitions(
            state_machine,
            hierarchical_state_name=hierarchical_state_name,
        ):
            match transition.WhichOneof("transition"):
                case "when":
                    if transition.when.HasField("to"):
                        problems.append(
                            f"a `when` transition leaves {subject}, which "
                            "has an `activity`: only an `on` transition for "
                            "an event that the `activity` generates can "
                            "leave it",
                        )
                case "on":
                    on = transition.on
                    if on.WhichOneof("trigger") == "event":
                        events_of_on_transitions.add(on.event.name)
                    if not accept_of_on(on).HasField("to"):
                        continue
                    if on.WhichOneof("trigger") == "method":
                        problems.append(
                            "an `on` transition for the method "
                            f"`{on.method.name}` leaves {subject}, which "
                            "has an `activity`: only an `on` transition for "
                            "an event that the `activity` generates can "
                            "leave it",
                        )
                    elif on.event.name not in events_of_activity:
                        problems.append(
                            "an `on` transition for the event "
                            f"`{on.event.name}` leaves {subject}, which has "
                            "an `activity`: only an `on` transition for an "
                            "event that the `activity` generates can leave "
                            "it",
                        )

        for event in sorted(events_of_activity):
            # An event that no transition is on would be dropped.
            if event not in events_of_on_transitions:
                problems.append(
                    f"the `activity` of {subject} generates the event "
                    f"`{event}`, but {subject} has no `on` transition for "
                    "it",
                )
            # An event that something else generated could leave the
            # state while the activity is still running.
            if event in generated_events:
                problems.append(
                    f"the event `{event}` is generated by the `activity` of "
                    f"{subject} and cannot also be generated by a `call` or "
                    "a `generate`",
                )

    return problems


def _check_events(state_machine: state_machine_pb2.StateMachine) -> list[str]:
    """Returns every problem with the events of `state_machine`: each
    event that it mentions, as the event of an `on` transition, as one
    that it generates or as one that an activity generates, is one of
    its `events`, and each event that it generates is the event of an
    `on` transition."""
    problems: list[str] = []

    events_of_on_transitions = {
        on.event.name for on in on_transitions(state_machine)
    }

    # The event of each `generate`, and each event that a `call` may
    # generate.
    generated_events = {
        generate.event for generate in _generates(state_machine)
    }
    for call in calls(state_machine):
        generated_events.update(call.inline.generates)

    # An `on` or a `generate` that has no event has an empty `event`
    # field, which was collected above as the empty string. That is not
    # an event, so it is left out.
    events_of_on_transitions.discard("")
    generated_events.discard("")

    events_of_activities = {
        event for state in _states_and_substates(state_machine.states)
        for event in state.activity.inline.generates
    }

    mentioned_events = (
        events_of_on_transitions | generated_events | events_of_activities
    )

    for event in sorted(mentioned_events - set(state_machine.events)):
        problems.append(
            f"the state machine mentions the event `{event}`, which is not "
            "one of its `events`",
        )

    for event in sorted(generated_events - events_of_on_transitions):
        problems.append(
            f"the state machine generates the event `{event}`, but has no "
            "`on` transition for it",
        )

    return problems


def _check_methods(state_machine: state_machine_pb2.StateMachine) -> list[str]:
    """Returns every problem with the methods of `state_machine`: no
    method is named by two of a `condition`, a `guard`, a `call` and
    an `activity`,
    none of them is also an event method,
    and no method is named both by a `call` that is given an event and
    by one that is given none."""
    problems: list[str] = []

    condition_methods = {
        when.condition.inline.method
        for when in when_transitions(state_machine)
    }
    guard_methods = {
        on.guard.inline.method for on in on_transitions(state_machine)
    }
    call_methods = {call.inline.method for call in calls(state_machine)}
    activity_methods = {
        state.activity.inline.method
        for state in _states_and_substates(state_machine.states)
    }

    # The methods that the state machine names, by what names them,
    # as a message says it.
    methods = {
        "a `condition`": condition_methods,
        "a `guard`": guard_methods,
        "a `call`": call_methods,
        "an `activity`": activity_methods,
    }

    # A `condition`, a `guard`, a `call` or an `activity` that has no
    # method, an `on` that has no `guard`, and a state that has no
    # `activity`, has an empty `method` field, which was collected
    # above as the empty string. That is not a method, so it is left
    # out.
    for methods_named_the_same_way in methods.values():
        methods_named_the_same_way.discard("")

    # Each two of them, once.
    for one, other in itertools.combinations(methods, 2):
        for method in sorted(methods[one] & methods[other]):
            problems.append(
                f"the method `{method}` is both {one} and {other}",
            )

    # An event method is an RPC of the state type, whose body is
    # generated, and a `condition`, a `guard`, a `call` or an
    # `activity` is a method that the servicer implements.
    for method in sorted(event_methods(state_machine)):
        for other, other_methods in methods.items():
            if method in other_methods:
                problems.append(
                    "an `on` transition specifies a method named "
                    f"`{method}` which conflicts with {other} with the same "
                    "name",
                )

    # A `call` that is an action of an `on` transition is given the
    # event of the transition, and every other `call` is given no
    # event. A method takes an event or it does not, so every `call`
    # that names it must agree on whether it is given one.
    methods_given_event = {
        call.inline.method for call in _on_calls(state_machine)
    }
    methods_given_no_event = {
        call.inline.method for call in itertools.chain(
            _entry_calls(state_machine),
            _exit_calls(state_machine),
            _when_calls(state_machine),
        )
    }
    for method in sorted(methods_given_event & methods_given_no_event):
        # As above, a `call` that has no method is left out.
        if method != "":
            problems.append(
                f"the method `{method}` is a `call` of an `on` transition, "
                "which is given the event, and a `call` of an `entry`, an "
                "`exit` or a `when` transition, which is given no event",
            )

    return problems


def _check_states_are_reachable(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with reaching the states of `state_machine`:
    each state is reachable. A state is reachable by being the
    `initial` of the state machine or of a state that a transition goes
    to, by being the `to` of a transition that can fire, or by having
    a reachable state within it. A transition can fire once a state
    that has it, or inherits it, is reachable: one that has no states
    within it and is not final. Whether a `guard` or a `condition`
    ever holds is not considered."""
    problems: list[str] = []

    states = states_by_hierarchical_state_name(state_machine)

    # The hierarchical state names that an `initial` or a `to` leads
    # to: those that have been followed, and those still to follow.
    followed: set[str] = set()
    to_follow: list[str] = []
    # A state machine without states has no `initial` to follow.
    if len(state_machine.states) > 0:
        to_follow.append(state_machine.initial)

    while len(to_follow) > 0:
        hierarchical_state_name = to_follow.pop()
        if hierarchical_state_name in followed:
            continue
        followed.add(hierarchical_state_name)

        state = states[hierarchical_state_name]

        if len(state.states) > 0:
            # A state that has states within it is entered at its
            # `initial`.
            to_follow.append(
                make_hierarchical_state_name(
                    state.initial,
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            )
        elif not state.final:
            # The hierarchical state name of each state that this one
            # is within, outermost first: "FOO" and "FOO/BAR" for
            # "FOO/BAR/BAZ".
            hierarchical_superstate_names: list[str] = []
            state_names = hierarchical_state_name.split(
                _HIERARCHICAL_STATE_NAME_SEPARATOR,
            )
            for superstate_name in state_names[:-1]:
                hierarchical_superstate_names.append(
                    make_hierarchical_state_name(
                        superstate_name,
                        hierarchical_superstate_name=(
                            hierarchical_superstate_names[-1]
                            if len(hierarchical_superstate_names) > 0 else None
                        ),
                    ),
                )

            # A state that is not final has its own transitions and
            # inherits those of every state it is within, and of the
            # state machine, so each of them can fire.
            transitions = list(state_machine.transitions)
            transitions.extend(state.transitions)
            for hierarchical_superstate_name in hierarchical_superstate_names:
                transitions.extend(
                    states[hierarchical_superstate_name].transitions,
                )

            for transition in transitions:
                match transition.WhichOneof("transition"):
                    case "on":
                        accept = accept_of_on(transition.on)
                        if accept.HasField("to"):
                            to_follow.append(accept.to)
                    case "when":
                        if transition.when.HasField("to"):
                            to_follow.append(transition.when.to)

    # A state is reachable if an `initial` or a `to` led to it or to a
    # state within it.
    reachable = {
        hierarchical_state_name for hierarchical_state_name in states if any(
            followed_hierarchical_state_name == hierarchical_state_name or
            followed_hierarchical_state_name.startswith(
                hierarchical_state_name + _HIERARCHICAL_STATE_NAME_SEPARATOR,
            ) for followed_hierarchical_state_name in followed
        )
    }

    for hierarchical_state_name in states:
        if hierarchical_state_name not in reachable:
            problems.append(
                f"state `{hierarchical_state_name}` is unreachable: no "
                "`initial` and no transition that can fire leads to it",
            )

    return problems


def check_state_machine(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with `state_machine`, each as a message for
    the state machine's author. A state machine without problems returns
    none."""
    problems: list[str] = []

    problems.extend(_check_state_names(state_machine=state_machine))
    problems.extend(_check_initial(state_machine=state_machine))
    problems.extend(_check_entry(state_machine=state_machine))
    problems.extend(_check_exit(state_machine=state_machine))
    problems.extend(
        _check_transitions(
            state_machine=state_machine,
            all_hierarchical_state_names=frozenset(
                _hierarchical_state_names(
                    state_machine.states,
                    hierarchical_superstate_name=None,
                ),
            ),
        ),
    )
    for state in state_machine.states:
        problems.extend(
            _check_final(
                state,
                hierarchical_state_name=make_hierarchical_state_name(
                    state.name,
                    hierarchical_superstate_name=None,
                ),
            ),
        )
    problems.extend(_check_activities(state_machine))
    problems.extend(_check_events(state_machine))
    problems.extend(_check_methods(state_machine))
    # Which states are reachable follows from every `initial` and
    # every `to`, so it is only worked out for a state machine that has
    # no other problem.
    if len(problems) == 0:
        problems.extend(_check_states_are_reachable(state_machine))

    return problems
