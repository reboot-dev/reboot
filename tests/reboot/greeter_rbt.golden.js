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
