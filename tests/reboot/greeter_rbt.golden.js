/* eslint-disable */
// @ts-nocheck
var __classPrivateFieldSet = (this && this.__classPrivateFieldSet) || function (receiver, state, value, kind, f) {
    if (kind === "m") throw new TypeError("Private method is not writable");
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a setter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot write private member to an object whose class did not declare it");
    return (kind === "a" ? f.call(receiver, value) : f ? f.value = value : state.set(receiver, value)), value;
};
var __classPrivateFieldGet = (this && this.__classPrivateFieldGet) || function (receiver, state, kind, f) {
    if (kind === "a" && !f) throw new TypeError("Private accessor was defined without a getter");
    if (typeof state === "function" ? receiver !== state || !f : !state.has(receiver)) throw new TypeError("Cannot read private member from an object whose class did not declare it");
    return kind === "m" ? f : kind === "a" ? f.call(receiver) : f ? f.value : state.get(receiver);
};
var __setFunctionName = (this && this.__setFunctionName) || function (f, name, prefix) {
    if (typeof name === "symbol") name = name.description ? "[".concat(name.description, "]") : "";
    return Object.defineProperty(f, "name", { configurable: true, value: prefix ? "".concat(prefix, " ", name) : name });
};
var _GreeterBaseServicer_external, _a, _WorkflowState_external, _external, _idempotency, _b, _external_1, _c, _d, _GreeterServicer_storage, _GreeterServicer_instances, _GreeterAuthorizer_rules, _GreeterCreateAborted_error, _GreeterCreateAborted_message, _GreeterCreateTask_context, _GreeterCreateTask_promise, _GreeterGreetAborted_error, _GreeterGreetAborted_message, _GreeterGreetTask_context, _GreeterGreetTask_promise, _GreeterSetAdjectiveAborted_error, _GreeterSetAdjectiveAborted_message, _GreeterSetAdjectiveTask_context, _GreeterSetAdjectiveTask_promise, _GreeterTransactionSetAdjectiveAborted_error, _GreeterTransactionSetAdjectiveAborted_message, _GreeterTransactionSetAdjectiveTask_context, _GreeterTransactionSetAdjectiveTask_promise, _GreeterTryToConstructContextAborted_error, _GreeterTryToConstructContextAborted_message, _GreeterTryToConstructContextTask_context, _GreeterTryToConstructContextTask_promise, _GreeterTryToConstructExternalContextAborted_error, _GreeterTryToConstructExternalContextAborted_message, _GreeterTryToConstructExternalContextTask_context, _GreeterTryToConstructExternalContextTask_promise, _GreeterTestLongRunningFetchAborted_error, _GreeterTestLongRunningFetchAborted_message, _GreeterTestLongRunningFetchTask_context, _GreeterTestLongRunningFetchTask_promise, _GreeterTestLongRunningWriterAborted_error, _GreeterTestLongRunningWriterAborted_message, _GreeterTestLongRunningWriterTask_context, _GreeterTestLongRunningWriterTask_promise, _GreeterGetWholeStateAborted_error, _GreeterGetWholeStateAborted_message, _GreeterGetWholeStateTask_context, _GreeterGetWholeStateTask_promise, _GreeterFailWithExceptionAborted_error, _GreeterFailWithExceptionAborted_message, _GreeterFailWithExceptionTask_context, _GreeterFailWithExceptionTask_promise, _GreeterFailWithAbortedAborted_error, _GreeterFailWithAbortedAborted_message, _GreeterFailWithAbortedTask_context, _GreeterFailWithAbortedTask_promise, _GreeterWorkflowAborted_error, _GreeterWorkflowAborted_message, _GreeterWorkflowTask_context, _GreeterWorkflowTask_promise, _GreeterDangerousFieldsAborted_error, _GreeterDangerousFieldsAborted_message, _GreeterDangerousFieldsTask_context, _GreeterDangerousFieldsTask_promise, _GreeterStoreRecursiveMessageAborted_error, _GreeterStoreRecursiveMessageAborted_message, _GreeterStoreRecursiveMessageTask_context, _GreeterStoreRecursiveMessageTask_promise, _GreeterReadRecursiveMessageAborted_error, _GreeterReadRecursiveMessageAborted_message, _GreeterReadRecursiveMessageTask_context, _GreeterReadRecursiveMessageTask_promise, _GreeterConstructAndStoreRecursiveMessageAborted_error, _GreeterConstructAndStoreRecursiveMessageAborted_message, _GreeterConstructAndStoreRecursiveMessageTask_context, _GreeterConstructAndStoreRecursiveMessageTask_promise, _GreeterWeakReference_external, _GreeterWeakReference_id, _GreeterWeakReference_options, _weakReference, _options, _e, _weakReference_1, _options_1, _f, _weakReference_2, _options_2, _g, _ids, _h, _idempotency_1, _j;
import { reboot_native, ensureError } from "@reboot-dev/reboot";
import { Empty } from "@bufbuild/protobuf";
import { AsyncLocalStorage } from "node:async_hooks";
// Additionally re-export all messages_and_enums from the pb module.
export { CreateRequest, CreateResponse, GreetRequest, GreetResponse, SetAdjectiveRequest, SetAdjectiveResponse, TestLongRunningFetchRequest, GetWholeStateRequest, WorkflowResponse, ErrorWithValue, RecursiveMessage, StoreRecursiveMessageRequest, StoreRecursiveMessageResponse, ReadRecursiveMessageRequest, ReadRecursiveMessageResponse, ConstructAndStoreRecursiveMessageRequest, ConstructAndStoreRecursiveMessageResponse, DangerousFieldsRequest, Time, StopwatchRequest, StopwatchResponse, MatchColorRequest, MatchColorResponse, Color, } from "./greeter_pb.js";
import { Greeter as GreeterProto, } from "./greeter_pb.js";
import * as greeter_pb from "./greeter_pb.js";
import * as uuid from "uuid";
import * as reboot from "@reboot-dev/reboot";
import { InitializeContext, WorkflowContext, } from "@reboot-dev/reboot";
import * as protobuf_es from "@bufbuild/protobuf";
import * as reboot_api from "@reboot-dev/reboot-api";
reboot_api.check_bufbuild_protobuf_library(protobuf_es.Message);
// To support writers seeing partial updates of transactions,
// and transactions seeing updates from writers, we need to store
// a reference to the latest state in an ongoing transaction.
//
// Moreover, we need to update that _reference_ after each writer
// executes within a transaction. We do that in the generated
// code, see below.
const ongoingTransactionStates = {};
// Helper to get the `ongoingTransactionStates` dictionary key.
// The key contains the state type name and the state ID to avoid
// conflicts when multiple states share the same ID, and the root
// transaction ID because more than one transaction may be running on
// a state at the same time and each needs its own entry.
const ongoingTransactionStateKey = (context) => {
    return `${context.stateTypeName}/${context.stateId}/${context.transactionRootId}`;
};
// Track state IDs that are being _constructed_ in a transaction
// so that when using Zod we don't validate the initial state which
// will fail validation if there are required fields.
const statesBeingConstructed = new Set();
const ERROR_TYPES = [
    // gRPC errors.
    reboot_api.errors_pb.Cancelled,
    reboot_api.errors_pb.Unknown,
    reboot_api.errors_pb.InvalidArgument,
    reboot_api.errors_pb.DeadlineExceeded,
    reboot_api.errors_pb.NotFound,
    reboot_api.errors_pb.AlreadyExists,
    reboot_api.errors_pb.PermissionDenied,
    reboot_api.errors_pb.ResourceExhausted,
    reboot_api.errors_pb.FailedPrecondition,
    reboot_api.errors_pb.Aborted,
    reboot_api.errors_pb.OutOfRange,
    reboot_api.errors_pb.Unimplemented,
    reboot_api.errors_pb.Internal,
    reboot_api.errors_pb.Unavailable,
    reboot_api.errors_pb.DataLoss,
    reboot_api.errors_pb.Unauthenticated,
    // Reboot errors.
    //
    // NOTE: also add any new errors into `rbt/v1alpha1/index.ts`.
    reboot_api.errors_pb.StateAlreadyConstructed,
    reboot_api.errors_pb.StateNotConstructed,
    reboot_api.errors_pb.TransactionParticipantFailedToPrepare,
    reboot_api.errors_pb.TransactionParticipantFailedToCommit,
    reboot_api.errors_pb.UnknownService,
    reboot_api.errors_pb.UnknownTask,
    reboot_api.errors_pb.EventRejected,
    reboot_api.errors_pb.StateMachineNotSettled,
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GreeterFromJsonString = (jsonState, options = { validate: true }) => {
    return GreeterState.fromJsonString(jsonState);
};
const GreeterFromBinary = (bytesState, options = { validate: true }) => {
    return GreeterState.fromBinary(bytesState);
};
const GreeterToProtobuf = (state, options = { validate: true }) => {
    return state instanceof GreeterState
        ? state
        : GreeterState.fromJson(state);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterCreateRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.CreateRequest
        ? partialRequest
        : greeter_pb.CreateRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterCreateRequestFromJsonString = (jsonRequest) => {
    return GreeterCreateRequestFromProtobufShape(greeter_pb.CreateRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterCreateRequestFromBinary = (bytesRequest) => {
    return GreeterCreateRequestFromProtobufShape(greeter_pb.CreateRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterCreateRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.CreateRequest
        ? partialRequest
        : new greeter_pb.CreateRequest(partialRequest);
};
const GreeterCreateResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.CreateResponse
        ? partialResponse
        : greeter_pb.CreateResponse.fromJson(partialResponse);
    return response;
};
const GreeterCreateResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.CreateResponse
        ? partialResponse
        : new greeter_pb.CreateResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterGreetRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.GreetRequest
        ? partialRequest
        : greeter_pb.GreetRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterGreetRequestFromJsonString = (jsonRequest) => {
    return GreeterGreetRequestFromProtobufShape(greeter_pb.GreetRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterGreetRequestFromBinary = (bytesRequest) => {
    return GreeterGreetRequestFromProtobufShape(greeter_pb.GreetRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterGreetRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.GreetRequest
        ? partialRequest
        : new greeter_pb.GreetRequest(partialRequest);
};
const GreeterGreetResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.GreetResponse
        ? partialResponse
        : greeter_pb.GreetResponse.fromJson(partialResponse);
    return response;
};
const GreeterGreetResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.GreetResponse
        ? partialResponse
        : new greeter_pb.GreetResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterSetAdjectiveRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.SetAdjectiveRequest
        ? partialRequest
        : greeter_pb.SetAdjectiveRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterSetAdjectiveRequestFromJsonString = (jsonRequest) => {
    return GreeterSetAdjectiveRequestFromProtobufShape(greeter_pb.SetAdjectiveRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterSetAdjectiveRequestFromBinary = (bytesRequest) => {
    return GreeterSetAdjectiveRequestFromProtobufShape(greeter_pb.SetAdjectiveRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterSetAdjectiveRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.SetAdjectiveRequest
        ? partialRequest
        : new greeter_pb.SetAdjectiveRequest(partialRequest);
};
const GreeterSetAdjectiveResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.SetAdjectiveResponse
        ? partialResponse
        : greeter_pb.SetAdjectiveResponse.fromJson(partialResponse);
    return response;
};
const GreeterSetAdjectiveResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.SetAdjectiveResponse
        ? partialResponse
        : new greeter_pb.SetAdjectiveResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterTransactionSetAdjectiveRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.SetAdjectiveRequest
        ? partialRequest
        : greeter_pb.SetAdjectiveRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterTransactionSetAdjectiveRequestFromJsonString = (jsonRequest) => {
    return GreeterTransactionSetAdjectiveRequestFromProtobufShape(greeter_pb.SetAdjectiveRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterTransactionSetAdjectiveRequestFromBinary = (bytesRequest) => {
    return GreeterTransactionSetAdjectiveRequestFromProtobufShape(greeter_pb.SetAdjectiveRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterTransactionSetAdjectiveRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.SetAdjectiveRequest
        ? partialRequest
        : new greeter_pb.SetAdjectiveRequest(partialRequest);
};
const GreeterTransactionSetAdjectiveResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.SetAdjectiveResponse
        ? partialResponse
        : greeter_pb.SetAdjectiveResponse.fromJson(partialResponse);
    return response;
};
const GreeterTransactionSetAdjectiveResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.SetAdjectiveResponse
        ? partialResponse
        : new greeter_pb.SetAdjectiveResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterTryToConstructContextRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterTryToConstructContextRequestFromJsonString = (jsonRequest) => {
    return GreeterTryToConstructContextRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterTryToConstructContextRequestFromBinary = (bytesRequest) => {
    return GreeterTryToConstructContextRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterTryToConstructContextRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterTryToConstructContextResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterTryToConstructContextResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterTryToConstructExternalContextRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterTryToConstructExternalContextRequestFromJsonString = (jsonRequest) => {
    return GreeterTryToConstructExternalContextRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterTryToConstructExternalContextRequestFromBinary = (bytesRequest) => {
    return GreeterTryToConstructExternalContextRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterTryToConstructExternalContextRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterTryToConstructExternalContextResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterTryToConstructExternalContextResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterTestLongRunningFetchRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.TestLongRunningFetchRequest
        ? partialRequest
        : greeter_pb.TestLongRunningFetchRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterTestLongRunningFetchRequestFromJsonString = (jsonRequest) => {
    return GreeterTestLongRunningFetchRequestFromProtobufShape(greeter_pb.TestLongRunningFetchRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterTestLongRunningFetchRequestFromBinary = (bytesRequest) => {
    return GreeterTestLongRunningFetchRequestFromProtobufShape(greeter_pb.TestLongRunningFetchRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterTestLongRunningFetchRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.TestLongRunningFetchRequest
        ? partialRequest
        : new greeter_pb.TestLongRunningFetchRequest(partialRequest);
};
const GreeterTestLongRunningFetchResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterTestLongRunningFetchResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterTestLongRunningWriterRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterTestLongRunningWriterRequestFromJsonString = (jsonRequest) => {
    return GreeterTestLongRunningWriterRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterTestLongRunningWriterRequestFromBinary = (bytesRequest) => {
    return GreeterTestLongRunningWriterRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterTestLongRunningWriterRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterTestLongRunningWriterResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterTestLongRunningWriterResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterGetWholeStateRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.GetWholeStateRequest
        ? partialRequest
        : greeter_pb.GetWholeStateRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterGetWholeStateRequestFromJsonString = (jsonRequest) => {
    return GreeterGetWholeStateRequestFromProtobufShape(greeter_pb.GetWholeStateRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterGetWholeStateRequestFromBinary = (bytesRequest) => {
    return GreeterGetWholeStateRequestFromProtobufShape(greeter_pb.GetWholeStateRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterGetWholeStateRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.GetWholeStateRequest
        ? partialRequest
        : new greeter_pb.GetWholeStateRequest(partialRequest);
};
const GreeterGetWholeStateResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof GreeterProto
        ? partialResponse
        : GreeterProto.fromJson(partialResponse);
    return response;
};
const GreeterGetWholeStateResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof GreeterProto
        ? partialResponse
        : new GreeterProto(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterFailWithExceptionRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterFailWithExceptionRequestFromJsonString = (jsonRequest) => {
    return GreeterFailWithExceptionRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterFailWithExceptionRequestFromBinary = (bytesRequest) => {
    return GreeterFailWithExceptionRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterFailWithExceptionRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterFailWithExceptionResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterFailWithExceptionResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterFailWithAbortedRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterFailWithAbortedRequestFromJsonString = (jsonRequest) => {
    return GreeterFailWithAbortedRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterFailWithAbortedRequestFromBinary = (bytesRequest) => {
    return GreeterFailWithAbortedRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterFailWithAbortedRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterFailWithAbortedResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterFailWithAbortedResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterWorkflowRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof Empty
        ? partialRequest
        : Empty.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterWorkflowRequestFromJsonString = (jsonRequest) => {
    return GreeterWorkflowRequestFromProtobufShape(Empty.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterWorkflowRequestFromBinary = (bytesRequest) => {
    return GreeterWorkflowRequestFromProtobufShape(Empty.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterWorkflowRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof Empty
        ? partialRequest
        : new Empty(partialRequest);
};
const GreeterWorkflowResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.WorkflowResponse
        ? partialResponse
        : greeter_pb.WorkflowResponse.fromJson(partialResponse);
    return response;
};
const GreeterWorkflowResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.WorkflowResponse
        ? partialResponse
        : new greeter_pb.WorkflowResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterDangerousFieldsRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.DangerousFieldsRequest
        ? partialRequest
        : greeter_pb.DangerousFieldsRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterDangerousFieldsRequestFromJsonString = (jsonRequest) => {
    return GreeterDangerousFieldsRequestFromProtobufShape(greeter_pb.DangerousFieldsRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterDangerousFieldsRequestFromBinary = (bytesRequest) => {
    return GreeterDangerousFieldsRequestFromProtobufShape(greeter_pb.DangerousFieldsRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterDangerousFieldsRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.DangerousFieldsRequest
        ? partialRequest
        : new greeter_pb.DangerousFieldsRequest(partialRequest);
};
const GreeterDangerousFieldsResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof Empty
        ? partialResponse
        : Empty.fromJson(partialResponse);
    return response;
};
const GreeterDangerousFieldsResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof Empty
        ? partialResponse
        : new Empty(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterStoreRecursiveMessageRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.StoreRecursiveMessageRequest
        ? partialRequest
        : greeter_pb.StoreRecursiveMessageRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterStoreRecursiveMessageRequestFromJsonString = (jsonRequest) => {
    return GreeterStoreRecursiveMessageRequestFromProtobufShape(greeter_pb.StoreRecursiveMessageRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterStoreRecursiveMessageRequestFromBinary = (bytesRequest) => {
    return GreeterStoreRecursiveMessageRequestFromProtobufShape(greeter_pb.StoreRecursiveMessageRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterStoreRecursiveMessageRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.StoreRecursiveMessageRequest
        ? partialRequest
        : new greeter_pb.StoreRecursiveMessageRequest(partialRequest);
};
const GreeterStoreRecursiveMessageResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.StoreRecursiveMessageResponse
        ? partialResponse
        : greeter_pb.StoreRecursiveMessageResponse.fromJson(partialResponse);
    return response;
};
const GreeterStoreRecursiveMessageResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.StoreRecursiveMessageResponse
        ? partialResponse
        : new greeter_pb.StoreRecursiveMessageResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterReadRecursiveMessageRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.ReadRecursiveMessageRequest
        ? partialRequest
        : greeter_pb.ReadRecursiveMessageRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterReadRecursiveMessageRequestFromJsonString = (jsonRequest) => {
    return GreeterReadRecursiveMessageRequestFromProtobufShape(greeter_pb.ReadRecursiveMessageRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterReadRecursiveMessageRequestFromBinary = (bytesRequest) => {
    return GreeterReadRecursiveMessageRequestFromProtobufShape(greeter_pb.ReadRecursiveMessageRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterReadRecursiveMessageRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.ReadRecursiveMessageRequest
        ? partialRequest
        : new greeter_pb.ReadRecursiveMessageRequest(partialRequest);
};
const GreeterReadRecursiveMessageResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.ReadRecursiveMessageResponse
        ? partialResponse
        : greeter_pb.ReadRecursiveMessageResponse.fromJson(partialResponse);
    return response;
};
const GreeterReadRecursiveMessageResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.ReadRecursiveMessageResponse
        ? partialResponse
        : new greeter_pb.ReadRecursiveMessageResponse(partialResponse);
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a protobuf shape.
const GreeterConstructAndStoreRecursiveMessageRequestFromProtobufShape = (partialRequest) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const request = partialRequest instanceof greeter_pb.ConstructAndStoreRecursiveMessageRequest
        ? partialRequest
        : greeter_pb.ConstructAndStoreRecursiveMessageRequest.fromJson(partialRequest);
    return request;
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from a JSON string.
const GreeterConstructAndStoreRecursiveMessageRequestFromJsonString = (jsonRequest) => {
    return GreeterConstructAndStoreRecursiveMessageRequestFromProtobufShape(greeter_pb.ConstructAndStoreRecursiveMessageRequest.fromJsonString(jsonRequest));
};
// Helper for getting the expected shape of a request, i.e., either a
// Zod shape or a protobuf instance, from binary.
const GreeterConstructAndStoreRecursiveMessageRequestFromBinary = (bytesRequest) => {
    return GreeterConstructAndStoreRecursiveMessageRequestFromProtobufShape(greeter_pb.ConstructAndStoreRecursiveMessageRequest.fromBinary(bytesRequest));
};
// Helper for getting a protobuf instance for a request from the
// expected shape, i.e., either a Zod shape or a protobuf shape.
const GreeterConstructAndStoreRecursiveMessageRequestToProtobuf = (partialRequest) => {
    return partialRequest instanceof greeter_pb.ConstructAndStoreRecursiveMessageRequest
        ? partialRequest
        : new greeter_pb.ConstructAndStoreRecursiveMessageRequest(partialRequest);
};
const GreeterConstructAndStoreRecursiveMessageResponseFromProtobufShape = (partialResponse) => {
    // TOOD: update `protoToZod()` to actually work from
    // any objects that match the shape, not just protobuf instances,
    // and then we won't need to first call `fromJson()` here.
    const response = partialResponse instanceof greeter_pb.ConstructAndStoreRecursiveMessageResponse
        ? partialResponse
        : greeter_pb.ConstructAndStoreRecursiveMessageResponse.fromJson(partialResponse);
    return response;
};
const GreeterConstructAndStoreRecursiveMessageResponseToProtobuf = (partialResponse) => {
    return partialResponse instanceof greeter_pb.ConstructAndStoreRecursiveMessageResponse
        ? partialResponse
        : new greeter_pb.ConstructAndStoreRecursiveMessageResponse(partialResponse);
};
const GREETER_CREATE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_GREET_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_SET_ADJECTIVE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_TRANSACTION_SET_ADJECTIVE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_TRY_TO_CONSTRUCT_CONTEXT_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_TRY_TO_CONSTRUCT_EXTERNAL_CONTEXT_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_TEST_LONG_RUNNING_FETCH_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_TEST_LONG_RUNNING_WRITER_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_GET_WHOLE_STATE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_FAIL_WITH_EXCEPTION_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_FAIL_WITH_ABORTED_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
    greeter_pb.ErrorWithValue,
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_WORKFLOW_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
    greeter_pb.ErrorWithValue,
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_DANGEROUS_FIELDS_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_STORE_RECURSIVE_MESSAGE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_READ_RECURSIVE_MESSAGE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
const GREETER_CONSTRUCT_AND_STORE_RECURSIVE_MESSAGE_ERROR_TYPES = [
    ...ERROR_TYPES,
    // Method errors.
]; // Need `as const` to ensure TypeScript infers this as a tuple!
export class GreeterBaseServicer extends reboot.Servicer {
    constructor() {
        super();
        // External reference to the native `Servicer`.
        _GreeterBaseServicer_external.set(this, void 0);
        const staticWorkflow = this.constructor.workflow;
        const instanceWorkflow = this.workflow;
        if (staticWorkflow === undefined && instanceWorkflow === undefined) {
            throw new Error(`\`Greeter\` servicer is missing implementation of static \`workflow\` method.`);
        }
        else if (staticWorkflow !== undefined && instanceWorkflow !== undefined) {
            throw new Error(`\`Greeter\` servicer has both static and instance implementations of \`workflow\` method.
        \nPlease implement the static version only.`);
        }
        else if (instanceWorkflow !== undefined) {
            console.warn(`Using instance method for \`Greeter.workflow\` is deprecated and will be removed in a future version. Please use a static method instead.`);
        }
    }
    ref(options) {
        const context = reboot.getContext();
        return new Greeter.WeakReference(context.stateId, options?.bearerToken, this);
    }
    static servicer(literal) {
        return class extends GreeterSingletonServicer {
            authorizer() {
                if (literal.authorizer !== undefined) {
                    return literal.authorizer();
                }
                return super.authorizer();
            }
            async create(context, state, request) {
                const [updatedState, response] = await literal.create(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async greet(context, state, request) {
                return await literal.greet(context, state, request);
            }
            async setAdjective(context, state, request) {
                const [updatedState, response] = await literal.setAdjective(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async transactionSetAdjective(context, state, request) {
                const [updatedState, response] = await literal.transactionSetAdjective(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async tryToConstructContext(context, state, request) {
                return await literal.tryToConstructContext(context, state, request);
            }
            async tryToConstructExternalContext(context, state, request) {
                return await literal.tryToConstructExternalContext(context, state, request);
            }
            async testLongRunningFetch(context, state, request) {
                return await literal.testLongRunningFetch(context, state, request);
            }
            async testLongRunningWriter(context, state, request) {
                const [updatedState, response] = await literal.testLongRunningWriter(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async getWholeState(context, state, request) {
                return await literal.getWholeState(context, state, request);
            }
            async failWithException(context, state, request) {
                return await literal.failWithException(context, state, request);
            }
            async failWithAborted(context, state, request) {
                return await literal.failWithAborted(context, state, request);
            }
            static async workflow(context, request) {
                return await GreeterBaseServicer.__servicer__.run({ servicer: this }, async () => {
                    return await literal.workflow(context, request);
                });
            }
            async dangerousFields(context, state, request) {
                const [updatedState, response] = await literal.dangerousFields(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async storeRecursiveMessage(context, state, request) {
                const [updatedState, response] = await literal.storeRecursiveMessage(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
            async readRecursiveMessage(context, state, request) {
                return await literal.readRecursiveMessage(context, state, request);
            }
            async constructAndStoreRecursiveMessage(context, state, request) {
                const [updatedState, response] = await literal.constructAndStoreRecursiveMessage(context, state, request);
                Object.assign(state, updatedState);
                return response;
            }
        };
    }
    async _Create(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            statesBeingConstructed.add(context.stateId);
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterCreateRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__Create(context, state, request);
            });
            const response = GreeterCreateResponseToProtobuf(partialResponse);
            // TODO: it's premature to overwrite the state now given that the
            // writer might still "fail" and an error will get propagated back
            // to the ongoing transaction which will still see the effects of
            // this writer. What we should be doing instead is creating a
            // callback API that we invoke only after a writer completes
            // that lets us update the state _reference_ then.
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)].copyFrom(state);
            }
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.create'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
            statesBeingConstructed.delete(context.stateId);
        }
    }
    async _Greet(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterGreetRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__Greet(context, state, request);
            });
            const response = GreeterGreetResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.greet'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _SetAdjective(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterSetAdjectiveRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__SetAdjective(context, state, request);
            });
            const response = GreeterSetAdjectiveResponseToProtobuf(partialResponse);
            // TODO: it's premature to overwrite the state now given that the
            // writer might still "fail" and an error will get propagated back
            // to the ongoing transaction which will still see the effects of
            // this writer. What we should be doing instead is creating a
            // callback API that we invoke only after a writer completes
            // that lets us update the state _reference_ then.
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)].copyFrom(state);
            }
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.setAdjective'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _TransactionSetAdjective(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // TODO: assert that there are no ongoing transactions for this state.
            //
            // The `state` should be already validated above, so we can
            // just store it here.
            ongoingTransactionStates[ongoingTransactionStateKey(context)] = state;
            const request = GreeterTransactionSetAdjectiveRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TransactionSetAdjective(context, state, request);
            });
            const response = GreeterTransactionSetAdjectiveResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.transactionSetAdjective'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
            delete ongoingTransactionStates[ongoingTransactionStateKey(context)];
        }
    }
    async _TryToConstructContext(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterTryToConstructContextRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TryToConstructContext(context, state, request);
            });
            const response = GreeterTryToConstructContextResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.tryToConstructContext'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _TryToConstructExternalContext(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterTryToConstructExternalContextRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TryToConstructExternalContext(context, state, request);
            });
            const response = GreeterTryToConstructExternalContextResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.tryToConstructExternalContext'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _TestLongRunningFetch(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterTestLongRunningFetchRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TestLongRunningFetch(context, state, request);
            });
            const response = GreeterTestLongRunningFetchResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.testLongRunningFetch'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _TestLongRunningWriter(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterTestLongRunningWriterRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TestLongRunningWriter(context, state, request);
            });
            const response = GreeterTestLongRunningWriterResponseToProtobuf(partialResponse);
            // TODO: it's premature to overwrite the state now given that the
            // writer might still "fail" and an error will get propagated back
            // to the ongoing transaction which will still see the effects of
            // this writer. What we should be doing instead is creating a
            // callback API that we invoke only after a writer completes
            // that lets us update the state _reference_ then.
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)].copyFrom(state);
            }
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.testLongRunningWriter'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _GetWholeState(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterGetWholeStateRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__GetWholeState(context, state, request);
            });
            const response = GreeterGetWholeStateResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.getWholeState'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _FailWithException(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterFailWithExceptionRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__FailWithException(context, state, request);
            });
            const response = GreeterFailWithExceptionResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.failWithException'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _FailWithAborted(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterFailWithAbortedRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__FailWithAborted(context, state, request);
            });
            const response = GreeterFailWithAbortedResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.failWithAborted'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _Workflow(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            const request = GreeterWorkflowRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__Workflow(context, request);
            });
            const response = GreeterWorkflowResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.workflow'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _DangerousFields(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterDangerousFieldsRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__DangerousFields(context, state, request);
            });
            const response = GreeterDangerousFieldsResponseToProtobuf(partialResponse);
            // TODO: it's premature to overwrite the state now given that the
            // writer might still "fail" and an error will get propagated back
            // to the ongoing transaction which will still see the effects of
            // this writer. What we should be doing instead is creating a
            // callback API that we invoke only after a writer completes
            // that lets us update the state _reference_ then.
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)].copyFrom(state);
            }
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.dangerousFields'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _StoreRecursiveMessage(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterStoreRecursiveMessageRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__StoreRecursiveMessage(context, state, request);
            });
            const response = GreeterStoreRecursiveMessageResponseToProtobuf(partialResponse);
            // TODO: it's premature to overwrite the state now given that the
            // writer might still "fail" and an error will get propagated back
            // to the ongoing transaction which will still see the effects of
            // this writer. What we should be doing instead is creating a
            // callback API that we invoke only after a writer completes
            // that lets us update the state _reference_ then.
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)].copyFrom(state);
            }
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.storeRecursiveMessage'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _ReadRecursiveMessage(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            if (ongoingTransactionStateKey(context) in ongoingTransactionStates) {
                state = ongoingTransactionStates[ongoingTransactionStateKey(context)].clone();
            }
            const request = GreeterReadRecursiveMessageRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__ReadRecursiveMessage(context, state, request);
            });
            const response = GreeterReadRecursiveMessageResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.readRecursiveMessage'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
        }
    }
    async _ConstructAndStoreRecursiveMessage(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // TODO: assert that there are no ongoing transactions for this state.
            //
            // The `state` should be already validated above, so we can
            // just store it here.
            ongoingTransactionStates[ongoingTransactionStateKey(context)] = state;
            const request = GreeterConstructAndStoreRecursiveMessageRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__ConstructAndStoreRecursiveMessage(context, state, request);
            });
            const response = GreeterConstructAndStoreRecursiveMessageResponseToProtobuf(partialResponse);
            const result = new reboot_api.nodejs_pb.TrampolineResult();
            result.state = state.toBinary();
            result.response = response.toBinary();
            return result.toBinary();
        }
        catch (e) {
            if (e instanceof reboot_api.Aborted) {
                return reboot_api.nodejs_pb.TrampolineResult.fromJson({
                    status_json: e.toStatus().toJsonString()
                }).toBinary();
            }
            // Ensure we have an `Error` and then `console.error()` it so
            // that developers see a stack trace of what is going on.
            //
            // Only do this if it IS NOT an `Aborted` which we handle above.
            const error = ensureError(e);
            // Write an empty message which includes a newline to make it
            // easier to identify the stack trace.
            console.error("");
            console.error(error);
            console.error("");
            console.error(`Unhandled error in 'tests.reboot.Greeter.constructAndStoreRecursiveMessage'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
            delete ongoingTransactionStates[ongoingTransactionStateKey(context)];
        }
    }
    async __dispatch(external, cancelled, bytesCall) {
        const call = reboot_api.nodejs_pb.TrampolineCall.fromBinary(bytesCall);
        const context = reboot.Context.fromNativeExternal({
            external,
            kind: reboot_api.nodejs_pb.Kind[call.kind],
            stateId: call.context.stateId,
            method: call.context.method,
            stateTypeName: call.context.stateTypeName,
            callerBearerToken: (call.context.callerBearerToken !== undefined
                ? call.context.callerBearerToken
                : null),
            appInternal: call.context.appInternal,
            auth: (call.context.auth !== undefined
                ? reboot.Auth.fromProtoBytes(call.context.auth)
                : null),
            workflowId: (call.context.workflowId !== undefined
                ? call.context.workflowId
                : null),
            transactionRootId: (call.context.transactionRootId !== undefined
                ? call.context.transactionRootId
                : null),
            cancelled,
        });
        // TODO: as an optimization consider marking `context` as
        // "expired" before returning so that anyone else that tries to
        // use it will get an exception that the method for which this
        // context was valid has completed, that way we don't need to pay
        // to "interrupt" Python to let Python know that the Python
        // context instance can now be safely deleted.
        return this["_" + call.context.method](context, call.state, call.request);
    }
    __storeExternal(external) {
        __classPrivateFieldSet(this, _GreeterBaseServicer_external, external, "f");
    }
    get __external() {
        if (__classPrivateFieldGet(this, _GreeterBaseServicer_external, "f") === undefined) {
            throw new Error(`Unexpected undefined external`);
        }
        return __classPrivateFieldGet(this, _GreeterBaseServicer_external, "f");
    }
    authorizer() {
        return null;
    }
    _authorizer() {
        // Get authorizer, if any, converting from a rule if necessary.
        const authorizer = ((authorizerOrRule) => {
            if (authorizerOrRule instanceof reboot.AuthorizerRule) {
                return new GreeterAuthorizer({ _default: authorizerOrRule });
            }
            return authorizerOrRule;
        })(this.authorizer());
        return authorizer;
    }
}
_GreeterBaseServicer_external = new WeakMap();
GreeterBaseServicer.__rbtModule__ = "tests.reboot.greeter_rbt";
GreeterBaseServicer.__servicerNodeAdaptor__ = "GreeterServicerNodeAdaptor";
// Async local storage provides access to servicer for each workflow call, i.e.,
// there may be multiple workflows executing concurrently but each
// might have a different `servicer`.
GreeterBaseServicer.__servicer__ = new AsyncLocalStorage();
GreeterBaseServicer.WorkflowState = (_a = class {
        constructor(external) {
            _WorkflowState_external.set(this, void 0);
            __classPrivateFieldSet(this, _WorkflowState_external, external, "f");
        }
        async read(context) {
            return await (reboot.isWithinUntil()
                ? this.always()
                : (reboot.isWithinLoop()
                    ? this.perIteration()
                    : this.perWorkflow())).read(context);
        }
        async write(idempotencyAlias, context, writer, options = {}) {
            return await (reboot.isWithinLoop()
                ? this.perIteration(idempotencyAlias)
                : this.perWorkflow(idempotencyAlias)).write(context, writer, options);
        }
        perWorkflow(alias) {
            return new GreeterBaseServicer.WorkflowState._Idempotently(__classPrivateFieldGet(this, _WorkflowState_external, "f"), { alias, how: reboot.PER_WORKFLOW });
        }
        perIteration(alias) {
            return new GreeterBaseServicer.WorkflowState._Idempotently(__classPrivateFieldGet(this, _WorkflowState_external, "f"), { alias, how: reboot.PER_ITERATION });
        }
        always() {
            return new GreeterBaseServicer.WorkflowState._Always(__classPrivateFieldGet(this, _WorkflowState_external, "f"));
        }
    },
    _WorkflowState_external = new WeakMap(),
    __setFunctionName(_a, "WorkflowState"),
    _a._Idempotently = (_b = class {
            constructor(external, idempotency) {
                _external.set(this, void 0);
                _idempotency.set(this, void 0);
                __classPrivateFieldSet(this, _external, external, "f");
                __classPrivateFieldSet(this, _idempotency, idempotency, "f");
            }
            async read(context) {
                return GreeterFromJsonString(await reboot_native.Servicer_read(__classPrivateFieldGet(this, _external, "f"), context.__external, JSON.stringify(__classPrivateFieldGet(this, _idempotency, "f"))));
            }
            async write(context, writer, { schema } = {}) {
                const result = await reboot_native.Servicer_write(__classPrivateFieldGet(this, _external, "f"), context.__external, 
                // Bind with async local storage so we can check things like
                // `isWithinLoop`, etc.
                AsyncLocalStorage.bind(async (jsonState) => {
                    const state = GreeterFromJsonString(jsonState);
                    try {
                        const t = await writer(state);
                        // Fail early if the developer thinks that they have some value
                        // that they want to validate but we got `undefined`.
                        if (t === undefined && schema !== undefined) {
                            throw new Error("Not expecting 'schema' as you are returning 'void' (or explicitly 'undefined') from your inline writer; did you mean to return a value (or if you want to explicitly return the absence of a value use 'null')");
                        }
                        if (t !== undefined) {
                            // Fail early if the developer forgot to pass `schema`.
                            if (schema === undefined) {
                                throw new Error("Expecting 'schema' as you are returning a value from your inline writer");
                            }
                            let validate = schema["~standard"].validate(t);
                            if (validate instanceof Promise) {
                                validate = await validate;
                            }
                            // If the `issues` field exists, the validation failed.
                            if (validate.issues) {
                                throw new Error(`Failed to validate result of inline writer: ${JSON.stringify(validate.issues, null, 2)}`);
                            }
                        }
                        return JSON.stringify({
                            // NOTE: we use `stringify` from
                            // `@reboot-dev/reboot-api` because it can handle
                            // `BigInt` and `Uint8Array` which are common types
                            // from protobuf.
                            //
                            // We use the empty string to represent a
                            // `callable` returning `void` (or explicitly
                            // `undefined`).
                            //
                            // To differentiate returning `void` (or explicitly
                            // `undefined`) from `reboot_api.stringify` returning an empty
                            // string we use `{ value: t }`.
                            result: (t !== undefined && reboot_api.stringify({ value: t })) || "",
                            state: GreeterToProtobuf(state).toJson(),
                        });
                    }
                    catch (e) {
                        throw ensureError(e);
                    }
                }), JSON.stringify(__classPrivateFieldGet(this, _idempotency, "f")));
                // NOTE: we parse and validate `value` every time, even the first
                // time, so as to catch bugs where the `value` returned from
                // `callable` might not parse or be valid. We will have already
                // persisted `result`, so in the event of a bug the developer will
                // have to change the idempotency alias so that `callable` is
                // re-executed. These semantics are the same as Python (although
                // Python uses the `type` keyword argument instead of the
                // `schema` property we use here).
                reboot_api.assert(result !== undefined);
                if (result !== "") {
                    // NOTE: we use `parse` from `@reboot-dev/reboot-api`
                    // because it can handle `BigInt` and `Uint8Array` which are
                    // common types from protobuf.
                    const { value } = reboot_api.parse(result);
                    if (schema === undefined) {
                        throw new Error("Expecting 'schema' as we have already memoized a result, has " +
                            "the code been updated to remove a previously existing 'schema'");
                    }
                    let validate = schema["~standard"].validate(value);
                    if (validate instanceof Promise) {
                        validate = await validate;
                    }
                    // If the `issues` field exists, the validation failed.
                    if (validate.issues) {
                        throw new Error(`Failed to validate result of inline writer: ${JSON.stringify(validate.issues, null, 2)}`);
                    }
                    return validate.value;
                }
                // Otherwise `callable` must have returned void (or explicitly
                // `undefined`), fall through.
            }
        },
        _external = new WeakMap(),
        _idempotency = new WeakMap(),
        _b),
    _a._Always = (_c = class {
            constructor(external) {
                _external_1.set(this, void 0);
                __classPrivateFieldSet(this, _external_1, external, "f");
            }
            async read(context) {
                return new GreeterBaseServicer.WorkflowState._Idempotently(__classPrivateFieldGet(this, _external_1, "f"), { how: reboot.ALWAYS }).read(context);
            }
            async write(context, writer) {
                return new GreeterBaseServicer.WorkflowState._Idempotently(__classPrivateFieldGet(this, _external_1, "f"), { how: reboot.ALWAYS }).write(context, writer, {});
            }
        },
        _external_1 = new WeakMap(),
        _c),
    _a);
export class GreeterSingletonServicer extends GreeterBaseServicer {
    async __Create(context, state, request) {
        return await this.create(context, state, request);
    }
    async __Greet(context, state, request) {
        return await this.greet(context, state, request);
    }
    async __SetAdjective(context, state, request) {
        return await this.setAdjective(context, state, request);
    }
    async __TransactionSetAdjective(context, state, request) {
        return await this.transactionSetAdjective(context, state, request);
    }
    async __TryToConstructContext(context, state, request) {
        return await this.tryToConstructContext(context, state, request);
    }
    async __TryToConstructExternalContext(context, state, request) {
        return await this.tryToConstructExternalContext(context, state, request);
    }
    async __TestLongRunningFetch(context, state, request) {
        return await this.testLongRunningFetch(context, state, request);
    }
    async __TestLongRunningWriter(context, state, request) {
        return await this.testLongRunningWriter(context, state, request);
    }
    async __GetWholeState(context, state, request) {
        return await this.getWholeState(context, state, request);
    }
    async __FailWithException(context, state, request) {
        return await this.failWithException(context, state, request);
    }
    async __FailWithAborted(context, state, request) {
        return await this.failWithAborted(context, state, request);
    }
    async __Workflow(context, request) {
        return await GreeterBaseServicer.__servicer__.run({ servicer: this }, async () => {
            if (this.workflow !== undefined) {
                // Call the instance method (deprecated).
                return await this.workflow(context, request);
            }
            else {
                // Call the static method.
                return await this.constructor.workflow(context, request);
            }
        });
    }
    async __DangerousFields(context, state, request) {
        return await this.dangerousFields(context, state, request);
    }
    async __StoreRecursiveMessage(context, state, request) {
        return await this.storeRecursiveMessage(context, state, request);
    }
    async __ReadRecursiveMessage(context, state, request) {
        return await this.readRecursiveMessage(context, state, request);
    }
    async __ConstructAndStoreRecursiveMessage(context, state, request) {
        return await this.constructAndStoreRecursiveMessage(context, state, request);
    }
    get state() {
        return new GreeterBaseServicer.WorkflowState(this.__external);
    }
}
export class GreeterServicer extends GreeterBaseServicer {
    get state() {
        const store = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).getStore();
        if (!store) {
            throw new Error("`state` property is only relevant within a `Servicer` method");
        }
        if (store.workflow) {
            throw new Error("`this.state` is not valid within a `workflow` because a `workflow `" +
                "is not _atomic_; use `await this.ref().read(context)` instead");
        }
        reboot_api.assert(store.state !== undefined);
        return store.state;
    }
    set state(state) {
        const store = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).getStore();
        if (!store) {
            throw new Error("`state` property is only relevant within a `Servicer` method");
        }
        if (store.workflow) {
            throw new Error("`this.state` is not valid within a `workflow` because a `workflow `" +
                "is not _atomic_; use `await this.ref().write(...)` instead");
        }
        reboot_api.assert(store.state !== undefined);
        Object.assign(store.state, state);
    }
    async __Create(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.create(context, request);
        });
    }
    async __Greet(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.greet(context, request);
        });
    }
    async __SetAdjective(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.setAdjective(context, request);
        });
    }
    async __TransactionSetAdjective(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.transactionSetAdjective(context, request);
        });
    }
    async __TryToConstructContext(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.tryToConstructContext(context, request);
        });
    }
    async __TryToConstructExternalContext(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.tryToConstructExternalContext(context, request);
        });
    }
    async __TestLongRunningFetch(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.testLongRunningFetch(context, request);
        });
    }
    async __TestLongRunningWriter(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.testLongRunningWriter(context, request);
        });
    }
    async __GetWholeState(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.getWholeState(context, request);
        });
    }
    async __FailWithException(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.failWithException(context, request);
        });
    }
    async __FailWithAborted(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.failWithAborted(context, request);
        });
    }
    async __Workflow(context, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ workflow: true }, async () => {
            return await GreeterBaseServicer.__servicer__.run({ servicer: instance }, async () => {
                if (instance.workflow !== undefined) {
                    // Call the instance method (deprecated).
                    return await instance.workflow(context, request);
                }
                else {
                    // Call the static method.
                    return await instance.constructor.workflow(context, request);
                }
            });
        });
    }
    async __DangerousFields(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.dangerousFields(context, request);
        });
    }
    async __StoreRecursiveMessage(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.storeRecursiveMessage(context, request);
        });
    }
    async __ReadRecursiveMessage(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.readRecursiveMessage(context, request);
        });
    }
    async __ConstructAndStoreRecursiveMessage(context, state, request) {
        const instances = __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_instances);
        let instance = instances.get(context.stateId);
        if (instance === undefined) {
            instance = new this.constructor();
            instance.__storeExternal(this.__external);
            instances.set(context.stateId, instance);
        }
        return await __classPrivateFieldGet(_d, _d, "f", _GreeterServicer_storage).run({ state, workflow: false }, async () => {
            return await instance.constructAndStoreRecursiveMessage(context, request);
        });
    }
}
_d = GreeterServicer;
// Async local storage provides access to state for each call, i.e.,
// there may be multiple readers executing concurrently but each
// might have a different `state`.
_GreeterServicer_storage = { value: new AsyncLocalStorage() };
// An instance of the derived class for each state. We need it to be
// able to keep some private data per state servicer class, but not
// making it be implicitly `static`. For example:
//
// class MyServicer extends GreeterServicer {
//  private: myData = ...;
// }
//
// Then each `stateId` will have its own instance of `MyServicer`
// stored here.
_GreeterServicer_instances = { value: new Map() };
export class GreeterAuthorizer extends reboot.Authorizer {
    constructor(rules) {
        super();
        _GreeterAuthorizer_rules.set(this, void 0);
        __classPrivateFieldSet(this, _GreeterAuthorizer_rules, { ...rules, _default: rules?._default ?? reboot.allowIf({ all: [reboot.isAppInternal] }) }, "f");
    }
    async _authorize(external, cancelled, bytesCall) {
        const call = reboot_api.nodejs_pb.AuthorizeCall.fromBinary(bytesCall);
        const context = reboot.Context.fromNativeExternal({
            external,
            kind: "reader",
            stateId: call.context.stateId,
            method: call.context.method,
            stateTypeName: call.context.stateTypeName,
            callerBearerToken: call.context.callerBearerToken,
            appInternal: call.context.appInternal,
            auth: (call.context.auth !== undefined
                ? reboot.Auth.fromProtoBytes(call.context.auth)
                : null),
            workflowId: (call.context.workflowId !== undefined
                ? call.context.workflowId
                : null),
            transactionRootId: (call.context.transactionRootId !== undefined
                ? call.context.transactionRootId
                : null),
            cancelled,
        });
        const anyRequest = protobuf_es.Any.fromBinary(call.request);
        if (anyRequest.is(greeter_pb.CreateRequest)) {
            const unpackedRequest = new greeter_pb.CreateRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterCreateRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.create'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.GreetRequest)) {
            const unpackedRequest = new greeter_pb.GreetRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterGreetRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.greet'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.SetAdjectiveRequest)) {
            const unpackedRequest = new greeter_pb.SetAdjectiveRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterSetAdjectiveRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.setAdjective'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.SetAdjectiveRequest)) {
            const unpackedRequest = new greeter_pb.SetAdjectiveRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterTransactionSetAdjectiveRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.transactionSetAdjective'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterTryToConstructContextRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.tryToConstructContext'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterTryToConstructExternalContextRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.tryToConstructExternalContext'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.TestLongRunningFetchRequest)) {
            const unpackedRequest = new greeter_pb.TestLongRunningFetchRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterTestLongRunningFetchRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.testLongRunningFetch'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterTestLongRunningWriterRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.testLongRunningWriter'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.GetWholeStateRequest)) {
            const unpackedRequest = new greeter_pb.GetWholeStateRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterGetWholeStateRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.getWholeState'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterFailWithExceptionRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.failWithException'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterFailWithAbortedRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.failWithAborted'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(Empty)) {
            const unpackedRequest = new Empty();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterWorkflowRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.workflow'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.DangerousFieldsRequest)) {
            const unpackedRequest = new greeter_pb.DangerousFieldsRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterDangerousFieldsRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.dangerousFields'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.StoreRecursiveMessageRequest)) {
            const unpackedRequest = new greeter_pb.StoreRecursiveMessageRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterStoreRecursiveMessageRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.storeRecursiveMessage'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.ReadRecursiveMessageRequest)) {
            const unpackedRequest = new greeter_pb.ReadRecursiveMessageRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterReadRecursiveMessageRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.readRecursiveMessage'\n`);
                throw error;
            }
        }
        else if (anyRequest.is(greeter_pb.ConstructAndStoreRecursiveMessageRequest)) {
            const unpackedRequest = new greeter_pb.ConstructAndStoreRecursiveMessageRequest();
            anyRequest.unpackTo(unpackedRequest);
            try {
                // NOTE: we are setting `state` within `try` so that any
                // possible validation errors if using Zod are logged in
                // the `catch`.
                const state = call.state && GreeterFromBinary(call.state, 
                // Don't validate if we're constructing because non-optional
                // fields that this method might be setting will be invalid.
                { validate: !(statesBeingConstructed.has(context.stateId)) });
                const request = GreeterConstructAndStoreRecursiveMessageRequestFromProtobufShape(unpackedRequest);
                return protobuf_es.Any.pack(await this.authorize(call.methodName, context, state, request)).toBinary();
            }
            catch (e) {
                // Ensure we have an `Error` and then `console.error()` it so
                // that developers see a stack trace of what is going on.
                const error = ensureError(e);
                // Write an empty message which includes a newline to make it
                // easier to identify the stack trace.
                console.error("");
                console.error(error);
                console.error("");
                console.error(`Unhandled error trying to authorize 'Greeter.constructAndStoreRecursiveMessage'\n`);
                throw error;
            }
        }
        else {
            throw new Error(`Unexpected type for ${request}: ${anyRequest.typeUrl}.`);
        }
    }
    ;
    async authorize(methodName, context, state, request) {
        if (methodName == 'tests.reboot.GreeterMethods.Create') {
            return await this.create(context, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.Greet') {
            return await this.greet(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.SetAdjective') {
            return await this.setAdjective(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.TransactionSetAdjective') {
            return await this.transactionSetAdjective(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.TryToConstructContext') {
            return await this.tryToConstructContext(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.TryToConstructExternalContext') {
            return await this.tryToConstructExternalContext(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.TestLongRunningFetch') {
            return await this.testLongRunningFetch(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.TestLongRunningWriter') {
            return await this.testLongRunningWriter(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.GetWholeState') {
            return await this.getWholeState(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.FailWithException') {
            return await this.failWithException(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.FailWithAborted') {
            return await this.failWithAborted(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.Workflow') {
            return await this.workflow(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.DangerousFields') {
            return await this.dangerousFields(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.StoreRecursiveMessage') {
            return await this.storeRecursiveMessage(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.ReadRecursiveMessage') {
            return await this.readRecursiveMessage(context, state, request);
        }
        else if (methodName == 'tests.reboot.GreeterMethods.ConstructAndStoreRecursiveMessage') {
            return await this.constructAndStoreRecursiveMessage(context, state, request);
        }
        else {
            return new reboot_api.errors_pb.PermissionDenied();
        }
    }
    async create(context, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").create ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            request: request,
        });
    }
    async greet(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").greet ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async setAdjective(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").setAdjective ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async transactionSetAdjective(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").transactionSetAdjective ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async tryToConstructContext(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").tryToConstructContext ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async tryToConstructExternalContext(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").tryToConstructExternalContext ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async testLongRunningFetch(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").testLongRunningFetch ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async testLongRunningWriter(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").testLongRunningWriter ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async getWholeState(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").getWholeState ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async failWithException(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").failWithException ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async failWithAborted(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").failWithAborted ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async workflow(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").workflow ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async dangerousFields(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").dangerousFields ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async storeRecursiveMessage(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").storeRecursiveMessage ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async readRecursiveMessage(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").readRecursiveMessage ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
    async constructAndStoreRecursiveMessage(context, state, request) {
        return await (__classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f").constructAndStoreRecursiveMessage ?? __classPrivateFieldGet(this, _GreeterAuthorizer_rules, "f")._default).execute({
            context,
            state,
            request: request,
        });
    }
}
_GreeterAuthorizer_rules = new WeakMap();
export class GreeterState extends GreeterProto {
    static fromBinary(bytes, options) {
        const state = new GreeterState();
        state.fromBinary(bytes, options);
        return state;
    }
    static fromJson(jsonValue, options) {
        const state = new GreeterState();
        state.fromJson(jsonValue, options);
        return state;
    }
    static fromJsonString(jsonString, options) {
        const state = new GreeterState();
        state.fromJsonString(jsonString, options);
        return state;
    }
    clone() {
        const state = new GreeterState();
        state.copyFrom(super.clone());
        return state;
    }
    copyFrom(that) {
        // Unfortunately, protobuf-es does not have `CopyFrom` like Python
        // or C++ protobuf. Instead, protobuf-es has `fromJson` but it
        // performs a merge. Thus, we have to first clear all of the fields
        // in the message before calling `fromJson`.
        reboot.clearFields(this);
        this.fromJson(that.toJson());
    }
}
export class GreeterCreateAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_CREATE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.CreateAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.CreateAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterCreateAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterCreateAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterCreateAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterCreateAborted_error.set(this, void 0);
        _GreeterCreateAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterCreateAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterCreateAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterCreateAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterCreateAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterCreateAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterCreateAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterCreateAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterCreateAborted_error, "f");
    }
}
_GreeterCreateAborted_error = new WeakMap(), _GreeterCreateAborted_message = new WeakMap();
export class GreeterCreateTask {
    constructor(context, taskId) {
        _GreeterCreateTask_context.set(this, void 0);
        _GreeterCreateTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterCreateTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterCreateTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterCreateTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterCreateTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterCreateTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "Create",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .CreateAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterCreateResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterCreateTask_promise, "f").then(...args);
    }
}
_GreeterCreateTask_context = new WeakMap(), _GreeterCreateTask_promise = new WeakMap();
export class GreeterGreetAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_GREET_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.GreetAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.GreetAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterGreetAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterGreetAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterGreetAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterGreetAborted_error.set(this, void 0);
        _GreeterGreetAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterGreetAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterGreetAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterGreetAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterGreetAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterGreetAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterGreetAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterGreetAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterGreetAborted_error, "f");
    }
}
_GreeterGreetAborted_error = new WeakMap(), _GreeterGreetAborted_message = new WeakMap();
export class GreeterGreetTask {
    constructor(context, taskId) {
        _GreeterGreetTask_context.set(this, void 0);
        _GreeterGreetTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterGreetTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterGreetTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterGreetTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterGreetTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterGreetTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "Greet",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .GreetAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterGreetResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterGreetTask_promise, "f").then(...args);
    }
}
_GreeterGreetTask_context = new WeakMap(), _GreeterGreetTask_promise = new WeakMap();
export class GreeterSetAdjectiveAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_SET_ADJECTIVE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.SetAdjectiveAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.SetAdjectiveAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterSetAdjectiveAborted_error.set(this, void 0);
        _GreeterSetAdjectiveAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterSetAdjectiveAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterSetAdjectiveAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterSetAdjectiveAborted_error, "f");
    }
}
_GreeterSetAdjectiveAborted_error = new WeakMap(), _GreeterSetAdjectiveAborted_message = new WeakMap();
export class GreeterSetAdjectiveTask {
    constructor(context, taskId) {
        _GreeterSetAdjectiveTask_context.set(this, void 0);
        _GreeterSetAdjectiveTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterSetAdjectiveTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterSetAdjectiveTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterSetAdjectiveTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterSetAdjectiveTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterSetAdjectiveTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "SetAdjective",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .SetAdjectiveAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterSetAdjectiveResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterSetAdjectiveTask_promise, "f").then(...args);
    }
}
_GreeterSetAdjectiveTask_context = new WeakMap(), _GreeterSetAdjectiveTask_promise = new WeakMap();
export class GreeterTransactionSetAdjectiveAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_TRANSACTION_SET_ADJECTIVE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.TransactionSetAdjectiveAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.TransactionSetAdjectiveAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterTransactionSetAdjectiveAborted_error.set(this, void 0);
        _GreeterTransactionSetAdjectiveAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterTransactionSetAdjectiveAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterTransactionSetAdjectiveAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveAborted_error, "f");
    }
}
_GreeterTransactionSetAdjectiveAborted_error = new WeakMap(), _GreeterTransactionSetAdjectiveAborted_message = new WeakMap();
export class GreeterTransactionSetAdjectiveTask {
    constructor(context, taskId) {
        _GreeterTransactionSetAdjectiveTask_context.set(this, void 0);
        _GreeterTransactionSetAdjectiveTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterTransactionSetAdjectiveTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterTransactionSetAdjectiveTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterTransactionSetAdjectiveTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "TransactionSetAdjective",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .TransactionSetAdjectiveAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterTransactionSetAdjectiveResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterTransactionSetAdjectiveTask_promise, "f").then(...args);
    }
}
_GreeterTransactionSetAdjectiveTask_context = new WeakMap(), _GreeterTransactionSetAdjectiveTask_promise = new WeakMap();
export class GreeterTryToConstructContextAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_TRY_TO_CONSTRUCT_CONTEXT_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.TryToConstructContextAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.TryToConstructContextAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterTryToConstructContextAborted_error.set(this, void 0);
        _GreeterTryToConstructContextAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterTryToConstructContextAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterTryToConstructContextAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterTryToConstructContextAborted_error, "f");
    }
}
_GreeterTryToConstructContextAborted_error = new WeakMap(), _GreeterTryToConstructContextAborted_message = new WeakMap();
export class GreeterTryToConstructContextTask {
    constructor(context, taskId) {
        _GreeterTryToConstructContextTask_context.set(this, void 0);
        _GreeterTryToConstructContextTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterTryToConstructContextTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterTryToConstructContextTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterTryToConstructContextTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterTryToConstructContextTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterTryToConstructContextTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "TryToConstructContext",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .TryToConstructContextAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterTryToConstructContextResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterTryToConstructContextTask_promise, "f").then(...args);
    }
}
_GreeterTryToConstructContextTask_context = new WeakMap(), _GreeterTryToConstructContextTask_promise = new WeakMap();
export class GreeterTryToConstructExternalContextAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_TRY_TO_CONSTRUCT_EXTERNAL_CONTEXT_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.TryToConstructExternalContextAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.TryToConstructExternalContextAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterTryToConstructExternalContextAborted_error.set(this, void 0);
        _GreeterTryToConstructExternalContextAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterTryToConstructExternalContextAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterTryToConstructExternalContextAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextAborted_error, "f");
    }
}
_GreeterTryToConstructExternalContextAborted_error = new WeakMap(), _GreeterTryToConstructExternalContextAborted_message = new WeakMap();
export class GreeterTryToConstructExternalContextTask {
    constructor(context, taskId) {
        _GreeterTryToConstructExternalContextTask_context.set(this, void 0);
        _GreeterTryToConstructExternalContextTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterTryToConstructExternalContextTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterTryToConstructExternalContextTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterTryToConstructExternalContextTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterTryToConstructExternalContextTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "TryToConstructExternalContext",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .TryToConstructExternalContextAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterTryToConstructExternalContextResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterTryToConstructExternalContextTask_promise, "f").then(...args);
    }
}
_GreeterTryToConstructExternalContextTask_context = new WeakMap(), _GreeterTryToConstructExternalContextTask_promise = new WeakMap();
export class GreeterTestLongRunningFetchAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_TEST_LONG_RUNNING_FETCH_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.TestLongRunningFetchAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.TestLongRunningFetchAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterTestLongRunningFetchAborted_error.set(this, void 0);
        _GreeterTestLongRunningFetchAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterTestLongRunningFetchAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterTestLongRunningFetchAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterTestLongRunningFetchAborted_error, "f");
    }
}
_GreeterTestLongRunningFetchAborted_error = new WeakMap(), _GreeterTestLongRunningFetchAborted_message = new WeakMap();
export class GreeterTestLongRunningFetchTask {
    constructor(context, taskId) {
        _GreeterTestLongRunningFetchTask_context.set(this, void 0);
        _GreeterTestLongRunningFetchTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterTestLongRunningFetchTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterTestLongRunningFetchTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterTestLongRunningFetchTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterTestLongRunningFetchTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterTestLongRunningFetchTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "TestLongRunningFetch",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .TestLongRunningFetchAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterTestLongRunningFetchResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterTestLongRunningFetchTask_promise, "f").then(...args);
    }
}
_GreeterTestLongRunningFetchTask_context = new WeakMap(), _GreeterTestLongRunningFetchTask_promise = new WeakMap();
export class GreeterTestLongRunningWriterAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_TEST_LONG_RUNNING_WRITER_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.TestLongRunningWriterAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.TestLongRunningWriterAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterTestLongRunningWriterAborted_error.set(this, void 0);
        _GreeterTestLongRunningWriterAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterTestLongRunningWriterAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterTestLongRunningWriterAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterTestLongRunningWriterAborted_error, "f");
    }
}
_GreeterTestLongRunningWriterAborted_error = new WeakMap(), _GreeterTestLongRunningWriterAborted_message = new WeakMap();
export class GreeterTestLongRunningWriterTask {
    constructor(context, taskId) {
        _GreeterTestLongRunningWriterTask_context.set(this, void 0);
        _GreeterTestLongRunningWriterTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterTestLongRunningWriterTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterTestLongRunningWriterTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterTestLongRunningWriterTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterTestLongRunningWriterTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterTestLongRunningWriterTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "TestLongRunningWriter",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .TestLongRunningWriterAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterTestLongRunningWriterResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterTestLongRunningWriterTask_promise, "f").then(...args);
    }
}
_GreeterTestLongRunningWriterTask_context = new WeakMap(), _GreeterTestLongRunningWriterTask_promise = new WeakMap();
export class GreeterGetWholeStateAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_GET_WHOLE_STATE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.GetWholeStateAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.GetWholeStateAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterGetWholeStateAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterGetWholeStateAborted_error.set(this, void 0);
        _GreeterGetWholeStateAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterGetWholeStateAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterGetWholeStateAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterGetWholeStateAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterGetWholeStateAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterGetWholeStateAborted_error, "f");
    }
}
_GreeterGetWholeStateAborted_error = new WeakMap(), _GreeterGetWholeStateAborted_message = new WeakMap();
export class GreeterGetWholeStateTask {
    constructor(context, taskId) {
        _GreeterGetWholeStateTask_context.set(this, void 0);
        _GreeterGetWholeStateTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterGetWholeStateTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterGetWholeStateTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterGetWholeStateTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterGetWholeStateTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterGetWholeStateTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "GetWholeState",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .GetWholeStateAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterGetWholeStateResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterGetWholeStateTask_promise, "f").then(...args);
    }
}
_GreeterGetWholeStateTask_context = new WeakMap(), _GreeterGetWholeStateTask_promise = new WeakMap();
export class GreeterFailWithExceptionAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_FAIL_WITH_EXCEPTION_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.FailWithExceptionAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.FailWithExceptionAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterFailWithExceptionAborted_error.set(this, void 0);
        _GreeterFailWithExceptionAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterFailWithExceptionAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterFailWithExceptionAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterFailWithExceptionAborted_error, "f");
    }
}
_GreeterFailWithExceptionAborted_error = new WeakMap(), _GreeterFailWithExceptionAborted_message = new WeakMap();
export class GreeterFailWithExceptionTask {
    constructor(context, taskId) {
        _GreeterFailWithExceptionTask_context.set(this, void 0);
        _GreeterFailWithExceptionTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterFailWithExceptionTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterFailWithExceptionTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterFailWithExceptionTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterFailWithExceptionTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterFailWithExceptionTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "FailWithException",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .FailWithExceptionAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterFailWithExceptionResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterFailWithExceptionTask_promise, "f").then(...args);
    }
}
_GreeterFailWithExceptionTask_context = new WeakMap(), _GreeterFailWithExceptionTask_promise = new WeakMap();
export class GreeterFailWithAbortedAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_FAIL_WITH_ABORTED_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.FailWithAbortedAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.FailWithAbortedAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterFailWithAbortedAborted_error.set(this, void 0);
        _GreeterFailWithAbortedAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterFailWithAbortedAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterFailWithAbortedAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterFailWithAbortedAborted_error, "f");
    }
}
_GreeterFailWithAbortedAborted_error = new WeakMap(), _GreeterFailWithAbortedAborted_message = new WeakMap();
export class GreeterFailWithAbortedTask {
    constructor(context, taskId) {
        _GreeterFailWithAbortedTask_context.set(this, void 0);
        _GreeterFailWithAbortedTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterFailWithAbortedTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterFailWithAbortedTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterFailWithAbortedTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterFailWithAbortedTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterFailWithAbortedTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "FailWithAborted",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .FailWithAbortedAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterFailWithAbortedResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterFailWithAbortedTask_promise, "f").then(...args);
    }
}
_GreeterFailWithAbortedTask_context = new WeakMap(), _GreeterFailWithAbortedTask_promise = new WeakMap();
export class GreeterWorkflowAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_WORKFLOW_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.WorkflowAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.WorkflowAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterWorkflowAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterWorkflowAborted_error.set(this, void 0);
        _GreeterWorkflowAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterWorkflowAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterWorkflowAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterWorkflowAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterWorkflowAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterWorkflowAborted_error, "f");
    }
}
_GreeterWorkflowAborted_error = new WeakMap(), _GreeterWorkflowAborted_message = new WeakMap();
export class GreeterWorkflowTask {
    constructor(context, taskId) {
        _GreeterWorkflowTask_context.set(this, void 0);
        _GreeterWorkflowTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterWorkflowTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterWorkflowTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterWorkflowTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterWorkflowTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterWorkflowTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "Workflow",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .WorkflowAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterWorkflowResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterWorkflowTask_promise, "f").then(...args);
    }
}
_GreeterWorkflowTask_context = new WeakMap(), _GreeterWorkflowTask_promise = new WeakMap();
export class GreeterDangerousFieldsAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_DANGEROUS_FIELDS_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.DangerousFieldsAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.DangerousFieldsAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterDangerousFieldsAborted_error.set(this, void 0);
        _GreeterDangerousFieldsAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterDangerousFieldsAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterDangerousFieldsAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterDangerousFieldsAborted_error, "f");
    }
}
_GreeterDangerousFieldsAborted_error = new WeakMap(), _GreeterDangerousFieldsAborted_message = new WeakMap();
export class GreeterDangerousFieldsTask {
    constructor(context, taskId) {
        _GreeterDangerousFieldsTask_context.set(this, void 0);
        _GreeterDangerousFieldsTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterDangerousFieldsTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterDangerousFieldsTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterDangerousFieldsTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterDangerousFieldsTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterDangerousFieldsTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "DangerousFields",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .DangerousFieldsAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterDangerousFieldsResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterDangerousFieldsTask_promise, "f").then(...args);
    }
}
_GreeterDangerousFieldsTask_context = new WeakMap(), _GreeterDangerousFieldsTask_promise = new WeakMap();
export class GreeterStoreRecursiveMessageAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_STORE_RECURSIVE_MESSAGE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.StoreRecursiveMessageAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.StoreRecursiveMessageAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterStoreRecursiveMessageAborted_error.set(this, void 0);
        _GreeterStoreRecursiveMessageAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterStoreRecursiveMessageAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterStoreRecursiveMessageAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageAborted_error, "f");
    }
}
_GreeterStoreRecursiveMessageAborted_error = new WeakMap(), _GreeterStoreRecursiveMessageAborted_message = new WeakMap();
export class GreeterStoreRecursiveMessageTask {
    constructor(context, taskId) {
        _GreeterStoreRecursiveMessageTask_context.set(this, void 0);
        _GreeterStoreRecursiveMessageTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterStoreRecursiveMessageTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterStoreRecursiveMessageTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterStoreRecursiveMessageTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterStoreRecursiveMessageTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "StoreRecursiveMessage",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .StoreRecursiveMessageAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterStoreRecursiveMessageResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterStoreRecursiveMessageTask_promise, "f").then(...args);
    }
}
_GreeterStoreRecursiveMessageTask_context = new WeakMap(), _GreeterStoreRecursiveMessageTask_promise = new WeakMap();
export class GreeterReadRecursiveMessageAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_READ_RECURSIVE_MESSAGE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.ReadRecursiveMessageAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.ReadRecursiveMessageAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterReadRecursiveMessageAborted_error.set(this, void 0);
        _GreeterReadRecursiveMessageAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterReadRecursiveMessageAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterReadRecursiveMessageAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterReadRecursiveMessageAborted_error, "f");
    }
}
_GreeterReadRecursiveMessageAborted_error = new WeakMap(), _GreeterReadRecursiveMessageAborted_message = new WeakMap();
export class GreeterReadRecursiveMessageTask {
    constructor(context, taskId) {
        _GreeterReadRecursiveMessageTask_context.set(this, void 0);
        _GreeterReadRecursiveMessageTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterReadRecursiveMessageTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterReadRecursiveMessageTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterReadRecursiveMessageTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterReadRecursiveMessageTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterReadRecursiveMessageTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "ReadRecursiveMessage",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .ReadRecursiveMessageAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterReadRecursiveMessageResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterReadRecursiveMessageTask_promise, "f").then(...args);
    }
}
_GreeterReadRecursiveMessageTask_context = new WeakMap(), _GreeterReadRecursiveMessageTask_promise = new WeakMap();
export class GreeterConstructAndStoreRecursiveMessageAborted extends reboot_api.Aborted {
    static fromStatus(status) {
        let error = reboot_api.errorFromGoogleRpcStatusDetails(status, GREETER_CONSTRUCT_AND_STORE_RECURSIVE_MESSAGE_ERROR_TYPES);
        if (error !== undefined) {
            return new Greeter.ConstructAndStoreRecursiveMessageAborted(error, { message: status.message });
        }
        error = reboot_api.errorFromGoogleRpcStatusCode(status);
        // TODO(benh): also consider getting the type names from
        // `status.details` and including that in `message` to make
        // debugging easier.
        return new Greeter.ConstructAndStoreRecursiveMessageAborted(error, { message: status.message });
    }
    toStatus() {
        const isObject = (value) => {
            return typeof value === 'object';
        };
        const isArray = (value) => {
            return Array.isArray(value);
        };
        const error = __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f").toJson();
        if (!isObject(error) || isArray(error)) {
            throw new Error("Expecting 'error' to be an object (and not an array)");
        }
        const detail = { ...error };
        detail["@type"] = `type.googleapis.com/${__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f").getType().typeName}`;
        return new reboot_api.Status({
            code: this.code,
            message: __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_message, "f"),
            details: [detail]
        });
    }
    constructor(error, { message } = {}) {
        super();
        _GreeterConstructAndStoreRecursiveMessageAborted_error.set(this, void 0);
        _GreeterConstructAndStoreRecursiveMessageAborted_message.set(this, void 0);
        // Set the name of this error for even more information!
        this.name = this.constructor.name;
        __classPrivateFieldSet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, error, "f");
        let code = reboot_api.grpcStatusCodeFromError(__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f"));
        if (code === undefined) {
            // Must be one of the Reboot specific errors.
            code = reboot_api.StatusCode.ABORTED;
        }
        this.code = code;
        __classPrivateFieldSet(this, _GreeterConstructAndStoreRecursiveMessageAborted_message, message, "f");
    }
    toString() {
        return `${this.name}: ${this.message}`;
    }
    get message() {
        return `${__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f").getType().typeName}${__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_message, "f") ? ": " + __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_message, "f") : ""}`;
    }
    get error() {
        reboot_api.assert(__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f") instanceof protobuf_es.Message);
        return __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageAborted_error, "f");
    }
}
_GreeterConstructAndStoreRecursiveMessageAborted_error = new WeakMap(), _GreeterConstructAndStoreRecursiveMessageAborted_message = new WeakMap();
export class GreeterConstructAndStoreRecursiveMessageTask {
    constructor(context, taskId) {
        _GreeterConstructAndStoreRecursiveMessageTask_context.set(this, void 0);
        _GreeterConstructAndStoreRecursiveMessageTask_promise.set(this, void 0);
        this.taskId = taskId;
        __classPrivateFieldSet(this, _GreeterConstructAndStoreRecursiveMessageTask_context, context, "f");
    }
    static retrieve(context, { taskId }) {
        return new GreeterConstructAndStoreRecursiveMessageTask(context, taskId);
    }
    then(...args) {
        if (__classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageTask_promise, "f") === undefined) {
            // NOTE: we lazily create the promise because it eagerly awaits
            // the task and if the task is not meant to complete, e.g., it
            // is control loop that runs forever, this may cause tests to
            // wait forever.
            __classPrivateFieldSet(this, _GreeterConstructAndStoreRecursiveMessageTask_promise, new Promise(async (resolve, reject) => {
                const json = JSON.parse(await reboot_native.Task_await({
                    context: __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageTask_context, "f").__external,
                    rbtModule: "tests.reboot.greeter_rbt",
                    stateName: "Greeter",
                    method: "ConstructAndStoreRecursiveMessage",
                    jsonTaskId: JSON.stringify(this.taskId),
                }));
                if ("status" in json) {
                    reject(Greeter
                        .ConstructAndStoreRecursiveMessageAborted
                        .fromStatus(reboot_api.Status.fromJson(json["status"])));
                }
                else {
                    reboot_api.assert("response" in json);
                    resolve(GreeterConstructAndStoreRecursiveMessageResponseFromProtobufShape(json["response"]));
                }
            }), "f");
        }
        return __classPrivateFieldGet(this, _GreeterConstructAndStoreRecursiveMessageTask_promise, "f").then(...args);
    }
}
_GreeterConstructAndStoreRecursiveMessageTask_context = new WeakMap(), _GreeterConstructAndStoreRecursiveMessageTask_promise = new WeakMap();
export class GreeterWeakReference {
    constructor(id, bearerToken, servicer) {
        _GreeterWeakReference_external.set(this, void 0);
        _GreeterWeakReference_id.set(this, void 0);
        _GreeterWeakReference_options.set(this, void 0);
        __classPrivateFieldSet(this, _GreeterWeakReference_id, id, "f");
        __classPrivateFieldSet(this, _GreeterWeakReference_options, bearerToken === null ? {} : { bearerToken }, "f");
        this._servicer = servicer;
        __classPrivateFieldSet(this, _GreeterWeakReference_external, reboot_native.Service_constructor({
            rbtModule: "tests.reboot.greeter_rbt",
            nodeAdaptor: "GreeterWeakReferenceNodeAdaptor",
            id: __classPrivateFieldGet(this, _GreeterWeakReference_id, "f"),
        }), "f");
    }
    get stateId() {
        return __classPrivateFieldGet(this, _GreeterWeakReference_id, "f");
    }
    async read(context) {
        return await (reboot.isWithinUntil()
            ? this.always()
            : (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow())).read(context);
    }
    async write(context, writer, options = {}) {
        return await (reboot.isWithinUntil()
            ? this.always()
            : (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow())).write(context, writer, options);
    }
    async __externalServiceCallCreate(context, partialRequest, options) {
        const request = GreeterCreateRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "writer",
            method: "Create",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "CreateRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .CreateAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterCreateResponseFromProtobufShape(json["response"]);
        }
    }
    async __externalServiceCallGreet(context, partialRequest, options) {
        const request = GreeterGreetRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "Greet",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "GreetRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .GreetAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterGreetResponseFromProtobufShape(json["response"]);
        }
    }
    async greet(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .greet(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).greet(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .greet(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallGreet(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallSetAdjective(context, partialRequest, options) {
        const request = GreeterSetAdjectiveRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "writer",
            method: "SetAdjective",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "SetAdjectiveRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .SetAdjectiveAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterSetAdjectiveResponseFromProtobufShape(json["response"]);
        }
    }
    async setAdjective(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).setAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .setAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallTransactionSetAdjective(context, partialRequest, options) {
        const request = GreeterTransactionSetAdjectiveRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "transaction",
            method: "TransactionSetAdjective",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "SetAdjectiveRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .TransactionSetAdjectiveAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterTransactionSetAdjectiveResponseFromProtobufShape(json["response"]);
        }
    }
    async transactionSetAdjective(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).transactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .transactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallTransactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallTryToConstructContext(context, partialRequest, options) {
        const request = GreeterTryToConstructContextRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "TryToConstructContext",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .TryToConstructContextAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterTryToConstructContextResponseFromProtobufShape(json["response"]);
        }
    }
    async tryToConstructContext(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .tryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).tryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .tryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallTryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallTryToConstructExternalContext(context, partialRequest, options) {
        const request = GreeterTryToConstructExternalContextRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "TryToConstructExternalContext",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .TryToConstructExternalContextAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterTryToConstructExternalContextResponseFromProtobufShape(json["response"]);
        }
    }
    async tryToConstructExternalContext(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .tryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).tryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .tryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallTryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallTestLongRunningFetch(context, partialRequest, options) {
        const request = GreeterTestLongRunningFetchRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "TestLongRunningFetch",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "TestLongRunningFetchRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .TestLongRunningFetchAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterTestLongRunningFetchResponseFromProtobufShape(json["response"]);
        }
    }
    async testLongRunningFetch(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .testLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).testLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .testLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallTestLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallTestLongRunningWriter(context, partialRequest, options) {
        const request = GreeterTestLongRunningWriterRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "writer",
            method: "TestLongRunningWriter",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .TestLongRunningWriterAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterTestLongRunningWriterResponseFromProtobufShape(json["response"]);
        }
    }
    async testLongRunningWriter(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).testLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .testLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallTestLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallGetWholeState(context, partialRequest, options) {
        const request = GreeterGetWholeStateRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "GetWholeState",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "GetWholeStateRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .GetWholeStateAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterGetWholeStateResponseFromProtobufShape(json["response"]);
        }
    }
    async getWholeState(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .getWholeState(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).getWholeState(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .getWholeState(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallGetWholeState(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallFailWithException(context, partialRequest, options) {
        const request = GreeterFailWithExceptionRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "FailWithException",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .FailWithExceptionAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterFailWithExceptionResponseFromProtobufShape(json["response"]);
        }
    }
    async failWithException(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .failWithException(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).failWithException(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .failWithException(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallFailWithException(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallFailWithAborted(context, partialRequest, options) {
        const request = GreeterFailWithAbortedRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "FailWithAborted",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .FailWithAbortedAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterFailWithAbortedResponseFromProtobufShape(json["response"]);
        }
    }
    async failWithAborted(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .failWithAborted(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).failWithAborted(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .failWithAborted(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallFailWithAborted(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallWorkflow(context, partialRequest, options) {
        const request = GreeterWorkflowRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "workflow",
            method: "Workflow",
            requestModule: "google.protobuf.empty_pb2",
            requestType: "Empty",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .WorkflowAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterWorkflowResponseFromProtobufShape(json["response"]);
        }
    }
    async workflow(context, partialRequest) {
        const { task } = await (context instanceof WorkflowContext
            ? (reboot.isWithinLoop() ? this.perIteration() : this.perWorkflow())
            : (context instanceof InitializeContext ? this.idempotently() : this)).spawn().workflow(context, partialRequest);
        return await task;
    }
    async __externalServiceCallDangerousFields(context, partialRequest, options) {
        const request = GreeterDangerousFieldsRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "writer",
            method: "DangerousFields",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "DangerousFieldsRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .DangerousFieldsAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterDangerousFieldsResponseFromProtobufShape(json["response"]);
        }
    }
    async dangerousFields(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).dangerousFields(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .dangerousFields(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallDangerousFields(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallStoreRecursiveMessage(context, partialRequest, options) {
        const request = GreeterStoreRecursiveMessageRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "writer",
            method: "StoreRecursiveMessage",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "StoreRecursiveMessageRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .StoreRecursiveMessageAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterStoreRecursiveMessageResponseFromProtobufShape(json["response"]);
        }
    }
    async storeRecursiveMessage(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).storeRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .storeRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallReadRecursiveMessage(context, partialRequest, options) {
        const request = GreeterReadRecursiveMessageRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "reader",
            method: "ReadRecursiveMessage",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "ReadRecursiveMessageRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .ReadRecursiveMessageAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterReadRecursiveMessageResponseFromProtobufShape(json["response"]);
        }
    }
    async readRecursiveMessage(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            if (reboot.isWithinUntil()) {
                return await this.always()
                    .readRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
            }
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).readRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .readRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallReadRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    async __externalServiceCallConstructAndStoreRecursiveMessage(context, partialRequest, options) {
        const request = GreeterConstructAndStoreRecursiveMessageRequestToProtobuf(partialRequest);
        const json = JSON.parse(await reboot_native.Service_call({
            external: __classPrivateFieldGet(this, _GreeterWeakReference_external, "f"),
            kind: "transaction",
            method: "ConstructAndStoreRecursiveMessage",
            requestModule: "tests.reboot.greeter_pb2",
            requestType: "ConstructAndStoreRecursiveMessageRequest",
            context: context.__external,
            jsonRequest: JSON.stringify(request.toJson() || {}),
            jsonOptions: JSON.stringify(options || {}),
        }));
        if ("status" in json) {
            throw Greeter
                .ConstructAndStoreRecursiveMessageAborted
                .fromStatus(reboot_api.Status.fromJson(json["status"]));
        }
        else if ("taskId" in json) {
            return reboot_api.tasks_pb.TaskId.fromJson(json["taskId"]);
        }
        else {
            reboot_api.assert("response" in json);
            return GreeterConstructAndStoreRecursiveMessageResponseFromProtobufShape(json["response"]);
        }
    }
    async constructAndStoreRecursiveMessage(context, partialRequest) {
        if (context instanceof WorkflowContext) {
            return await (reboot.isWithinLoop()
                ? this.perIteration()
                : this.perWorkflow()).constructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        else if (context instanceof InitializeContext) {
            return await this.idempotently()
                .constructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
        }
        return await this.__externalServiceCallConstructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _GreeterWeakReference_options, "f"));
    }
    idempotently(aliasOrOptions = {}) {
        const idempotency = (typeof aliasOrOptions === "string" || aliasOrOptions instanceof String) ? { alias: aliasOrOptions } : aliasOrOptions;
        return new Greeter.WeakReference._Idempotently(this, {
            ...__classPrivateFieldGet(this, _GreeterWeakReference_options, "f"),
            idempotency: idempotency,
        });
    }
    perWorkflow(alias) {
        return this.idempotently(alias);
    }
    perIteration(alias) {
        return this.idempotently({ alias, perIteration: true });
    }
    always() {
        return this.idempotently({ always: true });
    }
    schedule(options) {
        return new Greeter.WeakReference._Schedule(this, {
            ...__classPrivateFieldGet(this, _GreeterWeakReference_options, "f"),
            schedule: options || { when: new Date() }
        });
    }
    spawn(options) {
        return new Greeter.WeakReference._Spawn(this, {
            ...__classPrivateFieldGet(this, _GreeterWeakReference_options, "f"),
            schedule: options || { when: new Date() }
        });
    }
}
_GreeterWeakReference_external = new WeakMap(), _GreeterWeakReference_id = new WeakMap(), _GreeterWeakReference_options = new WeakMap();
GreeterWeakReference._Idempotently = (_e = class {
        constructor(weakReference, options) {
            _weakReference.set(this, void 0);
            _options.set(this, void 0);
            __classPrivateFieldSet(this, _weakReference, weakReference, "f");
            __classPrivateFieldSet(this, _options, options, "f");
        }
        async read(context) {
            const servicer = __classPrivateFieldGet(this, _weakReference, "f")._servicer;
            if (servicer === undefined) {
                throw new Error("`read()` is currently only supported within workflows; " +
                    "Please reach out and let us know your use case if this " +
                    "is important for you!");
            }
            // TODO: pass along initial intent rather than deducing it here.
            let how = (() => {
                if (__classPrivateFieldGet(this, _options, "f").idempotency.always) {
                    return reboot.ALWAYS;
                }
                if (__classPrivateFieldGet(this, _options, "f").idempotency.key !== undefined) {
                    throw new Error("`.read()` must be called with one of `.perWorkflow()`, " +
                        "`.perIteration()`, or `.always()`; `.idempotently()` is not " +
                        "(currently) supported");
                }
                return __classPrivateFieldGet(this, _options, "f").idempotency.perIteration
                    ? reboot.PER_ITERATION
                    : reboot.PER_WORKFLOW;
            })();
            return await new GreeterBaseServicer.WorkflowState._Idempotently(servicer.__external, { alias: __classPrivateFieldGet(this, _options, "f").idempotency.alias, how }).read(context);
        }
        async write(context, writer, options = {}) {
            const servicer = __classPrivateFieldGet(this, _weakReference, "f")._servicer;
            if (servicer === undefined) {
                throw new Error("`write()` is currently only supported within workflows; " +
                    "Please reach out and let us know your use case if this " +
                    "is important for you!");
            }
            // TODO: pass along initial intent rather than deducing it here.
            let how = (() => {
                if (__classPrivateFieldGet(this, _options, "f").idempotency.always) {
                    return reboot.ALWAYS;
                }
                if (__classPrivateFieldGet(this, _options, "f").idempotency.key !== undefined) {
                    throw new Error("`.write()` must be called with one of `.perWorkflow()`, " +
                        "`.perIteration()`, or `.always()`; `.idempotently()` is not " +
                        "(currently) supported");
                }
                return __classPrivateFieldGet(this, _options, "f").idempotency.perIteration
                    ? reboot.PER_ITERATION
                    : reboot.PER_WORKFLOW;
            })();
            return await new GreeterBaseServicer.WorkflowState._Idempotently(servicer.__external, { alias: __classPrivateFieldGet(this, _options, "f").idempotency.alias, how }).write(context, writer, options);
        }
        async greet(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallGreet(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async setAdjective(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async transactionSetAdjective(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallTransactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async tryToConstructContext(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallTryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async tryToConstructExternalContext(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallTryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async testLongRunningFetch(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallTestLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async testLongRunningWriter(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallTestLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async getWholeState(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallGetWholeState(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async failWithException(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallFailWithException(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async failWithAborted(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallFailWithAborted(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async workflow(context, partialRequest) {
            const { task } = await this.spawn()
                .workflow(context, partialRequest);
            return await task;
        }
        async dangerousFields(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallDangerousFields(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async storeRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async readRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallReadRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        async constructAndStoreRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference, "f").__externalServiceCallConstructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options, "f"));
        }
        schedule(options) {
            return new Greeter.WeakReference._Schedule(__classPrivateFieldGet(this, _weakReference, "f"), {
                ...__classPrivateFieldGet(this, _options, "f"),
                schedule: options || { when: new Date() }
            });
        }
        spawn(options) {
            return new Greeter.WeakReference._Spawn(__classPrivateFieldGet(this, _weakReference, "f"), {
                ...__classPrivateFieldGet(this, _options, "f"),
                schedule: options || { when: new Date() }
            });
        }
    },
    _weakReference = new WeakMap(),
    _options = new WeakMap(),
    _e);
GreeterWeakReference._Schedule = (_f = class {
        constructor(weakReference, options) {
            _weakReference_1.set(this, void 0);
            _options_1.set(this, void 0);
            __classPrivateFieldSet(this, _weakReference_1, weakReference, "f");
            __classPrivateFieldSet(this, _options_1, options, "f");
        }
        async greet(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallGreet(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async setAdjective(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async transactionSetAdjective(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallTransactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async tryToConstructContext(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallTryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async tryToConstructExternalContext(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallTryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async testLongRunningFetch(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallTestLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async testLongRunningWriter(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallTestLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async getWholeState(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallGetWholeState(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async failWithException(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallFailWithException(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async failWithAborted(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallFailWithAborted(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async workflow(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallWorkflow(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async dangerousFields(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallDangerousFields(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async storeRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async readRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallReadRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
        async constructAndStoreRecursiveMessage(context, partialRequest) {
            return await __classPrivateFieldGet(this, _weakReference_1, "f").__externalServiceCallConstructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_1, "f"));
        }
    },
    _weakReference_1 = new WeakMap(),
    _options_1 = new WeakMap(),
    _f);
GreeterWeakReference._Spawn = (_g = class {
        constructor(weakReference, options) {
            _weakReference_2.set(this, void 0);
            _options_2.set(this, void 0);
            __classPrivateFieldSet(this, _weakReference_2, weakReference, "f");
            __classPrivateFieldSet(this, _options_2, options, "f");
        }
        async greet(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallGreet(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.GreetTask
                    .retrieve(context, { taskId })
            };
        }
        async setAdjective(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.SetAdjectiveTask
                    .retrieve(context, { taskId })
            };
        }
        async transactionSetAdjective(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallTransactionSetAdjective(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.TransactionSetAdjectiveTask
                    .retrieve(context, { taskId })
            };
        }
        async tryToConstructContext(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallTryToConstructContext(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.TryToConstructContextTask
                    .retrieve(context, { taskId })
            };
        }
        async tryToConstructExternalContext(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallTryToConstructExternalContext(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.TryToConstructExternalContextTask
                    .retrieve(context, { taskId })
            };
        }
        async testLongRunningFetch(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallTestLongRunningFetch(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.TestLongRunningFetchTask
                    .retrieve(context, { taskId })
            };
        }
        async testLongRunningWriter(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallTestLongRunningWriter(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.TestLongRunningWriterTask
                    .retrieve(context, { taskId })
            };
        }
        async getWholeState(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallGetWholeState(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.GetWholeStateTask
                    .retrieve(context, { taskId })
            };
        }
        async failWithException(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallFailWithException(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.FailWithExceptionTask
                    .retrieve(context, { taskId })
            };
        }
        async failWithAborted(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallFailWithAborted(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.FailWithAbortedTask
                    .retrieve(context, { taskId })
            };
        }
        async workflow(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallWorkflow(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.WorkflowTask
                    .retrieve(context, { taskId })
            };
        }
        async dangerousFields(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallDangerousFields(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.DangerousFieldsTask
                    .retrieve(context, { taskId })
            };
        }
        async storeRecursiveMessage(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.StoreRecursiveMessageTask
                    .retrieve(context, { taskId })
            };
        }
        async readRecursiveMessage(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallReadRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.ReadRecursiveMessageTask
                    .retrieve(context, { taskId })
            };
        }
        async constructAndStoreRecursiveMessage(context, partialRequest) {
            const taskId = await __classPrivateFieldGet(this, _weakReference_2, "f").__externalServiceCallConstructAndStoreRecursiveMessage(context, partialRequest, __classPrivateFieldGet(this, _options_2, "f"));
            return {
                task: Greeter.ConstructAndStoreRecursiveMessageTask
                    .retrieve(context, { taskId })
            };
        }
    },
    _weakReference_2 = new WeakMap(),
    _options_2 = new WeakMap(),
    _g);
export class Greeter {
    static ref(idOrOptions, options) {
        if (idOrOptions === undefined || typeof idOrOptions === "object") {
            const context = reboot.getContext();
            if (context instanceof WorkflowContext) {
                // We support calling `Greeter.ref()` with
                // no `id` __only__ inside a workflow to be able to call an
                // inline writer, inline reader or other method call, since
                // workflow is a `static` and therefor we can't get a
                // reference to outselves as `this.ref()`.
                const servicer = GreeterBaseServicer.__servicer__.getStore()?.servicer;
                if (servicer !== undefined) {
                    return new Greeter.WeakReference(context.stateId, idOrOptions?.bearerToken, servicer);
                }
            }
            return new Greeter.WeakReference(context.stateId, idOrOptions?.bearerToken);
        }
        if (typeof idOrOptions !== "string") {
            throw new TypeError(`Expecting first argument to be a 'string' "id", ` +
                `got '${typeof idOrOptions}'`);
        }
        return new Greeter.WeakReference(idOrOptions, options?.bearerToken);
    }
    static async create(context, idOrPartialRequest, partialRequestOrOptions, optionsOrUndefined) {
        let id = undefined;
        let partialRequest = undefined;
        let options = undefined;
        if (typeof idOrPartialRequest === "string" || idOrPartialRequest instanceof String) {
            id = idOrPartialRequest;
            partialRequest = partialRequestOrOptions;
            options = optionsOrUndefined;
        }
        else {
            partialRequest = idOrPartialRequest;
            options = partialRequestOrOptions;
            if (optionsOrUndefined !== undefined) {
                throw new Error(`Invalid arguments passed to 'Greeter.create'`);
            }
        }
        if (options === undefined || !("idempotency" in options)) {
            if (context instanceof WorkflowContext) {
                return await (reboot.isWithinLoop()
                    ? Greeter.perIteration()
                    : Greeter.perWorkflow()).create(context, idOrPartialRequest, partialRequestOrOptions, optionsOrUndefined);
            }
            else if (context instanceof InitializeContext) {
                return await Greeter.idempotently()
                    .create(context, idOrPartialRequest, partialRequestOrOptions, optionsOrUndefined);
            }
        }
        if (id === undefined) {
            id = uuid.v4();
        }
        const weakReference = Greeter.ref(id);
        const response = await weakReference.__externalServiceCallCreate(context, partialRequest, options);
        return [
            weakReference,
            response,
        ];
    }
    static forall(ids) {
        return new Greeter._Forall(ids);
    }
    static idempotently(aliasOrOptions = {}) {
        const idempotency = (typeof aliasOrOptions === "string" || aliasOrOptions instanceof String) ? { alias: aliasOrOptions } : aliasOrOptions;
        return new Greeter._ConstructIdempotently(idempotency);
    }
    static perWorkflow(alias) {
        return Greeter
            .idempotently({ alias });
    }
    static perIteration(alias) {
        return Greeter
            .idempotently({ alias, perIteration: true });
    }
    static always() {
        return Greeter
            .idempotently({ always: true });
    }
}
Greeter.singleton = { Servicer: GreeterSingletonServicer };
Greeter.Servicer = GreeterServicer;
Greeter.servicer = GreeterBaseServicer.servicer;
Greeter.State = GreeterState;
Greeter.Authorizer = GreeterAuthorizer;
Greeter.WeakReference = GreeterWeakReference;
Greeter.CreateAborted = GreeterCreateAborted;
Greeter.CreateTask = GreeterCreateTask;
Greeter.GreetAborted = GreeterGreetAborted;
Greeter.GreetTask = GreeterGreetTask;
Greeter.SetAdjectiveAborted = GreeterSetAdjectiveAborted;
Greeter.SetAdjectiveTask = GreeterSetAdjectiveTask;
Greeter.TransactionSetAdjectiveAborted = GreeterTransactionSetAdjectiveAborted;
Greeter.TransactionSetAdjectiveTask = GreeterTransactionSetAdjectiveTask;
Greeter.TryToConstructContextAborted = GreeterTryToConstructContextAborted;
Greeter.TryToConstructContextTask = GreeterTryToConstructContextTask;
Greeter.TryToConstructExternalContextAborted = GreeterTryToConstructExternalContextAborted;
Greeter.TryToConstructExternalContextTask = GreeterTryToConstructExternalContextTask;
Greeter.TestLongRunningFetchAborted = GreeterTestLongRunningFetchAborted;
Greeter.TestLongRunningFetchTask = GreeterTestLongRunningFetchTask;
Greeter.TestLongRunningWriterAborted = GreeterTestLongRunningWriterAborted;
Greeter.TestLongRunningWriterTask = GreeterTestLongRunningWriterTask;
Greeter.GetWholeStateAborted = GreeterGetWholeStateAborted;
Greeter.GetWholeStateTask = GreeterGetWholeStateTask;
Greeter.FailWithExceptionAborted = GreeterFailWithExceptionAborted;
Greeter.FailWithExceptionTask = GreeterFailWithExceptionTask;
Greeter.FailWithAbortedAborted = GreeterFailWithAbortedAborted;
Greeter.FailWithAbortedTask = GreeterFailWithAbortedTask;
Greeter.WorkflowAborted = GreeterWorkflowAborted;
Greeter.WorkflowTask = GreeterWorkflowTask;
Greeter.DangerousFieldsAborted = GreeterDangerousFieldsAborted;
Greeter.DangerousFieldsTask = GreeterDangerousFieldsTask;
Greeter.StoreRecursiveMessageAborted = GreeterStoreRecursiveMessageAborted;
Greeter.StoreRecursiveMessageTask = GreeterStoreRecursiveMessageTask;
Greeter.ReadRecursiveMessageAborted = GreeterReadRecursiveMessageAborted;
Greeter.ReadRecursiveMessageTask = GreeterReadRecursiveMessageTask;
Greeter.ConstructAndStoreRecursiveMessageAborted = GreeterConstructAndStoreRecursiveMessageAborted;
Greeter.ConstructAndStoreRecursiveMessageTask = GreeterConstructAndStoreRecursiveMessageTask;
Greeter._Forall = (_h = class {
        constructor(ids) {
            _ids.set(this, void 0);
            __classPrivateFieldSet(this, _ids, [...ids], "f");
        }
        async greet(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).greet(context, partialRequest)));
        }
        async setAdjective(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).setAdjective(context, partialRequest)));
        }
        async transactionSetAdjective(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).transactionSetAdjective(context, partialRequest)));
        }
        async tryToConstructContext(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).tryToConstructContext(context, partialRequest)));
        }
        async tryToConstructExternalContext(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).tryToConstructExternalContext(context, partialRequest)));
        }
        async testLongRunningFetch(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).testLongRunningFetch(context, partialRequest)));
        }
        async testLongRunningWriter(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).testLongRunningWriter(context, partialRequest)));
        }
        async getWholeState(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).getWholeState(context, partialRequest)));
        }
        async failWithException(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).failWithException(context, partialRequest)));
        }
        async failWithAborted(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).failWithAborted(context, partialRequest)));
        }
        async dangerousFields(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).dangerousFields(context, partialRequest)));
        }
        async storeRecursiveMessage(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).storeRecursiveMessage(context, partialRequest)));
        }
        async readRecursiveMessage(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).readRecursiveMessage(context, partialRequest)));
        }
        async constructAndStoreRecursiveMessage(context, partialRequest, options) {
            return Promise.all(__classPrivateFieldGet(this, _ids, "f").map((id) => Greeter.ref(id, options).constructAndStoreRecursiveMessage(context, partialRequest)));
        }
    },
    _ids = new WeakMap(),
    _h);
