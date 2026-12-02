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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            statesBeingConstructed.add(context.stateId);
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            const request = GreeterCreateRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__Create(context, state, request);
            });
            const response = GreeterCreateResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            const request = GreeterSetAdjectiveRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__SetAdjective(context, state, request);
            });
            const response = GreeterSetAdjectiveResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = context.nested
            ? ongoingTransactionStates[ongoingTransactionStateKey(context)]
            : undefined;
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            // While we run, our state is the one that the readers, writers
            // and transactions we call on this state continue from and hand
            // their writes back to. The `state` should already be validated
            // above, so we can just store it here.
            ongoingTransactionStates[ongoingTransactionStateKey(context)] = state;
            const request = GreeterTransactionSetAdjectiveRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TransactionSetAdjective(context, state, request);
            });
            const response = GreeterTransactionSetAdjectiveResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
            console.error(`Unhandled error in 'tests.reboot.Greeter.transactionSetAdjective'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
            // Our caller's state is the ongoing one again, so that a writer
            // the caller runs after us continues from it. The outermost
            // transaction on this state has no caller, and removes the
            // entry.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)] = ongoingTransactionState;
            }
            else {
                delete ongoingTransactionStates[ongoingTransactionStateKey(context)];
            }
        }
    }
    async _TryToConstructContext(context, bytesState, // `undefined` for a workflow.
    bytesRequest) {
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            const request = GreeterTestLongRunningWriterRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__TestLongRunningWriter(context, state, request);
            });
            const response = GreeterTestLongRunningWriterResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            const request = GreeterDangerousFieldsRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__DangerousFields(context, state, request);
            });
            const response = GreeterDangerousFieldsResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            const request = GreeterStoreRecursiveMessageRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__StoreRecursiveMessage(context, state, request);
            });
            const response = GreeterStoreRecursiveMessageResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = ongoingTransactionStates[ongoingTransactionStateKey(context)];
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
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
        // The state that the transaction ongoing on this same state is
        // using when we are called, or `undefined` when there is none.
        const ongoingTransactionState = context.nested
            ? ongoingTransactionStates[ongoingTransactionStateKey(context)]
            : undefined;
        try {
            let state = GreeterFromBinary(bytesState, 
            // Don't validate if we're constructing because non-optional
            // fields that this method might be setting will be invalid.
            { validate: !(statesBeingConstructed.has(context.stateId)) });
            // A reader, a writer or a transaction called within a
            // transaction on this same state continues from the state its
            // caller is using, because the caller's writes only reach the
            // stored state once the caller returns. It works on a copy, so
            // that aborting drops its writes, and a writer or a transaction
            // hands them back to the caller below once it has returned
            // successfully.
            if (ongoingTransactionState !== undefined) {
                state = ongoingTransactionState.clone();
            }
            // While we run, our state is the one that the readers, writers
            // and transactions we call on this state continue from and hand
            // their writes back to. The `state` should already be validated
            // above, so we can just store it here.
            ongoingTransactionStates[ongoingTransactionStateKey(context)] = state;
            const request = GreeterConstructAndStoreRecursiveMessageRequestFromBinary(bytesRequest);
            let partialResponse = await reboot.runWithContext(context, () => {
                return this.__ConstructAndStoreRecursiveMessage(context, state, request);
            });
            const response = GreeterConstructAndStoreRecursiveMessageResponseToProtobuf(partialResponse);
            // We have returned successfully, so hand what we wrote to the
            // transaction we were called within, which is still holding the
            // state we copied ours from.
            //
            // TODO: it's premature to overwrite the caller's state now given
            // that we might still "fail" and an error will get propagated
            // back to the caller which will still see our effects. What we
            // should be doing instead is creating a callback API that we
            // invoke only after we complete that lets us update the state
            // _reference_ then.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionState.copyFrom(state);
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
            console.error(`Unhandled error in 'tests.reboot.Greeter.constructAndStoreRecursiveMessage'; propagating as 'Unknown'\n`);
            throw error;
        }
        finally {
            // Our caller's state is the ongoing one again, so that a writer
            // the caller runs after us continues from it. The outermost
            // transaction on this state has no caller, and removes the
            // entry.
            if (ongoingTransactionState !== undefined) {
                ongoingTransactionStates[ongoingTransactionStateKey(context)] = ongoingTransactionState;
            }
            else {
                delete ongoingTransactionStates[ongoingTransactionStateKey(context)];
            }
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
            nested: call.context.transactionNested,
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
    reboot_native.importPy("tests.reboot.greeter_pb2", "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");
    reboot_native.importPy("tests.reboot.greeter_pb2_grpc", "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");
    reboot_native.importPy("tests.reboot.greeter_rbt", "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");
}
importPys();
