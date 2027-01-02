#!/usr/bin/env python3

import ast
import os
import re
import reboot.aio.tracing
import sys
from dataclasses import dataclass
from google.protobuf.descriptor import (
    Descriptor,
    FieldDescriptor,
    FileDescriptor,
    MethodDescriptor,
)
from google.protobuf.descriptor_pool import DescriptorPool
from jinja2_strcase.jinja2_strcase import to_snake
from rbt.v1alpha1.state_machines import state_machine_pb2
from reboot.options import (
    get_field_options,
    get_method_options,
    get_state_machine_options,
)
from reboot.protoc_gen_reboot_generic import (
    BaseClient,
    BaseFile,
    BaseLegacyGrpcService,
    BaseMethod,
    BaseMethodOptions,
    BaseService,
    BaseState,
    PluginSpecificData,
    ProtoMethod,
    ProtoMethodOptions,
    ProtoType,
    RebootProtocPlugin,
    UserProtoError,
)
from reboot.settings import (
    RUN_STATE_MACHINE_METHOD,
    RUN_STATE_MACHINE_UNTIL_METHOD,
)
from reboot.state_machines.validation import (
    accept_of_on,
    calls,
    errors_of_inline_guard,
    event_methods,
    factory_methods,
    inline_guards,
    maybe_guard_of_on,
    on_transitions,
    until_transitions,
    when_transitions,
)
from typing import Optional, Sequence

PythonType = str


@dataclass
class PythonMethodOptions(BaseMethodOptions):
    errors: dict[ProtoType, PythonType]
    # When we generate errors from Pydantic API, we will generate a top-level
    # error message with a 'oneof' field for each Pydantic model error.
    # We need to keep track of the Pydantic model types for proper type
    # checking in the generated code.
    # The `pydantic_error_types` list contains the proper Pydantic model
    # type names.
    # Set only when generating from Pydantic APIs.
    pydantic_error_types: list[PythonType]
    # During the code generation we need to know each 'oneof' field details
    # which will contain:
    #   1) A top-level gRPC generated error type;
    #   2) A gRPC generated error type for a corresponding 'oneof' field.
    #   3) A Pydantic type for a corresponding 'oneof' field;
    # This will allow us to properly create a top-level Protobuf error
    # message which will contain the specified field and we can convert
    # that field back and forth between Pydantic and Protobuf formats.
    pydantic_error_field_details: dict[
        str,
        tuple[
            PythonType,
            PythonType,
            PythonType,
        ],
    ]


@dataclass
class PythonMethod(BaseMethod):
    options: PythonMethodOptions
    input_type: PythonType
    input_type_name: PythonType
    output_type: PythonType
    output_type_name: PythonType
    input_type_fields: dict[str, str]
    has_non_none_request: bool
    has_non_none_response: bool


@dataclass
class PythonLegacyGrpcService(BaseLegacyGrpcService):
    # The name of the Python protoc generated '*_pb2_grpc.py' file.
    pb2_grpc_name: str


@dataclass
class PythonService(BaseService):
    methods: Sequence[PythonMethod]
    # The name of the Python protoc generated '*_pb2_grpc.py' file.
    pb2_grpc_name: str


@dataclass
class PythonStateMachineResponse:
    # The type of every request of an event method that triggers an
    # `on` transition with the response.
    request_types: list[PythonType]
    # The type of the response of those event methods.
    response_type: PythonType


@dataclass
class PythonStateMachineGuard:
    # The type of every event that triggers an `on` transition with
    # the guard.
    event_types: list[PythonType]
    # The type of every request of an event method that triggers an
    # `on` transition with the guard.
    request_types: list[PythonType]


@dataclass
class PythonStateMachineCall:
    # The type of every event that triggers an `on` transition with
    # the call as an action.
    event_types: list[PythonType]
    # The type of every request of an event method that triggers an
    # `on` transition with the call as an action.
    request_types: list[PythonType]
    # The type of every event that the call may generate.
    generated_event_types: list[PythonType]


