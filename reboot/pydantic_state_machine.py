"""What a state machine that a state type of a Pydantic API declares
needs: an event or an error of it may be a model, which is named as
the model is imported, where a state machine names an event or an
error by the full name of a message."""

import importlib
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.api import Model
from reboot.state_machines.validation import (
    accept_of_on,
    entry_of,
    exit_of,
    inline_guards,
    maybe_activity_of,
    on_transitions,
    substates_of,
    transitions_of,
)
from typing import Callable, Optional


def model_of_name(name: str) -> Optional[type[Model]]:
    """Returns the model that `name` names, as a model is imported,
    e.g. "shop.events.Paid" for the `Paid` of `shop/events.py`, or
    `None` if it names no model, which the full name of a message does
    not."""
    module_name, _, model_name = name.rpartition(".")

    if not module_name:
        return None

    try:
        module = importlib.import_module(module_name)
    except ImportError:
        return None

    model = getattr(module, model_name, None)

    if isinstance(model, type) and issubclass(model, Model):
        return model

    return None


def rename_events(
    state_machine: state_machine_pb2.StateMachine,
    renamed: Callable[[str], str],
) -> state_machine_pb2.StateMachine:
    """Returns `state_machine` with each event `event`, everywhere that
    it is named, as `renamed(event)`. `state_machine` is left as it
    is."""

    def rename_call(call: state_machine_pb2.StateMachine.Call) -> None:
        generates = [renamed(event) for event in call.inline.generates]
        del call.inline.generates[:]
        call.inline.generates.extend(generates)

    def rename_entries_exits_and_transitions(
        state: (
            state_machine_pb2.StateMachine.Interruptible.State |
            state_machine_pb2.StateMachine.Uninterruptible.State
        ),
    ) -> None:
        for entry_action in entry_of(state).actions:
            if entry_action.HasField("call"):
                rename_call(entry_action.call)
            elif entry_action.HasField("generate"):
                entry_action.generate.event = renamed(
                    entry_action.generate.event,
                )

        for exit_action in exit_of(state).actions:
            if exit_action.HasField("call"):
                rename_call(exit_action.call)
            elif exit_action.HasField("generate"):
                exit_action.generate.event = renamed(
                    exit_action.generate.event,
                )

        for transition in transitions_of(state):
            if transition.HasField("on"):
                on = transition.on
                # Only an `on` that an event triggers names an event.
                if on.WhichOneof("trigger") == "event":
                    on.event.name = renamed(on.event.name)
                actions = list(accept_of_on(on).actions)
            elif transition.HasField("when"):
                actions = list(transition.when.actions)
            elif transition.HasField("after"):
                actions = list(transition.after.actions)
            else:
                until = transition.until
                generates = [renamed(event) for event in until.generates]
                del until.generates[:]
                until.generates.extend(generates)
                # The actions of every outcome.
                actions = []
                for outcome in until.outcomes:
                    events = [renamed(event) for event in outcome.events]
                    del outcome.events[:]
                    outcome.events.extend(events)
                    actions.extend(outcome.actions)

            for action in actions:
                if action.HasField("call"):
                    rename_call(action.call)
                elif action.HasField("generate"):
                    action.generate.event = renamed(action.generate.event)

        activity = maybe_activity_of(state)
        if activity is not None:
            generates = [renamed(event) for event in activity.generates]
            del activity.generates[:]
            activity.generates.extend(generates)
            # The actions of every outcome, of the `failed` and of the
            # `interrupted`.
            actions = list(activity.failed.actions)
            for activity_outcome in activity.outcomes:
                events = [renamed(event) for event in activity_outcome.events]
                del activity_outcome.events[:]
                activity_outcome.events.extend(events)
                actions.extend(activity_outcome.actions)
            if isinstance(
                activity,
                state_machine_pb2.StateMachine.Activity.Write,
            ):
                actions.extend(activity.at_most_once.interrupted.actions)

            for action in actions:
                if action.HasField("call"):
                    rename_call(action.call)
                elif action.HasField("generate"):
                    action.generate.event = renamed(action.generate.event)

        for substate in substates_of(state):
            rename_entries_exits_and_transitions(substate)

    renamed_state_machine = state_machine_pb2.StateMachine()
    renamed_state_machine.CopyFrom(state_machine)

    events = [renamed(event) for event in renamed_state_machine.events]
    del renamed_state_machine.events[:]
    renamed_state_machine.events.extend(events)

    for state in renamed_state_machine.states:
        rename_entries_exits_and_transitions(state)

    for factory in renamed_state_machine.factories.methods:
        for action in factory.accept.actions:
            if action.HasField("call"):
                rename_call(action.call)
            elif action.HasField("generate"):
                action.generate.event = renamed(action.generate.event)

    return renamed_state_machine


def rename_errors(
    state_machine: state_machine_pb2.StateMachine,
    renamed: Callable[[str], str],
) -> state_machine_pb2.StateMachine:
    """Returns `state_machine` with each error `error` that a `guard`
    or a `reject` names as `renamed(error)`. `state_machine` is left
    as it is."""
    renamed_state_machine = state_machine_pb2.StateMachine()
    renamed_state_machine.CopyFrom(state_machine)

    for on in on_transitions(renamed_state_machine):
        # Only an `on` that an event method triggers names an error.
        if on.WhichOneof("trigger") != "method":
            continue
        if on.method.HasField("guard"):
            for inline in inline_guards(on.method.guard):
                errors = [renamed(error) for error in inline.errors]
                del inline.errors[:]
                inline.errors.extend(errors)
        if on.method.HasField("reject"):
            on.method.reject.error = renamed(on.method.reject.error)

    for factory in renamed_state_machine.factories.methods:
        if factory.HasField("guard"):
            for inline in inline_guards(factory.guard):
                errors = [renamed(error) for error in inline.errors]
                del inline.errors[:]
                inline.errors.extend(errors)
        if factory.HasField("reject"):
            factory.reject.error = renamed(factory.reject.error)

    return renamed_state_machine