Greeter._ConstructIdempotently = (_j = class {
        constructor(idempotency) {
            _idempotency_1.set(this, void 0);
            __classPrivateFieldSet(this, _idempotency_1, idempotency, "f");
        }
        async create(context, idOrPartialRequest, partialRequestOrOptions, optionsOrUndefined) {
            let id = undefined;
            let partialRequest = undefined;
            let options = {};
            if (typeof idOrPartialRequest === "string" || idOrPartialRequest instanceof String) {
                id = idOrPartialRequest;
                partialRequest = partialRequestOrOptions;
                options = optionsOrUndefined;
            }
            else {
                partialRequest = idOrPartialRequest;
                options = partialRequestOrOptions;
                if (optionsOrUndefined !== undefined) {
                    throw new Error(`Not expecting more than 'partialRequest' and 'options' arguments after 'context'`);
                }
            }
            if (id === undefined) {
                id = await context.generateIdempotentStateId("tests.reboot.Greeter", "tests.reboot.GreeterMethods", "Create", __classPrivateFieldGet(this, _idempotency_1, "f"));
            }
            return await Greeter.create(context, id, partialRequest, {
                ...options,
                idempotency: __classPrivateFieldGet(this, _idempotency_1, "f"),
            });
        }
    },
    _idempotency_1 = new WeakMap(),
    _j);