@dataclass
class PythonState(BaseState):
    services: Sequence[PythonService]
    pb2_name: str
    # For an API defined in proto, each UI's request message fields by
    # the UI's name, as `input_type_fields` are for a method: the
    # generated tool takes them as its parameters, since FastMCP
    # cannot derive a schema from a protobuf class. Empty for an API
    # defined in pydantic, whose request is a model.
    proto_ui_request_fields: dict[str, dict[str, str]]
    # Each method of the state that is of no RPC, so it cannot be
    # called, but that is dispatched and run as a method of its kind
    # is. For a state with a state machine, that is the transaction
    # that takes the next transition of the state machine.
    internal_methods: list[PythonMethod]
    # Whether the state has a state machine.
    has_state_machine: bool
    # For a state with a state machine, each method that a guard of the
    # state machine names.
    state_machine_guards: dict[str, PythonStateMachineGuard]
    # For a state with a state machine, each method that a guard that
    # has `errors` names, with the type of every error that the guard
    # may fail a call with.
    state_machine_guard_errors: dict[str, list[PythonType]]
    # For a state with a state machine, each method that a condition of
    # the state machine names.
    state_machine_conditions: list[str]
    # For a state with a state machine, each method that an `until`
    # transition of the state machine names, with the type of every
    # event that the method may return.
    state_machine_untils: dict[str, list[PythonType]]
    # For a state with a state machine, each method that a call of the
    # state machine names.
    state_machine_calls: dict[str, PythonStateMachineCall]
    # For a state with a state machine, the name of each RPC that is an
    # event method of the state machine, which is implemented for the
    # servicer.
    state_machine_event_methods: list[str]
    # For a state of a Pydantic API with a state machine, each event of
    # the state machine that is a model: the index of the event in the
    # `events` of the state machine, by the name of its message, which
    # is the name of its model.
    state_machine_event_models: dict[str, int]
    # For a state of a Pydantic API with a state machine, each event
    # method of the state machine whose request is a model: the type of
    # the message of the request, by the method.
    state_machine_event_method_request_models: dict[str, PythonType]
    # For a state with a state machine, each method that a response of
    # the state machine names.
    state_machine_responses: dict[str, PythonStateMachineResponse]
    # For a state of a Pydantic API with a state machine, each event
    # method of the state machine that has a `response` and whose
    # response is a model: the type of the message of the response, by
    # the method.
    state_machine_event_method_response_models: dict[str, PythonType]


@dataclass
class PythonClient(BaseClient):
    services: Sequence[PythonService]
    state: Optional[PythonState]


@dataclass
class PythonFile(BaseFile):
    # The following is a Sequence, not list, to make it covariant:
    #   https://mypy.readthedocs.io/en/stable/common_issues.html#variance
    states: Sequence[PythonState]
    clients: Sequence[PythonClient]
    imports: set[str]
    # The name of the Python protoc generated '*_pb2.py' file.
    pb2_name: str


