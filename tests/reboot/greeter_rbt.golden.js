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