export function importPys() {
    reboot_native.importPy("tests.reboot.greeter_pb2", "H4sIAAAAAAAC/81ba3fbxhH9rl+BMG0lOTGFJx/qcY8ZEpJVS6QCQmbSMAfFYykxBgEWWDpUf333ARCLJQABMunTDxYl7sydO7OzszPA8ffC2zdvBTf0lsHjpbCBi7c9/M3J98I1CEBkQ+AJzrMAn4CwjkIYuqEvOJvFAkRIabVe+iBqC8JoIownpqCPbszvkGocbiIXXAoQxDC+iIAThvDiMQIAImkCg4Tu8SeCEu6f4VMYCJ9AFC/D4FLQ2nKnLZ20Wq2Mwr5tD7SRxMkiClfCYxg++oAiY8Tlah1GUPBA7EbLNQwjwY4FK/uzppa1DpHFvCr5rlI/fl45oW95NrQdOwZEn/uuUL+9DFB4AttPgZzN0vcA5Z78jsL2/j2NhbUMYhBBFDFECameUa34/OQEm7M8R3i3Z7g9Agt748MzJEVJRA5sf5Fsf/1kS6nhcI1hY2vtyNg4ErG8EFqpGPkjlcFC5UjQjj9X41CJDKUkqGC1hs8pEJUh6qkc+YMK7WHZ62UKYwdBCO2cdwwYEqSfjBRBOzkZ6dOhcXNvTgwcVS4dsqi2B543BdHS9pf/Bd4VOh1nzuk8mG8lu/wsoFV5vhVdItGmElgD/0Mxu0jjdZHEfKeFJXo5CRLN3LpD/btIA3VBgpQTcRMR5P4F43oi05pvbRXRk7AbYveaMqecJZV8qcEl9AEmg+UE/ONsDg12RSb/sLAa2KtUVmZl0wUs6iJRaHt/ABcuv6TSSiadW5M/kghLEXA3qIR8AdYKxLH9mOqpid5WdOZbBcODNhvrtpEq3lE9xEYSI+7LS4w03/aQvqMlyOK8NUO2o2EE0P4a4D8bBPv/E5oW9oMgIzlVSUjGa7S5ZNHWdvvqkn3Ne7BPSiohpVJneyuArKNSw/qg7AJ/lo86a7F9l2jqAYyeDQ7L/jsOck4koUi9Uz6D5yKGyffMbnyx/U1hhOkK3mMkrRCkeescm01oJlGjaD16FvJpljO9W0NhXoA0zJIyBXCQ7k8+2oX7KpWl/HxOc36+7UiRs4SRHT1zaS/n0/4iH/0CIu0x+gE89hCw8Hc7dBwi6o8WgS/oErLsBaoJlmTFwA0Dj0tKtJkYTKayAywqTVNBm4QbxTlnnBghhVNc5FxkNzAXcMCKfSJSLZ1wVPOuZhv5lu4irpnW0uNAs2KhttmbrW0i8RsPm+xA8uu8ReuPYyIPbsPg0dgEAeqmrgB0n5g9/pFIybEPwNqCyxVIohVzliMSeSJmIqlpIoQPc4c6dA3g7Cn0wRQyVad1RhbFWRh9Xvjhn1zKFhwAaf8AzFt/29ULLYrCaLaET58SnSYw/6Zk+Mra/PzQbEtLEdjC4uyuVdQTgNYvhJw7Rfc32BNjD6VSSbSRabYgSAtCwCshkBVoyaOZZQDbKyOaelMsw+bAUbx5Pw/OhsgGjDYuHATey0FNcwgdWHSfdrQ1fNqjohm8ROuHeXBew1AWPIekCQlOh1xRqEAEjyAKN/HVEvhenGdlF15hHCV2mUnkaIeUT02iw6wydqJsa/K1ktqJ8qc3yf8Y+Iu9poYopEsMKeSvEqKRYndkNI5XTkD+jvYB6EsZx5yUU1TTYfgZBAlAJw/gcLJmIiqnlUrs7JpZrN7Nq2eLjIebza4S9zgPkyU2HHDjEGHIB4MuoI3Acs7SQ01vCEHg0jYhYCsNt4rh+3SLYlxes5vBydUnsoiLPz4wlA6u1nn3V0s3CuO9VFIMZpFWXElE+bz+085fGayr4XoPp2fsllrvaD/AoGQJdJa2oujUsiAKe+rl/KnHzhiZVusfFP8OYw9DP4wYmue7A63glT2eIDGh5E1QmJxm655ekqyZzI9Lejet8CK6YC33FdaiVJv8/eavKXU1pS6To0HaSkMf0SYINfp4AVLha0PXx8mClGjQM4dqjCrfPujJIr25tn2NHCzCPRmfUC/7FJKbX76jqbJr0JN9dzj23IRB5rZikawCIlb5eUVN2MrJJ3HrQ+IVZpbWqPJOPR0rCyUY0x3ONM1jYvB3WmnYtowUoBcbVGK7VSVWSYDx+Q+SZl0zsoPYdvG4e2Q2RTthJ6zslNWE9tRm9GyGu6tumJVoXFja/FMjHc/zya6Urb6wITPajuTt6lv6NOob2Mf3B+1si1poUmG44lTZaX8Fk3QH8vizaJk98jhkBJiMNMisyTb2ZJXLr8LOn1rWCk4kIv2Cwx/TMVLt4F1Y+rjh17cuII+ajrnpv6bTHWt54IQRmgK/1q7E2U1uUfGydLT5F73y0+GpFgGuT94bvIqJtKqJzHZh2W9Y8fpf8kZHdklL+1XJuKXHoLDFxutvuKpX3fPbP9QSr1u7N7RUFM07BaWianRC1N7Uka53raGLPnnQ892Lc0oykHX4FqX2HIUfm3Qbaze7kHDv4to7J0mT5IfuZ0z+nnbW+KtNFIEAss1v5akp6DPJSdEoIU+ZbwEi01coGZFONdGFS+2QJyfJU0cl7XlR57MaHoYHcXzX2WE34a6nTnDBXjrzjTvGX5RKMbsgnqWWfqHnnvryDSymPiq72xfPfrQLJt03vfB+RitB1o0nfDhLRUOBLZTLsHToDCl2yB4pp/jt1aMfOrYfC++E5Lez85P0BVj7J/yZJDRKdD3YrEa7tzHxWfae5kchBeK1zXDNqCCQBC6vfZqjn7ywwW+DTlnk5UIIQsi+EWpbD1PdGloZ1vTyRBCyP9uWH9oe8NJXaMjPcRgAJJPC/nZq4RnD1I3T35tKx7u3T4yGczqX0WGS0aguoo0XRfG0AMDQf37Qp6Z1p5uD0cAc6GPT+LUJg1KAElI9xEQ6LXQFQXyYjKZIeUVHJct5tvALh99O6ZzTLDK14OqFTp2Lsow+5eRTbOwAac0Oxn+HVo8+ruWvIc1ONgfjzoPWdeG1kS+Z9w7mTwV+7eRSkuRSXutiwfB4QAdL0I+bfJWT6ZGcK7ByZCcLhtrD+VYC/k1donP0sXzK0I9dRnJT+OEKOY963L25srlh/2COFCJ/G2eS5wcHd4XBreWInDhyOReljp4b8hv7lj5XOJhTLGBdb1qH8oZ7YHEwpwpwj10GCofsw/VGZejHdqvoGcjBvCoDP255ePHRyOGmiTqWDtMLDm8nw4+FHLInITX9qgtVRVyRlbmiqnMZfRLSUpekYP7JDe/D5HbCj60xtCP4TkaYL8uCwEOSSr/OOExxJa1XRxgDKzLPwNAHSJROuYXoiqzWV8E2VEkqVpjeT8ZTvdCIKikNdIgVuV8+rhfbUOTaGtiC1u++8oEAtacpvVfqV1mvCKLW79dXwTY6qphXmGJS/9SH5s2nypzoqEpTRWyvx/tUoGaN0Q99dKdPp4PrYj97qvR1MDW4VIS5x4e5hia22O9w+WAiireT8bXxMB7fjK+vdHP4oSrq/a74WgBsXxJVjcsP3Zx9mNwi8RdqAFLtNlalNjtcsGYT4+PV7WRWGWJJ7EqN1IgtiS88umFMjNmN+eHT4PahxJLEV55KJWpH4+wY+vDBmKLdr8papKY0UiO2ZJVPNnNi6Lxm5d7JPN0GEISDotTjULWhiiq9HoOy6Mp8+AajRoFQuuprEQgDVVTq6FeFQRW1V0NQDn3+okSSpvEwNAfjUfPcUPvaQeAIN03rNwarCpbWkQ6DR9h1RG73R4Mx0pg8TK9u9NvRtDJOHbH7CmVity9xUTFv7koc7svSi6IUs+BI388GL9wfSE1ppEZt9cttVe1ev6800yONr6hxu3SHNUifXOUa0us00yPWJKlXrlXhnCzJYkNF2taL4gvTV9HUoMoNlEiX3+VblHQaKmjve3tDSYEs7euVovGFeF4ymSAVtbYK7eoVqeo/BK5Cb+MDK3bDNTg/+R9b5yTY6TkAAA==");
    reboot_native.importPy("tests.reboot.greeter_pb2_grpc", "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");
    reboot_native.importPy("tests.reboot.greeter_rbt", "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");
}
importPys();
