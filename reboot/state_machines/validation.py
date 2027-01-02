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
from datetime import timedelta
from rbt.v1alpha1.state_machines import state_machine_pb2
from typing import (
    Any,
    Iterable,
    Iterator,
    Mapping,
    Optional,
    Sequence,
    overload,
)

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


def maybe_activity_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> Optional[state_machine_pb2.StateMachine.Activity.Read |
              state_machine_pb2.StateMachine.Activity.Write]:
    """Returns the read activity or the write activity of `state`, or
    `None` if `state` is not an `activity` or is one that is neither."""
    if state.WhichOneof("kind") != "activity":
        return None
    # Within an `interruptible` an `activity` is a read activity.
    if isinstance(
        state,
        state_machine_pb2.StateMachine.Interruptible.State,
    ):
        return state.activity
    match state.activity.WhichOneof("kind"):
        case "read":
            return state.activity.read
        case "write":
            return state.activity.write
        case _:
            return None


def _kind_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> Optional[state_machine_pb2.StateMachine.Idle |
              state_machine_pb2.StateMachine.Interruptible |
              state_machine_pb2.StateMachine.Uninterruptible |
              state_machine_pb2.StateMachine.Activity.Read |
              state_machine_pb2.StateMachine.Activity.Write]:
    """Returns what `state` is as its kind, which holds its name, its
    description, its `entry` and its `exit`, or `None` if it has no
    kind. For an `activity` that is its read or its write activity."""
    kind = state.WhichOneof("kind")
    if kind is None:
        return None
    if kind == "activity":
        return maybe_activity_of(state)
    return getattr(state, kind)


def name_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> str:
    """Returns the name of `state`, which its kind holds."""
    kind = _kind_of(state)
    return kind.name if kind is not None else ""


def entry_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> state_machine_pb2.StateMachine.Entry:
    """Returns the `entry` of `state`, which its kind holds."""
    kind = _kind_of(state)
    if kind is None:
        return state_machine_pb2.StateMachine.Entry()
    return kind.entry


def exit_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> state_machine_pb2.StateMachine.Exit:
    """Returns the `exit` of `state`, which its kind holds."""
    kind = _kind_of(state)
    if kind is None:
        return state_machine_pb2.StateMachine.Exit()
    return kind.exit


def substates_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> Sequence[state_machine_pb2.StateMachine.Interruptible.State |
              state_machine_pb2.StateMachine.Uninterruptible.State]:
    """Returns the states within `state`. An `idle` state has none."""
    kind = state.WhichOneof("kind")
    if kind in ("interruptible", "uninterruptible"):
        return getattr(state, kind).states
    return []


def initial_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> str:
    """Returns the name of the state within `state` that it is entered
    at. An `idle` state has none."""
    kind = state.WhichOneof("kind")
    if kind in ("interruptible", "uninterruptible"):
        return getattr(state, kind).initial
    return ""


