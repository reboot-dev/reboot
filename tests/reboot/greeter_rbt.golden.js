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
    reboot_native.importPy("tests.reboot.greeter_pb2", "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");
    reboot_native.importPy("tests.reboot.greeter_pb2_grpc", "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");
    reboot_native.importPy("tests.reboot.greeter_rbt", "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");
}
importPys();