class PythonRebootProtocPlugin(RebootProtocPlugin):

    def __init__(self, pool: Optional[DescriptorPool] = None):
        """Initialize the plugin with a descriptor pool. Used only when NodeJS
        plugin generates Python Reboot code."""
        if pool is not None:
            self.pool = pool

    def _py_service(
        self,
        service: BaseService,
        from_pydantic: bool,
    ) -> PythonService:

        return PythonService(
            proto=service.proto,
            options=service.options,
            methods=[
                PythonMethod(
                    proto=method.proto,
                    options=self._analyze_options(
                        method.options.proto,
                        method.proto._descriptor,
                        from_pydantic,
                    ),
                    input_type=self._python_type_from_proto_type(
                        method.proto._descriptor.input_type
                    ),
                    input_type_name=self._py_type_name(
                        method.proto._descriptor.input_type
                    ),
                    output_type=self._python_type_from_proto_type(
                        method.proto._descriptor.output_type
                    ),
                    output_type_name=self._py_type_name(
                        method.proto._descriptor.output_type
                    ),
                    input_type_fields=self._analyze_input_type_fields(
                        method.proto._descriptor.input_type,
                        from_pydantic,
                    ),
                    has_non_none_request=self.
                    _analyze_has_non_none_request_or_response(
                        method.proto._descriptor.input_type,
                        from_pydantic,
                    ),
                    has_non_none_response=self.
                    _analyze_has_non_none_request_or_response(
                        method.proto._descriptor.output_type,
                        from_pydantic,
                    ),
                ) for method in service.methods
            ],
            pb2_grpc_name=self._pb2_module_name(
                service.proto._descriptor.file
            ) + '_grpc',
        )

    def _py_state(self, file: BaseFile, state: BaseState) -> PythonState:
        from_pydantic = file.options.proto.pydantic is not None

        state_machine_guards: dict[str, PythonStateMachineGuard] = {}
        state_machine_guard_errors: dict[str, list[PythonType]] = {}
        state_machine_conditions: list[str] = []
        state_machine_untils: dict[str, list[PythonType]] = {}
        state_machine_calls: dict[str, PythonStateMachineCall] = {}
        state_machine_event_methods: list[str] = []
        state_machine_event_models: dict[str, int] = {}
        state_machine_event_method_request_models: dict[str, PythonType] = {}
        state_machine_responses: dict[str, PythonStateMachineResponse] = {}
        state_machine_event_method_response_models: dict[str, PythonType] = {}

        state_machine = get_state_machine_options(
            file.proto._descriptor.message_types_by_name[state.proto.name],
        )

        def python_type_of_event(event: str) -> PythonType:
            """Returns the type of `event`, an event of the state
            machine."""
            message = self.pool.FindMessageTypeByName(event)

            if message.name in state_machine_event_models:
                return f"{state.proto.name}.{message.name}"

            return self._python_type_from_proto_type(message)

        # An RPC is a method by its name in snake case, which is how a
        # state machine names a method.
        rpcs_by_method = {
            to_snake(method.proto.name): method.proto._descriptor
            for service in state.services for method in service.methods
        }

        def event_or_request_type_of_on(
            on: state_machine_pb2.StateMachine.On,
        ) -> PythonType:
            """Returns the type of the event or of the request that
            triggers `on`, which its guard and its actions are given."""
            if on.WhichOneof("trigger") != "method":
                return python_type_of_event(on.event.name)

            rpc = rpcs_by_method[on.method.name]

            if on.method.name in state_machine_event_method_request_models:
                return f"{state.proto.name}.{rpc.name}Request"

            return self._python_type_from_proto_type(rpc.input_type)

        if state_machine is not None:
            for index, event in enumerate(state_machine.events):
                message = self.pool.FindMessageTypeByName(event)
                # Every message of the file of a Pydantic API is
                # generated for a model, and the event is that model.
                if (
                    from_pydantic and
                    message.file.name == file.proto._descriptor.name
                ):
                    state_machine_event_models[message.name] = index

            # A factory method is an event method that creates the
            # state.
            for method in sorted(
                event_methods(state_machine) | factory_methods(state_machine),
            ):
                rpc = rpcs_by_method[method]
                if (
                    from_pydantic and
                    self._analyze_has_non_none_request_or_response(
                        rpc.input_type,
                        from_pydantic,
                    )
                ):
                    state_machine_event_method_request_models[method] = (
                        self._python_type_from_proto_type(rpc.input_type)
                    )
                state_machine_event_methods.append(rpc.name)

            for on in on_transitions(state_machine):
                guard = maybe_guard_of_on(on)
                # Each method that the guard names, at any depth.
                for inline in ([] if guard is None else inline_guards(guard)):
                    event_or_request_type = event_or_request_type_of_on(on)
                    state_machine_guard = state_machine_guards.setdefault(
                        inline.method,
                        PythonStateMachineGuard(
                            event_types=[],
                            request_types=[],
                        ),
                    )
                    # A request if a method triggers the transition,
                    # and an event otherwise.
                    event_or_request_types = (
                        state_machine_guard.request_types
                        if on.WhichOneof("trigger") == "method" else
                        state_machine_guard.event_types
                    )
                    if event_or_request_type not in event_or_request_types:
                        event_or_request_types.append(event_or_request_type)
                    for error in errors_of_inline_guard(inline):
                        # An error of a Pydantic API is named as its
                        # model is imported, which is its type.
                        error_type = (
                            error if from_pydantic else
                            self._python_type_from_proto_type(
                                self.pool.FindMessageTypeByName(error),
                            )
                        )
                        error_types = state_machine_guard_errors.setdefault(
                            inline.method,
                            [],
                        )
                        if error_type not in error_types:
                            error_types.append(error_type)

            for on in on_transitions(state_machine):
                if not on.method.accept.HasField("response"):
                    continue
                rpc = rpcs_by_method[on.method.name]
                response_type = self._python_type_from_proto_type(
                    rpc.output_type,
                )
                # A response of a Pydantic API that is a model is that
                # model.
                if (
                    from_pydantic and
                    self._analyze_has_non_none_request_or_response(
                        rpc.output_type,
                        from_pydantic,
                    )
                ):
                    state_machine_event_method_response_models[on.method.name
                                                              ] = response_type
                    response_type = f"{state.proto.name}.{rpc.name}Response"
                state_machine_response = state_machine_responses.setdefault(
                    on.method.accept.response.inline.method,
                    PythonStateMachineResponse(
                        request_types=[],
                        response_type=response_type,
                    ),
                )
                request_type = event_or_request_type_of_on(on)
                if request_type not in state_machine_response.request_types:
                    state_machine_response.request_types.append(request_type)

            for when in when_transitions(state_machine):
                if when.condition.inline.method not in state_machine_conditions:
                    state_machine_conditions.append(
                        when.condition.inline.method,
                    )

            for call in calls(state_machine):
                state_machine_call = state_machine_calls.setdefault(
                    call.inline.method,
                    PythonStateMachineCall(
                        event_types=[],
                        request_types=[],
                        generated_event_types=[],
                    ),
                )
                for generated_event in call.inline.generates:
                    generated_event_type = python_type_of_event(
                        generated_event,
                    )
                    generated_event_types = (
                        state_machine_call.generated_event_types
                    )
                    if generated_event_type not in generated_event_types:
                        generated_event_types.append(generated_event_type)

            for on in on_transitions(state_machine):
                event_or_request_type = event_or_request_type_of_on(on)
                for action in accept_of_on(on).actions:
                    if action.WhichOneof("action") == "call":
                        state_machine_call = state_machine_calls[
                            action.call.inline.method]
                        # A request if a method triggers the
                        # transition, and an event otherwise.
                        event_or_request_types = (
                            state_machine_call.request_types
                            if on.WhichOneof("trigger") == "method" else
                            state_machine_call.event_types
                        )
                        if event_or_request_type not in event_or_request_types:
                            event_or_request_types.append(
                                event_or_request_type,
                            )

            for until in until_transitions(state_machine):
                generated_event_types = state_machine_untils.setdefault(
                    until.method,
                    [],
                )
                for generated_event in until.generates:
                    generated_event_type = python_type_of_event(
                        generated_event,
                    )
                    if generated_event_type not in generated_event_types:
                        generated_event_types.append(generated_event_type)

                # The guard and each call of an outcome are given the
                # event that the method returned, which is one of the
                # events of the outcome.
                for outcome in until.outcomes:
                    event_types = [
                        python_type_of_event(event) for event in outcome.events
                    ]
                    for inline in (
                        inline_guards(outcome.guard)
                        if outcome.HasField("guard") else []
                    ):
                        state_machine_guard = state_machine_guards.setdefault(
                            inline.method,
                            PythonStateMachineGuard(
                                event_types=[],
                                request_types=[],
                            ),
                        )
                        guard_event_types = state_machine_guard.event_types
                        for event_type in event_types:
                            if event_type not in guard_event_types:
                                guard_event_types.append(event_type)
                    for action in outcome.actions:
                        if action.WhichOneof("action") == "call":
                            state_machine_call = state_machine_calls[
                                action.call.inline.method]
                            call_event_types = state_machine_call.event_types
                            for event_type in event_types:
                                if event_type not in call_event_types:
                                    call_event_types.append(event_type)

            # What each factory adds: the methods that its guard and
            # its response name, and the type of the request that
            # those and its calls are given.
            for factory in (
                state_machine.factories.methods
                if state_machine is not None else []
            ):
                rpc = rpcs_by_method[factory.name]
                request_type = self._python_type_from_proto_type(
                    rpc.input_type,
                )
                if factory.name in state_machine_event_method_request_models:
                    request_type = f"{state.proto.name}.{rpc.name}Request"

                for factory_inline in inline_guards(factory.guard):
                    # A factory that has no guard has an empty one.
                    if not factory_inline.method:
                        continue
                    state_machine_guard = state_machine_guards.setdefault(
                        factory_inline.method,
                        PythonStateMachineGuard(
                            event_types=[],
                            request_types=[],
                        ),
                    )
                    if request_type not in state_machine_guard.request_types:
                        state_machine_guard.request_types.append(request_type)
                    for error in factory_inline.errors:
                        # An error of a Pydantic API is named as its
                        # model is imported, which is its type.
                        error_type = (
                            error if from_pydantic else
                            self._python_type_from_proto_type(
                                self.pool.FindMessageTypeByName(error),
                            )
                        )
                        error_types = state_machine_guard_errors.setdefault(
                            factory_inline.method,
                            [],
                        )
                        if error_type not in error_types:
                            error_types.append(error_type)

                if factory.accept.HasField("response"):
                    response_type = self._python_type_from_proto_type(
                        rpc.output_type,
                    )
                    # A response of a Pydantic API that is a model is
                    # that model.
                    if (
                        from_pydantic and
                        self._analyze_has_non_none_request_or_response(
                            rpc.output_type,
                            from_pydantic,
                        )
                    ):
                        state_machine_event_method_response_models[
                            factory.name] = response_type
                        response_type = (
                            f"{state.proto.name}.{rpc.name}Response"
                        )
                    state_machine_response = state_machine_responses.setdefault(
                        factory.accept.response.inline.method,
                        PythonStateMachineResponse(
                            request_types=[],
                            response_type=response_type,
                        ),
                    )
                    if request_type not in state_machine_response.request_types:
                        state_machine_response.request_types.append(
                            request_type,
                        )

                for action in factory.accept.actions:
                    if action.WhichOneof("action") == "call":
                        state_machine_call = state_machine_calls[
                            action.call.inline.method]
                        if request_type not in state_machine_call.request_types:
                            state_machine_call.request_types.append(
                                request_type,
                            )

        internal_methods: list[PythonMethod] = []

        if state_machine is not None:
            internal_methods.append(
                PythonMethod(
                    proto=ProtoMethod(
                        name=RUN_STATE_MACHINE_METHOD,
                        full_name=(
                            f"{state.proto.full_name}."
                            f"{RUN_STATE_MACHINE_METHOD}"
                        ),
                        client_streaming=False,
                        server_streaming=False,
                        # The method is of no RPC.
                        _descriptor=None,  # type: ignore[arg-type]
                    ),
                    options=PythonMethodOptions(
                        proto=ProtoMethodOptions(
                            kind="transaction",
                            constructor=False,
                            # Exclusive, since it changes where the
                            # state machine is.
                            exclusive=True,
                            state_streaming=False,
                            has_errors=False,
                            description=None,
                            mcp=None,
                        ),
                        errors={},
                        pydantic_error_types=[],
                        pydantic_error_field_details={},
                    ),
                    input_type=(
                        "rbt.v1alpha1.state_machines.state_machine_pb2."
                        "RunStateMachineRequest"
                    ),
                    input_type_name="RunStateMachineRequest",
                    output_type="IMPORT_google_protobuf_empty_pb2_Empty",
                    output_type_name="Empty",
                    input_type_fields={},
                    has_non_none_request=False,
                    has_non_none_response=False,
                ),
            )
            internal_methods.append(
                PythonMethod(
                    proto=ProtoMethod(
                        name=RUN_STATE_MACHINE_UNTIL_METHOD,
                        full_name=(
                            f"{state.proto.full_name}."
                            f"{RUN_STATE_MACHINE_UNTIL_METHOD}"
                        ),
                        client_streaming=False,
                        server_streaming=False,
                        # The method is of no RPC.
                        _descriptor=None,  # type: ignore[arg-type]
                    ),
                    options=PythonMethodOptions(
                        proto=ProtoMethodOptions(
                            # A workflow, since it waits.
                            kind="workflow",
                            constructor=False,
                            exclusive=False,
                            state_streaming=False,
                            has_errors=False,
                            description=None,
                            mcp=None,
                        ),
                        errors={},
                        pydantic_error_types=[],
                        pydantic_error_field_details={},
                    ),
                    input_type="IMPORT_google_protobuf_empty_pb2_Empty",
                    input_type_name="Empty",
                    output_type="IMPORT_google_protobuf_empty_pb2_Empty",
                    output_type_name="Empty",
                    input_type_fields={},
                    has_non_none_request=False,
                    has_non_none_response=False,
                ),
            )

        return PythonState(
            proto=state.proto,
            services=[
                self._py_service(service, from_pydantic)
                for service in state.services
            ],
            pb2_name=self._pb2_module_name(file.proto._descriptor),
            proto_ui_request_fields={} if from_pydantic else {
                ui.name:
                    self._analyze_message_fields(
                        file.proto._descriptor.message_types_by_name[
                            ui.request_message]
                    ) for ui in state.proto.uis if ui.request_message
            },
            internal_methods=internal_methods,
            has_state_machine=state_machine is not None,
            state_machine_guards=state_machine_guards,
            state_machine_guard_errors=state_machine_guard_errors,
            state_machine_conditions=state_machine_conditions,
            state_machine_untils=state_machine_untils,
            state_machine_calls=state_machine_calls,
            state_machine_event_methods=state_machine_event_methods,
            state_machine_event_models=state_machine_event_models,
            state_machine_event_method_request_models=(
                state_machine_event_method_request_models
            ),
            state_machine_responses=state_machine_responses,
            state_machine_event_method_response_models=(
                state_machine_event_method_response_models
            ),
        )

    def add_language_dependent_data(self, file: BaseFile) -> BaseFile:
        return PythonFile(
            proto=file.proto,
            options=file.options,
            legacy_grpc_services=[
                PythonLegacyGrpcService(
                    proto=legacy_grpc_service.proto,
                    pb2_grpc_name=self._pb2_module_name(
                        legacy_grpc_service.proto._descriptor.file
                    ) + '_grpc',
                ) for legacy_grpc_service in file.legacy_grpc_services
            ],
            states=[self._py_state(file, state) for state in file.states],
            clients=[
                PythonClient(
                    proto=client.proto,
                    services=[
                        self._py_service(
                            service,
                            file.options.proto.pydantic is not None,
                        ) for service in client.services
                    ],
                    state=self._py_state(file, client.state)
                    if client.state is not None else None,
                ) for client in file.clients
            ],
            reboot_version=file.reboot_version,
            # The generated code names modules of two kinds: the
            # protobuf modules of the `.proto` dependency graph, and
            # the Python modules defining the Pydantic models that
            # `pydantic_type` options spell out.
            imports=self._analyze_imports(file.proto._descriptor) |
            self._analyze_pydantic_imports(file.proto._descriptor),
            pb2_name=self._pb2_module_name(file.proto._descriptor),
        )

    @staticmethod
    def plugin_specific_data() -> PluginSpecificData:
        return PluginSpecificData(
            template_filename="reboot.py.j2",
            output_filename_suffix="_rbt.py",
            supported_features=[
                "reader",
                "writer",
                "transaction",
                "error",
                "streaming",
                "workflow",
            ],
            only_generates_with_reboot_services=False,
            exclude_google_and_reboot_system_generation=False,
        )

    @classmethod
    def _is_google_or_reboot_package(cls, package_name: str) -> bool:
        return package_name.startswith('google.') or package_name.startswith(
            'rbt.v1alpha1'
        )

    @classmethod
    def _pb2_module_name(cls, file: FileDescriptor) -> str:
        """Get gRPC Python module name from file descriptor name and package.
        """
        file_name = os.path.basename(file.name).removesuffix('.proto')
        return file.package + '.' + file_name + '_pb2'

    @classmethod
    def _py_type_name(cls, message: Descriptor) -> str:
        """Get type name of the given message type, including any enclosing
        types.
        """
        if message.containing_type is None:
            return message.name
        return f"{cls._py_type_name(message.containing_type)}.{message.name}"

    @classmethod
    def _python_type_from_proto_type(
        cls,
        message: Descriptor,
    ) -> str:
        """Get full name (package and type) of generated gRPC message from
        message descriptor.
        """
        py_type_name = cls._py_type_name(message)
        py_module_name = cls._pb2_module_name(message.file)
        full_py_type_name = f'{py_module_name}.{py_type_name}'
        return full_py_type_name

    @classmethod
    def _python_type_from_map_entry_type(
        cls,
        message: Descriptor,
    ) -> str:
        """Gets a fully qualified `dict[K,V]` type definition for the given `repeated ${Field}Entry`
        message.

        Protobuf encodes its `map` type as a repeated message type name `{${Field}Entry}`, which is
        an inner type of the message with the same name as the field.
        """

        field_types = cls._analyze_message_fields(message)
        if set(field_types.keys()) != {'key', 'value'}:
            raise UserProtoError(
                f"Unexpected content for `map` field type message: {field_types}. "
                "Please report this issue to the maintainers!"
            )

        key_name = field_types['key']
        value_name = field_types['value']

        return f'dict[{key_name}, {value_name}]'

    def _analyze_options(
        self,
        proto_method_options: ProtoMethodOptions,
        method: MethodDescriptor,
        from_pydantic: bool,
    ) -> PythonMethodOptions:
        pydantic_error_types: list[PythonType] = []
        pydantic_error_field_details: dict[
            str,
            tuple[
                PythonType,
                PythonType,
                PythonType,
            ],
        ] = {}
        if from_pydantic:
            pydantic_error_types = self._analyze_pydantic_error_types(method)
            pydantic_error_field_details = self._analyze_pydantic_error_field_details(
                method
            )

        errors = self._analyze_python_errors(method)

        assert len(errors) <= 1 or not from_pydantic, (
            "Pydantic APIs with multiple errors should generate a single "
            "Protobuf error type containing a oneof of all error options. "
            "Please report this bug to the maintainers!"
        )
        return PythonMethodOptions(
            proto=proto_method_options,
            errors=errors,
            pydantic_error_types=pydantic_error_types,
            pydantic_error_field_details=pydantic_error_field_details,
        )

    def _analyze_pydantic_error_field_details(
        self,
        method: MethodDescriptor,
    ) -> dict[str, tuple[PythonType, PythonType, PythonType]]:
        """Analyze and return a mapping of Pydantic error field details for the given method.

        The Protobuf error schema for Pydantic APIs contains a
        top-level error message with a 'oneof' field which contains
        each Pydantic model error. This function collects the necessary
        details for each 'oneof' field to allow proper conversion
        between Pydantic and Protobuf formats.
        """
        method_options = get_method_options(method)
        pydantic_error_field_details: dict[
            str,
            tuple[
                PythonType,
                PythonType,
                PythonType,
            ],
        ] = {}

        for error_name in method_options.errors:
            assert (len(method_options.errors) == 1), (
                "Pydantic APIs with multiple errors should generate a single "
                "Protobuf error type containing a oneof of all error options. "
                "Please report this bug to the maintainers!"
            )

            # When generating from Pydantic APIs, each error message
            # corresponds to a 'oneof' field and we have only one top-level
            # error message.
            top_level_error_message = self.find_error_message(
                error_name, method
            )

            assert (len(top_level_error_message.oneofs) == 1), (
                "Pydantic APIs with multiple errors should generate a single "
                "Protobuf error type containing a oneof of all error options. "
                "Please report this bug to the maintainers!"
            )

            for oneof in top_level_error_message.oneofs:
                for field in oneof.fields:
                    field_options = get_field_options(field)
                    assert field_options.pydantic_type is not None

                    field_proto_message_type = field.message_type

                    pydantic_error_field_details[field.name] = (
                        self._python_type_from_proto_type(
                            top_level_error_message,
                        ),
                        self._python_type_from_proto_type(
                            field_proto_message_type,
                        ),
                        field_options.pydantic_type,
                    )

        return pydantic_error_field_details

    def _analyze_pydantic_error_types(
        self,
        method: MethodDescriptor,
    ) -> list[PythonType]:
        """Analyze and return a list of Pydantic error types for the given method.

        The Protobuf error schema for Pydantic APIs generates a top-level error
        message with a 'oneof' field for each Pydantic model error. This function
        collects the Pydantic model types for proper type checking in the
        generated code.

        Used only when generating from Pydantic APIs.
        """

        method_options = get_method_options(method)
        pydantic_error_types: list[PythonType] = []

        for error_name in method_options.errors:
            error_message = self.find_error_message(error_name, method)

            for field in error_message.fields:
                field_options = get_field_options(field)
                assert field_options.pydantic_type is not None
                pydantic_error_types.append(field_options.pydantic_type)

        return pydantic_error_types

    def _analyze_python_errors(
        self, method: MethodDescriptor
    ) -> dict[ProtoType, PythonType]:
        method_options = get_method_options(method)
        # From error name, e.g., 'product.api.ErrorName' to Python type, e.g., {
        # 'product.api.ErrorName': 'product.api.file_pb2.ErrorName' }.
        errors: dict[ProtoType, PythonType] = {}

        for error_name in method_options.errors:
            error_message = self.find_error_message(error_name, method)
            file = error_message.file
            errors[f"{file.package}.{error_message.name}"
                  ] = self._python_type_from_proto_type(error_message)

        return errors

    @classmethod
    def _analyze_imports(cls, file: FileDescriptor) -> set[str]:
        """Return the set of protobuf modules our generated code needs:
        the `_pb2` (and `_pb2_grpc`) modules of the file itself and,
        transitively, of every `.proto` file it imports.

        These are exactly the modules reachable through the `.proto`
        dependency graph, which makes every protobuf message the
        generated code names importable.
        """
        # Firstly, we need the standard gRPC modules, i.e., `_pb2` and
        # `_pb2_grpc`...
        imports = {
            cls._pb2_module_name(file),
        }
        if len(file.services_by_name) > 0:
            imports.add(cls._pb2_module_name(file) + '_grpc')

        # Also include each 'import' in the .proto file.
        for dependency in file.dependencies:
            imports = imports.union(cls._analyze_imports(dependency))

        return imports

    @classmethod
    def _analyze_pydantic_imports(cls, file: FileDescriptor) -> set[str]:
        """Return the set of modules that define the Pydantic models
        which the file's `pydantic_type` field options name.

        Those options spell a model by its module and class, e.g.,
        `shared.errors.NotFoundError`, and the generated code uses them
        verbatim as Python expressions. A model defined in a file other
        than the API file, e.g., an error type shared between APIs, is
        only reachable that way once its module is imported.

        The `.proto` generated for a Pydantic API file carries its own
        copy of every model the API uses, so the module defining a
        shared model is named only by these options and is absent from
        the `.proto` dependency graph that `_analyze_imports` walks.

        Used only when generating from Pydantic APIs.
        """
        modules: set[str] = set()

        def visit(message: Descriptor) -> None:
            for field in message.fields:
                pydantic_type = get_field_options(field).pydantic_type
                if not pydantic_type:
                    continue
                # A `pydantic_type` is a type expression, e.g.,
                # `IMPORT_typing.Optional[list[shared.errors.Money]]`,
                # so we parse it to find each dotted name in it. For
                # `shared.errors.Money` that yields `shared.errors` and
                # its parent package `shared`; importing both is
                # equivalent to importing `shared.errors` alone.
                for node in ast.walk(ast.parse(pydantic_type, mode='eval')):
                    if isinstance(node, ast.Attribute):
                        module = ast.unparse(node.value)
                        # Our own imports, e.g., `IMPORT_typing`, are
                        # already in place.
                        if not module.startswith('IMPORT_'):
                            modules.add(module)
            for nested_message in message.nested_types:
                visit(nested_message)

        for message in file.message_types_by_name.values():
            visit(message)

        return modules

    @classmethod
    def _analyze_has_non_none_request_or_response(
        cls,
        message: Descriptor,
        from_pydantic: bool,
    ) -> bool:
        if not from_pydantic:
            # There is no way to have `None` request or response outside
            # of Pydantic API.
            return True

        # We use `google.protobuf.Empty` to represent `None` request or
        # response.
        return message.full_name != 'google.protobuf.Empty'

    @classmethod
    def _analyze_input_type_fields(
        cls,
        message: Descriptor,
        from_pydantic: bool,
    ) -> dict[str, str]:
        """Helper to analyze input type fields either from protobuf message
        descriptor or from Pydantic model in the API.
        """

        if from_pydantic:
            return cls._analyze_pydantic_fields(message)
        else:
            return cls._analyze_message_fields(message)

    @classmethod
    def _analyze_pydantic_fields(
        cls,
        message: Descriptor,
    ) -> dict[str, str]:
        model_fields: dict[str, str] = {}

        for field in message.fields:
            field_options = get_field_options(field)
            assert field_options.pydantic_type is not None
            model_fields[field.name] = field_options.pydantic_type

        return model_fields

    @classmethod
    def _analyze_message_fields(
        cls,
        message: Descriptor,
    ) -> dict[str, str]:
        """Returns a dict from field name, e.g., 'foo' to type
        depending on language, e.g., { 'foo': 'product.api.file_pb2.Foo' }.
        """

        def is_valid_field_name(name: str) -> bool:
            """Field name should be snake_case, lowercase, and not start with
            more than one underscore..
            """
            if name.startswith('__'):
                return False

            pattern = r"^_?[a-z0-9]+(_[a-z0-9]*)*$"

            return bool(re.match(pattern, name))

        py_types: dict[int, str] = {
            FieldDescriptor.TYPE_DOUBLE: 'float',
            FieldDescriptor.TYPE_FLOAT: 'float',
            FieldDescriptor.TYPE_INT32: 'int',
            FieldDescriptor.TYPE_INT64: 'int',
            FieldDescriptor.TYPE_UINT32: 'int',
            FieldDescriptor.TYPE_UINT64: 'int',
            FieldDescriptor.TYPE_SINT32: 'int',
            FieldDescriptor.TYPE_SINT64: 'int',
            FieldDescriptor.TYPE_FIXED32: 'int',
            FieldDescriptor.TYPE_FIXED64: 'int',
            FieldDescriptor.TYPE_SFIXED32: 'int',
            FieldDescriptor.TYPE_SFIXED64: 'int',
            FieldDescriptor.TYPE_BOOL: 'bool',
            FieldDescriptor.TYPE_STRING: 'str',
            FieldDescriptor.TYPE_BYTES: 'bytes',
            FieldDescriptor.TYPE_ENUM: 'int',
        }

        message_fields: dict[str, str] = {}

        for field in message.fields:

            if not is_valid_field_name(field.name):
                raise UserProtoError(
                    f"Field name '{field.name}' is forbidden. Field names must "
                    "be snake_case and lowercase and not start with more than "
                    "one underscore."
                )
            if cls._is_map_field(message, field):
                message_fields[field.name
                              ] = cls._python_type_from_map_entry_type(
                                  field.message_type
                              )
                continue

            if field.type == FieldDescriptor.TYPE_GROUP:
                raise UserProtoError(
                    "Fields of type 'group' are currently not supported"
                )
            elif field.type == FieldDescriptor.TYPE_MESSAGE:
                message_fields[field.name] = cls._python_type_from_proto_type(
                    field.message_type
                )
            else:
                assert field.type in py_types
                message_fields[field.name] = py_types[field.type]

            if field.label == FieldDescriptor.LABEL_REPEATED:
                # To avoid name conflicts in the generated code, we import the
                # 'typing' module as 'IMPORT_typing'.
                message_fields[
                    field.name
                ] = f"IMPORT_typing.Iterable[{message_fields[field.name]}]"

        return message_fields


# This is a separate function (rather than just being in `__main__`) so that we
# can refer to it as a `script` in our `pip_package` BUILD targets.
@reboot.aio.tracing.main_span("protoc_gen_reboot_python")
def main():
    try:
        PythonRebootProtocPlugin.execute()
    except UserProtoError as error:
        print(f"{error}", file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()
