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