def transitions_of(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> Sequence[state_machine_pb2.StateMachine.Transition]:
    """Returns the transitions of `state` itself. An `uninterruptible`
    state has none, and neither has a write activity."""
    kind = state.WhichOneof("kind")
    if kind in ("idle", "interruptible"):
        return getattr(state, kind).transitions
    activity = maybe_activity_of(state)
    if isinstance(activity, state_machine_pb2.StateMachine.Activity.Read):
        return activity.transitions
    return []


def is_final(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
) -> bool:
    """Returns whether `state` is final, which only an `idle` state can
    be."""
    return state.idle.final


def _hierarchical_state_names(
    states: Iterable[state_machine_pb2.StateMachine.Interruptible.State |
                     state_machine_pb2.StateMachine.Uninterruptible.State],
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
            name_of(state),
            hierarchical_superstate_name=hierarchical_superstate_name,
        )
        hierarchical_state_names.append(hierarchical_state_name)
        hierarchical_state_names.extend(
            _hierarchical_state_names(
                substates_of(state),
                hierarchical_superstate_name=hierarchical_state_name,
            ),
        )

    return hierarchical_state_names


# A name in snake case: words of lower case letters and digits that are
# joined by `_`, the first of which starts with a letter, as in
# "is_paid_in_full".
_SNAKE_CASE = re.compile(r"[a-z][a-z0-9]*(_[a-z0-9]+)*")

# A name in screaming snake case: words of capital letters and digits
# that are joined by `_`, the first of which starts with a letter, as
# in "PAID_IN_FULL".
_SCREAMING_SNAKE_CASE = re.compile(r"[A-Z][A-Z0-9]*(_[A-Z0-9]+)*")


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
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_initial(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State | None
    ) = None,
    hierarchical_state_name: Optional[str] = None,
) -> list[str]:
    """Returns every problem with where `state_machine`, or `state`, and
    every state within it, is entered: a state says what kind of state
    it is, an `interruptible` or an `uninterruptible` state has
    substates, one that has substates has an `initial` that names one
    of them, and one without has none. `hierarchical_state_name` is
    that of `state`."""
    # `subject` is what a message calls the state machine or the state.
    if state_machine is not None:
        subject = "the state machine"
        initial = state_machine.initial
        substates = state_machine.states
    else:
        assert state is not None and hierarchical_state_name is not None
        subject = f"state `{hierarchical_state_name}`"
        initial = initial_of(state)
        substates = substates_of(state)

    problems: list[str] = []

    kind = state.WhichOneof("kind") if state is not None else None

    # A substate says what kind it is. The kinds that it can be depend
    # on what it is within. However many substates have no kind, that
    # is one problem.
    for substate in substates:
        if (
            substate.WhichOneof("kind") == "activity" and
            maybe_activity_of(substate) is None
        ):
            problems.append(
                f"{subject} has an `activity` that is neither a `read` nor "
                "a `write`",
            )
            break

    for substate in substates:
        if substate.WhichOneof("kind") is None:
            kinds = [
                f"an `{field.name}`"
                for field in substate.DESCRIPTOR.oneofs_by_name["kind"].fields
            ]
            problems.append(
                f"{subject} has a state with no kind: it must be "
                f"{', '.join(kinds[:-1])} or {kinds[-1]}",
            )
            break

    substate_names = [
        name_of(substate)
        for substate in substates
        if _kind_of(substate) is not None
    ]
    if len(substate_names) == 0:
        if initial:
            problems.append(
                f"{subject} has `initial: \"{initial}\"` but no states",
            )
        elif kind in ("interruptible", "uninterruptible"):
            problems.append(f"{subject} is an `{kind}` but has no states")
    elif (
        state_machine is not None and
        state_machine.WhichOneof("start") == "factories"
    ):
        # A state machine that a factory starts has no `initial`.
        pass
    elif not initial:
        problems.append(
            f"{subject} has states but no `initial`" +
            (" and no `factories`" if state_machine is not None else ""),
        )
    elif initial not in substate_names:
        problems.append(
            f"`initial: \"{initial}\"` of {subject} is not one of its states",
        )

    for substate in substates:
        problems.extend(
            _check_initial(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _check_state_descriptions(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with the descriptions of the states of
    `state_machine`: each state has one."""
    problems: list[str] = []

    for hierarchical_state_name, state in (
        states_by_hierarchical_state_name(state_machine).items()
    ):
        kind = _kind_of(state)
        # A state with no kind or no name is reported as that, and
        # there is no name to call it by here.
        if kind is None or not name_of(state):
            continue
        if not kind.description.strip():
            problems.append(
                f"state `{hierarchical_state_name}` has no `description`",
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
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    hierarchical_state_name: str,
) -> list[str]:
    ...


def _check_state_names(
    *,
    state_machine: Optional[state_machine_pb2.StateMachine] = None,
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State | None
    ) = None,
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
        substates = substates_of(state)

    problems: list[str] = []

    # How many substates have each name.
    count_by_name: dict[str, int] = {}
    for substate in substates:
        # A substate with no kind has no name to check.
        if _kind_of(substate) is None:
            continue
        name = name_of(substate)
        count_by_name[name] = count_by_name.get(name, 0) + 1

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
        elif _SCREAMING_SNAKE_CASE.fullmatch(name) is None:
            problems.append(
                f"{subject} has a state named '{name}', but a state's "
                "name must be in screaming snake case, like `PAID_IN_FULL`",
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
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _check_transitions(
    *,
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    hierarchical_state_name: str,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    """Returns every problem with the transitions of `state` and of
    every state within it: each transition is an
    `on`, a `when`, an `after` or an `until`, an `on` has an event and
    its guard, if it has
    one, names a method, a `when` has a description and a condition
    that names a method, each by a name that a method can have, each
    action of either is a `call` or a
    `generate`, and the `to` of either, if it has one, is the
    hierarchical state name of a state. An `until` has a description,
    a method and `generates`, and an outcome without a guard for each
    event of those. `hierarchical_state_name` is
    that of `state`, and `all_hierarchical_state_names` are those of
    every state of the state machine."""
    # `subject` is what a message calls the state.
    subject = f"state `{hierarchical_state_name}`"
    transitions = transitions_of(state)
    substates = substates_of(state)

    problems: list[str] = []

    # The name of each `after` transition so far.
    after_names: set[str] = set()

    # The method of each `until` transition so far.
    until_methods: set[str] = set()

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
                    if method.WhichOneof("decision") is None:
                        problems.append(
                            f"the `method` of an `on` transition of {subject} "
                            "has neither an `accept` nor a `reject`",
                        )
                    elif (
                        method.WhichOneof("decision") == "reject" and
                        not method.reject.error
                    ):
                        problems.append(
                            f"the `reject` of an `on` transition of {subject} "
                            "has no `error`",
                        )
                    if method.accept.HasField("response"):
                        response = method.accept.response
                        if not response.description.strip():
                            problems.append(
                                "the `response` of an `on` transition of "
                                f"{subject} has no `description`",
                            )
                        if not response.inline.method:
                            problems.append(
                                "the `response` of an `on` transition of "
                                f"{subject} has no `method`",
                            )
                        else:
                            problem = _method_name_problem(
                                response.inline.method,
                            )
                            if problem is not None:
                                problems.append(
                                    "the `response` of an `on` transition "
                                    f"of {subject} has the method "
                                    f"`{response.inline.method}`, which "
                                    f"{problem}",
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
                guard = maybe_guard_of_on(transition.on)
                if guard is not None:
                    problems.extend(
                        _check_guard(
                            guard,
                            subject=f"an `on` transition of {subject}",
                        ),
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
            case "after":
                if not transition.after.name:
                    problems.append(
                        f"an `after` transition of {subject} has no `name`",
                    )
                elif transition.after.name in after_names:
                    problems.append(
                        f"{subject} has more than one `after` transition "
                        f"named '{transition.after.name}'",
                    )
                after_names.add(transition.after.name)
                match = _SCREAMING_SNAKE_CASE.fullmatch(transition.after.name)
                if transition.after.name and match is None:
                    problems.append(
                        f"{subject} has an `after` transition named "
                        f"'{transition.after.name}', but its name must be in "
                        "screaming snake case, like `EXPIRE_SOON`",
                    )
                if not transition.after.description.strip():
                    problems.append(
                        f"an `after` transition of {subject} has no "
                        "`description`",
                    )
                if not transition.after.HasField("duration"):
                    problems.append(
                        f"an `after` transition of {subject} has no "
                        "`duration`",
                    )
                elif transition.after.duration.ToTimedelta() <= timedelta():
                    problems.append(
                        f"the `duration` of an `after` transition of "
                        f"{subject} must be more than zero",
                    )
                if (
                    transition.after.HasField("to") and
                    transition.after.to not in all_hierarchical_state_names
                ):
                    problems.append(
                        f"`to: \"{transition.after.to}\"` of an `after` "
                        f"transition of {subject} is not the hierarchical "
                        "state name of a state",
                    )
                for action in transition.after.actions:
                    match action.WhichOneof("action"):
                        case "call":
                            for problem in _check_call(action.call):
                                problems.append(
                                    f"in an `after` transition of {subject}: "
                                    f"{problem}",
                                )
                        case "generate":
                            for problem in _check_generate(action.generate):
                                problems.append(
                                    f"in an `after` transition of {subject}: "
                                    f"{problem}",
                                )
                        case _:
                            problems.append(
                                "an action of an `after` transition of "
                                f"{subject} is neither a `call` nor a "
                                "`generate`",
                            )
            case "until":
                until = transition.until
                if not until.description.strip():
                    problems.append(
                        f"an `until` transition of {subject} has no "
                        "`description`",
                    )
                if not until.method:
                    problems.append(
                        f"an `until` transition of {subject} has no `method`",
                    )
                else:
                    problem = _method_name_problem(until.method)
                    if problem is not None:
                        problems.append(
                            f"an `until` transition of {subject} has the "
                            f"method `{until.method}`, which {problem}",
                        )
                    # A state waits on a method once, and the method
                    # tells the `until` transitions of a state apart.
                    if until.method in until_methods:
                        problems.append(
                            f"{subject} has more than one `until` "
                            f"transition with the method `{until.method}`",
                        )
                    until_methods.add(until.method)
                if len(until.generates) == 0:
                    problems.append(
                        f"an `until` transition of {subject} has no "
                        "`generates`",
                    )
                # Each event that an outcome without a guard has had so
                # far: that outcome is always taken for the event.
                events_always_taken: set[str] = set()
                for outcome in until.outcomes:
                    if len(outcome.events) == 0:
                        problems.append(
                            "an outcome of an `until` transition of "
                            f"{subject} has no `events`",
                        )
                    for event in outcome.events:
                        if event not in until.generates:
                            problems.append(
                                "an outcome of an `until` transition of "
                                f"{subject} has the event `{event}`, which is "
                                "not one of the `generates` of the transition",
                            )
                        elif event in events_always_taken:
                            problems.append(
                                "an outcome of an `until` transition of "
                                f"{subject} has the event `{event}` and is "
                                "never taken for it, because an outcome "
                                "before it has the event and no `guard`",
                            )
                    if outcome.HasField("guard"):
                        problems.extend(
                            _check_guard(
                                outcome.guard,
                                subject=(
                                    "an outcome of an `until` transition of "
                                    f"{subject}"
                                ),
                            ),
                        )
                    else:
                        events_always_taken.update(outcome.events)
                    if not outcome.to:
                        problems.append(
                            "an outcome of an `until` transition of "
                            f"{subject} has no `to`",
                        )
                    elif outcome.to not in all_hierarchical_state_names:
                        problems.append(
                            f"`to: \"{outcome.to}\"` of an outcome of an "
                            f"`until` transition of {subject} is not the "
                            "hierarchical state name of a state",
                        )
                    for action in outcome.actions:
                        match action.WhichOneof("action"):
                            case "call":
                                for problem in _check_call(action.call):
                                    problems.append(
                                        "in an outcome of an `until` "
                                        f"transition of {subject}: {problem}",
                                    )
                            case "generate":
                                for problem in _check_generate(
                                    action.generate,
                                ):
                                    problems.append(
                                        "in an outcome of an `until` "
                                        f"transition of {subject}: {problem}",
                                    )
                            case _:
                                problems.append(
                                    "an action of an outcome of an `until` "
                                    f"transition of {subject} is neither a "
                                    "`call` nor a `generate`",
                                )
                # Whatever the method returns, an outcome is taken.
                for event in until.generates:
                    if event not in events_always_taken:
                        problems.append(
                            f"an `until` transition of {subject} generates "
                            f"the event `{event}`, but has no outcome "
                            "without a `guard` for it",
                        )
            case _:
                problems.append(
                    f"a transition of {subject} is neither an `on`, a "
                    "`when`, an `after` nor an `until`",
                )

    # A transition whose guard has `errors`, and a `reject` that has
    # no guard, always decides the call, so no later transition for
    # the same event method is ever reached. Each event method that
    # is decided, with what decides it.
    decided_by: dict[str, str] = {}
    for transition in transitions:
        on = transition.on
        if on.WhichOneof("trigger") != "method" or not on.method.name:
            continue
        if on.method.name in decided_by:
            problems.append(
                f"an `on` transition of {subject} for the method "
                f"`{on.method.name}` is never reached: it comes after "
                f"{decided_by[on.method.name]}",
            )
        elif on.method.HasField("guard") and _guard_holds_or_fails_call(
            on.method.guard,
        ):
            decided_by[on.method.name] = "one whose `guard` has `errors`"
        elif (
            on.method.WhichOneof("decision") == "reject" and
            not on.method.HasField("guard")
        ):
            decided_by[on.method.name] = "a `reject` that has no `guard`"

    for substate in substates:
        problems.extend(
            _check_transitions(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
                all_hierarchical_state_names=all_hierarchical_state_names,
            ),
        )

    return problems


def _check_actions(
    actions: Iterable[state_machine_pb2.StateMachine.Action],
    *,
    subject: str,
) -> list[str]:
    """Returns every problem with `actions`: each is a `call` or a
    `generate`. `subject` is what a message calls what has them."""
    problems: list[str] = []

    for action in actions:
        match action.WhichOneof("action"):
            case "call":
                for problem in _check_call(action.call):
                    problems.append(f"in {subject}: {problem}")
            case "generate":
                for problem in _check_generate(action.generate):
                    problems.append(f"in {subject}: {problem}")
            case _:
                problems.append(
                    f"an action of {subject} is neither a `call` nor a "
                    "`generate`",
                )

    return problems


def _check_failed_or_interrupted(
    failed_or_interrupted: (
        state_machine_pb2.StateMachine.Activity.Failed |
        state_machine_pb2.StateMachine.Activity.Write.AtMostOnce.Interrupted
    ),
    *,
    subject: str,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    """Returns every problem with the `failed` or the `interrupted` of
    an activity: it has a `to`, which is the hierarchical state name of
    a state, and each action of it is a `call` or a `generate`.
    `subject` is what a message calls it."""
    problems: list[str] = []

    if not failed_or_interrupted.to:
        problems.append(f"{subject} has no `to`")
    elif failed_or_interrupted.to not in all_hierarchical_state_names:
        problems.append(
            f"`to: \"{failed_or_interrupted.to}\"` of {subject} is not the "
            "hierarchical state name of a state",
        )
    problems.extend(
        _check_actions(failed_or_interrupted.actions, subject=subject),
    )

    return problems


def _check_retries(
    read_or_at_least_once: (
        state_machine_pb2.StateMachine.Activity.Read |
        state_machine_pb2.StateMachine.Activity.Write.AtLeastOnce
    ),
    *,
    subject: str,
) -> list[str]:
    """Returns every problem with the `retries` of a read activity or
    of the `at_least_once` of a write activity: it is written.
    `subject` is what a message calls the activity."""
    # No default: with 0, an activity fails that one more attempt
    # might have saved, so that has to be written.
    if not read_or_at_least_once.HasField("retries"):
        return [f"{subject} has no `retries`: write `retries: 0` for none"]

    return []


def _check_skip_effect_validation_reason(
    read_or_at_least_once: (
        state_machine_pb2.StateMachine.Activity.Read |
        state_machine_pb2.StateMachine.Activity.Write.AtLeastOnce
    ),
    *,
    subject: str,
) -> list[str]:
    """Returns every problem with the `skip_effect_validation_reason`
    of a read activity or of the `at_least_once` of a write activity:
    one that is written is not empty. `subject` is what a message
    calls the activity."""
    if (
        read_or_at_least_once.HasField("skip_effect_validation_reason") and
        not read_or_at_least_once.skip_effect_validation_reason.strip()
    ):
        return [f"the `skip_effect_validation_reason` of {subject} is empty"]

    return []


def _check_activities(
    state_machine: state_machine_pb2.StateMachine,
    *,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    """Returns every problem with the activity of each state of
    `state_machine` that has one: it has a method, by a name that a
    method can have, `generates`, an outcome without a guard for each
    event of those, and a `failed`. A read activity and an at least
    once write activity say their `retries`. A write activity has a
    `per_attempt_timeout` and says whether it is at least once or at
    most once, and an at most once one has an `interrupted`.
    `all_hierarchical_state_names` are those of every state of the
    state machine."""
    problems: list[str] = []

    for hierarchical_state_name, state in (
        states_by_hierarchical_state_name(state_machine).items()
    ):
        activity = maybe_activity_of(state)
        if activity is None:
            continue

        # `subject` is what a message calls the activity.
        subject = f"the activity of state `{hierarchical_state_name}`"

        if not activity.method:
            problems.append(f"{subject} has no `method`")
        else:
            problem = _method_name_problem(activity.method)
            if problem is not None:
                problems.append(
                    f"{subject} has the method `{activity.method}`, which "
                    f"{problem}",
                )

        if len(activity.generates) == 0:
            problems.append(f"{subject} has no `generates`")

        # Each event that an outcome without a guard has had so far:
        # that outcome is always taken for the event.
        events_always_taken: set[str] = set()
        for outcome in activity.outcomes:
            if len(outcome.events) == 0:
                problems.append(f"an outcome of {subject} has no `events`")
            for event in outcome.events:
                if event not in activity.generates:
                    problems.append(
                        f"an outcome of {subject} has the event `{event}`, "
                        "which is not one of the `generates` of the activity",
                    )
                elif event in events_always_taken:
                    problems.append(
                        f"an outcome of {subject} has the event `{event}` "
                        "and is never taken for it, because an outcome "
                        "before it has the event and no `guard`",
                    )
            if outcome.HasField("guard"):
                problems.extend(
                    _check_guard(
                        outcome.guard,
                        subject=f"an outcome of {subject}",
                    ),
                )
            else:
                events_always_taken.update(outcome.events)
            if not outcome.to:
                problems.append(f"an outcome of {subject} has no `to`")
            elif outcome.to not in all_hierarchical_state_names:
                problems.append(
                    f"`to: \"{outcome.to}\"` of an outcome of {subject} is "
                    "not the hierarchical state name of a state",
                )
            problems.extend(
                _check_actions(
                    outcome.actions,
                    subject=f"an outcome of {subject}",
                ),
            )
        # Whatever the method returns, an outcome is taken.
        for event in activity.generates:
            if event not in events_always_taken:
                problems.append(
                    f"{subject} generates the event `{event}`, but has no "
                    "outcome without a `guard` for it",
                )

        if not activity.HasField("failed"):
            problems.append(f"{subject} has no `failed`")
        else:
            problems.extend(
                _check_failed_or_interrupted(
                    activity.failed,
                    subject=f"the `failed` of {subject}",
                    all_hierarchical_state_names=all_hierarchical_state_names,
                ),
            )

        if isinstance(
            activity,
            state_machine_pb2.StateMachine.Activity.Read,
        ):
            problems.extend(_check_retries(activity, subject=subject))
            problems.extend(
                _check_skip_effect_validation_reason(
                    activity,
                    subject=subject,
                ),
            )
            if (
                activity.HasField("per_attempt_timeout") and
                activity.per_attempt_timeout.ToTimedelta() <= timedelta()
            ):
                problems.append(
                    f"the `per_attempt_timeout` of {subject} must be more "
                    "than zero",
                )
            continue

        # A write activity.
        if not activity.HasField("per_attempt_timeout"):
            problems.append(
                f"{subject} is a write activity and has no "
                "`per_attempt_timeout`",
            )
        elif activity.per_attempt_timeout.ToTimedelta() <= timedelta():
            problems.append(
                f"the `per_attempt_timeout` of {subject} must be more than "
                "zero",
            )
        match activity.WhichOneof("attempts"):
            case "at_least_once":
                problems.extend(
                    _check_retries(activity.at_least_once, subject=subject),
                )
                problems.extend(
                    _check_skip_effect_validation_reason(
                        activity.at_least_once,
                        subject=subject,
                    ),
                )
            case "at_most_once":
                if not activity.at_most_once.HasField("interrupted"):
                    problems.append(
                        f"{subject} is at most once and has no `interrupted`",
                    )
                else:
                    problems.extend(
                        _check_failed_or_interrupted(
                            activity.at_most_once.interrupted,
                            subject=f"the `interrupted` of {subject}",
                            all_hierarchical_state_names=(
                                all_hierarchical_state_names
                            ),
                        ),
                    )
            case _:
                problems.append(
                    f"{subject} is a write activity and is neither "
                    "`at_least_once` nor `at_most_once`",
                )

    return problems


def _check_factories(
    state_machine: state_machine_pb2.StateMachine,
    *,
    all_hierarchical_state_names: frozenset[str],
) -> list[str]:
    """Returns every problem with the factories of `state_machine`:
    there is one, each names a method, by a name that a method can
    have, and has an `accept` or a `reject`, a `reject` has an error,
    an `accept` has a `to` that is the hierarchical state name of a
    state and no `resume`, its `response`, if it has one, has a
    description and names a method, and each of its actions is a
    `call` or a `generate`.
    `all_hierarchical_state_names` are those of every state of the
    state machine."""
    problems: list[str] = []

    if state_machine.WhichOneof("start") != "factories":
        return problems

    factories = state_machine.factories.methods

    if len(factories) == 0:
        problems.append("the state machine has `factories` but no factory")

    for factory in factories:
        # `subject` is what a message calls the factory.
        subject = f"the factory `{factory.name}`"
        if not factory.name:
            subject = "a factory"
            problems.append("a factory has no `name`")
        else:
            problem = _method_name_problem(factory.name)
            if problem is not None:
                problems.append(
                    f"a factory has the method `{factory.name}`, which "
                    f"{problem}",
                )
        if factory.HasField("guard"):
            problems.extend(_check_guard(factory.guard, subject=subject))
        match factory.WhichOneof("decision"):
            case "reject":
                if not factory.reject.error:
                    problems.append(
                        f"the `reject` of {subject} has no `error`",
                    )
            case "accept":
                accept = factory.accept
                # A factory starts the state machine, so it says where.
                if not accept.to:
                    problems.append(f"the `accept` of {subject} has no `to`")
                elif accept.to not in all_hierarchical_state_names:
                    problems.append(
                        f"`to: \"{accept.to}\"` of {subject} is not the "
                        "hierarchical state name of a state",
                    )
                # Nothing was active before, so there is no state to
                # go back to.
                if accept.resume:
                    problems.append(
                        f"the `accept` of {subject} has `resume`, but a "
                        "factory starts the state machine, so there is "
                        "nothing to resume",
                    )
                if accept.HasField("response"):
                    response = accept.response
                    if not response.description.strip():
                        problems.append(
                            f"the `response` of {subject} has no "
                            "`description`",
                        )
                    if not response.inline.method:
                        problems.append(
                            f"the `response` of {subject} has no `method`",
                        )
                    else:
                        problem = _method_name_problem(response.inline.method)
                        if problem is not None:
                            problems.append(
                                f"the `response` of {subject} has the method "
                                f"`{response.inline.method}`, which {problem}",
                            )
                for action in accept.actions:
                    match action.WhichOneof("action"):
                        case "call":
                            for problem in _check_call(action.call):
                                problems.append(f"in {subject}: {problem}")
                        case "generate":
                            for problem in _check_generate(action.generate):
                                problems.append(f"in {subject}: {problem}")
                        case _:
                            problems.append(
                                f"an action of {subject} is neither a `call` "
                                "nor a `generate`",
                            )
            case _:
                problems.append(
                    f"{subject} has neither an `accept` nor a `reject`",
                )

    # A factory whose guard has `errors`, and a `reject` that has no
    # guard, always decides the call, so no later factory for the same
    # method is ever reached. Each method that is decided, with what
    # decides it.
    decided_by: dict[str, str] = {}
    for factory in factories:
        if not factory.name:
            continue
        if factory.name in decided_by:
            problems.append(
                f"a factory for the method `{factory.name}` is never "
                f"reached: it comes after {decided_by[factory.name]}",
            )
        elif (
            factory.HasField("guard") and
            _guard_holds_or_fails_call(factory.guard)
        ):
            decided_by[factory.name] = "one whose `guard` has `errors`"
        elif (
            factory.WhichOneof("decision") == "reject" and
            not factory.HasField("guard")
        ):
            decided_by[factory.name] = "a `reject` that has no `guard`"

    return problems


def _check_entry(
    *,
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    hierarchical_state_name: str,
) -> list[str]:
    """Returns every problem with the `entry` of `state` and of every
    state within it: each action of it is a `call` or a `generate`.
    `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state.
    subject = f"state `{hierarchical_state_name}`"
    entry_actions = entry_of(state).actions
    substates = substates_of(state)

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
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _check_exit(
    *,
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    hierarchical_state_name: str,
) -> list[str]:
    """Returns every problem with the `exit` of `state` and of every
    state within it: each action of it is a `call` or a `generate`.
    `hierarchical_state_name` is that of `state`."""
    # `subject` is what a message calls the state.
    subject = f"state `{hierarchical_state_name}`"
    exit_actions = exit_of(state).actions
    substates = substates_of(state)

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

    for substate in substates:
        problems.extend(
            _check_exit(
                state=substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _check_final(
    state: (
        state_machine_pb2.StateMachine.Interruptible.State |
        state_machine_pb2.StateMachine.Uninterruptible.State
    ),
    *,
    hierarchical_state_name: str,
) -> list[str]:
    """Returns every problem with `state`, and with every state within
    it, being final: a final state has no `generate`, no `call` that may
    generate, no `exit` and no transitions.
    `hierarchical_state_name` is that of `state`."""
    problems: list[str] = []

    if is_final(state):
        # An event that is generated on entering a final state is
        # handled in that state, which has no transitions, so it is
        # dropped.
        if any(
            action.WhichOneof("action") == "generate" or (
                action.WhichOneof("action") == "call" and
                len(action.call.inline.generates) > 0
            ) for action in entry_of(state).actions
        ):
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot "
                "generate an event",
            )
        # A final state is never left, so an `exit` of one never runs.
        if state.idle.HasField("exit"):
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot have "
                "an `exit`",
            )
        if len(transitions_of(state)) > 0:
            problems.append(
                f"state `{hierarchical_state_name}` is final and cannot have "
                "transitions",
            )

    for substate in substates_of(state):
        problems.extend(
            _check_final(
                substate,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(substate),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            ),
        )

    return problems


def _states_and_substates(
    states: Iterable[state_machine_pb2.StateMachine.Interruptible.State |
                     state_machine_pb2.StateMachine.Uninterruptible.State],
) -> Iterator[state_machine_pb2.StateMachine.Interruptible.State |
              state_machine_pb2.StateMachine.Uninterruptible.State]:
    """Yields each of `states`, and every state within them."""
    for state in states:
        yield state
        yield from _states_and_substates(substates_of(state))


def states_by_hierarchical_state_name(
    state_machine: state_machine_pb2.StateMachine,
) -> dict[
    str,
    state_machine_pb2.StateMachine.Interruptible.State |
    state_machine_pb2.StateMachine.Uninterruptible.State,
]:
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
    """Yields every action of the `entry` of every state of
    `state_machine`."""
    for state in _states_and_substates(state_machine.states):
        yield from entry_of(state).actions


def _exit_actions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Exit.Action]:
    """Yields every action of the `exit` of every state of
    `state_machine`."""
    for state in _states_and_substates(state_machine.states):
        yield from exit_of(state).actions


def _transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Transition]:
    """Yields every transition of every state of `state_machine`."""
    for state in _states_and_substates(state_machine.states):
        yield from transitions_of(state)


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


def _check_guard(
    guard: (
        state_machine_pb2.StateMachine.On.Event.Guard |
        state_machine_pb2.StateMachine.On.Method.Guard
    ),
    *,
    subject: str,
) -> list[str]:
    """Returns every problem with `guard`, which is the guard of
    `subject`, an `on` transition or a factory, or is within it, and
    with each guard within `guard`."""
    problems: list[str] = []

    if not guard.description.strip():
        problems.append(f"the `guard` of {subject} has no `description`")

    match guard.WhichOneof("guard"):
        case "all" | "any" as all_or_any:
            guards = getattr(guard, all_or_any).guards
            if len(guards) < 2:
                problems.append(
                    f"the `{all_or_any}` of the `guard` of {subject} has "
                    "fewer than two `guards`",
                )
            # A guard that has `errors` holds or fails the call, so in
            # an `any` no guard after it is ever run.
            if all_or_any == "any":
                for guard_before_last in guards[:-1]:
                    if any(
                        len(errors_of_inline_guard(inline)) > 0
                        for inline in inline_guards(guard_before_last)
                    ):
                        problems.append(
                            f"the `any` of the `guard` of {subject} has a "
                            "guard that has `errors` and is not the last of "
                            "its `guards`",
                        )
            for guard_within in guards:
                problems.extend(_check_guard(guard_within, subject=subject))
        case _:
            guard_method = guard.inline.method
            if not guard_method:
                problems.append(f"the `guard` of {subject} has no `method`")
            else:
                problem = _method_name_problem(guard_method)
                if problem is not None:
                    problems.append(
                        f"the `guard` of {subject} has the method "
                        f"`{guard_method}`, which {problem}",
                    )
            if "" in errors_of_inline_guard(guard.inline):
                problems.append(
                    f"the `guard` of {subject} has an error in `errors` "
                    "that is empty",
                )

    return problems


def _guard_holds_or_fails_call(
    guard: state_machine_pb2.StateMachine.On.Method.Guard,
) -> bool:
    """Returns whether `guard` always holds or fails the call with an
    error, so that no later transition or factory for its method is
    ever reached."""
    match guard.WhichOneof("guard"):
        case "all":
            return len(guard.all.guards) > 0 and all(
                _guard_holds_or_fails_call(guard_within)
                for guard_within in guard.all.guards
            )
        case "any":
            # The guards before the last have no `errors`, so only the
            # last can fail the call.
            guards = guard.any.guards
            return len(guards) > 0 and _guard_holds_or_fails_call(guards[-1])
        case _:
            return len(guard.inline.errors) > 0


@overload
def inline_guards(
    guard: state_machine_pb2.StateMachine.On.Event.Guard,
) -> list[state_machine_pb2.StateMachine.On.Event.Guard.Inline]:
    ...


@overload
def inline_guards(
    guard: state_machine_pb2.StateMachine.On.Method.Guard,
) -> list[state_machine_pb2.StateMachine.On.Method.Guard.Inline]:
    ...


def inline_guards(
    guard: (
        state_machine_pb2.StateMachine.On.Event.Guard |
        state_machine_pb2.StateMachine.On.Method.Guard
    ),
) -> (
    list[state_machine_pb2.StateMachine.On.Event.Guard.Inline] |
    list[state_machine_pb2.StateMachine.On.Method.Guard.Inline]
):
    """Returns each `inline` guard that `guard` is or has within it,
    at any depth, in the order they are run."""
    match guard.WhichOneof("guard"):
        case "all":
            return [
                inline for guard_within in guard.all.guards
                for inline in inline_guards(guard_within)
            ]
        case "any":
            return [
                inline for guard_within in guard.any.guards
                for inline in inline_guards(guard_within)
            ]
        case _:
            return [guard.inline]


def errors_of_inline_guard(
    inline: (
        state_machine_pb2.StateMachine.On.Event.Guard.Inline |
        state_machine_pb2.StateMachine.On.Method.Guard.Inline
    ),
) -> Sequence[str]:
    """Returns the `errors` of `inline`, which only the guard of an
    event method has."""
    if isinstance(
        inline,
        state_machine_pb2.StateMachine.On.Method.Guard.Inline,
    ):
        return inline.errors

    return []


def maybe_guard_of_on(
    on: state_machine_pb2.StateMachine.On,
) -> (
    state_machine_pb2.StateMachine.On.Event.Guard |
    state_machine_pb2.StateMachine.On.Method.Guard | None
):
    """Returns the guard of `on`, or `None` if it has none: that of its
    `method` if a method triggers it, and that of its `event` if an
    event does."""
    if on.WhichOneof("trigger") == "method":
        if on.method.HasField("guard"):
            return on.method.guard
        return None

    if on.event.HasField("guard"):
        return on.event.guard

    return None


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


def factory_methods(
    state_machine: state_machine_pb2.StateMachine,
) -> set[str]:
    """Returns each factory method of `state_machine`: each method that
    a factory of it is for."""
    return {factory.name for factory in state_machine.factories.methods}


def when_transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.When]:
    """Yields every `when` transition of `state_machine` and of every
    state within it."""
    for transition in _transitions(state_machine):
        if transition.WhichOneof("transition") == "when":
            yield transition.when


def after_transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.After]:
    """Yields every `after` transition of `state_machine` and of every
    state within it."""
    for transition in _transitions(state_machine):
        if transition.WhichOneof("transition") == "after":
            yield transition.after


def until_transitions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Until]:
    """Yields every `until` transition of `state_machine` and of every
    state within it."""
    for transition in _transitions(state_machine):
        if transition.WhichOneof("transition") == "until":
            yield transition.until


def activities(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Activity.Read |
              state_machine_pb2.StateMachine.Activity.Write]:
    """Yields the activity of every state of `state_machine` that has
    one."""
    for state in _states_and_substates(state_machine.states):
        activity = maybe_activity_of(state)
        if activity is not None:
            yield activity


def _activity_outcome_actions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Action]:
    """Yields every action of every outcome of every activity of
    `state_machine`."""
    for activity in activities(state_machine):
        for outcome in activity.outcomes:
            yield from outcome.actions


def _activity_failed_and_interrupted_actions(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Action]:
    """Yields every action of the `failed` and of the `interrupted` of
    every activity of `state_machine`."""
    for activity in activities(state_machine):
        yield from activity.failed.actions
        if isinstance(
            activity,
            state_machine_pb2.StateMachine.Activity.Write,
        ):
            yield from activity.at_most_once.interrupted.actions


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


def _after_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an action of an `after` transition."""
    for after in after_transitions(state_machine):
        for action in after.actions:
            if action.WhichOneof("action") == "call":
                yield action.call


def _until_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it that is an action of an outcome of an `until` transition."""
    for until in until_transitions(state_machine):
        for outcome in until.outcomes:
            for action in outcome.actions:
                if action.WhichOneof("action") == "call":
                    yield action.call


def _factory_calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` that is an action of a
    factory."""
    for factory in state_machine.factories.methods:
        for action in factory.accept.actions:
            if action.WhichOneof("action") == "call":
                yield action.call


def responses(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.On.Method.Accept.Response]:
    """Yields every `response` of `state_machine` and of every state
    within it: that of each `on` transition that an event method
    triggers, and of each factory, that has one."""
    for on in on_transitions(state_machine):
        if on.method.accept.HasField("response"):
            yield on.method.accept.response

    for factory in state_machine.factories.methods:
        if factory.accept.HasField("response"):
            yield factory.accept.response


def calls(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Call]:
    """Yields every `call` of `state_machine` and of every state within
    it: each one that is an `entry`, an `exit`, or an action of an
    `on`, a `when` or an `after` transition, of an outcome of an
    `until` transition, of an activity or of a factory."""
    yield from _entry_calls(state_machine)
    yield from _exit_calls(state_machine)
    yield from _on_calls(state_machine)
    yield from _when_calls(state_machine)
    yield from _after_calls(state_machine)
    yield from _until_calls(state_machine)
    for action in itertools.chain(
        _activity_outcome_actions(state_machine),
        _activity_failed_and_interrupted_actions(state_machine),
    ):
        if action.WhichOneof("action") == "call":
            yield action.call
    yield from _factory_calls(state_machine)


def _generates(
    state_machine: state_machine_pb2.StateMachine,
) -> Iterator[state_machine_pb2.StateMachine.Generate]:
    """Yields every `generate` of `state_machine` and of every state within
    it: each one that is an `entry`, an `exit`, or an action of an
    `on`, a `when` or an `after` transition, of an outcome of an
    `until` transition, of an activity or of a factory."""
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

    for after in after_transitions(state_machine):
        for action in after.actions:
            if action.WhichOneof("action") == "generate":
                yield action.generate

    for until in until_transitions(state_machine):
        for outcome in until.outcomes:
            for action in outcome.actions:
                if action.WhichOneof("action") == "generate":
                    yield action.generate

    for action in itertools.chain(
        _activity_outcome_actions(state_machine),
        _activity_failed_and_interrupted_actions(state_machine),
    ):
        if action.WhichOneof("action") == "generate":
            yield action.generate

    for factory in state_machine.factories.methods:
        for action in factory.accept.actions:
            if action.WhichOneof("action") == "generate":
                yield action.generate


def _check_events(state_machine: state_machine_pb2.StateMachine) -> list[str]:
    """Returns every problem with the events of `state_machine`: each
    event that it mentions, as the event of an `on` transition, as one
    that it generates or as one that the method of an `until`
    transition or of an activity returns, is one of its `events`, each
    event that it generates is the event of an `on` transition, and no
    event that the method of an `until` transition or of an activity
    returns is also generated or the event of an `on` transition."""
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

    # Each event that the method of an `until` transition may return.
    events_of_until_transitions = {
        event for until in until_transitions(state_machine)
        for event in until.generates
    }

    # Each event that the method of an activity may return.
    events_of_activities = {
        event for activity in activities(state_machine)
        for event in activity.generates
    }

    mentioned_events = (
        events_of_on_transitions | generated_events |
        events_of_until_transitions | events_of_activities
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

    # An event that the method of an `until` transition returns is
    # handled by an outcome of that transition, and is never queued.
    for event in sorted(events_of_until_transitions & generated_events):
        problems.append(
            f"the event `{event}` is one that an `until` transition "
            "generates and also one that an action generates",
        )
    for event in sorted(
        events_of_until_transitions & events_of_on_transitions,
    ):
        problems.append(
            f"the event `{event}` is one that an `until` transition "
            "generates and also the event of an `on` transition",
        )

    # An event that the method of an activity returns is handled by an
    # outcome of that activity, and is never queued.
    for event in sorted(events_of_activities & generated_events):
        problems.append(
            f"the event `{event}` is one that an activity generates and "
            "also one that an action generates",
        )
    for event in sorted(events_of_activities & events_of_on_transitions):
        problems.append(
            f"the event `{event}` is one that an activity generates and "
            "also the event of an `on` transition",
        )

    return problems


# Which of "a" and "an" comes before what names a method, in a
# message.
_A_OR_AN = {
    "condition": "a",
    "guard": "a",
    "call": "a",
    "response": "a",
    "until": "an",
    "activity": "an",
}


def _check_methods(state_machine: state_machine_pb2.StateMachine) -> list[str]:
    """Returns every problem with the methods of `state_machine`: no
    method is named by two of a `condition`, a `guard`, a `call`, an
    `until` and an activity,
    none of them is also an event method,
    and no method is named both by a `call` that is given an event and
    by one that is given none."""
    problems: list[str] = []

    condition_methods = {
        when.condition.inline.method
        for when in when_transitions(state_machine)
    }
    # Each `inline` guard, of every transition and at any depth.
    all_inline_guards = [
        inline for on in on_transitions(state_machine)
        if (guard := maybe_guard_of_on(on)) is not None
        for inline in inline_guards(guard)
    ]
    for factory in state_machine.factories.methods:
        if factory.HasField("guard"):
            all_inline_guards.extend(inline_guards(factory.guard))
    for until in until_transitions(state_machine):
        for outcome in until.outcomes:
            if outcome.HasField("guard"):
                all_inline_guards.extend(inline_guards(outcome.guard))
    for activity in activities(state_machine):
        for activity_outcome in activity.outcomes:
            if activity_outcome.HasField("guard"):
                all_inline_guards.extend(
                    inline_guards(activity_outcome.guard),
                )
    guard_methods = {inline.method for inline in all_inline_guards}
    call_methods = {call.inline.method for call in calls(state_machine)}
    response_methods = {
        response.inline.method for response in responses(state_machine)
    }

    # The methods that the state machine names, by what names them.
    methods = {
        "condition": condition_methods,
        "guard": guard_methods,
        "call": call_methods,
        "response": response_methods,
        "until": {until.method for until in until_transitions(state_machine)},
        "activity": {
            activity.method for activity in activities(state_machine)
        },
    }

    # A `condition`, a `guard`, a `call` or a `response` that has no
    # method has an empty `method` field, which was collected above as
    # the empty string. That is not a method, so it is left out.
    for methods_named_the_same_way in methods.values():
        methods_named_the_same_way.discard("")

    # Each two of "condition", "guard", "call", "response", "until" and
    # "activity", once.
    for one, other in itertools.combinations(methods, 2):
        for method in sorted(methods[one] & methods[other]):
            problems.append(
                f"the method `{method}` is both {_A_OR_AN[one]} `{one}` and "
                f"{_A_OR_AN[other]} `{other}`",
            )

    # A guard returns whether its transition may fire, or, with
    # `errors`, `True` or an error. A method returns one or the other,
    # so every `guard` that names it must agree on having `errors`.
    guard_methods_with_errors = {
        inline.method
        for inline in all_inline_guards
        if len(errors_of_inline_guard(inline)) > 0
    }
    guard_methods_without_errors = {
        inline.method
        for inline in all_inline_guards
        if len(errors_of_inline_guard(inline)) == 0
    }
    for method in sorted(
        guard_methods_with_errors & guard_methods_without_errors,
    ):
        # As above, a `guard` that has no method is left out.
        if method != "":
            problems.append(
                f"the method `{method}` is a `guard` that has `errors` on "
                "one transition and a `guard` that has none on another",
            )

    # An event method is an RPC of the state type, whose body is
    # generated, and a `condition`, a `guard` or a `call` is a method
    # that the servicer implements.
    for method in sorted(event_methods(state_machine)):
        for other, other_methods in methods.items():
            if method in other_methods:
                problems.append(
                    "an `on` transition specifies a method named "
                    f"`{method}` which conflicts with {_A_OR_AN[other]} "
                    f"`{other}` with the same name",
                )

    # A factory method is an RPC of the state type too, and it creates
    # the state, which an event method of an `on` transition does not.
    for method in sorted(factory_methods(state_machine)):
        if method == "":
            continue
        for other, other_methods in methods.items():
            if method in other_methods:
                problems.append(
                    f"a factory specifies a method named `{method}` which "
                    f"conflicts with {_A_OR_AN[other]} `{other}` with the "
                    "same name",
                )
        if method in event_methods(state_machine):
            problems.append(
                f"a factory specifies a method named `{method}` which "
                "conflicts with an `on` transition that specifies the same "
                "method",
            )

    # A `call` that is an action of an `on` transition is given the
    # event of the transition, and every other `call` is given no
    # event. A method takes an event or it does not, so every `call`
    # that names it must agree on whether it is given one.
    methods_given_event = {
        call.inline.method for call in _on_calls(state_machine)
    }
    # A `call` of a factory is given the request.
    methods_given_request = {
        call.inline.method for call in _factory_calls(state_machine)
    }
    methods_given_no_event = {
        call.inline.method for call in itertools.chain(
            _entry_calls(state_machine),
            _exit_calls(state_machine),
            _when_calls(state_machine),
            _after_calls(state_machine),
        )
    }
    for method in sorted(methods_given_event & methods_given_no_event):
        # As above, a `call` that has no method is left out.
        if method != "":
            problems.append(
                f"the method `{method}` is a `call` of an `on` transition, "
                "which is given the event, and a `call` of an `entry`, an "
                "`exit`, or a `when` or an `after` transition, which is "
                "given no event",
            )
    # A `call` of an outcome of an `until` transition is given the
    # event that the method of the transition returned.
    methods_given_event_of_until = {
        call.inline.method for call in _until_calls(state_machine)
    }
    for method in sorted(
        methods_given_event_of_until & methods_given_no_event,
    ):
        if method != "":
            problems.append(
                f"the method `{method}` is a `call` of an `until` "
                "transition, which is given the event, and a `call` of an "
                "`entry`, an `exit`, or a `when` or an `after` transition, "
                "which is given no event",
            )
    # A `call` of an outcome of an activity is given the event that
    # the method of the activity returned.
    methods_given_event_of_activity = {
        action.call.inline.method
        for action in _activity_outcome_actions(state_machine)
        if action.WhichOneof("action") == "call"
    }
    for method in sorted(
        methods_given_event_of_activity & methods_given_no_event,
    ):
        if method != "":
            problems.append(
                f"the method `{method}` is a `call` of an outcome of an "
                "activity, which is given the event, and a `call` of an "
                "`entry`, an `exit`, or a `when` or an `after` transition, "
                "which is given no event",
            )
    for method in sorted(methods_given_request & methods_given_no_event):
        if method != "":
            problems.append(
                f"the method `{method}` is a `call` of a factory, which is "
                "given the request, and a `call` of an `entry`, an `exit`, "
                "or a `when` or an `after` transition, which is given no "
                "request",
            )

    return problems


def entered_substates(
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
        state_machine_pb2.StateMachine.On |
        state_machine_pb2.StateMachine.When |
        state_machine_pb2.StateMachine.After |
        state_machine_pb2.StateMachine.Until.Outcome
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
    accept_when_or_after = (
        accept_of_on(transition)
        if isinstance(transition, state_machine_pb2.StateMachine.On) else
        transition
    )
    to: Optional[str]
    if isinstance(
        accept_when_or_after,
        state_machine_pb2.StateMachine.Until.Outcome,
    ):
        # An outcome of an `until` always has a `to`.
        to = accept_when_or_after.to
    else:
        to = (
            accept_when_or_after.to
            if accept_when_or_after.HasField("to") else None
        )
    resume = accept_when_or_after.resume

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
    ] + entered_substates(
        state_machine,
        to,
        resume=resume,
        history=history,
    )

    return (exited, entered)


def _check_states_are_reachable(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with reaching the states of `state_machine`:
    each state is reachable. A state is reachable by being the
    `initial` of the state machine or of a state that a transition goes
    to, by being the `to` of a factory, of a transition that can
    fire or of an activity, or by having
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
    if state_machine.WhichOneof("start") == "factories":
        # A factory starts the state machine at its `to`.
        for factory in state_machine.factories.methods:
            if factory.WhichOneof("decision") == "accept":
                to_follow.append(factory.accept.to)
    elif len(state_machine.states) > 0:
        to_follow.append(state_machine.initial)

    while len(to_follow) > 0:
        hierarchical_state_name = to_follow.pop()
        if hierarchical_state_name in followed:
            continue
        followed.add(hierarchical_state_name)

        state = states[hierarchical_state_name]

        if len(substates_of(state)) > 0:
            # A state that has states within it is entered at its
            # `initial`.
            to_follow.append(
                make_hierarchical_state_name(
                    initial_of(state),
                    hierarchical_superstate_name=hierarchical_state_name,
                ),
            )
        elif not is_final(state):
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
            # inherits those of every state it is within, so each of
            # them can fire.
            transitions = list(transitions_of(state))
            for hierarchical_superstate_name in hierarchical_superstate_names:
                transitions.extend(
                    transitions_of(states[hierarchical_superstate_name]),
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
                    case "after":
                        if transition.after.HasField("to"):
                            to_follow.append(transition.after.to)
                    case "until":
                        for outcome in transition.until.outcomes:
                            to_follow.append(outcome.to)

            # An activity leaves its state by an outcome, by its
            # `failed` or by its `interrupted`.
            activity = maybe_activity_of(state)
            if activity is not None:
                for activity_outcome in activity.outcomes:
                    to_follow.append(activity_outcome.to)
                to_follow.append(activity.failed.to)
                if isinstance(
                    activity,
                    state_machine_pb2.StateMachine.Activity.Write,
                ) and activity.WhichOneof("attempts") == "at_most_once":
                    to_follow.append(activity.at_most_once.interrupted.to)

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
                "`initial`" + (
                    ", no factory"
                    if state_machine.WhichOneof("start") == "factories" else ""
                ) + " and no transition that can fire leads to it",
            )

    return problems


def _check_state_machine_settles(
    state_machine: state_machine_pb2.StateMachine,
) -> list[str]:
    """Returns every problem with `state_machine` settling: handling an
    event must not always generate an event that, handled in turn,
    always leads back to handling the first one, since the state
    machine then never settles.

    Only what is certain is a problem. Handling an event in a state
    certainly generates an event, and certainly lands in a state, if
    the first `on` transition for the event there has no `guard` and
    no `resume`, no `when` transition could fire there first, and the
    `exit` actions, the actions of the transition and the `entry`
    actions that are run are exactly one `generate` and no `call` that
    may generate an event."""
    problems: list[str] = []

    states = states_by_hierarchical_state_name(state_machine)

    def maybe_next(
        hierarchical_state_name: str,
        event: str,
    ) -> Optional[tuple[str, str]]:
        """Returns the state that handling `event` in the state that
        has `hierarchical_state_name` certainly lands in, and the
        event that doing so certainly generates, or `None` if either
        is not certain."""
        if is_final(states[hierarchical_state_name]):
            return None

        # Each transition that the state has or inherits, in the order
        # that they are looked at to find the one that fires.
        transitions: list[state_machine_pb2.StateMachine.Transition] = []
        for active_hierarchical_state_name in (
            hierarchical_state_name_and_superstate_names(
                hierarchical_state_name,
            )
        ):
            transitions.extend(
                transitions_of(states[active_hierarchical_state_name]),
            )

        # A `when` transition that fires is taken before the event is
        # handled, so where the event is handled is not certain.
        if any(
            transition.WhichOneof("transition") == "when"
            for transition in transitions
        ):
            return None

        # The first `on` transition for the event.
        on: Optional[state_machine_pb2.StateMachine.On] = None
        for transition in transitions:
            if (
                transition.on.WhichOneof("trigger") == "event" and
                transition.on.event.name == event
            ):
                on = transition.on
                break

        # The event is dropped, or whether the transition fires is
        # not certain.
        if on is None or on.event.HasField("guard"):
            return None

        accept = on.event.accept

        # Where a transition that has `resume` lands is not certain.
        if accept.resume:
            return None

        exited, entered = states_exited_and_entered_from_transition(
            state_machine,
            hierarchical_state_name=hierarchical_state_name,
            transition=on,
            history={},
        )

        # Every action that taking the transition runs.
        actions: list[Any] = []
        for exited_hierarchical_state_name in exited:
            actions.extend(
                exit_of(states[exited_hierarchical_state_name]).actions,
            )
        actions.extend(accept.actions)
        for entered_hierarchical_state_name in entered:
            actions.extend(
                entry_of(states[entered_hierarchical_state_name]).actions,
            )

        # A `call` may return an event or not, so what is generated
        # is not certain.
        if any(
            action.WhichOneof("action") == "call" and
            len(action.call.inline.generates) > 0 for action in actions
        ):
            return None

        generated_events: list[str] = []
        for action in actions:
            if action.WhichOneof("action") == "generate":
                generated_events.append(action.generate.event)

        # With more than one event, the state in which the second is
        # handled depends on what handling the first does.
        if len(generated_events) != 1:
            return None

        return (
            entered[-1] if len(entered) > 0 else hierarchical_state_name,
            generated_events[0],
        )

    # Each cycle that has been reported, as the steps that it is of.
    reported: set[frozenset[tuple[str, str]]] = set()

    for hierarchical_state_name, state in states.items():
        # Only a state that has no states within it is where an event
        # is handled.
        if len(substates_of(state)) > 0:
            continue

        for event in state_machine.events:
            # Follow what is certain from handling the event in the
            # state, until nothing is or a step comes up again.
            steps: list[tuple[str, str]] = []
            step: Optional[tuple[str, str]] = (hierarchical_state_name, event)
            while step is not None and step not in steps:
                steps.append(step)
                step = maybe_next(step[0], step[1])

            if step is None:
                continue

            cycle = steps[steps.index(step):]

            if frozenset(cycle) in reported:
                continue

            reported.add(frozenset(cycle))

            # The event that each step generates is that of the next
            # step, and that of the first step for the last one.
            generates: list[str] = []
            for index, (cycle_state, cycle_event) in enumerate(cycle):
                next_event = cycle[(index + 1) % len(cycle)][1]
                generates.append(
                    f"in `{cycle_state}`, `{cycle_event}` always generates "
                    f"`{next_event}`",
                )

            problems.append(
                "the state machine never settles: " + ", and ".join(generates),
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
    problems.extend(_check_state_descriptions(state_machine))
    for state in state_machine.states:
        problems.extend(
            _check_entry(
                state=state,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(state),
                    hierarchical_superstate_name=None,
                ),
            ),
        )
    for state in state_machine.states:
        problems.extend(
            _check_exit(
                state=state,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(state),
                    hierarchical_superstate_name=None,
                ),
            ),
        )
    all_hierarchical_state_names = frozenset(
        _hierarchical_state_names(
            state_machine.states,
            hierarchical_superstate_name=None,
        ),
    )
    for state in state_machine.states:
        problems.extend(
            _check_transitions(
                state=state,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(state),
                    hierarchical_superstate_name=None,
                ),
                all_hierarchical_state_names=all_hierarchical_state_names,
            ),
        )
    problems.extend(
        _check_activities(
            state_machine,
            all_hierarchical_state_names=all_hierarchical_state_names,
        ),
    )
    problems.extend(
        _check_factories(
            state_machine,
            all_hierarchical_state_names=all_hierarchical_state_names,
        ),
    )
    for state in state_machine.states:
        problems.extend(
            _check_final(
                state,
                hierarchical_state_name=make_hierarchical_state_name(
                    name_of(state),
                    hierarchical_superstate_name=None,
                ),
            ),
        )
    problems.extend(_check_events(state_machine))
    problems.extend(_check_methods(state_machine))
    # Which states are reachable follows from every `initial` and
    # every `to`, so it is only worked out for a state machine that has
    # no other problem.
    if len(problems) == 0:
        problems.extend(_check_states_are_reachable(state_machine))
    # Whether the state machine settles follows from where each
    # transition goes, so it too is only worked out for a state machine
    # that has no other problem.
    if len(problems) == 0:
        problems.extend(_check_state_machine_settles(state_machine))

    return problems
