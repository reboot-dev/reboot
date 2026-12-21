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
    reboot_native.importPy("tests.reboot.greeter_pb2", "H4sIAAAAAAAC/81ba3fbxhH9rl+BMG0lOTGFJx/qcY8ZEpJVS6QCQmbSMAfFYykxBgEWWDpUf333ARCLJQABMunTDxYl7sydO7OzszPA8ffC2zdvBTf0lsHjpbCBi7c9/M3J98I1CEBkQ+AJzrMAn4CwjkIYuqEvOJvFAkRIabVe+iBqC8JoIownpqCPbszvkGocbiIXXAoQxDC+iIAThvDiMQIAImkCg4Tu8SeCEu6f4VMYCJ9AFC/D4FLQ2nKnLZ20Wq2Mwr5tD7SRxMkiClfCYxg++oAiY8Tlah1GUPBA7EbLNQwjwY4FK/uzppa1DpHFvCr5rlI/fl45oW95NrQdOwZEn/uuUL+9DFB4AttPgZzN0vcA5Z78jsL2/j2NhbUMYhBBFDFECameUa34/OQEm7M8R3i3Z7g9Agt748MzJEVJRA5sf5Fsf/1kS6nhcI1hY2vtyNg4ErG8EFqpGPkjlcFC5UjQjj9X41CJDKUkqGC1hs8pEJUh6qkc+YMK7WHZ62UKYwdBCO2cdwwYEqSfjBRBOzkZ6dOhcXNvTgwcVS4dsqi2B543BdHS9pf/Bd4VOh1nzuk8mG8lu/wsoFV5vhVdItGmElgD/0Mxu0jjdZHEfKeFJXo5CRLN3LpD/btIA3VBgpQTcRMR5P4F43oi05pvbRXRk7AbYveaMqecJZV8qcEl9AEmg+UE/ONsDg12RSb/sLAa2KtUVmZl0wUs6iJRaHt/ABcuv6TSSiadW5M/kghLEXA3qIR8AdYKxLH9mOqpid5WdOZbBcODNhvrtpEq3lE9xEYSI+7LS4w03/aQvqMlyOK8NUO2o2EE0P4a4D8bBPv/E5oW9oMgIzlVSUjGa7S5ZNHWdvvqkn3Ne7BPSiohpVJneyuArKNSw/qg7AJ/lo86a7F9l2jqAYyeDQ7L/jsOck4koUi9Uz6D5yKGyffMbnyx/U1hhOkK3mMkrRCkeescm01oJlGjaD16FvJpljO9W0NhXoA0zJIyBXCQ7k8+2oX7KpWl/HxOc36+7UiRs4SRHT1zaS/n0/4iH/0CIu0x+gE89hCw8Hc7dBwi6o8WgS/oErLsBaoJlmTFwA0Dj0tKtJkYTKayAywqTVNBm4QbxTlnnBghhVNc5FxkNzAXcMCKfSJSLZ1wVPOuZhv5lu4irpnW0uNAs2KhttmbrW0i8RsPm+xA8uu8ReuPYyIPbsPg0dgEAeqmrgB0n5g9/pFIybEPwNqCyxVIohVzliMSeSJmIqlpIoQPc4c6dA3g7Cn0wRQyVad1RhbFWRh9Xvjhn1zKFhwAaf8AzFt/29ULLYrCaLaET58SnSYw/6Zk+Mra/PzQbEtLEdjC4uyuVdQTgNYvhJw7Rfc32BNjD6VSSbSRabYgSAtCwCshkBVoyaOZZQDbKyOaelMsw+bAUbx5Pw/OhsgGjDYuHATey0FNcwgdWHSfdrQ1fNqjohm8ROuHeXBew1AWPIekCQlOh1xRqEAEjyAKN/HVEvhenGdlF15hHCV2mUnkaIeUT02iw6wydqJsa/K1ktqJ8qc3yf8Y+Iu9poYopEsMKeSvEqKRYndkNI5XTkD+jvYB6EsZx5yUU1TTYfgZBAlAJw/gcLJmIiqnlUrs7JpZrN7Nq2eLjIebza4S9zgPkyU2HHDjEGHIB4MuoI3Acs7SQ01vCEHg0jYhYCsNt4rh+3SLYlxes5vBydUnsoiLPz4wlA6u1nn3V0s3CuO9VFIMZpFWXElE+bz+085fGayr4XoPp2fsllrvaD/AoGQJdJa2oujUsiAKe+rl/KnHzhiZVusfFP8OYw9DP4wYmue7A63glT2eIDGh5E1QmJxm655ekqyZzI9Lejet8CK6YC33FdaiVJv8/eavKXU1pS6To0HaSkMf0SYINfp4AVLha0PXx8mClGjQM4dqjCrfPujJIr25tn2NHCzCPRmfUC/7FJKbX76jqbJr0JN9dzj23IRB5rZikawCIlb5eUVN2MrJJ3HrQ+IVZpbWqPJOPR0rCyUY0x3ONM1jYvB3WmnYtowUoBcbVGK7VSVWSYDx+Q+SZl0zsoPYdvG4e2Q2RTthJ6zslNWE9tRm9GyGu6tumJVoXFja/FMjHc/zya6Urb6wITPajuTt6lv6NOob2Mf3B+1si1poUmG44lTZaX8Fk3QH8vizaJk98jhkBJiMNMisyTb2ZJXLr8LOn1rWCk4kIv2Cwx/TMVLt4F1Y+rjh17cuII+ajrnpv6bTHWt54IQRmgK/1q7E2U1uUfGydLT5F73y0+GpFgGuT94bvIqJtKqJzHZh2W9Y8fpf8kZHdklL+1XJuKXHoLDFxutvuKpX3fPbP9QSr1u7N7RUFM07BaWianRC1N7Uka53raGLPnnQ892Lc0oykHX4FqX2HIUfm3Qbaze7kHDv4to7J0mT5IfuZ0z+nnbW+KtNFIEAss1v5akp6DPJSdEoIU+ZbwEi01coGZFONdGFS+2QJyfJU0cl7XlR57MaHoYHcXzX2WE34a6nTnDBXjrzjTvGX5RKMbsgnqWWfqHnnvryDSymPiq72xfPfrQLJt03vfB+RitB1o0nfDhLRUOBLZTLsHToDCl2yB4pp/jt1aMfOrYfC++E5Lez85P0BVj7J/yZJDRKdD3YrEa7tzHxWfae5kchBeK1zXDNqCCQBC6vfZqjn7ywwW+DTlnk5UIIQsi+EWpbD1PdGloZ1vTyRBCyP9uWH9oe8NJXaMjPcRgAJJPC/nZq4RnD1I3T35tKx7u3T4yGczqX0WGS0aguoo0XRfG0AMDQf37Qp6Z1p5uD0cAc6GPT+LUJg1KAElI9xEQ6LXQFQXyYjKZIeUVHJct5tvALh99O6ZzTLDK14OqFTp2Lsow+5eRTbOwAac0Oxn+HVo8+ruWvIc1ONgfjzoPWdeG1kS+Z9w7mTwV+7eRSkuRSXutiwfB4QAdL0I+bfJWT6ZGcK7ByZCcLhtrD+VYC/k1donP0sXzK0I9dRnJT+OEKOY963L25srlh/2COFCJ/G2eS5wcHd4XBreWInDhyOReljp4b8hv7lj5XOJhTLGBdb1qH8oZ7YHEwpwpwj10GCofsw/VGZejHdqvoGcjBvCoDP255ePHRyOGmiTqWDtMLDm8nw4+FHLInITX9qgtVRVyRlbmiqnMZfRLSUpekYP7JDe/D5HbCj60xtCP4TkaYL8uCwEOSSr/OOExxJa1XRxgDKzLPwNAHSJROuYXoiqzWV8E2VEkqVpjeT8ZTvdCIKikNdIgVuV8+rhfbUOTaGtiC1u++8oEAtacpvVfqV1mvCKLW79dXwTY6qphXmGJS/9SH5s2nypzoqEpTRWyvx/tUoGaN0Q99dKdPp4PrYj97qvR1MDW4VIS5x4e5hia22O9w+WAiireT8bXxMB7fjK+vdHP4oSrq/a74WgBsXxJVjcsP3Zx9mNwi8RdqAFLtNlalNjtcsGYT4+PV7WRWGWJJ7EqN1IgtiS88umFMjNmN+eHT4PahxJLEV55KJWpH4+wY+vDBmKLdr8papKY0UiO2ZJVPNnNi6Lxm5d7JPN0GEISDotTjULWhiiq9HoOy6Mp8+AajRoFQuuprEQgDVVTq6FeFQRW1V0NQDn3+okSSpvEwNAfjUfPcUPvaQeAIN03rNwarCpbWkQ6DR9h1RG73R4Mx0pg8TK9u9NvRtDJOHbH7CmVity9xUTFv7koc7svSi6IUs+BI388GL9wfSE1ppEZt9cttVe1ev6800yONr6hxu3SHNUifXOUa0us00yPWJKlXrlXhnCzJYkNF2taL4gvTV9HUoMoNlEiX3+VblHQaKmjve3tDSYEs7euVovGFeF4ymSAVtbYK7eoVqeo/BK5Cb+MDK3bDNTg/+R9b5yTY6TkAAA==");
    reboot_native.importPy("tests.reboot.greeter_pb2_grpc", "H4sIAAAAAAAC/+1dW3OjOBp951doeh7s1HrIbO/MPnRtttaVkGy2knTK8Wz2jcIgO2xj5JHEpL1d/d9XF7ABC/BFuOlYeUj5Ih3BkY4QRx+ffwQ3MIbYozAAkyWgLxDMRo+X4HFJX1AMFhhR5KMI+Gi+CCOIwSJKZmFsg6uP4OHjGDhXt+MfrHfv3l1GIYwp8OIAEIj/YCX9yCMEElYVY0gWKA7CeAYokqCTZPpTAKdhDGWF0IfEZjhWOF8gTMEML/zs9auHY1aXWNYUozmYITSLoJ3BgLQUnC/o0l1M3gOPpGXcAFE3KyfeyEK8lMSikFBiYzhBiIJV0xBSiDMoUURUlsXEy6yMQLJuGGXujfPgjIZj58r9tzN6uv34AC5A78/2X3+x/9KTJdaf87OzXZfRREIUu67l/OfRueR1ndHo48gdOXfO8MlJEX61f+5ZT5f/dK5+u2NF0i/dK9YYL/GvJIbg/a8D8P7n97/0rBVqzI6TJAt+TozkC3DtRQRaFsXLDxZgf5JMcSQJDaOQhqy3Ug6mISZ0hRQSN0KvEItqlfjqOv38qQ+AmqozC3724YKCW9G8gzHCH+pbG+OEnUw4rSgha2cjx+Yv+uIjcea9MR/o7NTBwvM/eTMIwphQL4oYdEiAR0EKCr7kD//roLfC+BNDAZOESs2sROSjgIPJUXMuR8x5bkS5gvDFEgRwAeOAABSXMHmBEP394ouaqq92qfxjBD0CQbKYYY+1vUQJlqc2R0ESQa64JsgSIsIgQK9xHq94fgnhUpaoP1GEIvK3iyJR5YMcvzBa094Ar2EUgQlkcwpkEwaAvLc5Z1/UKthgnfgvkJ9aAKasIoaSAN5ZapGwoxmsEEZJTMM5fJbHIj4+syxLzFbgRnbUPWSzX0CeaDLpo8l/oU/P5HhiE9R9SMTZs+LIDwUnAfKTOZv9PMpHDDst/oafkJyjmDDYdMXnNoHBZj3gumEcUtftExhNB8B/8eIYRmkjaUOXiA1JnPgUYdtafTHEM7Iuxv/Syh/AUIr5Ur6381ir17w9+xJDdtxMQ2lVO4k9vHTF/34Bm//1zvOTpF2k6Fxi5fjN/jD8PWH1XDa5h14U/g/ii8aZND2ykaxqP2VVx+iJYka6qhV+ZSFspod7NSRr29dsKqxqgmHMQsJqwsCdi7O+4HPPWZFTQYseSsVbXYwKsCMQmrajjc8nSIcBV174h6aRmkfUxW4e8wgkF5vTxvUYezHxfD576ae9Atz0QLEHlmO0mvDZCwo/U138K6C3Y795EW07/OX+hG/dgm6Knc+sfOxFLVJdauIUKWcnd4fiGVty8bXWNaT+iyamFci6ZhQV9sEzy7dj/RmHrEYrtEvoExzYN5A+v6AIPlFt6+gCpLbFXx70WItAiDUwfO2F0XNIXxxhC/DbKi0sb8Ce4ODNOBhOMitFI7Ep6AnS+ozwp2mEXvXwmaF1hchm7WdHrHFVfOXFM4hRQq5DGAVED7MlUF1TbQn2e1owPFGE2dXBTzBhdzX3kBBuiOq551ZBa7v1U4Ef4x5Q3a62YT+CXtBOd6iQdfWGCvsInaFuVltfrO7mhnHQok4am9FmsDY1dAzvtfkYDum/Ci9f7jHidvx8aSenbn7aMQNWU9z5F239Q9pbWf4S2CaQunxDpi+Mf77KT8gle2//9nB7/3jn3DsPY+fqTFkvgJSt2Ui/JwkCsdwAjSBvHAY/9NbVsBcSCB4QvV1/L7bo6iqvuBH9YKhRUZN3Ew1DKoYq3GNDlposhdVrqGqmqmTVGsqUlCl8UcPUFkxJm9RQpVwc5B1KQ5GKog3P0tBUR1PqQBqSVCRlJp1hR8VOycMzJCnvWVR37IYqFVUqb8owpWKq0RIytOVpszhnXhC4ao/LpciVQfj9NLQeD9Ko/JQwdk6paea+eHEQQcx3V74UTLZeGtr5QYaV5txNd7P6puEpLVTZehpuOVAWynzMPSM4pV1Z5xQWvMpDokQbPNGz4tuejOPUQZ9A0speISy0HfKKEaE7clcIFdRBYR5QK5OqAMR2CFXGHu7Ia1U0pg6KK7BPmm1V7KUerhXIOzCtZXu5ilxd4Qj1dJbjK/XTWmrhzdOrCqrUwqoCWOusUBey2WGG0/jJFiiWyG99wBZjJrUstPKIehdcqlDMFhdeYsmzE5ubsZE6GN1AfeuDshwJqZPEFPOtU7gKftTBXQbWFdL2iKTckb5yhKMOFkuYWqfGitDJLo1IdUyWlvtSFbLeW6a6MK+W7p1qo7p25F4ZtKiDehWwVubrQiLbIb42GnJH3ptjErU4g02t6DUNtw1/bMlP3Drycbu++ir+i+QMoZ8RnqUXKfm7bqlYsV96NdGpvYHKL5YetnSVbe5FZ/i8bFao3y+1OjjbqLcRx7muvc9RWRb4UaabkGGg7MXCwxSgKc81wTNMjG65eT+8A8PHW1sZLKo/SPQfhBf05dGWw0azXY1Cj1APz8qmLxIraHLRL2k1jUB2fUYiOwo2csjFA4pL2vG9qKlIyMYeG5HwQuSKKVVH8wUb9jwriqLmqxdSd4ow604vWCoK8KQbKKGKbxgpXuBRT3yV29HBkCY4loMZfl6wYST4rgm03prIPXJaaE5eoS1FRTomGgeEuqPrR0jlAKjre2W3q3u8+Gl1RHe1gmRwsRFQtwSkymCiN1WJroQkp62eQki1EVG3RFSTLaWVtCiak5+ctrKqnlswIuuWyLbLTmT01n29qR59MWrrmtqac1HpsnAPNvGNoKofkDLC6rKw6jOPGYF1Q2Cqx+mMrjqmq+Y8c60mlDMa06mx9EFMI7JOi0yZVdBctLphtxce1zVC6pjtXpNDsp1kkYenhDxtPW0+22001S1NNWUMNRemTgkpe/rfyKibMlLnhzUi6oSIVtkhjHq6pZ6KbMC6ZKMxue9pC6icQMToqFs6qs/93FaSZ3NVOixISZkPxEirY9FKW2Qtbjeld1uJu09bfcocRkZ83RLfFnndW03g3lKa9tNWXnNOLCPDjj03smMW/+Ol6z9GUv5TUGv6tNhlhPxPb/bXgROM2RGOGV97/riFoOc8h/P9/IoRP1otP6nDRuC8jkkiSmxJ5QbcCRKKFq9e8fcjJYU7jckVjMbfIJKAx/ndoawtfT+zLDisYXePcWpILl8p2v3tmfW0YLKkqjMWl2ZPQ1NFYmc58ov0uDway2PLDMNTfjgZtrZMUVyYAXVlJs6thLQkIVnjfT9posTKauc8RuWFZIG+9Jq/RxKjEuxbZzFb4KTs5Veie6WAknC60z4VF02tpXoqrZf2GpJVlB42Ik+S2baSAomJvCu5gGoPZr8UQALyaJl/cqtRY+N+Yxu3ya86XpxNrVty6mEA5bs4o5t9dKMydA4TTpM7aeTTjSia9H51407V6Gc7/VT7zbtTupM7rd8h1emDmstS3g0y6jpMXTWXp8PlVbc7YUTWlc11FCF8z1mB+K3usYvTEye67xZ7jqTzNZquHbc14hG23PKNadlzyw+gVrfe1kdutpTU5r+iKzTtAeQGvY4tgDWcVq9wU0jtmIUKDX1jtzDX850xDbc4pj29wxzysSzE3ORjnJBv7SBudTlu4bqr9ep6AovM/wNf+HyF8KYAAA==");
    reboot_native.importPy("tests.reboot.greeter_rbt", "H4sIAAAAAAAC/+y963bbRrYu+l9PgZZ/SMySmdX77NtRD62z3bbT22MlcYbstMfeWR4QRIISYorgIkgr6nTe/cxZF6AAVAEF3sTL59EdSUBVoS5zzpq3+upF8BRNR5fBMMmi23F88iJIsnQ2vwyyL8k0HCXi0WwxoiKT9D8j+uPhafqUl38Zz2bp7OUgHcZXp6PFZPByFs8Xs0n28ms0XsSnJ/TvRfAxpcrz4C6exLNoHgdcPHi8j2dxkDxM6XPxMJhED3EWPCR391xwHmT30TB9pBdUbhJEwSKLZ9RUNo0HySiholn6EItaQTIJ5vdxMgums3SeBtzpgH7exvw4yLhIlAXpJA7SUZAuZvlHqT3x2YvgfJTOgvi36GE6ji/pa7P4PxdxNqe24rHs2zC4WSyS4U0veIyD22QyDKLxWLWU0ed0W/TNaB5ENDRq8jYZDqn31MEz0bezIKKKcx45vaWJiCbBJP4az2hKxuNkGPd5uj7MqVQ0G+rW+yejWfoQhOFoQXMbh6F6QY3RtEbzJJ1kPMJ3P/z0/vqjLmW8FGtwzz0aj9PHZHIX/PDzh49BNJ3G0YzmSfSF52rGY6ZJ4t/Vxy+CLJkM+HWa5Q+ZDKInnuFkQgudDIPz21n6JZ70gkTW1ms9lIud8NJmD9F8cM9Lmszv5Tcm2ZymUazEOLmdRTNa2f6JGt4svk3TeZ+mJ6NRcLeLQcp3YfHuxPWiT58cfAnzDoXcIfrPw5Qmh0j4/PTP/f/R/y+nPZ6lVx8/vv3x47v3PzK5B/OnKS2oIC8agKCr7D5dEEXcGpSrR0MEuJj854Kmg6iGR2T8E3R6Hvfv+sGNWExqmgekRvpq8nTT69MaEek8ig8MIiL4YDCOsvs4K7clvsfs8HIYj5IJ9eAhptUZKtK7j74ahM8f7gc/Z3G5jdFiPH56mXdWka7qoJpJ2cW+6JtYqTga5msTZU+TQZIaK6Ke6AK3i2Q8T0qEqR/pIoN0Mo9/m3+NZmYp46kuOIzmEU9FFpsFjae64F2a3o3jvuC128WoP4yzwSyZzom5i3qyUKgLhUUhVzO/ZukkJCZ5YM52tmOUcjVEk5xFd3FDI6pE3sBsOjBL05/mq5DYZ77I+nLyTfbI38lXUoIYVTTlGU+stUVlVZYHaJTiP/Wr1Kye5usxn0WD+DYafDHe5s90IRarxnv+U7+aJoMvY3O65IOygKhJBf16nN716f/Ge/qL/593TzKh0TfxoCJ/oiTtc3/T0agugOhlqF7qarwNztN0XJbJ6plciOh2kMvw24xnZC552OSn20FYfinrEtnH8+RBC6Di7xJniEf5L/aa/PswHs8jW9X8pbvuP3hLdVTld4royjxgNkA09jANp7f/pYEhSuUaW3yc8YY2y1oaNItZ2+vHD9P5k2hFtfyWHzQ0mVcIRUkL/fAqWjcwph/1stQZ5nvVjOJE66gMTs2HM//HOB1EWjdhZSoUDyrLpYqFpfeWrg9Yz7H2m984KsSzsMTUlVrita2qlP2Zo6Z6a6l4T3tTPHPUUy8t1UjjomfzeDJ4slc1CtiqU39mk2ickY5B6lY8Dh+iCUnvmaMxXTysFG9s+oF0yHH8yBplS6tFycYG51H2hboQkV7U1qJR1KNJsgmmQsOb+bVblLc0Ph3TNvEQT+b2tvLXlqqkGn1NBk5yyF/bqhIvxXpZXPVLZayNLG6ddemVTT7whDikA7+yVRHKqb0Kv7JUIeYRC2Cvpd9aKj6msy8jMh0c38tfW6pGC9JWrbX4jaOC+E86S/7hXAQuEBqlXA3N2Spha4D13MbGKiVtDd5Khd/ehnxZqZbFc9J47yzf1W8qFSZknPya9adPNLJJvZZ8HcrXUtyriubm/IYI9CP9/YksBf75f8uSX7Ul9mpb0bxLt2R8/TkaT++jP5vVb8m8Uo9tRfu6k6UNy6wVFiVcmnI0eWrZx1UJ3UD2ZE4y/aVfPAymQiLEs/4oyub0p1GO/grly1C9rKwH11b7Tn0GubZ6aam2SOw1FomwNIfDhI1z2g2fqNbL+DepDtJmq2yATDgL4snigWxPsbGTwOY5eUiHC5ortduTdpT11WfvZnFMTGzqLucnbO+9Tsfp7EL9SqbcbDGYv5oMP5DRE1/HgwUZy1/jH+R3r6Xvw7t0NqUysSo+i4mgyi2oR2axN9GEZGe6yL5j/0pWKv+WPUpMjn9nD5J89rd4/uk+Hccf5tXW/8Yjtj0xP/cD7zJiCkolzcdm8WvSFxonxV6g3ET5rXz6IZ6/Gv4aD+b0otRg+YXZEM359JH7WS5fPK0UbllOjyX8SIW/Tyd314sJu0++i6sfZzEhf/uk5H7RgHCi/EwcFWjfBJnes3gUz0iFig2PVpnto2nSN/xVFsHAJe7n86mHzGh3BjSVynV5VwHJDk0lyiaLTUKm09o4S++1ijG4pznMyn86K0mlqvVtyYngkh5t72UjJ2RLs7Z7VbGv+9Km4HfnYci+pTAUlPEpDh7Tydk8EE5DdgX/9DSMJvNkIKycmEVbTIbz473w4d7HT8KTupgMhYtUiSKauv6JKJ+FtzHRaJi/ioeXAe2sv9Bfn6lb9Os5fVh4iYKfiULnl4Jwp/T3ycnPP354+5FKiRdc7uSEqFYKkHj2Mf2JF/RcfOhSP+0LEXQR5NuQeu2aqL6q1zM/bHzlO5Lh8jvivWdrkv2SjFRq2kTIiFP1qPyYBvQd6djMjMHLfyv3W3ZCuujlt8y+lCW1Hr+qIh8W81AuLL/l7Ha5cKkXuuUTd08qc1T0xfN75YlYti9CAlYmRTyrz4l47DklsolyL2R9Zydq86G64fct+2ws2Y13k+liLjdx2Zl5MucIStmF/H4qNR3Jlv+UDCdpmIVDh+KR3iU96yi2YycxSTProDk2wdGpH1nzlXw1Eg+STIQnaN86F6O6kI32ZAyHn5hVxdNKtRPtbpf18z+pj/IP1T0x61GSxcFHstyEAlTUFe7609ccKUrnhRDMJZBWF0XchqoHp5WqZ350cXapol1nordnenDV5ugzTBrJjLZz8b0z6tBZUarnmENe6dIUytid5wyK2vsygdzZtc9fTvqlScyfes9k0c6+TGfe4xXmVHJ2GEazuywMOX49EFrCRVCLdrHi8PsfXqKgmC7d8i+Ke7gR8ZsHN9haESTEjfAvvhRha6iYPG4t/+vEFPVWuVis+Dff6OYUlZT2hJK91aI0lMq2bJClsu3bdKl4d43B0jNrp7074qEumCX9JsNvlzYLd9YV6p2ydbdzH2qKQseN/yGeRxzwdVYpGJort6oAZv98NIBD3L3MOdjw5qWXrzSF+qH3NOat5E941Xd4LnWHO8xnmY43s4etY/OprqitnXz43Jb+w7rzmNPnu/HYnGYt+4+tSovktVVp3wRstbpvSu7uNg2oa+88dipLhU7T5rdnWOp03r6cPW0YyrIdq+1pXa1TUWd2m8xn0exJp/4463YZc/9H+k88VA7eyidnnHE4D6MRN/DnMItJEg6dn2WfUut2aumCz656BDaNZWbWa9k4ZrZKVuUZrr71n+lau4WTY2n63IOFqg67w4ItPy8e62zl5dJaW0t4r7e9/fw1C4fdXz3rIDqsII9yM5rYSiZ8R863Nl2ja/GJ6tNliM/2OftC8Cetb6yqomWlfTXGj7NokkUigLSE8thSeyN6ZMs3N6FStnxyhT57KJrNdTegczZ/cP3qZ/P31tBdKKWecw39FPop9FPop9BPoZ+uUz9t3nX8VdWnj2mefPlaJpl6K6oNdaU64sx664sTLD5KXsM3nGppy2erqlLDJ5buoZcS6q65zPTZ1Dj3F1w65zrmzlfJbO5dScV0qV7uJsqK1xKiys517g8ux3Nv1XGIVXjP0cZGeNDxrU3wouNTK/e4M2/aW9gEj9q/tAFetX9obb3tzLv2prbAw/YPe/OyNYvdj4Ubqq6Lcxs+sSaGbfjCsv3zYU93xRbnTUPNduJ31+3swWkdgcdQV+1wzYeTjeN4Kg9sSc0zc3pGksm83THi/ryPV6Tem5JBV3/tbc1ZWs7f0cB2wpJrmLzCoqsPpIM5RyPdjDXnXjibMWQZgzhTUXtsF+buaVpShn+aJfRwOSFerrsZKV7+xkbEePkTS/ewuyAv1VyTftXwhfXoVQ0fWLl3PnpUQxOb0Z8aPuidzVs+aemX1Wur45PQGs880mltjS+Z3xvPKhmttrY7d8kn09dSo22CLFXas24tlbpnADs72zScpfvmwUm2qhvhINuHfDnnuygZ87Hlt78NYqGMeXKPs96adiln++vZoZzNL9UzD15y1VrPruRqfS07kqvxlXrlwT+u6hvhIdfHuvLRKwmo0ZGLKrXWzEOV1tfLQZXGl+hVB+4p11kv75TbXivnlJteoUcduKZceaM8U/6UL8dUYRhaWKVavEURqRZvp8tqje7amr2LrgF06ZEHi1QKr4c3Ko2uhSkqbS7TBw82qNTaCP1XvuFL+DUYGS/6d9Ra01bhaH09W4Wj8SV65cEH9jot0sJeqZU07dU6my5NXW4e1go9rHlrW88qln20paF1qKEpyLtKFo9HHYorZKsONW7jaEYrIZDUOg2FF7JDBYaI7TLu+eK2Q3ED87FDyqTE6Gnolw8whZ3IfHzymzpguSted/vMrHTSsupmd+UQSeircspabV1aktQM+Kx9mlXV8Q1MqgIMK8+qfNhhWk3csv2aV9nztU8si/hyMI4e+IffuPbeTSb3eu0TqTa/0lxqHEjf6dRt7N2Mqo6vfVJN/aA0s+YL7+kttbZ3c2z2fgPylftTka4CK99ftooW9lCycpW1TyhrnKXpFJcW+E6mqL13U8m9Xv8GRbp4eYOiB/4bFNfevw2Ker32iTSslNJ8mpD2vtNqtrVzB5TaZtfo/NpPKWmjrkKx8mEHqlWt7N3c6p7vAvDa8oAzXoad/TiInA95AET6hPwMGntrSumXzSkvXbseb83NYp1XItyOR34qrK0ZrehxSxrI3F91s7VYUmu4WfOBl7Zinzqxq8uJE1f8tG/TtnbElsatiEuG2nco69SzNBdTT7/4C2dbU6bo4hbN20b8BJK9g4ppZSflH1a3u539vfGXmrDE24CYmuq2HfNuqusBftRUfYkD9e0j8Rr00h33gW9qqLncZHviJjVU7n60vnUQPsNduc8Wb/+SJ+SrH2kHWWromp+PuH7Suuv5av9T1fYrEJ77GG7DFJrO5LWdoa5+a1O6UetJWvP8rD41a4VXaZgh352h6X6Mlo2hqWqLqGqq2i5dm2p33xXah+Ez4GV77bElNFRcapr9hGtD3c77QesIPIa6aoc90icaWthIKkXD93zZ1/vOn7YrInzbabsqwbcdj8scfJta4s6JbqPtPElrGZzPJRaeray+aJ53Tng21P1WjE4D7To9ax1XTekcxtP5/UpnAH0/76NYit6U1ErxxFuplPV3zq/rO0WF4igGsgsn/UorYlMHZU+5EfGb/ToAz/E37isnLxr+Bd/Hd9HgKbi7/ul18CG/trOpirjKniY4iwXECs/1LB7HX6PJPDhPJ+OnXjBKZ0FxB6i4FD15mI7VbaLBuPgmNaYK8i3vUXAtg2TKFdYP3gnyT2b5F+ZpMBgn1E7Wl8z8Q/QlloP422w6UEOI+Fp5MQEvglfm9/JuyfUfRHwX1i1fezWLg2waD5JRMuAeT4IbLnFzoVq5jeWF8La2suA8yoL8fvvg9kncFCjK3Ag2GNyoZqbjxV0y6QXDVBBMdi9ulZ080YgfHmgybyN16XwWpHO+x1V2Jb1lEJubvsoik58Vt4xeioFICdlw02rfmJhLTbJJli1uxcfOS21eNN861n89TgdfNLGYIkJSr/laLESp8d7KX+f7An+Q19Y2dKJeytUXKdnEZYdStI1Of558maSPkwbKOfu91NIfZ6fManLlahPguTBqFKenp0S08jk/lgz0QHROnEByNc2yRDxOg/s0qzIUt3BTWqGbgAhLMlaf2j5R+9eIhBHfXhaGytktWwnlHfV1GvulA1F8NhaEG++HzsZJADrfFV1Vj8VVdpnor6D4cZLNf3Fcv6tn9keq8rlGHz61zss7kxjhWe+z0Svh2+V6omNFv3jDLT5ZlrKF1BiKm/juo68sAlg9SAeJECDyKj5ut1/td6EFcAdGyTgOi2sViw44rmwtiva/o6pv8j9r8+OOWL398Pr63U8f318X3ZC73pw7X3RhviCJ/0urm8pCPYUi4lCvyo9fR+Mx88kvpd3+Fykz841bfIYvEf4gbpv9fFEqLaZV//H5s/j1s0nDivev2sj5vGdgTg7Deapvt32I5/fpkC8lapwIrlSajKKJ6hLp715Yv5QLI4cg3L5MssjtLYkmy5cPU0IZA4Wg2oygstDS0csry5wsL7aa7RVlIOjPBD8kw+E4fiQ1es1WS26w0JIVhol+z5YJNemyTS6CWBy+FW2yLTCKyCIWMjNLH2JdTNytG0bjLA2DbDG4L6yhGZs3L4LvqDqZqAKGi4yV8ZhafhRmS8DGSEQS+I7tFZG2SZ+/feL7bdXfNKlszYgbndn6p/aiBc3xLPmHfEbrNfiS9WliYlWF+O9rQrxHxokoSx+nETzI4udx/65/Qa3caPNMFskENd70+icstWVnQ9ExmXTAdjSZsURKozP9/uXvisw5D6DP//mv570/zvSmlV/7IiejWGTLtqWbzMKHvFi/qEFyvr6rOBKuv7mocVDulvsrWWZ1ho+m07GaYvPoSU1mvyrKvRuWv0Kk31RTsn+pkrqMehLdcf8sG7lZIJMXD/8g/ypamY6jgaDvUBKjraG8TP8n/dtrUbhoZkD26SQeN3WnWKBK4X74Wj6odU7elT2IiEKbWzQK9j/y76/5V6MhQYCSE4zeOQS08Qkm7bBcO+t/5L//rv40JHI8GpFYCdWd2tSkrdOKabL+W1H673nhC0NCRsPiyFOUPU0GtAG8/Rpb/HHZYhrPznv9Ok3X6fKq/Gd5K8lp8Cr/rVKgrDwUl43XaZVLsovQopsoNjrr1b+eq03UdHlTNPbURjXo1PapH8SGkp1WvljZSat8cFV9UC5eIeGryt/lwjW6uKo9KVfga9s5Y47dQGFxi/1DdjWOHm6H0WWZ+ftjvoJ9Xip5YXozyxpuSSuQvxqq36tJoL2XwlVLm4IudUYqIFH9V9L4pHzmbS0mTlMKYDI32rmPMklTw7/Qzzi4qQjzfpg7SXs3/UoX9avMdL1WGlCO18rYzHnJ067U3+WyUmYMk2wqVRYrQVdFTFFcypk3+d9LM55u8kr0Sv9VLmPItyvj93IhITauxH8rxJqyEsPMS1WvLBPVL5Wwks6LQHieBT0Ia4hoQyy91NfOsvwwXpYqDYfL52f0MqGt3MZGg6RgEDURC/yDitFEp6LxQUqaFGtJJWtCdFo1JWXQ7ZNSFUN5g2lBJ8IUdBgUKgjR16k+gohKk3UmL989873GvTzVZ4JIzzzvda3UNWHKz7pdblJpyYF9vmqjFmjns9aT842tVMBlu7dmQTc8Ww5VtLllCeLWuX8lIKuzjmBflbZqgD6de1OBN+lcX8NDdK5YSXA96wwdUOUUWxTsbMmkxUrbtsSNs+XyXyott8bxztYQJS+++YcpvYm+crOPje5kxPGmCw6x8YUKbN2OZukD2ZKzxTgWkcx4wA3PnvpGfHikK4RFYyHXCJNRmNeo7IVFyVQWdirgHlqf0MiLJsmmyn8P/tmt/PViHJd1wmLnswfSGhq7PCk19SJ4N9Lms+odKUtybjNtYA8vcvcV7Xw0u9FiPK80YzTweJ/Qhkvmf/qYiQWcTgu3ALVevEkmlVaG8dfgIR3GwTnH/8fpXSY9EGQas3TLhMc2Hk9FRxaZoSvJ+rTj8T5NXYilEvAknBYPSZYJx4jpUOj1S5W5ozUK0O6Cy9qKqwnxmPs3cr6KJTivNVZsySS7L6yvkyzk8Qql4uo70vTierneSXVE5j0qtcFddCfDnnMiVO/bRhkq6rmqd6dtOOpDlooV5dogxasl5EDuNCuqGG7Hkq4pNaySA4vqVbqzSaOeBujofLneeY8Zr/zMoT4nbFExqWUqw+ApiDnOnAVRJrNkdIpMJhlMZiXIsDQ9eDBV54R15PFT8JIZd5hKpZvqCOc8PVrIOsGN2upvgscZiQuW/FKKPCbjsWmtpeOhqEDrcpewPCn1qB+8n+jePsZn4zHtDpw8k0rnIYsFTlMwGmQ/pv5mJpuPym0K6zHS2RbUmmj/gocifZtGa9HXNGFTYj57YnEjTCBpZWjLhQY0v683V6WZ/HUoR8NmhPY9OMwJEbph0BiLrdDgb+jXla369ubOeRIpCFxdJCScNfouGrth6Gyb+L7OfmXVoOTIVyE7+celI5xhCT61xxnKA6xHGqqMW3SjypnCtaYjQkQZc91pYRzP4tFls4/rOi5Fr3RSGLf6bs5ZQOnM1xAtJuD09PSdDjpIjzuZ2jeFJ7uv+9q7EcHSCsqFjvUMhAjV7sbynNyTykpseVUfnHrT/9/yZ32vqTg2xKeavBuF55Cm8yr/rVyot0VPo+Tyq1M1i6dVV4mYLqkNNDhvr8X8vK4CixgSX9KWkEo2jwsJlDh6IHIJZ6Kp0DhzGH6JK1tnDcGk7s3rh6Exb+GFXQW/YmYz+st7j6iWlRUQ2XuW0PKo40VQ6V+PE/VsNfnfk8jCFG+rjEajHcxDslRM7aAcflE0aOO9CnlenJRX9bI40G2kHpOM514G4odyoLdxrQwGN2sUbSx9UYr6iwjXzz+/e/P5c5nZr4X6Jfb8AnqJWJ7jfLzZnSkPW3BHth4nR5p37UnRa/jRhBHHTWkTIwePktNwVnHaFtgY06FQucSmKmQHKSa0DY5GpPFP5nnX+qZSwyFD7idphOdiZftToozsPl3Q+stEgbFwSAbxJFuIfFtufy5DsCWRLKKoik5Z7n2NVdSUHs9n0WiUDPoGc4kcasEBVUd9X8UvqHZIParmKGsSahJauoxFXPWCqyuD8wTjFjPy4/uPby8DjiMHiwkpwIFkbkWeMtCbLaZToRGUpPeL4EelURGXJBOhvREdLKaBsLgyoT2qmK9of6jcrCm9KCZmHNFCt0ISehIwCd5SgkF0R/vxHWd8VKUVcZed1jmUU1jVySjQ+QRXhaO1ajdPvkZEzkRyYuSJUvSU5ixJi5NmBXkJ4hsKKqlavFpFvl3M5YzN72fp4u6ehCnZwUWa7jXTbaUya5U0co7NS3W5+t3bmFixaEOG+SuNMPmKCI8eNK3dkOM9tHGVipI5zluCssXre+7p39K5yD3g7AEhOnNnu9R6OWRT+pLUYU9rLY1OpdYUnP0uS/4hkuR1bTP1Ic8+r7dy+h8Ty8M3afCULhTXB7ez9DHjLNnoNkinNFlC2yfaHTM/EN9krNlYmhExJxYFBX9esI0lrYVCHhnv2fFBnHMnbJD/r9xmr2zqCmOqtK8IbTSSOnr/w1M2jx+Uxn7u9EbdzsOvf47G0/voz31lR7DO/E5Oo5zi815dEVIMdmW14JvXpmlUcrsVIkQZ3lJ0itR2ts+Y+Yso9bjMhipicWJTOHyUSVOhvK/uy1tR6Qy1To2m/n5Fxc7iNhGsZxnFLBrwfGfTaHLumAeegqvR6e86gaYyO3+cn1VeJUQMvVPLtNJHZGunYuDnPbUP0/Y5frLVkHv2RKieAZE9MeuDCGBmwU9PNIXEbCwwWdDxInwQ+Xb9WjNTUVab04Orj7OFxW82jqkbV+45+kg/4++5UP/1zx8+vv/h7XVlyi9dCymTjq6C6DFKlCJAuvXTbSzdME/Sv2P3lVWptUI8bf4yEaHnkqGWwld+4b7zXnM7/Z+imTzx+GE+452gpLlZetFiYxSUYJ8Hq1WxhHVRtzLM9cif2jtRMK8k5EZnhou7veWQ2dUrk5TcRdUiXJWWyl7cIpecFpa3pZWVTC33iNzKWZ8GGU+G57WG3a3RXkIFL2Wy5DCN5UE60jn5kBJpqKTOs4Y+SKfCITdYzHhTHj9dNrTIWSD38/k0u/z22zui2cUt5x18K1f65TD++i0rrqS0fctnguLs2//y3/+f/953Nvi/PHMAJRXOFpNwtJiIkHg4f2R/3zzVCThxKBNyMvfsFgYsNSRdUOc6fYeMeFX/Ulx035TRXNGx3fNleuYNGac+3VitlbdrO1J7MQ/qN//Vp+aq/qi5mQbqzM1kLf+NRWmoRnpPyT4K/lTgfzUvhNSwDHSxBm7rNbZU7kAFf8z2Lx57dk54dpo7tpTwGIzjyAzUVPXHcoIJjDkYczDmns2YcyZ+gS/Bl+DLZ+RLa+7kgThd7KM7QieMdSLglFnJKWMnLh8nzXzGXwxzLBpNYIbfpiWN1eKxaWsUTpw2J46vtNiGU6dtNeHnOWo/j12eP4vfx96VrfuBlmOY53YNOfZluIq26ypqOftzkNpwdZRHrxVXJgTa8Rq14yqxLaUlx6qRzajLrtahN3fTm9vlyrPoz67lhSINRdq5BeyAQl3t0vMr1t04abc07NoeD017y5q29Vz8oSjYtsEdo15tmQeo06up0zbS8tKiWVUdp3yeR1YNR1zXJ0WwAZPCplA3fwhqdKsa7Sc9tqI9N68ldObj1plt4v15VGVbT7avIS/DLc+uF1v3aKjDz6oOazAnJEUhKQpJUc938qwMjnYoJ9BKozrGk2jmBMAeXe1EWomYvE6mxfPwkauE+vR6+xk1C/ag7ayavWVYnK2n1lokwjZMTcfiwcQ87nNsJVH9POfZSl3Y/rm2Lnzx3MZkZWeFFbldK9ICwHsgOmt9ZEeot9YmAbrrSrprnah89NcR1QqZMsJY11spAamhPWiubZqrj1zYhvbasIjQYI9ag60L7WfRYuvd2Lom25lHnlubtey30GifR6PNMYoPTJ/V4zpibVaHFKDLrkOX1QTVTZNVQZ416bGV1qDF+mqxbmmwXR22soDQYKHBGoL6WfVXZwB6e9qrF3fsiu6a767QXLeruRbXWiCJB0k8SOJ5tiSe2tV+4EfwI/jx2fjRcbEkuBJcCa58Nq60Xyp7IN5W6+CO0OVqmwf4XVfyu1pJy8f5yhcv0QBVTe0g8cmGbbjP2eKWbf4OfLNtvllP2bENB23zUsJLe9ReWqtsfxZXrbUnW/fXLsMsz+20te/P8Nxu13Obg8S8mgxhrMJYhbH6/MZqVWSA/kB/9rVheTdKFxM/8vt5whbLfXQ7jqURWyLHh6fpU99+QfTDonwc6FlviPZW4bZ/m3PpDmGP63WVU8nDDJbV7YZvuZVORu4LdUfyY8wmWvpA7MJTw/JjTmQh1p0YSG3xtOvGepeuNCNlz+M9TeIjb94sj270gs2mA+HUWmSvaWvv//zjq7+/evf9q79+//aG2LLSkvC2qAXjPpDwSwbcKBk/ZIfxC/mxsppQaWWekqCZkAlCKtvgy7fjNMvEuqeTibiDJ5k/lff4F5UGPr5/8/78Np7c9y6pI1+TLFEXZQ/jQSJkE60v9SomUSUsK1qELJ3Uu8HzGdyU+Kh3I0mJbTlxX3aQsmTiSZ7wHM7iSjOPMREaKTGkmrFCribgPO7f9S+0JL0gdibj+tfaVd4VjekiiOeDXnnw3MfwliYqHY2sjkn1rv9X+bNCgC+CV8GNedeRUMauefluaD2fSJ58If2QZ0OsaaVy8vAQDxOamPGTdK7xtJKcFLduB7pbQkXk67VJS56wRlmdJEkug2g2S2LJ8cTIgdgu4mCUzIjBovmcU/suxKOMvbCPUbU3Nz/zVeHc+SQevqaJuRH2d3nCVKdC0U1i8OA7MnrLHSK9lKiP/X6XFifjJ3YrfuGNcLQYj1+OSEm+o4burn96LVbjIsjUjeLJqHTruqWtxygLHpKM2JJV3fOkH/fNO915A+d9onSbu6UZeb97LE3O3kWQsPZAtDtJH4O7lBdPMGVydz+XVNtnV6mlIdLrY+IwotPCCyCbUixJnZvcZcE4oQmQtqWlFW1/8vZN603TQR2c3/ctTjpx+7z9Jnk9eDavuNW/LSKi0zlf7n77FNyofemmb/FLL24bBLIUamXv2Qeqcu729dHGS8JnnHsP+ayrfjZP3T4DUVlM+AOxbzgYJ/SjHw2HtKFlIU1KSFyXzpqdDvbZufCqo4/ijtzF7VZz76T9iRCPV2K61SZnH4h2C5Y3O3uPaNuNiHQi7Zfsz1OxXqF+YdO9rGDZlyetfiAeQK2UtDcDcwNkNfJVkl5PB29ZI2S3pFAN7Z8grhdv+7zLnfdYhWjfTd2OhkyUz/0vWsDTlMg3odD4+rwrhTygc/6P2xUire1QStyroJn0BOvReFQfiCHFk3jc4DYxlem6Fq70b6lah6LTSik0RjSktU7G2bmXi22RtfvIfmnR7u0b4Oc2r1n3NzSXpIFMqN+0GzaPz1yoC6/Z7jS4BoHQ7PSiIbQvTM69xbflSELe2DUd0ebQvsTGNPSLJv5EevlZ8/Jc+vayUJtYwAzGvCvxxiEEd/tYjZYuvApbJ0WHEheLZNj/+ed3b/w+7J4ir+q99h73VqeGSgdZ2Sap2FptKbru/3T99sPPP7x9E755++rN9+9f//uqVNLmwrH9OxV9EWaqsh6D23gQLciETeaZxTdibcQgFOaZKWkNC9K3yY6JhuN08CUeXno2NTr9Xe5JWrT2/jh9rpUnS9C9P3y8fvXjh1evP757/2P44X+///n7N+H124/X/4f+++rD+x8/hJ/efaTHH8O/vnr97++/+661B6yAshZZVvtXpYmaEcHGQmOt9miC6G2ul2i77by3QoCiU3Mc2EomNIwTewzyOhaQ+smcbBVhTwiKkpaOMD6kyTK/n8WPF2Knmwv7JmK7e0yGxFDpRScbVnNKCou2INwTJR2H2iUq2VWrKeJzsrGW3VqUce+p0mvAHTlZqg9CB2Zznn+KaXT3R7w+ae2HG02Qu4HYka/vXviHpL8tXtZ5n/uH5dxvxnEvPPQl7z1xM5lwa/HhH4r/frlQUS132H1leBbPw0i/8/Efm23ZvcjWJuFMhjMZzmQ4k+FMhjN5z5zJ5o7X7FK27nzwLMOzDM8yPMvwLMOzfMie5ZKRCf8y/MvwL+++f9lk2uf1Mjt7sk1fsylq3T4zc1/bgP+stXn40uBLgy8NvjT40uBL2zNfmmODbXartW6IcLHBxQYXG1xscLHBxXbILjaXeQpvG7xt8LbtvrfNwb/P63jz6dR2fXBPH9McTETBxSH/81nyP+1rgXzQPc8HLS/r298k1hZYbXdYrbomYLl9Zzmije/Tyd31YsI09V08H9yD056H02xLAQY7LAb7NEsY3bgSuOUg6ZgKMYgklwofRbGlL/BqaxCRWkRqEalFpBaRWkRq9y1Sa9tPW+K0LbshwrQI0yJMizAtwrQI0x50mNZqiiJIiyAtgrR7EKS1ce8zh2hbu7RVQJ54/uk+HcfidjH4sJ8HmKe0BnBe77nzWl87/lYQIs0D2OpZ2Kq+DmCtA2Et1V0w1rMyll4FsNWes9WndPZlNE4fK/y0q9feFIPOO878IQ3DnK+/Jvruo3Omlkn62POdjzfRhJgqXWTf8R05WWVahvptOBKvfQ4KV1q0nxV2NYzAMwLPCDwj8IzAMwLPexZ4rux7zSFn1/6HUDNCzQg1I9SMUDNCzYccaq6anQgyI8iMIPPuB5krfPu84eWmzmwzsPyBDJiY1n8xy8g4VbcwV++r4DLE0qqQvrPZC3nP1rzjCovmr8C7Bu8avGvwrsG7Bu/annnXrJtgy60WzZshXG1wtcHVBlcbXG1wtR2yq81uncLhBocbHG57cNGFjXuf+caL1i5t0/l2TcKnxfeGZNntJMtalwIZs3ueMZtju72aDH083QNdPiTSDFfwe7d+2O4D7/R9eMThEYdHHB5xeMThEd8zj3jr9tjsHe+0TcJXDl85fOXwlcNXDl/5IfvK221d+M3hN4fffPf95q2c/Lw+9G7d26w/vUp9W3QdN3so4S9+ZvQB1xIxM47SxaTmQz6RLgbicBIWI5qWbMoOyqLLbJ4XHZhH2ZdLiwONn2f9j/Tft8LhUdT4pviVXVyh8nsQcVHlsXYtmYXCcZpOQwYeE4ti+1wykZeWZPLDoe42Edv7yfdU/Z2uzR6u6HYcszE2jh5uh1GQtyxdisWXwoxaGC7G1DfmODXvveDlv3XrAk/DdZxNSWLE72fSIi0Y9vT09I0uK/14ogF2QEkPaBwsJmNa4OCsNGGCz7J4brqUSSDFF7yvy/jUICKi/HVBXB1PssUszoo9gr8REPsvhPs7/i1hv89JYYmKnSVSPuDRYiJ1H+HVKlArvrl9+iaoDvcv2pOWt8bERsoWEY50f9BUpbVqfZqHQqbRznH2muQTD5Msei7cl8QbCkl0UtlmyqRkca+Z/m1dLjgT7SrJJ+ZzkM44QBjMn6ZxfXtU7oxzd8BDdFmvNXGqJJxqEOLnLJYidpyQXaYkLPvORXWSRpP4McgGJNoKv+hjLGBDFlnVDyziokzRPDHKy3gzkLf33Ait60Y6HbMbpoyHxXieTKn4Lem0THJV7/RErrkIN5zT0lHbTzLSMRehV/Zu5o0IMuLJynpi50gX1XjnfTIXPvwoeHiaPlVVFd35s0y0ovUE1m+IItnxd1L2fWrBNFtMQjnbdWmqBm8TFOpV1tdgLOqao7pI/ab+SLtoJ3ehmlGX0HIor7L7YocVXs5Quhq1h5QnM3xUHbPrBwNXd7Uwtr+pCdGr2hN7xfqQr+qPLC5CdtpxCGYczx0Kn9NnKBlNclCuhZ4r3UEvm9v3XJmpq8YZMzVD4fLVxfXSNHuB+y4KNP+pnmvRIGQNhyt/4otezhWJEvHThPZJYM/bpYt06Aam8Oq1uBZuY2LbWThPv8STqzDfrIj07pKBfByGzU2QffUwpX1hMni6smx/xdv+u+L3dsOUqCnKrkZnvEkGv9fcMiKKeyWGKtiDnoufXKL3x1mLz7Bh7dzml7LVFPWeC64KzjVJKpHea6BduUlUKljLl73fQjyQ0via3ZW8wb51u72lcCUNmcWldC9HUhoX9t5At8Oxn0hu2g6jT1trLJVqO3MidZowb+/csR7NNjA7TcbzVi+49oRfeHusOqvbS7i/8jU593HicRxFWaS9Zd3aTlKU89hrmWtBhLLoCn4LYdd4kK479sA7gXp02WzyhkIDuApGZ7/rNkJ9G5a0mfthKPzFYUi/PaSsmofhH32v4v9Jmi5rSFThrDtHFV4WZqxsGg+SUUKDkxkaDe2JHgWjZBw3Mp4xAdSkUg70V0JFh7dPobKlQ0MX5sDq+Vlp0yjHadW+cXYR/PLZm0UFB+qFM8n5WQlWkmNZnS7FGJvUQhmVFi+1HmgXDSq8YNnldKBFxdHdkqUcd74Sn/aNRRfKiMWuZlVbBDVJDxiV5XBezyFyHI9lNW5YkJM1H8b47Ef69UcqZye5s54z0EykeKVtuosm5VZ87WoV3V0rw1dujfhFQPrXNLpje0vMQKC0cJl9IZ4IdlT2l6ORm8Vknow5w4l31yw4ZyDHm0oHVZRIuNuSrzFZqrpWz9EsW3ox62gqk0rU4q8Io1DYivT4vvi8o51k8jWVFNd3xOfzLpVMkSuLeXLh14JYvJbsDi3GWEIb5Bf6km2vKfHxTJDiXrkNRI/hNdiO10BMNpwGcBo8l9PAQYAWn4GSCyu4DMwWtuoxgH0N+xr2NezrY7CvpcJ5LOa1Y/uCdf381rUiRBjXMK43ZVx/iOevhr+KM2X7FZo3Ow5TezumtjnnsLhhcT+Xxd1MhxbDuywsVrC/LQ0hcI/APRwLcCzAsQDHQotjoaRsH4t/oXmzhpvh+d0MZbKEtwHehk15G8xDp3A8wPHg63hw0A18EPBBPJcPwpskLe4IR114JuCZgGcCngl4JuCZ2LJnwqWYH4uTwns3h7/i+f0VTmKF6wKui825Lp4+pjlIjFqDXXRcSEDAvt7n+owY+yQUlLf8G1wVm3ZVWOgEjgo4Kp7PUeFFkFY3haWmj5OiRQTh4AKseFjxsOJhxa/dirfpqMdjw3ttdLDgd8GCtxIq7HfY79ux39/+JrVI2PGw433s+Aq9wJ6HPb8b9nwrYbba9ZUWYN/Dvod9D/se9v2u2/dVHfY47fzWDRD2/q7Z+zXChd0Pu39jdj+R6/fp5O56MeHLU76LSRWCuQ9zv2ruW8gEVj6s/Gez8r3o0WbcWyqudLCgoUEY+jD0YejD0Iehv25D36a0Ho1977X1wazfAbPeSqaw5mHNb8ma/zRjKwPmPMz5ZnNe0gnsedjzO2LPuwiy3aCXNfctSi9kMNAB4I6AOwLuCLgj9tsdobTuI/VHuLZuOCR2ziGhCRUeCXgkNnY7YTz/dJ+OY0G9+3dLIUkyuCI2ez+hSSBwQcAF8VwuiBZCtLgeSjVWu7fQ0hKyB2Cuw1yHuQ5zfd33F5ZU0qO5x7B5e4N5vgP3GZYJE2Y5zPJNmeXfRcn4E9kub8W2RWNHkgAs84plXqMRWOewzp/LOvcgRouFXquF4/uwy2GXwy6HXb57dnldJz0W29xjc4N9/vz2uYVAYaPDRt+0ja52KFjosNAdFrpTg4R9Dvt8u/a5lzFTsc5VHdjmsM1hm8M2h22+u7a51kWPzTJ3ygHY5btjl+fECascVvmmrHI9+3uVy647fa0UShjmmzXMPzlNV1jkB2eRy+lqWHPvSaoYEssbvs3NLzlx7fYGzF6YvTB7YfYejNmbK3uHY++aj/6XBWdEOUGz8CEZDsfxIylV/Yfo6ZaMQFJsRouJuFg8nD/yZNLYtNKq9w0PrahBj3CpMRfrV6Qsy+nc918En1jNfIzPZrHRx0D1kV44qk3jWZIOE95AnoJ58hCTGlpVnMfpnaO2KBUFerqCh+Tufh7cxsH9YnJ3EST9uH/h5KIXrJHPgnuWIsHt4q7v1MsK61zvo8qhwS/de0CzottZ6dmIVmJ/qhfiSmyXLEVYctW/JsR88N94LrOYBjHMrM093pOQCj7OFg1bwlDIhGk8GTLdaNWxMu38rHkmf+El+dw8kWp0V+rnMorci+D1fTwQ8pto/mss2hwG3BqPdnDfUDMjU2s8FJZvkA4Gi5lqZdYk7Os81Sj0x/HknGe0x0b4vzbLZdrG4pl1ddkC1aSgzDumh8bWiFnZHCKxyAgK7QrS6OzDPBmPA15aHt2INkJlVqu9JpdSwVlra2dsiqsNIohG7MKZxS9nEs6B7fTchaBn8WwFHUrPzb9ctfOAyerJZBG3KfnKXOEd67zei1EyYYlpX1jFrqIFJoLzho1ZFJLa93kTuf8YS79XNJgvhKyW/MnKi5CQJLKTUUN96YBImKaUfkebJAt46uDZPCBFI4gaqityktQ1LJwQRlNR1lB/En8VpDCfJfTb8ILk/bz4+oAdI6SOLObNIzA+dxsPIto+1I7HsyxcAy31xWy716LJqi4UIG7Ere6KHjY3MyWOb3Hre2gix+7YFxubnibqVDfkuN0NFhQqPaIEiBJsKkrwJppQd9NF9l0Sj4cZcvcQIqgYwxUKQaQAuXvPlbvXSoqW3L1KnZXQb+xtAYAXALwI0yBMgzANwjQtYZqqtn0s2YmtGzeyE5/f4VAjTvgd4HfYlN/hwzydEZsMFrOMOvZDnGXU/b1KVbSOAHmL23FKWCcfrgm4Jp7LNeFJkBYHhUOOrOCmaGoRzgo4K+CsgLMCzgo4K1qcFXYV/VhcFp4bOhwXz++4cBAq3BdwX2zKfXFNvLrX3gvbAOC82I7zwjb38F3Ad/Fcvgs/erS4LuxCZAXPRUODQEyCmQ8zH2Y+zPw1m/lWVfZYrHy/rQ9G/vMb+XYyhY0PG39TNj7NejafLQbzV5Ph/qcrtI4G1v92rP/WhYArAK6A53IFLEGcFr+Ah6xZwUng2zpSHZDqAB8IfCDwgcAH0uIDaVf1j8UhsoQCAO/I83tHPAgYrhK4StbnKjkx/Be5gT1JBQ1kAjxK2OPqq8VU0Ldn85Akee7puApOxcNTjZdUcphIZLNT/efpSUmaBde8Gg+xUAPLMzA6fTWfM1SEXLvfax/+Q25dZ79XPTh/nAWnlabSSXCmOVHiigXDNJZWf/wb2fxFBTU1L7QtpLfCgeLVTG4ihU8gDF8L2Vl0nxesWAEv43+WSLOrzJxioS8DpyWlulhUULZSQxXZV21hnVicC83IiL3g5b/lgGKysbeq1InTkhbjoN095kYHWtTR1hoNh+fawJVUTTp2qSpT+TBUE6G/KwQuEZ6+3ic3Q0W5i4DU+WSSzBMy/8STq9pHhA7i6FWvV91jc9u/zqQmMnPBolWK6OwHkN02Bu8SJWIdr9TPdq4/sVj7H1M5eebXZAcqE+Ha/yTwnfjj/MTlOakP4JdWIpU1KyiE5TGJmVewoSxRFM1qKcE6hdhK6h2TAHtX8ke9d4a5n4t455IZ0ufqrMwdZz5uOy8fViPh9GxqoZVPLQqgIDYHmen1u3IvpNgzCkeV+LNeilhszDsr0dhiygRjVKm9cg3OZpOVRakc5d/z5b+Oa+KIbaACADIoSOUi+HWRzQPS3uXuN9X6TlkVKJuMK5uJL4J30vyS7gtdKBguYoEUKE014WwXZpLs5UnNClOqGbekm0hIqJFKHqSjvAAP/ObnyZdJ+ji5qTSivf5RMBgnpEwJpWo+iybZlNSDyXz8JPvSr8ZI3IMnUZx3/1w9tNhhUhtQ7yu9+j69Iw3zKSAV8J40zTFRiSzJhDv4wh0c0F5OU/UQfSHrsjo1cZQlNK2s0wzj28XdHbsoy2UqNX58//HtZQFrSCIihxbVFjMtJvugGHHzNlZwivWYxs10cUu2zbdyYr6lifk2xz3+tuaFmj7d6BWrBCDkvAgJe1kB7X8vcBSj8S/88rNCmnXWLjZNJRReWaac/WsZd4Q9QnrRLnydUT1bjOzHVEwjT72M6nDMgSdokg7jG55Nmu1oTF0aPon5FlGfugZepbWQ6/+ahdMnEsCTvoSEDaczmuVQUIcgDhdwpy/G6uj0Z016wTn12mriaXnfC7S35o+/lLiOBnmmGO/sPyanwb84v3d21v+VJFTuVecx3NJg+kTDD9E8zOEzc47yBSWWfLaSW7HFjahG6PIKlsOlIuI2JOYkmuAVD4hHWScnYniMSP7MU6eVNhgvhlLYnU1pamh/7mtjRe7GWtEn5cDRCIOlUg9445lE0s64k93geZbhwy/JhMWno4VTQwKd/kXhMyfzMzKcFlPGxI7H09FizO05Wsgl0gXLE2GUxL9NU1qkhN1IDyR1xdbknAdJEk5z9UG6D65Gp4ulSPi0Rae0O1iJTe3EU5JFtMMKWGzH5DAh2OSQ2UadwnsuYPV1iaD1i6Euoug5xNE6RZI7IqDUICKKxyjjbTci5hiMSfEYFvH7SQMCfq4BESPR4HIlx+HHWV0Sri4N1yYR1yYV1yMZ1yMd1yAhPaXkZiRlxdPWZjr4BEeJSXj+pqRTz5+IMGhUYv44sef6p9esBN/GRVj0L3K6mYAWWcxzXaEfZhsSUrScxlr5WzsS2rUISqk57L+JOZFH9J9ZcSj+lEGe6ng+xdQ1CYWexbEUACoOJW/CEJ5JsiAU8HzuqKE+i+9W2lNdUGSesF2QUgfiKX1gQitJ1leg+6vurBgnD0RZZCP9+V//tdKarKEbzfrBh1iyl6iTBbxFVEcUBPfz+TS7/PbbHPJ2GH/lP+5m0QNzz8u7BfF4Jt+/lE19e3KymR3GZ2fptqHYKX10+rvwAJmL3euHoQpJ/n52GZwF/0J0NisX0dcs1F70gn8L/lX6j8/OaPOyf/b0I1MM/U9TkcCTVwkBpXUvll0t50VBJMwhJJSm0mymuvnS0dZo/66NEpZbedfe67/nluetRWVbcedbfsdbVsKao3PSwXPSwrrpodn59dcoi9/mFyhEWXGbQlUSrUPl3V9BlE+LQwoV700RVDz1lD/ddWp/vjY6s6tMvbL6urLaupq6upqauoJ62qKWLissnaR/GfyeP/7DJWKs9+E4w3ez+CH9GlsieKK65dI3nmN2Wua3u2XTaHJ+UtIGafbYK08K7Y3Vl39TyLu/CHe1UnA5/i9yoow47Fxl7oT0qbzWlciNPikGbsRym0O5S4dXV4gBe0dm+d/dbDoIqx+rOoq17k5lhYj4oMKW6tPah2zEez0DdZdmUsHsSVwTFc+S0ZO8s4dTcFnSRupX8Y498yICb9zDpekpWszvK5ffykifbFUm9ZZlmU5RyiNL6sFFkWkjOeXEngrBKXEkJ0iox+M0Gp7yGFKhCiwm1El1vx6/opnnrHkRiaYqRiN55HAePCwk82fBaJY+iGmgBYxuo0xkwZHVRSszjo3Ks3QxGb6cz5JpP9DazCiZxS/pGy9JXJBc+wvJpduMSUxEaDiHxhCrL4KbkPvHqS/iGMaAL1gLqWqRwTwPdcdEgoy8R41Y3xwF91XNAseiqNcyzedLMuV3CYn2x0n++dLQipV8cVLeJi558WfUYjrS8ZSH6AsLaH2tlT51wt9tm9P4qySouZonEbzjcBkvuejtozm1MpgzERdw3ccP/eC13qzEFXJqsPrutEfBjlllbUUwLBrI77PWoGpY+5dkRs3FZBIPWKbPEjZ1+Rq2c9lFskJpINS1lDj0IfmHvpeL86Iis/+acjJOECMCHKdEU6NkTP3s2ef8E4ew5PyE4ha3UHGkMKZzpuRLx/Kb6UqfjCdJNH6Zjl6q7TiI5mKz/ErShyOR8mZIMX8yepmVr+9SF+7J72S8fdMUJqwH6vnOqLaDemxHUlStMteXN6A8Ze/CWsh2kKIkBIwbCXPlmJeI79jkDVusD02WXug/tU79bUz14lBMEc/8mUFGLFDOe2f6IjST5hVlcy0hBtiZYlKgPsMVEh2F8v5Eo7ruutnruFR9rhwskjGq+tkL7lL6EFe+OY1mJAaTKZc+J703IfWZ2hC8V29CX8JX/jLt2DqboFhti3SqCP8yJTTLNdvS25abY52WDxu3NF66koE8d8XznrWB/k/RLIs5dekDcQTZQ5Zu9HVha3aHflkMpu04V4XqTloPcllPS1w4o8tX1tiywWZsIBm9uDzpcBhNCmTn4bqLk055k47izWMVvSSlJJ2RlL4yNZL86XlDmq/KD2pMZHflDDUqN/ZQG3XpylSlvFLILJmjloSfYgmvjN/rBVnrKSyGdHbFd9facoz+c0E6TtZSVJCPzvGT5NC7PKm1pm9dLQsPn5y8hly8xslb71HFE0eSoRxxPz9foFqwlFcCQl/NWhYUhrWTEYmLIybNZs83a7CAFKnaLKDK4YEWa8ZltpjmyoIm6BdvU8tXkH++XN6eI2JsPWah2dvK1Rs9jVCxjax6U/sRA7v92jtZaevcHZMSliQsSViSsCQ3YEnqffhPHLGJy4enXnDlibo1XC+BMAXJKmSndsaRa3U2Jb9OWxGy0YpUBsSxI0bF0IbOeXEReXAjKfXmQkTib2l6Hj2oAcbtwRm3HW3TekaH2ggErQuW1hQ+zHcqkUb9p4oByLn/IhJn+6A6z5n1GLbnz7aapsJojrJU1izU5xABrV3ClMtHjiOWHXUboVSnXr5nCfTZDY32RLK6Xvzx1Yd/D9+9CRktoul07OzcgS3RNJm//OtnA96gt/JxQsP80EbVQTgq9tBT4W2lw6WxuqdiGUeFOEiidwF9m5AiAgaLyVY9QOgNINTrN3lHNCqQadkXZy41Po+jH0rw11ZYSh392ssNUjh26sKyxIH6FJhjAj2OtLUeiyvOvf3CPz77+XHkNqX9MvKstblPrez5adsIm3c2z91wyR2xef9rTnlfdXds2SEdaD8NKewXngdu3N65hu3RXUKdTX87mc+epiln7o5Ehs3kpUYVIFthzpBtGl2B7So+Rc0Oh+COc4TFC6XYF87ADWU+LO3D65pyoOjBKhwqHsa+EPZmz87NP3onFW7S1ctAJSZfCbyARUSb7DyWOYM36ls3/ZJBmE5Gyewhz47S/gY2IciYvZ8LwAV+IfK4hUYg7OuSKacWo+8+cK/2btb1vsahalO5IKfjaCDSkkJ5yLMvXwtjI+L9rM6J9gm4cJZz7DQex3jzzumUs1fFJxvS4dMsS/h8bI7wSMbmLBiKc/5DYTvzeaNoYuLPBO/eVNoStTmDiy1G4UG8CG4Xc5kLFo2zNKDNn+zz6ueSKpqlWiCB9EH7G/UmkFay9IXpMfJvkwlnmEXD4I4bnU5rp0jThRyRkSzGqiw9lRlxxogy2eng/JFJJ66NjjPr+3f9QPhvgpvZLY02/npDgxvcR2kWPKSTLzEf8RVYGyQigu8UamZtfFHGp6XlKVyhB9dOKVdOsIp9rLRpiMrOTEQhIj6I5K3X6TDu//zjq7+/evf9q79+/9aivJ0aZBKc/W6n1z/OBL+O2C/a58NGT+nCktR5yucNBsyoQ14jcZzaaF16li9UCkD0xHyqvS6Wxrh6JnIvmc+zOR8YFtPLKVmnjWf4RUYn47ZOBB2JqWVy1N6/JyH7Gd+0b1r8Vt7/k2J+xetJ7Qi69hD/+P6jPIuu0GplBaIE2uG3u6QfZM/Pfi93/I+z3L1oDrSArDm1tKUY8i9avJ79bpsl0fQaFyWvacmEzI+Bhw/JcDiOH4nqNI7FYhLmCZLzRwZDm6c57I0OHFZsaRHPo5rl2W/PGFxus7XFwBxphrZQUSXTsAz4YoNhJbK2mg1uV1bV5q4juCqj2xUCdVmqjQaql/VpU42uzD98dcvGXJDKBPgEIDsNdbvwaE0+hBUDlO75Veqflx1VAuKTpNVEUY3E0UgGS2YVdCS4yiHvdaCuyH1mNeSV+nlEV/c6A3XKRHGDjGl6VPI4C1gDBdILF/JF8KOK2UTDoSvGIE8J1aIjRRs6pnJT32ZDVrvyDtwIKBLbGYO7CeudjJ+SSpND2eqBttX7wXsZtFQzbmnE2X3dhgYQVQg2A9rMsr6lodcqsicUZy4lD3fep5lSpuWf8QNx0Ne45IK1tie0/+SBo+oyOiM4VJBSFk9UdM3UnBkFkHb6J+Lhv1jayzgkJM0iAS58xm2OGZA8lhMnEgBIt7aRdnHu846WZnHL/hqF/PKSj32Rep1+m2QZMf63/+1f/+efbbucRdaI8HO++xUTwt779v2vLMMq9Z0xkhpTyF/6xFzCenFvkzVX0JWqWnsR/EveK5OmmK0EtTf7nwpBGg1DgTgYsQql9yya+3Q2TCYR2bNhpcxFR2CCnsMr18KT8ocLgqWjXr/cafFNnBj3PDXeKKl9TzDKb/0kviXwifM6xnfFYBTGU4HvJCLpNlGmskJkWNg8eWY2yRk16jiRPohlaUuaHFST9R9pE8v2hZtNOxKGKWdF3D6xih4txnPbETqOt1uEB1OY/I8SG3/+r//z//0f0imRUd/juvNBtSfjryL0yofjJD6Vzo9QRhBnrKhsjSwaWdbP58DmWXFgM1+d/5icLX/y8by39JFTeVbzl6bzn+VDcJ+9/LUvguv4peTaMhHy+t8pHpKT8Kd6ZceByUtZUwCIWZhJZ3lZV7fogXQBlbMccqSy+Ld4sBDHUr8mkRWTi4zwXzMfvrUeC9TcmQPPObSEC2gHh6kdLBs7WiF+ZKZf7brWkD8WDlL3YVhtv4qohOrJufrZu3TDvQt3T6+W1B0Km3oVNOJr8e1toBGLKiuCEbc1XvVd1QzT/YQYrqzycgkCR4swXKKNfQUYFj+fE1849zqu1VEEeF7A8wKeV/wEOu/a0HmlsAQ4L8B59xWct0bBwOa1tbYP2LxrE0brFEhuWxbQvIDmXbt89JSRG5GTtkMrQOYFMu+eIvNqigcwbwBg3o0D8+byFbi8S0W1DxaX108MAZYXsLzHAsubi8oNoPJOoyzbX6DdxiDlsoHDFYKbOw2z64hk7jDKriR8QCMBGgnQSIBGqicH7AwAiBlm8wYq1cgY+ZnadsgMb7gMV1DfHynDAyWj8YxSrwvWiZQDm8M6KbBJilm3oILK7B1nakgVC7Q9eWZHoEC9jnvZED0b9atvVle19hLPs5z1c/BwnjZRslU0z9J87zaYJxRWKKxQWKGwAssTWJ7A8jSJA1iewPLcCyxPX1MeUJ7r9k108094+iha/RQOcq4heYooxBFBeTY4N1TPTJMeQJ4A8gSQZ7vnbW+APDcSWV07jKcjpAkUz/pmDhRPoHgaowOKJ1A8geIJFE9/FE/HXmuLfO05iGeD6dMakutkd9r0ImB4NmJ4NjkPfKOSjuQ99/SuCOHZQE9A8ASCJxA8gdFV3eKA4AkETyB4lr8FBE8geALB06gPBE9oB0DwBIKnA8HzQzx/NfxVpnitAuTpSOLdAJCn2eMV8TxzBE6jSRUFPjgQT/tCL5chcLRYnmXa229IT3Msz4ns2cCE5yed8is8cjRk+kWeVyL+rJci1hunfJZ8GC6mTEJGldqrziFLAJQCoBQApV0ASk3RAJzSteGUlnYAwJUCrnRf4UpdhAzUUltr+4Baum7RtE7x5DbjAV4K8NK1S0tPiblJqWk7rAMMU2CY7imGaYXwAWUaAMp041CmVWkLRNOlovwHi2jaSSgB2BTApscCbFoVnMA3rcRwfUK4K4ZVV4gA7zTaqS2etxegpyWmAJQUoKQAJQUoKYsQ8IWS0gv9J+A2HR9uUxOuom2HPO+tA/7J61jaziD+WELQ3hi+e4H7s1k4n5Zko0alZ9uoPt4ISCvD/1wsg/9TINqUcIa98/t2BG54ZdgaJTM0ME47TrGPnfTN2kymvUQttuY3Hjx4cYNw2iqGsWOv3WEoY5ihMENhhsIMBaIxLGMgGgPRGIjG+4po3NG/AWDjY/CEHD2+cbtTJe9gzRUAtGOgHQPtuD1xfm/QjreQZ7F27OPmBAdAINe3fUAgAwLZGB0gkAGBDAhkQCD7QyA3b7m2MNqeIyG3G0mtYb5OhqpNWQIgciMgsofTYcVIp3uWV8RFbqcuwCMDHhnwyABArO57gEcGPDLgkcvfAjwy4JEBj2zUBzwytAPAIwMe2QGP/LFYxXUhJRtN7hlc8pIurwMBUG4lheWyEYClfABYyg7aeE5Y5dyjuVbHE/CIgUcMPGIHuwOaeG3QxC6BCpRioBTvK0qxB00DsNjW2j4AFm9QYK1TaLltbGAXA7t47TLUU45uSZbaTugAxhgwxnsKY+zmASAaB0A03jiicYMMBrjxUjH6gwU3XlZUAecYOMfHgnPcIE4BeVyJy3YMy24B/bgpqgsI5E1AILv4BTBUgKECDBVgqCxCAGjIqgVgPgENOefDJdCCmgPg/sDIImPSpEFXmqT/yDeHM/SMoEH++UWNutMB4QdppBcbgpDjwOpSGXy7jZac4900JhMshwFUZCg2jNac7hawoJ7HWVGr5LNhOXc0AAHrfISwzn5CEwjPttWClQ0rG1Y2rOxNWtkAe4bhD7BngD0D7Hl/3DfAfYYL57ggoDs5jfRhS3sdAEOXVhjA0ACGbnYP7gkw9HazUYARDYxoYEQDI9rY5IARDYxoYEQDI3p3MaI7WVGt4cNORq1NbwJcdCNcdDdfhW8EtSlFumSr/jYYLzL6nuWObPvKrAgx3Yk4gTYNtGmgTQNPsrqDAm0aaNNAmy5/C2jTQJsG2rRRH2jT0A6ANg20aSfa9NPH9LUOoL+uOg26Y01fi76sEWZaAgz1c3CM+GE6fxJ13vJvyyJLtzR7gFjSjQu9XFLDoSNJtxDJ/mJHW2gByNFAjgZy9CEiR1uYHbjRa8SNtglToEYDNXp/UaNbKBqY0bbW9gMzekPCap0Cy20nAzEaiNFrl5+eMnQrctR2yAd40cCL3lu8aDsHAC06AFr0FtCiHfIXWNFLRdgPGCt6GTEFpGggRR8PUrRDlAInuhJR7RRQ7R7kXCEEuwuY0N5R151GgbbxAtCpgE4FdCqgU9UTGXYIg8UdCfQG0NXYJPkh5HbQkg6AJX55Cf5QJR4wJY2nuXpd0GeknNgc+kyBFlOswkUd7ERmJnWAqO2aGLQjALVeB+XsSK4dVLRvVtHWdhm6tS236QjAWtulzSagWlsmftfBWaH8QvmF8gvlF9CsgGYFNCugWQHNas3a2Cdo1uXcAgBm3bSfo5uvw9Pf0erzcJA7YFn9HSU5KKulBiBZS6sLSFZAsjZ59fYIknWjgd9l3YLeEVegrtb3f6CuAnXVGB1QV4G6CtRVoK7WUFe9N1lbOG3vcVa9zaLWuF8nG9WmGQFltQVl1d/x4Bv6dGQbuqd7ZehUb3oDcCqAUwGcCmi06pYI4FQApwI4tfwtAKcCOBXAqUZ9AKdCOwBwKoBTvYBT3/4mvVEAUD0SAFXngi+XhgAgVfdY9gZItUITAFQFoCoAVQ8dULXC9ABW3RCwalW4AmAVAKuHAbDaQNkAWrW1tn9AqxsQXusUYG77GoCrAFxduzz1lKlblau2IzwAXgXw6kEAr9Y5AQCsAQBYtwzAapHHAGJdKmJ/JECsXcUWAFkByHqcgKwW0Qpg1krEdqmALQBa9x6gtcobwKoCVhWwqoBVVU+U2FFEFnuEcQcBW9vzHwDcujHg1i4JSYcF4OqpygHI9TiAXJulEABdoSxDWYayDGUZwK4AdgWwK4BdAezaepTCYqTsH7BrdzcCAF635Rfp5hvx9I+0+kgc5A+g1+6OFSvga6UmgF9Lqw3gVwC/NnkD9xT4dWOBZQDAAgAWALAAgAUALABgAQALANgdBYD1Mpda44adbFibhgQg2A5AsH4Oiv0AhPWiPwDDAhgWwLCAfqtulQCGBTAsgGHL3wIwLIBhAQxr1AcwLLQDAMMCGNYFDEuG5ffp5O56MWG5/V08H9zvFB6ss4qt59dVSxkgsaYSWgOJbVz85TIXgA3rHssuY8NaSAGQsICEBSTsAULCWngdSLDrQ4K1iVIAwAIAdm8BYFsIGrivttb2Avd1Q6JqneLKbTUD7hVwr2uXnp4SdBtS1HaeByivQHndV5RXOwMA3DUAuOvmwV0d0heYrksF2w8X03UZIQUoV0C5Hg2Uq0OQAsG1ElrtElldU7QTaK7Pj+ZqYw/gUgGXCrhUwKWqZzTsDvqKOya4G9itfvkJgGxdJ2Rr1/SgvUdq7aCyfbN27Q2orbuM2toufwDWCl0YujB0YejCwGgFRiswWoHRCoxW15EGi3myFxity3kJAM26YbdHN9eHp/uj1QXiIHYgsnr7TfRhJrd7APirwF8F/mq7j29/8Fe3HxYGFiuwWIHFCixWYLECixVYrMBi3R0sVm9DqTUI2MlotSlGgGBthmD1d0TsLPKqN7UBcBWAqwBcBaRadT8E4CoAVwG4Wv4WAFcBuArAVaM+AFehHQBwFYCrfoCrnyrpDt0RVx3pxMsjrnrf8dcNXNWRQyK7r+LIh46w+smR3NItFQEQq+6x7A/EqqSF58RY9eHI85NO6RoeKR8ymyNPUxF/1ksRH45TPmY/DBdTJiOjSu1V51AnMGOBGQvM2BUwY6WMAGjspkBj1eYA1Figxh4IamydogEba2ttD2Fj1yes1imw3MY/cGOBG7t2+ekpQ7ciR22HjAAcC+DYwwCOzTkAyLEBkGO3jRxbyF9Axy6VNnAs0LGeYgrYscCOPVLs2EKUAjy2EibuFCXuHrldIa4MoNiNAMUqXgA6FtCxgI4FdCyLEPBFx9IL/SdAUR0fFJUXZKStYkcMK68DcLsKW1QKXnujG+8FbNFW0YicGUyNGtC24Yi8kZxWxi26WAa4qADbacJe9kgc3BHw5ZWhdZQ40eA9nVGbm22lb1Yxm4DQvD8IzVbhBIhmWKGwQmGFwgoFRjMMY2A0A6MZGM3OM1EWo2QPMZq9nR0AaT4qtwhQmv09LHaYZlkDOM2Vk33AaQZOszv/fl9xmtedgQFMZmAyA5MZmMzAZAYmMzCZgcm8q5jMTWZRa9yvk41q04wAytwFlLnR8bBi6NM93etFZW6iN8AyA5YZsMwAXqxuiYBlBiwzYJnL3wIsM2CZActs1AcsM7QDwDIDltkBy/y3eP7pnuhSWOWrwDE7bjVaHo7ZXcXscu3Sz27gzG39OjhgZsd6L5d1cOiAzG3Usa+IzCUieE4k5txPuVbnEZCLgVwM5OISkwOxeG2IxWXhCaRiIBXvK1Kxk5KBUGxrbR8QitcunNYpoNz2L5CJgUy8dnnpKTM3KjdtR2qASAxE4j1FJK5SPpCIAyARbxyJuCZvgUC8VIT8YBGIu4klIA8DefhYkIdrohOIw5UIqFcAdNWg5AoB1F3AHfaPku4w8HCZFQD1BKgnQD0B6qmeeLAzgCa2AJ43aquG+MiP+7Zjf3jjfrSlD/hjfXjgfDSen+p1AW+RcmFz4C0F2Eox+xZoVJkx5ExDqQKi+ifs7AgQqteRNBueqZcm9s36lLJdRjVtzTw6eFjTJiGzCTjTthnfbTxTKLdQbqHcQrkFjilwTIFjChxT4JjuLY5pV7Mf+KWb8mN082V4+jNafRoO8j563FIPR4jqoc3sB04pcEqBU9rurdsbnNKtxG2Xdvd5B0wBV1rf7gFXCrhSY3SAKwVcKeBKAVdagyv132VtcbI9xyv1MIdaA3mdbFKbTgSc0kacUh8Hg28s05Ee6J7mFfFJPegLuKTAJQUuKZDHqlsfcEmBSwpc0vK3gEsKXFLgkhr1gUsK7QC4pMAldeCSsuPuE30y32F3CpvU+7q7bmik3vfvHAgYacMiL5dOcOiApC0Esq94pDU6ACYpMEmBSXp4mKQ1Rgcu6dpwSetCFNikwCbdV2zSRmoGPqmttX3AJ92IkFqnoHLbwsAoBUbp2uWmp+zcuPy0HZkBTilwSvcUp9RG/cAqDYBVunGsUqvcBV7pUpHzg8Ur7S6egFkKzNJjwSy1ilDgllYipN4B0u5Byz1HK/WOou4wWGmdB4DpBEwnYDoB06memLAzyCWu6N5OgJb65BgAuHSNwKXdknv2HbzUWx37ZhXNbJchS9tykw4esbRNwmwCtbRl0ncbtBRKLpRcKLlQcgFcCuBSAJcCuBTApcE+A5cuY/4DvHST/oxuPg1Pv0arb8NB5kcPYOrpENGntaqlAWRaWlUAmQLItMlztzdAphsM5C7r+vOOoAK9tL7fA70U6KXG6IBeCvRSoJcCvbSGXuq9ydpCZnsOXuppCrXG9TrZpDatCACmjQCmvk6GXQUx9aQzAJkCyBRApoAqq26DADIFkCmATMvfApApgEwBZGrUB5AptAMAmQLItAXItHZcFTCmhwZj2gjGAxBT9e/QQUwVFQDCFBCmgDA9XAhTRZ4AMF07gKkWoIAvBXzpvsOXWmh5w+Clpim6PIKps7ZZincpDYEpwa3yaIzE9PLHQf0UG1txGVZTeSAeRKYWn4JwNCGOoAhHTTSRwRVWDPRhKGKEogUq4WjkRi3YjfQBp/MixUGdobmVqUGt9bVrU3xPgPdNCpjQud2ZJNtQH9KzoE4c0ljSx0zAgH2Nx+lU5Ks5WsiY5J9krOs+rsGUpuqo4I3UwW8crYyYB2eRypmj7tNQNLIhb73C2TFTzjhHG8JFJyES2ewujihqVUvQkQvONvdIsOqggHnXhVb7k7GhFBzNq1uZrjUxebN/4kVwzbMotF2D2kj+mZOlFU03/akVnhHRjWWG42OiMuAe+ZRf0bRTjIrBs5qmEeXkcbLp05A2kmQQvPrpXSA8dbzhOFqJcmzLdFQfz18Mtf3MxQVKlRZOc4mfJwVBE1quKZzc61+SUReteKu6uMbZsysISvJYtEEp0wE+vTvg02tUMNepZDZJB0BPA3p6zTqvp967Yd3XduQRwNMAnt5z4OmC9gE7HQB2emuw04bMBej0UllOBw867SuaADkNyOljg5w2xCcApyuZLJ6JLICb3mO4aU3/wOEDDh9w+IDDV08g2zm0qXIexk5BTbszwQA0vQGgaZ/0y0OBmW5RwgAyfegg03bZAohpKLZQbKHYQrH1VWyN824AmAbAdPksCACmATDdmNoCgOndNvkBL705H0Y3P4anL6PVn+EgcYBL+zhBKtDSqiyApUsrCmBpAEs3+er2Dlh67QFbwEoDVhqw0oCVBqw0YKUBKw1Y6Z2DlW49mgRQaZu1uWVQ6WbXwq5DSjfSGAClASgNQGlARjoADQAoDUBpAEqrbwFQGoDSAJQ26gNQGtoBAKUBKO0AlP6Uzr6MxunjKkjSuo2a2bxpaGgnSLXu0bXyfTSARNeSljgWINUlBTIqmJ8UW81QfAzVapK/YJP0LJMu4pmUyMw1iwcpgGlbV4mq2WIW29znN2GeARKGGr+pgquj2LCeL5JX7NMuzjtjVufGplrElOfl971Vsazr1NU5daE7OvVG4aa9SW5fgaf1OIA4DcRpIE4fHuK05m9ATa8NajoXmcCYBsb0vmJM24gY4NKWeQe4dNEGwKUr3pZdBZf24+5mJwVQpWt8DFTp5WQ2UKW3oUuuU59sEguAkwac9JrVW08Vd1Nqru1kI3CkgSO9pzjSBtEDQDoAgPTGAaRNKQvk6KXSmQ4WOdpbGAEyGpDRxwIZbQrMDWBFt4X92aDvWdClnciBbWkjBwsZ6B//P3jwQEemwCZQA71nfbfxA/MZA3AggAMBHAjgQIsQAHAggAMruXwADgRwYGMQA8CB2wQOrGTQATFwE4iBDWnIpooNqMDnhgpsTvFXnSvMNIADGmsIcECAAzalV+wNOGCbO3B7qIBLHAkDPmB9Vwc+IPABjdEBHxD4gMAHBD5gDR9wie3WFhHbJFIgC508nO46sx48sLuON07tdPqTSz1uhR10WvCtiIPNtpQX9p4XxODS2G62M7oAfwP4my1CBfA3gL8B/A3gbwB/A/ibyJoE+BvA3wD+BvA3gL85BcmWwd/eRBMS2+ki+y6Jx8NsJQw4ezanvHzd7SZQ8UFLpMBZpdLp66qh2w1CTgf1K62qEGADbhxvHMNQjU+3IrJpC7CdIs6pQrpJFiaTZJ5EY1nz6rycPCbcznLSsvA25o7n8WJxNHdVQDbnii8XJ74yZmFd8G2W8PHHVM6i+TXZgd5m0d7aLojfU4y3ChU8J9RbM/+dn3SKq3vE5mXYPc8nEH/WSxHXjVM+jjIMF1MmHaNK7VXnUBVA6wBaB9C6LqB1FekA7Lq1YddVtwJA2AHCbl8h7BpoecNIdgBE6iicnlVArVNIuc164CIBF2ntMtNTbm5YdtrObwAeCfBIewqPVKd9oCQFQEnaOEqSReYCLGmp8P/BgiV1FU3ATAJm0rFgJlnE5wagkyQQkiMXWwdm86TrbBoZidRCCaSZYc896bE3Vn//TSHU/iJc2kqv1WlFJiLFXCea0qfyWvLI6UkxFiPE6xnhXT3qukKM2Dtg6zwX5kgfdx0X055nIwzsfc/9s4MK1U485+hCVX4AyBBAhgAyBJAhixDwBRnSC/0nIPocH6IPda1lWzzvrQMKyOtw0c6gv9hD0U0gMOU0yn3AgNkstEt79lGjvrNthBdvQJyVoWAulsGCKXBNTDnSKdGvIcGvcRrtL5dMHeutjl+ihIdGSCkLERuKrad19M06DaVdBrdtS3c8eEjbZtG0CWTb9h12h/FsYXHC4oTFCYsTsLYwggFrC1hbwNruMaxtd8cG0G2PxAVy9CC3Xt4U1Ue7AwCQt4C8BeRte+b83kDebi2zYlnnn3dKA/Bv6/s+8G+Bf2uMDvi3wL8F/i3wb2v4t96brC1otknUWyLnVqDay8agcCtarZdR1BrX62Sb2nSiFgBb9wHNRiBbYyZ8QpedhrrRUGa3kOaaQpvuiS7jhjXbViXMKklsXjTWSC6NhLFkrkJHEuwBIhkQybZoJyCSAZEMiGRAJAMiGRDJ4pAkIJIBkQyIZEAkAyLZKUi2DJH8gdMCr4n3Z1nyNf5Bbl/7AZRs7fqa4JKtbR8qaHILDSyXfXDo0MldyVI2tK+IytZB7QKuchOjAl0Z6MpAVwa6slVGAGN5bRjL9s0BSMtAWt5XpOVWigbesq21fcBb3piwWqfAcnsKgLoM1OW1y09PGboVOWo7ZATsZWAv7yn2sosDgMAcAIF54wjMTvkLHOalcgwOFod5OTEFNGagMR8LGrNTlAKTuRJT7hRSXleYd8/xmZeLJu4FbLOdcQClBSgtQGkBSssiBADerFoAblUjePNye+YxYjo3BcCB7OwPa+SbBdWoGAHfufTPge/cPSfxaFGeO9lb36zf9NplxOclszQPHgjaR5JtAg566T17h1GiYeDCwIWBCwMXWNGwuYEVDaxoYEU70rj2Byt6WYcJEKOPyrVy9LjRHbw0uqcNLgVgSANDGhjS7ecA9gZD+lkyQZZ2La6YggGY6bqyAJhpwEwbowPMNGCmATMNmOkazPSqe68tUrfn6NMdTKvWkGInO9emRwGDuhGDuovzYleRqDvQG/CogUcNPGogTla3ROBRA48aeNTlbwGPGnjUwKM26gOPGtoB8KiBR+3Ao76mquuEo74WXdkGHLWt5yuiUXf8VtUrdiDw1M0ksVyOw9GiUzdRzr6CU9vG9JzY1Lm3c60uKGA5A8sZWM42XgeU89qgnK2iFEjOQHLeVyTnNoIGkLOttX0Act6UqFqnuHJb2MBxBo7z2qWnpwTdhhS1nf8BjDNgnPcUxtnBAEBxDoDivHEUZ5f0BYjzUoH5gwVxXkpIAcMZGM7HguHsEqSAcK6EYbtEYdcUGV0hmLvTAM5+ododxm+2Mg3QrYBuBXQroFvVsx92BsOlIVLojXmrwU3ys8vtqCfeiCeeWQv+YCceQCeNh796XdBrpJTYHHpNgTZTLIIFX1bmMjkzY6qosp1TiXYEVNbrWJ0NG7aLIvfN2nW6vUSGbcyQOnhgWA+ptFVc2KbV2G1YWOjN0JuhN0NvBiosUGGBCgtUWKDC2rNC9gcVdkmPAkBhN+wi6eYm8XSVtLpLHMR+9Jiw/j4W1dEGVwIQYYEIC0TYdn/g3iDCPkNgee14sH4RXcDB1tUEwMECDtYYHeBgAQcLOFjAwfrDwfptvbbw3J6jwfobVa1hxE4Grk2JAhhsIxhsB6eFbyTVkffonu0VsWD9qQ1QsICCBRQswN6q+yGgYAEFCyjY8rcABQsoWEDBGvUBBQvtAFCwgIJ1QMG+1oHxV5Nhp5sEfVKzPxYksg1w2NaxbAop1uPDBwob24F8lsuJOFoMWW+a2ldA2dYBAl0W6LJAlz08dNlWxgfU7NqgZtuFLHBngTu7r7iznagbILS21vYBhHYrQmydgsxt6AORFoi0a5ernrJ16/LVdhAJ8LSAp91TeFofbgBWbQCs2o1j1XrJZQDXLpVGcLDAtauLL6DYAsX2WFBsvUQsIG0r4eSlo8mbCO6uGqHeacTbJULOOwx/285twPQCphcwvYDpZRECvpheeqH/BACt4wPQaoK/9N5Lz3vrAOfyOq23M3hMvtF6b7hnmUVqkqgrddR/DjaH5fSMwEzLJEg1qlsHhNKk8XNsOE0uXOrVchV3BKTakZeZ4wk15kAsh7FU5GI2jNac+BYwpt46sbeXtji/2azxuZeo3P45pwcP0d1V+G4Vr7uLwrLD4N2w+mH1w+qH1b9Rqx9I3nBEAMkbSN5A8t5HzxFgveE9OlaM7yX9VarXvi4LoH8D/Rvo3z4+yj1B/96pHJy144IvkfcCkPC60gGQcICEG6MDSDhAwgESDpBwf5DwJfZhW7RwzxHDlzTRWkOcnWxnm64F+PBG+PBlnSO+Ud6mtPKSIfzbYLzgzwqHxRZAx5ckWCCQA4EcCOTAGK3ur0AgBwI5EMjL3wICORDIgUBu1AcCObQDIJADgdxAIBc+KWe+gzNR30h+uOQo4Grp9vzlDo4oLt5/Rf/5bAmZOVrJL98WxdhnkVkOeTd3QT1macO61y+/NH8r9458/nxRafkVr4Nogzvw+bORxX96enotFovxoLSLUcBNiTRLvUhRvpGwgLxLOLVXLorh07xmeZwFNz/FsweSEFTjTTxJ4iFjzJIcIun4Sq/5LBDGc5yxP/1WxTOqQN5lp+4/YgOjlrpt5i6nRaFAu1FllPSCdx12xJOelL95iO6SgUx6LfnJNcXcxsRIM5nSznlxYe6bDUVV+SYMrURfdskoySWdMFFp+HX/TeG3LZhDAcP7rr2gq7ogpU1L+Oty0ayXsuhSkdAeBTelO/FuajDDw3hKG5PEZ06LTZP3cC31SnWK1C1aCrfPUPsLzx0giH+L88hrkC0kSUuUZeGtKRFrv8kjSbJs+iTCm3Il5ekHFRbi3NhSU+c9n7SljfsxlQ/TkIVOwPNV7jwUCVPaXe/6QH4chH7YNNG/xfMKeTEWXpJZF6Y02aEuV3G9G4TaIVOucbK6JXBd+V9F0JpKxPkfRH2DIqhmmSgRoe63hzuWupnAPe/2Ef6yLEbo+y8Xy8OLcg9JyjBnxsOl26nuR/aGPvs5l5lvc3xHqwZN+6mU0rTlVf0BtLFOZ+lXtmgf0llsl5alHNGZRlHX5mKVHdhqfEhFVCr8o+8uoyzLU4ejJx/XuQMKzNi781ip7t4fZ04EMbkrcsbDRCIU6dSLM9lVOxEaHXY3LdxP8kDD2e8Gp1MVmmpXrRubvD0vMgTyTJU+R5Z7Nxb4aGn1xif2SxVy/lV7/A2HeG4u9I0DwU0JQexGbo5xIrzeUaVJiy4lvT3nWqWi7fdGJMje9ALpLbup8E11+7bkYpDuU4WqtsuGdm7vWeOxq7dcGdQaQPRL7ckzM8Se3pS0Lmpy5RiujuDcRb5rkDQH0/yfdCG8GmV9XNgJPG/bZb9ammXeo9px8aYjqk5rcxmbUo7fME49DDyrjVkyzf5enNiVNknDwd3CoDJNMmXbcQs3JhXp793wfjRcDGSKYn7msABAy5sfGScS+ZaW21i/HF5Ij6b4iGxUusGKZqLp9GXJMOMThqygCGcvybJknunn794IT1w0eZLt5o3csF1zYzcCqYLc9EyFvmxnXZ44kkSWM/ecJt/2DB6TAgbHYPU8g8FDLLUYzyvGSJnI+u4j8J3MDFH/ykaVPgki5V1WdntNu6plL5JSq9ttAqpPrRj1slxfA5oTuRd+M695UGvW6lYucp6ouJmU/Z6VsUcaNB+eVknCZfl1ESyqEk8HDk7MvIjZLJEy7ja+j8YjVtce71P23svSQ5J8Qtwlc6M0H+QuHcwdB+cce7uRoYd3b4QAvzEOEstPszf8qmB3/cyUklaIhrII1JeasMu+aLfizC9n9+lS0i/QVLQ90Y9v8KL5zoWwU2xeSG4sp/Q6MjXtDupyv2t6hZTrJy8a/gWv5b1lH+aL2yxoKnmiMmqzOAe/msXj+GukjoDogE004PC6hNq9FrMUaATf4AMHU09e6AeMf1AONaWjOW/Puqlxlqq0ZIYE50/exRMRCBoKEF6BI/EgypHScDIY05YchLlTcXF7bjunRSPt80t9jq50flJabavuA0a0QFx0GYYeepsPIo3GovmnpRA9FwTXf6t+sd9dysrpZfPwrs1zDiZvOR25pDdWAgQmfusnCUSeE4T24oqIquA1VqZ03FxS9VlW0hkvxBFbVsse+FSJ0bg4UJ5xOmAyfxJYy/nhgZf8BVL2BMY7v2F8CAHjMXnSRKhvqtAO4ArAhD56wUcKZjH7jBMit37wTl47d6FM5q/xOJ0KocjymN3KCnZCJiOUBLApGfnkKe8QKUnUWTLUAViGQokltvFvPB6SruZkOAAY8pwLPZ0XrJqmi1lJNc3Kk3xjukRvNOYGCXkudlLOkQvEAYFhXNoQ2PEe5ekN+ckBtuTl1qLjIMYEXpiXDr5QcADRU6a/qzuckJCMJsPikYIOuE8npALwpuPa30xYCTUi3ho4uD1LWNQIFZfnhoFmzgVZkAJhzpTELZEB6FtBBUMmnEdOJjRBNEjH7yvnyUwlaVdmVQJP0CTcCzSXrLAd+GKSuUSML9a6hEhhmE2aSHjgl+aciOaVOqe4RG2F6jpLnsO7eM5dM6F8yp0UXqFFxusZF/PApg1JLOOsBy3hhbz5Ms6pQrwyCdtYEDu1vtPMrpxAFaFFlHifPrKicSGMqxtTDN3wLVSCQ7JpPBBGwHj8ZE7bU4UvdbxoupgJSHaGR5HQQPQ0k+PILOpIl4T/fDPWWk4t5b+s4+bZ+v6ivGe580HJDMEXtVmUKEbyupzKFBKtjCvXZpYtydy7az52XMTK0TkWY/LPejeq0sxgs/Q2JrFd8SGb+qDuRl0frF99Z9bzWSLLfdEldazACGg4KGh4dMRFAefs/q1u+6J393w6bly9eLhfeV5u3fvG4uKcvuO0YsWK8yfHqvqhUsDqZo1JKVduCzBfh6v8Nwda0iv2ajKByRkqUI7U7p1JkhMSiOPDItHrLtWYYZwyaLQmkmqF7JJ6gUxS4sy9HIFGfUhuwfesGPCeMZilGeujpoiTiuRJZW31+ZKwsqZ9+kr+TKW0V+JaCu6zpoxeFCtrwd1TFj2roXrJ1Hknhf8kNN4GVD55iq2MwiF0Z9XbXq5Z51khbL6IIqaurdVpH63XR9UtuTysCq8Dp/Gf3S5OaGk6nX0ZjdPH1RTvb55bB/cJsuYC4BdvR1TgD97Z7dRRhyXpsn8amagtkrrJ4dUqaD3EYE8jKSgOyjUZDdt2WQ0GiIKtGAgaxEj8rMEalHPSRAZfBw1HkszfSFz8oCqX6W15Sq3scx36ZNTqvyt+73IliZqq6rHPNbuGjYUTO1dro7KYu0klqo2WVTD5KjgTRc6KjVRcOBbqQ/z5leYmkXxMJZrOSeP5uZ4t24s38eoVYDXMK1Gozf9uA68qZsvlXXchZLVtinIm67VLs1V/vZhEsyfHwUeJDup8KWlMevv96NECv2XDLBM/a7hkVV6/0r/Ui3hqbjLYQEt56TrhaWqUwtHsyOXsNR/75LonDsNJEVT3raJmPv2snOCGFAmUwsYqJJmIpEMuZk24GAINNmFnlUgflE7xUTqmr2oY1NliXM3ENxlDu41zRL4qup2FUa7aGafYpMRnWpBMqrx25cN4zrCWhhRswj7jhLMWTvOgW2Plrozfbad/xPlLjZoqPGQ3Ji/dyPNgGl+338x4ddtHsIZprH2Jn9xcYhBcU/6/gRcrrJyC3oS3hp1s/Wj8GD1lGpE5GVmPVFyosysP8UOa/MNygsbEBaW9VDbaGHcqGPXcDQRWmZDGwZbarXP1o2Jm0lrn4TiOsnmYTlyHJM9brvS+tJ5nM0+qNTSQzpI7PqpDFmHC8Hx8QCkPTMhnyaSljdzx1Z+yATzn2goy+/HbVDg1uaFe483Z0rtHrQhD9qYy2Tfu+7RHZ7+XFZE/+r9r/eGP4Px3hiqrtNb7o3fWdFH6j+8/vr0s7ne8F1c4s+P05qe31+Gn99f//t337z/dNLRQuI4FiG+QT4q40zHmRBB5KK2hDREN0EjAt3FMyxDJlI+ZmO7bp2qYs97GQoSv6gvT7wDUWhCrOXpfKNVCh2mMuJc93aVY/CoaRu+kkdOrhsnH2dPHNAdoeF1NFmkxVKy1YbgYhou8rL2fXypMZedPYh3f8m+HYbFYyaDdgmminmO0aKzz8VwWTgvhepo21iHB1IGpA1MHpg5MHZg6MHVg6nRWNVpsnCYLpxJTWtLSqbQCi+e4LZ4KOXS1fOzUBAvIGZHff0uoMjRYRLCIYBHBIoJFBIsIFhEsog1bRCSyv08nd9eLCSMVfBfPB/f+hpClMuyfo7N/LFTgYfa4aecorR3LdOy5kWMZEWwb2DawbWDbwLaBbQPbBrbNum2b6kmbeP7pPh3HH8pn9NpO3Ji1YM54n7yJZwdy5sZcf4+zNxZyOcozOOY87OZZnOqJbPcpHHMsMFpgtMBogdECowVGC4wWGC3ddYxOERm+zppx1vIL37wNl1pNGC/HFoupkUC7/eKimmO0YWpzsd8hmNpwYMrAlIEpA1MGpgxMGZgyMGU2m1um1Y8aIL+nHaPqwYo5VitGEYC/DVOmmGO2YJya/j7aL2owsF5gvcB6gfUC6wXWC6wXWC9rzx6rGjCMkX3NF9Jkydf4B3kNmLcVY6sMU8Ynm8w+c4cE62wbYbuV00BRx2jq2KZj5/LOmmjZ0wqyNQFTCKYQTCGYQjCFYArBFIIptCb9o91AKl0gJW8G2vgFUrjqabWrnnAtk/VaprIZ9JpvPvS37mXxmj2/QZt5l90Fzfa8nquqBe8wc0tT62vYWrRty32LDZp3VeteyZngpGcf/bykm6/ufig3rrT5MznJlV0+1+XrJq+HGt+iwnup71YDWPa1ZvK2a+Gebow1LnVjc0suGf+zr1cHZ4msvwn3iNPu8/KPlGWDp0fEQRDL2ZJMNleVvy3zZCqIZvGy6lixrUwbSF616pgtaYNd1c2yZRvcvpPnIpAaCRXydvgcx6WIS91a6CG71ii31i2z1MWFFyfLHCSuX+bne82hVTmwGF4useb0+K5+41/H2/5aZJiPBmxn7bWxdStLf6ChDX+Nye746q9Xm5WgXfvIj/KMeerYlmmGpr0ZTduc6v3Qt80eH7fW3bB2HTY0s5Xd08Bt8sNTD28kFGjj+6SN4yrAJfPs91xPt1/Xt5Te7nFl3bKX/W1Jr++UULbiHXcHoODjNh0IDcuNN2sQHo23vax6b86eChOfa2IOQagcLSD9cYkQG2j8cpKjFTl9ScT5/ZETvkjrhyceZAbKsvJB1oabcRn543etQ2mG4WHcjIfROuf74Wq0dv24fY4+q7n89iibezYv5EauFnFQDRyQe5wOcETI7R2h1fc9MaCErr5cgoAbabwrJvtOJAxU5fGSkOQHoN0fI/bpUZn9dXzSpSRAC07nMsime2Pt+4F6HpAwOBb4sKMUBBriayUxYOWA7tBgeycCmnCx9lIAVCTAm2hyF8/SRfZdEo+HmbcEqNSDg2+NDj773MK1txnXXmW298OpV+n0cbvzmleww2ZXaWjPXXhtNALn3f467z7M01m8NG6WtTa2cK+jAPap8z0T0DDx2N83dDjANud7ckrA1vUjPy7gsZpdzg3YmtvBAwRNUsf3JIEXMUEp2F+l4HixNNcBdrnn3j4r3uVSLr920MclwTKfOxLoD9S0GkjkfvoFK7hTCqFoJeSpb/YBhArIU0CeAvLU2pGnqgZJy0gWi2TY//nnd28+bwS7ClYzwKsAXgXwKti2AK8CeBXAqwBeBfAqgFdtUk1fAf4Kyjrwr4B/Bfwr4F8dsEJv+C2XUgQc9aET7LBO0LxmUA82dXjdPu17cnzd3vkjP8DutaKdsKGsDR6UKuFLSdAq9lmrAKgmQDVXwcUDqCZANZcQFgDV3DuhAVDNrQgTgGoGANUEqCZANQGqCVDN55c/m3NurgGWE65N4HIClxO4nKtSDVyYe5zpCFxO4HIClxO4nMDlBC4ncDmBywlcTuByApcTuJxeEgC4nLvsI1wN2RPeQUB7AtpzOV8goD3h/wO0J7SA1aE9N3dicg3goFARgA4KdFCggwIdFHoF0EGBDqoFI9BBgQ66vvBEntv9ajJczVxpbQmmixcIY/s0bg+f0XNJYdJsCrqxbQH2BNWxbRhHDvjYcZW7YEG2Nb2DMJG+AtAXQbIz8cE02ifTqIJ2/jHKvmQrQZ3vLr75N4A6Pyao83UApR6zjq0/eDsPv/45Gk/voz/35ywexD7DguLdcAtadCuUKTTl1TVlGwjtjmrDdiTYo9J4bavVJXW+Dhu8C5prAyRwR2KABrpFDdQgbaaurP8zE8pr1j8bdVFDCa2+GqWz4JxnP/gajRdxL0hMnbU/n0XJmDaVUC/rea/ea7G4o4BaCa6uLH3VUvfjqw//Hr57E/JeZG/FUJx9tsRzZyPlfeVqzZKm0xbTn/NqkTbX3A6PTWzVV9Vt+1yuTP/2ifrnbsRigkQJEWtp7H0ae1+xd//DUzaPH2rp3jaZaq5CPJulM7kM7yZSg3UN7kHarQINUNBRLieChyTL+AETII89yAb38XAxtrkQegDxPnzlE+CcW0xAAXY3sLuB3Q1tFdoqtFVoq5vVVgE6fzQ6LLDmgTUPrHlgzQNrHlowtGBowdCCt3pJAjTgHdCAO95WAP13Hfpv+70UO6v9+twBcWS6b/tqdtJ8W28a2TsoAv+bQ6DnQs+Fngs995n03O3c8wO9d8f03g4X7ED/Xbf+23zF0l7owW3XFx2xPty8ukvrxY2XaO25fuxzGRb0ZOjJ0JOhJ29PT9741XXQip9fK+54ixyU4bXfTmW7LHA/LqeyX813zHdT2dayi8bbevnj/im6vrc5Qr+Ffgv9Fvrtc+m3uHv1KDRcXMCKC1i7KCy4gBUXsHZXc3EBK/Rc6LnQc3dBz93EzcHQa58fCsz3Rl/os2uABGu4o3lXocEar0c+LoiwhtXroLc23LK9C+fSrDdnL0keUFShqEJRhaK6VUV1k3fdQ2F9doW10+XzUFpXV1prE74fimut28etvLatYgcFttbUnjtd2ykFeiz0WOix0GOfRY+tdd1Ti1X1oMPurg5bXiJosBvWYNV075f+qjoN7dW9gkvork4Vby81VxeNQG+F3gq9FXrrVvVWfTOat8KqK0BT3T1NtbI2UFE3pKLqed4P3VT39riVUseaddBGdQu7lwVQ8H0nZFonYUAThSYKTRSa6FY10TfRhJSMdJF9l8TjYeatkFbqQS/dPb3UvkRQTzeknlamez+01Eqnj1tZbV7BDjprpaE996C20Qj0Vuit0Fuht2732tt5Oouv48FiliVf4x/kR/zvv7XVhg67gxfhNiwUNNlN3Yhrm/Q9uRrX1vUjvyPXYzU76LbW5nbw6jC74Oh2fa4XMUH9hfoL9Rfq71bV32ua46W1X1tlKL+7p/w2rBN03w3pvrY53w/V19bz49Z8Pdayg+Jra2339F67zOik9noRErReaL3QeqH1blXrzW9xeTUZruYAbm0J+vDu6cO+iwbleEPKcesC7Iem3DqM41abu65yBx26tendU6g9hE4n7bo78UHVhqoNVRuq9oZV7ZOTwZiYI4+8yy1kxmSQXUpdKRzIWxMvLRSoXmV9Ccit7leU9Vh3D8NkkszD0KWid27aqjvnJHHZvNVem/rTkppxwV+uT0lZE0qxoXod/OI7wM+9k/L2qopRL9Rvlff54KlE/rtcgRd6WYNsGg+SUTJQSl12WbWxaNfsAF4si9esJXNJFNG12QFEsvE8eYjzX4J/BtVX/J9hPK6aNyUjxVgEJl0hx96ORvFgflnrE7UST7LFLA7vo0y0/g9q9PzxnnYXXaZYBcFDVx4fchkJm7QPHHaBXGVpFpzJxTqza+LayDIX1GpJWa0psQyVHqoJvDovD1us5BseMP3CR/P55/+lee9P0sfzXvAvec2eUBOKnbqudqqCF25KqegFQrnIq9mMwRKv9dXaRtNpPBme8x9GUbWP8tOTKhQ4z6Y/BDj/BBPtBROJppp5yFxOsNCyLPQhnr8a/kqUQLaRf2anUQkMtRcMZS5ZM19ZFhfstSx7kb0wyaIBk/tSnOaoD6bbC6ZzrF4z/zUvOVhxeVZ8+pjmjkFl/nVgREttsOGesKFl7dqY0L3cYMH1sODb36TTbTVWrLQCltxDlqysYRfWtC8/WHRpFrXcb77sJcKiMhhyPxjSsnQtfOhebLDfmthvI5d4gwH3gAGtlxI3c2D7VeBgQZ+gwgbuFwXL7WSQoeEexWqwwfd2UrCYB4tt8mY0sNouslrbrU8Vdut0txpYrgPLrfsSF7DbLrOb/ZoKB7N5XAIDVvNgtfXhzoO5dpG5HHDbFa7yAawHO3mw06bAc8Fcu8hczfCgFR7rAL4LVvNJBtsC3h/YbifTwzyOoFXzxLoeDgULerDg5jGHwIC7yIAeMCoV/usKXAT282C/5wQ/AGPu5HGejge1qyd9VoFTAMtaWfbk5EXDv+DVgpZvlvwjnmVBU8GTF7TbjuOv0WQezFMN7jDL/hIks5nxYjBO4gnR1slJrvkoyquyJz97NU6ijCjeedZdNXKSi3G5/kzTTe39R8FSzlP05qkyo8I/WzrTqYYlJ7lUseU6BL+PNOSWeI7LEq/zq2m3KT3npoHB/Vpo2NT9GvCVN5WDyAXPSNavC92ISoj/KNbqF1V+qfLFRWAh7s8XJ+o0rxf/VNsUNX2ZxfJ5Uf9NPCAhl06a6nYael+36H8G29jmJcM6N/mTZhSShm5dk8j9pSLDCzOdvnnheOk4acz/CuSgOuzR4FAGIqrv0jjsh1bbhnF3GMMw95pdGk3jUay2QWUxdezgRuU4tbRL4/M9S9c21HnRTrizi7muwVoPwuzWQH0OZrWv6VM4Fxghsp0aCMvBjLTx+MTuDrftmE/nBY5Vg7u/0qsO3WZM7dRofU6NtK4vlQ7H1Eo4k82Eo4McpzXne4dH6TiD0H05Hw90pCVPxU6p7I0Z7a0WCClGj1xdOlkPZ2C11NRdGlp7enTb8EbUQsgIq7RBHuQAK9mOuzg4V66t/9pFhzc4nU+3S2NyJm62DebxkAZT8Zjv0pjacgDbhjbU9cPRwY3NGh3YKX+UV9S81d3GrVBXVTPhw6EO1BY62qVReiUntQ2S0cZ3ezHXMszWKN5OhVo6Z7q0hpNyL000GYZ7wMHrn4IXwY/vP769DBYCXPomvAmms3iU/CZwpm/CYTyKFuP5TZCljMLOsO6cqZCOx8kwNhoRdyVEkyeV0xJwTksWUJuDOIhUk/FQtJ9k3PZtMhzGk+D2yWgkXczkDQGDYDpe3CWTrJ+/1T25XHWm2/IlLmzLKpMNQp1soEmjX7vo4LNfYDcakwIUJqNy/gs9vfrFo3aShdF0GiYKTPyzkfRSQ7NORipoWkLlJ3L//9l72+7GcWNd9Hv/Csb9wdKOh0n2vet8cK7OjqdfJn33zPRc250++/TqRdMSZTMtU7okZY8ye/77QQEgCZIACIqkRIo1K3HbEomXqkIB9eBBgW8Kix/nc8yzbOj/gFzq7yCDeZmrszx74wbwMktDvbPu18QKksTEtJLzefJH2n4rJDqJzvIsniJXh7VtlrSd2CIrVewXVV6pWz8UP22pVyxTLOvUA/+9Vp9Yc2e82aRHtESxQ7lNnlLHxO2VDvqXSxzIuplrT93u5jszK3SOdF+sUJSCcturJBHF3lMHwlElWGRyUra4rszUXZ9pxEJkqWhfXqzynSeJVCXbP53IVJYtL5GovLH1Baro9EwtDypOSdO0wizu8lRItbDV0rl0i4nPFFIu9qKxuEtimRmIrqSAQutzipBvx5TFL9kT6ULqsuxWXNjyltYWsaLDM6UoQJySZumlyHZBqsT4ufRUN3LkSYpUgnxJvm4oSd7pmVoeZVmypuWWJfkdifICRdwW6GKhkss2wxcs+TbVXroUujQrdRKWM2K9okAkUH9JKCW8vQPBlHODMOFI2ldXQLIuzqQdJ4IqtUMuLI6tK0V1Vf6+ZUElWR2KYnLTz/cUUtK1maS7goB4/aJ4EkC7JJXPki9aEkd6Dp/J4SX7s1b306bPsl6Qziali70swsGl3hYw2Q46XTwfzfpebFhdGZQ6Niv3lcikUHkuRpKDNOVoSYaOdBE2SY/q8PhJ3tbakZSiyzOlMCC6krVLFKQc4SzJUQYzdiBG6bFEJkV5Q+sKUdHdmUoORISyNuVwFRP0sAy7VEF4XSAylWfLOFhj0qPaWI6RmGaG4gQkqKo3hQYk0CGpI/m1eBwz7ZHBYQrh1N4lGYFhvVvvrul1h6Vb7/TkleIZla+S86D6VwsHZNJu/du3Fzd8iLRHNU2OpeQAR0FCcMGl7s5afn7ivGDo7BQeu1eTKrF4kV1B5LN5UaDFY5J58czdKJ6YnW+7SIoonIXMzNxb1ewzgxKruly4dMy4x9SUavU3Qb7Zq9N2hJg7idG+DHMwXJUo5VfiDE2iMn59+4JVQZ1VMq68gQjFLRe3DAWtFrb2jpmeirriyG7n0i2ioPWkrLxGBKWdSFuGflYKWXsRxNCcho5737nAOUxaU+LF3P9ozskyLQekVi7X5OncB7dsk5HW25dtGYutkq8mlzdabEGqCXBrKlPllfajl2iK/VaJspyMF2XIZViEkqtEqUzEOjRfqmBOdxAMSzG9yqhYn3dscPGajg/ZvsyliHWVyPVZF4cmcR0FuX2BV4PYlSCiedK9oanCmBhsoJfIkwoyAYbvY+f5L+5q8+j+xfZgGyKiLfjFC5/8CLDgt17gk8UEz6r22nq/Do0wYLuYI7GA+SoR+Qa4ezmdYjmfTyuweM4aJzmWKxFPfqNianu/EvUVwwitLTI7zHO7RWMqpfczVw+Dq4vaKcDTXSiHb4oomPHlq7FKuX8601zK4W1LcVGZ9d+C5nIAblGBJvfEH0WPyjwynamzxKftt1pVEL1duga5ApLvgbJN8gd1pnctp7rvNiDbN7Cb3EV/JP1XJRvqUPtqBviQlF/c1rDbuA29B8agy0d0OKOQ0dN7bh2ybRi7wf3bx7GFqixG3ZmAmkg/KMXz7SC7ydXPfVC9JOHRAXWfMf/7rfz8bpW9z2XDx4nalFmSuoveyocX+q3b8m6Zve9Nt0fRsT6bUmd6Vpy/GIaukz08e78LVo+qZ1nupQNoWThC0m8dp7uKds0rPY+iVWnCps7UKZ6N6bcWi/ua9n4XSh5Fp7qkTp2pVnbUp+cAqnSfyW5yneFxINXKXDHdYavqgxz91r10g9ducI3eUTRfmSaqM8WrD1b1W+/V+8x2W5e5HcUi6uWQ6m7z0/S415GspeLyr2sqC+smucyr6gaw793Is+hVSB7Nf0WvAfPC7yJ/4Vn+02blPXkBaSGRG5kXl0n56WVhNinjg+K6sNwNS1BR0qpJWXFZgclDPFlUpkCDC4+yh/mo+nm98L67d+ffyPI7rcJy49idP1qu9f/eWPehvwCF3sMWC/nGCrcBXOlmW589MopIH0IiiJiXRyK1+NGz7lOpQQKyp91mZ7lzCOUi+i8VJlwISKpIaoXjk3Bx34IMUF7YnUQ0d9bEsx9syw9Y+TxvWbL6jKZskDv/jFKRwQV+XugF89JBvatgx9yLkz3spA9xm3x2Q+pc4Pd/uOEX/YE9sa1fhaxi8sKywXD+S7h+JjaVCAgsRRQOkysZZqQjMfNh/joZPrZ1nhVE1BJ4RIzxo0vt7d6z3PuVB78u1qSglR94FkXHInp6FPx9RD6nFi2U46ZCFW4w5KNZICxMCxKkpKDIcUjXswRuyjsa2TvqGxq5c08uavya1JVe/0iro7U1ugeyXK5jckcfe2vprzzi56J56G+IP9S/+vbdzZvrD7/cfryWXAkGPlNIAhdtN8QZTO30+2kp/x9T9dp6XK8WdPStqaE8+YvFynuBsUkG4AuxHDfI1C8mAGSGQGr2IHEYcdn0k4lt29PzaZbH77Xwzvfe3N2SAX7uZNWcJ8efiTmtVjtrE/rPgNHFj+TzxZpU8eS5gVAIKYB4mid3B83arKPIvyevpaEGvBg8RBfW/TZmhdDyrScy3wilrPxvHnntgcw9dITsyJDYEkk8us/E7Fdg2ztrTRx2SPMWCm/yDHdCFybTc7twBDn7svKMLx+pP6VvJDkbMzWXa6xeX7ibzcqf0/nF8ReXSiu/yp77sBAvk4LZSvvmDX0k9xIdBU9uQGbyUPZi7gE+wn5if2WlbFbunE6ODpvxZAWlz9i/JL+9oQ8LC6xHNwi8la45SULFyCk8bDtv2AelxtG7RJ05meU8fYnCg/Qy2ugN/CoUtP7mBQ4RoE9i47DqPt7iSiz/dmTfwt//4H8K5709egWu8+yu/IWby7kvW2+yC3P/kT6cT4+7S9/ls4j97jmVOF02Kk36Ujk8hAsZS28Vbu7l38/yJl+29Vn+z4tSKdSuZ+lvsqt8uR3Mcn/lHyya6az4Qf7xgoXNCn/nHxaMZyb8XngoZwOz/J/5R0tmMCt9UlwoE33P6E9xkVxY3xeVmXmsLFJgU5MQVBhauDzWyK6hNk8H+7UUl+S9a15w+7ZXPyI1TXAgu+tWpCCQMfGeuBAPYpK0lWQtauD17z2ihpA1RulTSC2SK7uTcNG5IYV/9txv1+nqtxi0ShdNqRfhq1T7wYsnwk3LLIFKkv1QlezkmgUJinQn5z8B4zh4KK5jLbI89uli9Y5/cvdXYUmaLU2Jw9mttzz5MV0dsGADthPWZMHAorD/OC9wpYvaU8sq3+bX1u3Htx8nj3G8iS7/9KcHUsv23p6vn/7EBPfdwnv+09M6WP+J9ItEpH/6v/793//H9NJyFwtYw23WYUxjxzlZGkGL12SlEoruTkiYnKEdwfqF9c1dvbi7CFzajnWRRwNCAWy1zxYYEQsVuPp0HrZMO2aOknyV3rqd3oFuF10sCWyXtCpYylkLfxGcZwlsXG7DbFjCChSWelHsr1aWR6KO7SbVHu3Id8mUm3uvWCFbDLrxeQShJwlYFhCRQhH0cvs1aw+IOd9vcTzNxD8uTOYmbjjMxNjkGk0qV0X8QWE5L7/9t+wICs5AwIrqJcEOvWhDbMurWpVUZMkuJx9P5zZlySs/iiUull3hDusoJp2v8rKJE1qtiZl6C2e7IUqJKyqKt5uVB/7wQvXY/Y6I7utXSX3Ty4p88GyVDABQGNM/JgyRsr5UaeOr4HGk4ZwIcKXamiW/XDAZs5XDhUQos/JHex7eYKbNPkoMvGy/mT1VpuBhD77qgekbNhWNu75x1y06M+wvhlo5zghqck6DjSTxi0bjKc+tH8CokjUYx1Y/xpZMN8caYa9aYcey0SZ9wmTYVZyp78NAqzr2j0PrkEOrQhv9H0xy7hMbRoXvcADhABrJAGqBVcbXfbInmi0A5UyPIawEdS3HYdeTJaFOScebzmgX6VY1W8y9cVcrwIVJy1hC6DLTBdgU5+p3zi+s+ZrCy0E8uw23Xg7Uk703ydfxC73gbr36oq7jq6D/jGXmOIBHVg9Lw3GYGZuA9ousE1vdwLx52rYtyiChi7OL5vdzLQmAqhwSybl9TmuZpW+8kkgO9q0kNRpx7pLeFO8eyu2R8K6KNZydnQFdL8e2YaeNOPCe0WJs8qw6c01514P2nWH5k6mwj2Kzkh3YMllNpqX3ILOLpLi0yA1sf5LuUFhfWvJqvd5ICk4LT4tJuiZ5OP/J1KbK4fVMZdpjPJIKg/EXZAWwjr1gvnNc4KoVUrObUiwL6s4XwI4CXhoPli/1RtXXwoTjrOlMEQlUMrHJsDnB5pJIvgEnPDCZaqducPOyOlI2HPWM0s3W7BHnE/HV8r1A8aGfb97dXrTnfMjY+cULl+vwyXID60ykpZ1Jhlp+IrqDjs/olaRrPitfMj7h+smPyXRyYd0xpd+dR3xY5vfB4LIFN7mvaBt5C2uy5JtzwIYEGhWtZAIT/JTUtMwL/tEL+YUP5Gu72LOSkpyYzH9VIibz5nr17FEDALE5rOFsMi+NR9a/C1q8KieUqVPKe5DSmKzhUhTupFxkwZtInIUw9C/S3gqDi3V9xsSr2uhlU5vzIak/Xu0u87aknt7kHksyDMWZT+plyo9zX6fZ2S+/87h+0Q/2v69fCpZwKde3dAKWP+lyAjH9V/HMI70cifzMS1Y3kbczmZtM6E0ndXlKOkfepbKEL6TPJINJGBfywrjeZxKKWvaqffXj56v/upFXNWU31KZ60jshVhIbxrUaSe1jJtjMhbY/aYMUjdaK7UKyOMl99DdQrj9n3HCFTToqo6w1jgXZSHmEgpI+ZL9fqBzd/mucQwwDk6Az9dhfzHtSjDM5zShRRY5nKOUc1eEepSQiflJDKPuF35TOaDQLGfWoIQVJYa8Sb0n1WRULyqXA1KEUX3JHldx5sVge1iqJtyuXYuepLrbaF+bm8KyoHM9eISCpfjlfkd5UKTMZcbyxSOtSVxAX4/tw/UTD+wnrM1OAREeFYweNDx2UKnhtfYo8Oj6FnlhczrAofXK/kfXVNvT48Q5id5JCQnrgDJR974F5woqSLHGXa7i+PiFd0SvA7PK6kthv2fWTddNEbTCZSGaFvy80L4XeUkIzk78BJ5XilD/n8gS0cLbhTjx3cqd6+469cEcCA35ojPzqxXOLDor0fJatmNGzGiScueQ/VoXugS2LOWaUFnqhsEx2tE1bjbtwY1fziGA8M1837TDhfAxWu/QgyQac2B1PyUAVeUe5i0njI7mMxBcULZsSz5QL+L95O60HKzxb6bxSAlty2y0bzrr1jhs7K8+NYmddIn2K/6m/yeihl1RMpDAf2JDe/fbhAWzVD+ar7YIO6opC1qFP3nBXbC1lTUhpD14AURnQHOlnflBRBqM/RpQKeVdEhu6slz+tLbeqjCTmC6IYVgukpH9uo7jipbuCsu5s7QvLJOLnropUcv5byb/+fm5NfiPB0KRQ+PT36dlFRYPY8agXmNUDfoKIHYa7++XdtfP54/V/vv/x4+e7ilLu+VEnN9hZG3CpiTTBRZK5LIgqCogey+eR7j04rOQCL3YO/me9rGrFjrnwkC83yprVS1s3AkRpKAuZXlRO78oHoM/qb1kMX2vvSbOI0s3tee8wVcWqCiRCDgQ0XrYfHp7sGqJU4CPHgyqzkzve/JvD2kFeW5FiYB9IHUbthWtyb1gHoJQu4BjgUA1TqipPgEtaqQ6u7BCi1MOU8mW+BGpRjMhK58Orln4n4oivVH4JuguHnbl45C1IrWqW/VoJUAgwBPqbzvwN11+12zHwFh24iW0ghlcUiq2F0unAKFLapBfIY6GTRwcWXxmsIlQ+KD1mGTw4Hif17A0BV8ZlB/Rt7PdGDq5s0LP8n5rSN2s/SFPA2NlHsqFujPT+TXeqW8CyntzdvQdZY53lNmAp5eMXiPbjdaJvL9G21ocbWUf5GZl7GTIQjTNMKzNMeTypnsrGS5Xi36RPdjCbmWwO5HZvv+i1INsUwA2IDjcgElyxRg4LJv0fws38J/5yPulJQZ6C+kUsTy7K/PN20rrqF8W+kNbICpG2TqxBXbpQ8kQixEcKZ8l9DP/O/jv7V24ZhRPayaSoy4WxP6rOQCWoRz4W6Xf2G/rbh7eaNdr+jVYgS4n3FIsTPtMi2QAR3GUPJygZhbFV2wM5PO2OCoamLuO7LJ7ivQQUB5uhqfAWfwq9OeQbIqE6DETFexmMGM3XdJRVSCF5fla5z2aXX1K+UtgxywmBLdWVWHv10iw3Wv44S4aGTdZVD8RjOMl3smFU3CWocEnbLTHTT58+vP3a9nZWo/29toZpef+JJl8IFjC4aBa3XFq30K7cntrr/WT3qoyaSTev9mwj29tKfmlhf6u8M1W3ZfKNK9Ws5Qa7Sfzlz1/lQXwyCj68fUe+u33385v/cv7z3X85f3939fbdNd1CiiHbXyKAqXqSY4uNf7irbdVSg+24vF3TmRPc4/lvdVv2+3k2mMmyI4QQ90y9X6CUjmZPz2A6/+OsYituUrdfcJ1neX9Js9+h6Br1M1KyxDbykoWnBmlhjZxVrhrsZbh+KjjQ1FbUrW6ZuXChUxV4mfPckDqv3D5io1O3YmdBiA4TocOUVZi8pzap1xaNhsAkX7KdObpNt2G8ZJpCk5hn4vf+oC5LUwskSV2zgpx7bwnZclMaw7lwjx0kTZxMz5MNR02J/pKv9skrMHzAZbiWUFRCjqAJeknvzp91xSVdF3vt5YqLH1kCn8UaEvyw7dT1K+2e6ZqYWL5NGzeM/bm/gbcn7oPrB1MoE3aWDYrkiFyhZZTbzc4aqfc/sznfSVdrVV7EnPrEgngiOEdSj76SDChJrFX7+LSuRyo6XKH/Rk5XIGKsPIEVnpVjJ9KfWn+YWX/WlpQ8mnmeYtahl5DECx6/lfh7OGNHp7bJ1Khc+xeXzEmw23sTh2Rw6dtbVSTFdOohIlnHNv7828qzV2t3EaWH8Oxn6IxGVVxdGSpEk/OCmvwIqBguEFQ4UKvfpMueZ4iIAFRNp5eVNsmWFTADGKwqstUFPUm44MKjmbigD+e/JUcRaQ5wh6frJasJmMescz4/WGeGtXDLJcV7v268OTBjeD1akYBnc+OyOH4//yvz+YCkQCrHB1KgWVvOwBmdQ2HnLEqEIlijLHcJV4+RgsHLs7iQuENW539UF19hJdwZsuLUjzJ8Wr0uKXiy4lz0ytxv6ak40spZNsyFH23cmJh8qC/CgFyWWwQIfanyb7Vk9FK4c68N8eRFlGPG1nlxb9mKBLa3NKceXxPxWRmWL8B++uYHlAuWJOhkMwksPgo5pdWVMLFELP3hC3gZIBtSQhMo9c5KaApLUp5dWWCaKrTCJFLAPrOKmfC7/kVqTwXu0EU+uyy/atDAtb6Gewd8d0XaTNcyjKeYJeiGJNwwZceJL7JNLIAVuEhZj/nG2mmVt2s+NRr5twXMfU9+4Edk3aaJ+Ws4rmTXJGtqPZKWerJOuZ58hLKD6UJdBiXxttyuWUuEly+s2s3qxUy+92zO5trr/aZyMn7PatTS9nRuXvfZwl/QWTvNWQpI0HwdhjCHs6n9P8yKMzF84pXrbK0Us1sQE0/wQviuukK+doeHxQX/hWVmA2c3jLnKk88yAisrjXLK+D2r5LMUa787a8NDsOg1gSmWZ8mhpt+gblv49vc8bndmNCrzJ0Qop9o0GJI18I8zix1XzpFvWMHnZ9YfJfX90To7rxaUtyo01hgsq9dUUuwM2llAwaA6A11J1x+cUQGOxynlJwfGYLgzM8HV+gFSrLN/LoxeEYG8NEW76TKsILGZ8LvZy2V2x6z8kVlR2ouRlC8JbBrFXv+eg5IDWQAA0QMiQoZpfuWI8frvgi94WGk8YmIMVQ0GJMJLdD0akR4utnCsibrKP5j6Q8Ay0o0X+uoUkPo/V8uA60+KncpzP5uZOVusmM/Mr61f6Bkdtmb2l8JS8tGNQKh89fgH4yILJ2cY9yG/rvxDWwvLJgvMajCs7Ed1u5iGu9Eq0GlWE8oybjUFi2Z5PGmxfdpEyfKrrd4YDH0OhkoiHsiAv1kRNU740DBar0vBC6DR5TJGsOQA1WkSON+ksBrOnwHJIXi5NEd2LjOE+jT4rIrRyViqCn6qnEYrP4JzocpkkUgoO/UzNhF9uH13fXX74ePPFxXZPq4kJ3/Pzs7+7q3gCBd7CICLDb1yjR6m8GJA7OgOGP2Knc64Y8genalKFxD6oYBfsHOS8GIW9t3RQ/RHTjZSKwVIT9N35PjYjQ22ltFmhqvGmKpsV8WRV+bQyksfD4g0o++2wm49WRPsx+kqdlqt8gCC4tx8YZbkKfYKdynWm/PYFLLnbLfnJRzJiQX3fk7+T2Zudx4LBxuE8wbsNdU9UkY+QE6nMLySuPL2huJFxIbXPQiZcSls+fM6/pBcsestKIBpLFr6Z23J0reaCLbZXc/6g9A15Mqfb1+skisvzKUrvtxD683fj2Asa9m1Cm2K/Dbbq2okfUU5TRQhFDkebexu1+ld7LzXe+hCUsrx/I5Rknwq94onu5P0u1/Z4b12JF4oDSWvu3LlvRfPH+sLXFJID2dWWTPL7uZ4ws/dd7O39D8XmCuHnnN7aeY/ePHnx/XKo42uv1QU3+7jklFsX92lo5hbsLmg37v+6rMfP777de7RwLC2sEsloMeWSviKMeX2li9/H6Wbk24CDtQWa/JiI8erguv2kJly0CeVdLFilt85ZS7Ewvs9DBwLLTzq8kF3SVGNSF1WSh9Ddvn9NebRou7+mzbVAl6xsVZkhfRw5SFrZg2dyF9vXyVpMHgVLNoZNZUl9hVrqWx4HUi3uqwaunz1iu3X8q7dkFhm5cWAYDHkfSIB86f8cO7fiL/deGG8e5VsDVA5FXcGTHcFJuq74l81hP5fW7c0Nykk9Xtxw0VkAbXCjf37lWcttmGas9kL3Cf4g5GnaDboNAf06+TgH8tzep631fOLNJ9B4L2Q8hcshzR/dbH2KHXITzRAWejEzvyAKB6KhN2ktLX0uACtnjyWr4jTQ5OW+hE0ltP5s7Fy7C2M5HvVjkXx+6LJvrbeZmp58h940gRGhf7Fjebu6g2xpHOQ3HkUEEk5c/p3IVXVayuRU2D9siNfBallRRfsXMBqRSvJlfJMvhYzO9AcsUSuLiWVE0WDjoG4CPlgSAH0DCpQ9hi5GbL9P4D+eA+EcphhqK0R2BERnO+EFDeU2Q5n3svXiLy2IA1G6C88xhbMCYU33/oOzIc2MHk4s8mcSUM99Dl2YDQ1xdLeLN2XmxeMS7mZGeWtQ7CQi/KQPuQQ9X4FWhykbm8wTrPRNu94tJkn8G1tALa7Qzg+B3zknc7ke8XGZuFr9L4D8r4PecsaqfNtY4w+DHmMdsI1GJ+f7gdnIv1euykvfwqd94Ccd+QRuynb2+hX0Aq59Ggh3cbQ7JqsND733U/SVfK9onVq81G+gE5+QE5eyH7hoMOXO3wDGZ3o0O2WIznGKaBXXM/MHiTN0pmP9HH0+4Py+zu41mKeaFGelxTBmr2GebVwT2ukH4bgPfbpojdEdbl1FJpnalSl13AaGfI04nF14nzS5XyilvJp+4JOz7OMcH7p1bmc1CaMjuHon8ZJZEiTCFGhsyI6dHgmQWeZt0ScOvafOqpke0qjvNsTd6OfH459clBhDKxQY9tJHscpYtBThCwB+7h3KSpF1KMd6m6GcDfngEdICO3HeeaUVaY/vqx4DP37kIiiXuy8gPJYQllc+rdBGVXJdNjjuLscBONz9D3KpZB8X2qS2lAkj6LTH5DTXxL9OXANgeOV7Q8d/96jWivX0xjXXaVJGe8UcPR0L0Xt8wZVm0n6IDr/QTp/t2h56PpbcP3u6Y3n1rM3jcXb/40mzpAmKimnpZqvorazUiUazlJLqWxAnXwKnXk/nTkxF/ulZERKF35C/lozql6GMqq6Suk2vnV0b1LTJd9XZqJTPoiud0Dr6EWiPWdZMLzR74iqRdOjndD2hmm3CSNHmG6hX4kvs++NkvJVPI4+fkiZGECHxKS4Ep2noi1iToYqCfUpO0MnA7jTvLTjc/79yq+bfG+WTlf/NHr+AXl+uBYSHX8nI7xKtKc0xg+XIXuE6Yt7nuk7zZ5aP7F3jVdxVhlSUuT0ICl5z8HoojJncj15jWiY69L175P9flQ32762Pofuhjke6sWYE1p4z94Kbis4jxJ7J87Pte6ijRvcpTbui26AzE0wEryFtaW30PtxZC23q9Xuu/9/6678pU++4e4TvF7mHIArIJEhFEbKsaFKydXHIDIHCpotz2S6nZz/xrVgs2f9xe/n0zPJ9fWk/KSg39TNSDtBL3+mL7CrG37nwp3ICl+BIGfqUm9BYj/CQ/abTze3H396d10uZEOl5kQbb05aMJ/dhlvBWgq3SkPrYFFJTcOaJTaWs5j3ZAr8BW7/mfDnppqLqfOmc7tmL5YaKfj2N5KE90a3eEucubRbkju3Czde75N1fTwXL+Oob2HUMxvp9aAXzaVyzDMjIS/L7pkno/qHciL1Vgf1ReWoVvuonJ0nLop5pKRj0yaJvkd+azj6ixb8Rc5weu02JDZUa8UgMyaTdYN8aPV49aBPL42X3aMTaduJqAyp1/5Enxy4lmupSBts4mUqx2KvHY46lXHO3fQqx28HtyijM2nFmcjMpOeuRJ08tnGEUzFsehXxaNPiNo2ATFLhKt1Nb3LEotsZgtspmsuA3I88xWjLbkg5nHrsjhRJVBu7JXXiVNEb9SqjqDJYMks+iJ7poJ5JZjr9dkhqK2ruh7QDqV/uR5Obs2Wvk8vHqXY7x05UiYufQbgYbiZD8jG5RIn1wBtdCkUj6EY/xvq8zyxJ6ijuN/cj26F6H1mfNq3qJAL6kHZ3nnPW0u8daInhNN+Jlo+Wfu1IyzIINl2KqLIGCp6kR+n0cAnST/dRNpFeuxBV1rbGbkQzVHrlSpS56NpyJ/n8cxJncvTEbOhK+u1KEgMZhCPJZwFrzY1cyXLI9c6JFDKbNXUhhWxmgu8oZ/XaAwKpTEBk7hiUMYou3xe6iMYuIrWDXvuGQgKrWrBG0YBMkIzP0nRlRt6ipktomEVLGNG9SS+lHMqViWxwdXDIoV80mF57ALnt1HIEivRIJv5AObZ6jGnqzmCLhPl+5TBSs1fNTirWfR8XFV1w6aU21W9Svca86rHrdXZmRLPXD8geexxNeiDB4fQrb47SX5gl2aj5OnqbDryN1KB67Ww0ttUY79APr16BHrox0hT5MM1GI6YT6HmaFnX2gPoJHZqUhU6siyQFlcbX7/wFhiZYL7WBqS0aZT0wH93HWGK9ekVzxWdnNFkyoAn/+3s38pLPiEbo6w73G1z9vKXPbki9H/z+Dzf8ktbEHyMNA8v4SLeq3NWXnNf5Sp/+SvSqLTQT1TkR/DPNUOTO50SOMPhps2iWI8+dP1KfcGH5tmdfgF8IPevJ3dHkPFkpT9tV7G9WHk255oWR5f1KtMPz8wRET6EXxCvy1jZmhT75D4+x9eg+54pxrYW/XHrwMHEz0Iy780w9PLnT7Od1wJXGpxPq/X1iHm4wZwPywkrG+yX5LZyKzu4qsJJnrfWSu7qQ2NHCYipMe07LsK3bXHaoJ3+xWHkvLpHDN8/b0NROT1leIvLXzlqR0sjMZMFdvfAv1AHpoXLJoahhk88imtopWMfFNzbhGlRySb5fg+B5EaT1Qim0aOKHkqetiWutSLND6+6a+pM75rXBPZJWurspVR8tSlYMU76/YB5ZrBlMl0koc9vkDy/kA9QRJEPmAegQaCp9NhF6RKyz+IKdqi8qPU8eT7+EW0QniWqzQegvs6dJ1VBt3usJZbGqHdoRx5lMpc/lOlNurvSd6EvSsK9Ck4s5utLP2QUTRGtkho13qR2zizzppJJPEQuuIr/iEE+UM/XYzKVQKeWkw7UqEw3L73S9DSCbGU3sVHakZ3wwWklzoah1QAZ06JEpzA1iai5seZA05o6vGs4U60kuEFoylwZrfeTFMR8peYlcQE43R7bamp6WaFhT36w3O5hvJ2mvp/ul3BphxsauMouVk7EpUoUVv8fsiUPKnijJsHXqdx0JuRB7P3iaJ7sVE5ONzz12lX+tfB+4PKFa4Wv0jQPyjQ/lPGXjcY0P/R44LdwPVM6zNMJrgbrNQVe+LkSbD0r+FPrMId3u4xHLkGdCGo/vVAih38OquUfVJ7Ebn3M9cK6+klXos6VJDKQiJxq64EG44DjTooPumIxDA4EMdiS24bXVmQDH6LMPk/BQYiLqfHRSA9FkbUNHPRBHvXNiair8Qpa5LDPXmPx0lTyGNvza9s7yBIpj99Ld54msMBd5+r5Ks1Ekt0PvPUzv7XF1ohs3FszQB2gL/l2diXKEbv0wCTfLxmKUQVP/NPruIfluokIHCIhOyJToLMs5KUfksavEMayh17pXzmXqHL1b7iwhaZVx5PJFVltHPiskeuaBeuYXSW7OMbvml4EPvxYYbZIUqCNktnWc6bVM1NGnblU8ht53SIw3L3ZeQHmMhD9a7ptKDH0fXM19qyox7Pj86yHy35bMQJWiVGIKymSe6GsH4WuXRH8OHJhyPHna2PH4W60ohjLY2vO9+Sy64/W83SULVppCPqOrxhAK2U/R5w7M57qyHLtj9LjuEAdZc19bSDc8Fif7N5oMQHA1mUmUE8nOV1HbWZYTDRey5EpsQJdMGT1sHz0sMRf7RZqN+NT9qmZUvQxlVDV3qfK0z+Nbvnaf3bqk+Mp01coH0bkOaPm6SLTnLCXJncezelXLYQhDrIWjy5oskSM8w3ygtODlU5dmCSwrHkcPPKTjzaBDYjRcic6TLCHjiA46V4ljaIOvuW/WZBYfn2s+UAL1knGYZUTXP41+eUB+GZKxoltOhl2VNIY18Jr7ZNMM6yPMHnmsRPLlBHn1M8PXeBWd+ZByUqYnx8h7Di658ykr6wnnpEatZibYK1uweKNGV5lAG9+YoUgcWvmC5O4Lz4oe19vVgmWjdwMmAJ8Yqht9o4M0ftxGSW+tjReWx9Bra+XF5/ShpR8+0QEBydG3T5QXA46MO6ZoG5b8wZ2TS0J9V8qvrstlnbyVvqN4OEoyp2dppuNwl0943dpNIA1vA5GmbE8T/Bev9MincN/rJpF2bxNpeKNI0lG4VYQNQFUlrVwfUn2FiOQaEd1VIuLYlNwXUiqncGlIbqQqbwbJbgdJc/a/kWRtNr4KxOBipPLFH/lPln5ABk1hSGlGI4za6V4ZiwUX3VUq36YeWpHAtOp59M/onwfkn9noG5R7Fgdmfe+cG6Z1nPMP5bTRp+ObJYk9xRt6u00n3PhiXm3uPcPX0G+j3x6Q384NyUG5b8lore/FZWO3jjOXe7TT8un6vM2Cez9wQmN09+ju0d3Xc/eqITooz69Pl1x/EqjIplxnPqh0gac2NaiTQ+cmhsNkTTacER7W64eVZ29Aq/fbpe0Rp7qjvv0d/CZMAhVPottHtz8Qty8bgANz+uoMzPu4fE2C5noOX+vaTtndy7NNK91+92mY0f2j+0f3X+n+iwNxwNOAPHFz0+lAkdd5/2lB6fpObHpQJ6sWZ4XDZHFuig6ZZZ7FGQJniJOYIWSDclgTg3q87jEfaBJJ15oGtL7upL1/Lim22v13li0agwF09ejqq109H4BD9vW5zNONnX0+MXUDb/9Zkpn8hFiYkizbIhuz4/TTjVmZ+oS6enamF6K3R28/DF5mbhwOi58pGaJ78DRlKbFr8TXlnuy0vLkqr7fg0Q+R8BoX7ejG0Y1L3Hh58A3KlatSadd358pM23VcusaVnaZbz6cMlzj17nJpo0tHl44uXePSk6E3SIeez9W9vzsvpPLex5lfyVK2n44rL2QkF3x4OTP3HiB6ZRJhcwetxE50Obtbck4NHNM+Tmkvh9SeM2rHEaX2I6uiFe+j9zwFr6PwOIXk1VWuJu9mipan9C8F3/JZmq/cyKFUOJO8I5k2zKIteIPu00s3hV4rU+XiCg9XeKewwisOxUGt8OSjtP4KT5Hvus4KT+nSTuzsvCb1oHiI/kD5rBsfrzTL91X3fTxwiXPAkM7XS0frsA7aawbyHifudcO61tF7vR88rblBkzZcmBoOlE+76cxglgW45us4L+C8MKB5QTpUBzUtaEZx/VlBN6brTAp6D3hac4Jp2nIxje2x8nk3TnNbP5Fwk7JwMsHJZEjJcSuH9bDy5hoO9j1S6poO/VrZds2d6kAmoFevXmv+s96sfC8gg1T30KvX1i3cneASF5A6hu+W1Kos8na426x9KARuHHCDnXVNjY922CZ/EMN0g5hmz1/Hj6S0Oa8UPG16h4I1eXlcE7dBL7ggz5L+Llhufv/hMU6fs+5d8ggUHV0QZ2m9eKsVKZL8tl7GHvG7Hk3Az2sg7z8RX/LsRVObSMK6imN3/ggu3/t1s/LnUJWfXJHwLyIxqPkscInCz6y7BZElfHNnre8h+09kW1eyb5P0/mw6IdWkxdnWzZbUx1+33JA23QdXuyNWR1S3IVZNnCJpf+iR3yMvoDcIrNbkGVrOhXW/hcsCYL669+h8Q4S0ILWAuJOScy9/un1jE5URZ/zorWD2Wm4DOpdbCz9yn+79hy1pewRzVCIG0hyXyia5EYE2QOwKSKYsETYPsFsT3BXcRrNLZ9W8iJk4Pixp6aWCXtG5IykBvoHnvyPDM/To7RpRDJdKkN4/w/TITGS9Da35NorXT9bdW1LgLXkN6APw7/+GaZWZ4CtYL3kBzMPOoxs5SelsLP8bG4pwh0q6JAIdEY/5kU7l7uoL/zhpdPqL9d9W8Sv4sfBWsfuVOEEYgxev6BJGXzJ317QEWU+0FTGX4C+JBNMZE7pzYanaLfhv7lQN22HDtSlpMbQW5qF4MfABcTncLTmfiD2u3hBjd+9X3i3RBZFJXhDw4T9cMtEqXzknToxeupw6O/IeWXutA9aJxPddSkq+WvlkYM1KbybvvCoUfclvl6hTZloUXQOkbavRGvbqu+USBpTBi98TD5h6fP4aK+NqS2bu0P+XUcuzh3mn2bpe/V7VQRpWTC5T/l7F5UrIlcnX8k0KZUWwpopZo/fvuNjQfML3BkWKzZQkxturaEk5kvIbtF1WEOuCPs1fq72pyADYesfUqax0VVXwInRlV/ejqnBJ6fLsK+32QJGLpXlP1OkC9tK2pjxNfd10JncetrE6dKdjG7dcdsZrPxcoKUhWQ1Mvm8xYqhMNTcWtPN/QWNRyym5b7S0QeBu3tkD3a9rMEvV0HwMoFsJaKifK7FWBvCh5LS3JWYev7DftaQrU1dhkptWVyLqp2azYq0pNeZr6GvRRVyBfQxuiZvuthA0LN21Jk0W5aelMLA6DtzLg1HGygFJEPAEdYhsT0IyfAWKV4rtnHGVkQSALEW7d6FsWHp+dnV0n0EoEt2fOH73FduUt2F5ByGZSCsWIt3MyGA7uL2TQP9seIP8L1jEpZb4mwz/2SVx/781dwLxePAYOhTtSXAbXrxnisaOgSeQ9uSQ6nkdJkR5rhACcJO2ZrEOB2L5aWdEa9iS8qS32LINY/0YlULjxlN0vHIe+V8x6PV9FF7JLObV7SnzZl0EZwkMeXxrahTVivpZ/y/8JnXf8RVbpfew8/8VdbR7dv9jwZcSWc+S3DwslR50jF6RLyTbDRVLyjP8rYNF0683xAz92nLxM8ptsgxMKYFQAVxW3h956Gy9YgE0RA2I307IWwyCzYOcC7oIFJHIb01/dBP51NwD/0dt2p4VCXwBN3sFb8A+MiW/B+oUWL7xlfXhLAUPyNAMY6UM+6AdgpnyRFFUsCMp+IKPwxd3d8at1Ycg/wajz4/zO0+tCYey2ZZ91eLmNYQePtML7dUPv5F1b0XazIYskax6uo+g7sc0A7UYX5N1CkXwsPvrzR2tOIWxxm43KQcBiN+CPYMctKAhEWuqjFxa20tj+mfCqaBJ6DDJzoFfZ6x8WCZyZ37HLYY7p8Km2d8kGkqzJpM5k/y3/haSz80c3CLyVQ3wkmThC4dXCN5J3+aCBqYr9JnhGsuYiCuJrz8QF8Mcm8LoI72pHm9Tv5BpQ9DN0d4o4mmI1XIM/eIEXumTe/EKBZgY3Z7fu5hCvr/naife/gsLZpg2dRtieix890n0Z1ryI7uCGvAwb5ozc7llKR6ANJUXRnkzyt/8qbqlN3SRTT7rrW1AX7Hmnn8VrtgSQb8OZrQRyErezFcX0on6h195SWl7oLaeyg0KSA2Tbe2ENIzUf5yHczKkNRTfk8QkXhqS00vZ+KmPY25ctlaD+yP4UuOHumk71C8DeNbuc5NsZszOgMQjv3JHviPujys74BMR8QDzK8qB+h607ZvC7/ZkYknoPlT3JdtnP4NEz9bN8p3WmH5pQCF/wTpJpP6fRqbY17sKNXcmm+yOlW0b239m/aoFmPARiM7MWjS03TnPOcyZzteoCpjYZdWCCTtLfiaY6l4EHtN357tikOzb/2r7ZRbH3xJEG1Wa49OOcp3ES10SMm23lg9WV3vMoAmMZNgc2Yz24a1w+lsikR7+16S3vs3RU0VEKitpGb8g39s8fb533Hz/9/PZSbaL0lnPDZultSGbltJnMzD8FsHgKbql3Vqvagv09Ns+/Uja4LN6VzK+zMcjU4xB9MZFWLEIY0OEkQIfjBgzmuAp20hVIqpSIlU+eee+uIkXz/aXCfOxSQ+3PsFT7GHjr5eSs9O3ZFBSffn6mUXHxVdJC4zYkn0hLV0u9IBDg73TTPvpTLmrOYysXz4NgpSZVL9rpBD61/kBkf/ZKa3Hme4GTqdJY1EMOupCKmK2X9O1Npfj23c2b6w+/3H68toEZR+cyuf/rg9/4EDy7K39xFT5sn7wgnlRMNE8MtplpH1qe0fUmpe19+vThrZWw5bZbMqfBJ5P7HVFefh6mczZ9ZPq7dVZRwaMLYE1qC+slC1fPf9Op6ffzinLPgInDgkBKk6FFGlrZ+V+rCgf8Z7fe0tHH422XrczXSx55hyHEn2wR9B+apU+lH6eBm6OZ5IpTeUYb4P3ixvVK+fZr60OQQAH/c2b92f6//2z/uxhFkx6x4QPEMMAN7jjKnc2jd+qFo7+UDLkP0SQ/j8CqJaJFcXQZfhWGoGaMJQuzbZQtnHWlaqZVqZ8lU/LGnX+bsIIqXqbjXdQHI+Kwd9MijHTx/6Sq4FsgACeG6xcwuYU3XxEzXDDFREQtwOVaWJv1Olzt/qopP8VoXP8JFOo9bVeU4BzzUnzSY9KKBaw4OSaax3VE+LRcPrG5iAwIjrMyUdj9WVfp/KJCL/rpW2kuyRdTzas5mmzOC4k026QcGSpRCOftDIqYiiyfPTlLuZfLCHyiF7X++BPThK9F+VN88ZJvyqeALC+/vFIG9LlifyADmxZzYfgCG1KFV75mbUrWvPSJ9FN26OMXvsTtUbvTZvMwO12F825IGp719ad3t3//+Nb55frj7cfvP7133l1ff7x2bv/rl3c3l9bKj+Iv4Le+SMr4Civ7LzL5NS+MIuSaphWwdI2Mr395s9eL1+++/0giQemroqlANHmpiCVFzdAFljKMiuLw6367FWoda/cbTBqUMmELWwtruoyOPL49RlaaW49SSAG6ZRuD9BBJYK3DhQcLhUIJ1M9zqjP53zpY7YBBvmDUasqXL5dXKIOulLiyGHpvl+XCYJhiJ28ANwrmnt4Yy/OLuUE2Msqpcs8r2m7gngA7tY3CLMAW3ly1SdgteSIJGL2cfxNLkPiR9PlXJjArCwfpHxz8ypd2ISqo0A0G0LC2PAiLNvjcoQso+q603EJRZLlJS+NHr8oT92vrp20Us4UsX2klB2hgnytdWfHTVGxOL2PhrMUKROnqe/Lpu7cyTfAX4R+9KvN/k24VPsiic7pCScZ31YZIJkiK/bNJTbPhUbAAeaEFlWTFS4aapi6pFVbVDZIs7bsUFKKpM68IeRVctKrdnZwL1XavqCHVZr4YM8AWPo9vLk3Cm4IHSUYyKYYth9l4Kpew8GLXX0Xy1HnbqOzuoMRqx1gYnoJ9sxBPMPCVF0zyn06t/2n9mZl32bMl8K44FC5VZ9GANcDdUAJ98H9zfmmm6lShG8ZSZdYpC/s4fFbG2iRb3JN7L3icXlruKqJEE9i/D60HL46TU0A09AeEKqLGUyjjjouV6/iOAmF+MF9tF6wAOCIaWHdcJHcQGD6537xCMQvvfvvwQA+TuZFP4oNXr2qJempq+nQOgKkF/mUuhQ6D3Ef5NRjMtlf++povsNXcEakdizos1537SxJAJt3MPZcIuxhxmgjBh+HI5iHeBD2rpyCPAjTPm2dzqlaRwmK7G9/+idjpqsAyIV+upGIUgHvhVA7ysZCPhXws5GMhHwv5WIPmY+VO9h2PjpU/oohsLGRjIRsL2VjIxkI2FrKxkI11BDZWbkGCZCwkY3VBxsoZ2elwsei/SMVCKhZSsfpPxcr5oFaYWEWsHJlTyJxC5hQyp5A5hcwpZE4hcwqZU8icQuYUMqeQOTUy5pSYsBQJVEigQgIVEqiQQIUEqkETqGRZuI/Ho5ImF0c6FdKpkE6FdCqkUyGdCulUSKc6Ap1Kti5BVhWyqrpgVcls7XTIVWLvkGOFHCvkWPWfYyXzSK0lvRIL3zP1laQIFW6PZC4kcyGZC8lcSOZCMheSuZDMhWQuJHMhmQvJXEjmGhmZS3GjNfK6kNeFvC7kdSGvC3ldg+Z1Kea341O8KhqGbC9keyHbC9leyPZCtheyvZDthWwvZHsh22uobC/FYh+JX0j8QuJX/4lfFbF62+m29N4COVvI2ULOFnK2kLOFnC3kbCFnCzlbyNlCzhZytpCzNR7O1u52/SZZunEyATK2kLGFjC1kbCFjCxlbA2dsSWa3PvC1NM1CthaytZCthWwtZGshWwvZWsjW6pCtxfkdiS3Z3tMmZtb0Dn5Dfhbysxrwsyqs65QYWZLlPPKxkI+FfKwh8LE0sXj7bCy1p0AuFnKxkIuFXCzkYiEXC7lYyMVCLhZysZCLhVws5GKNk4tVIHIgJws5WcjJQk4WcrKQk3VCnKzC0OgbN0vRPORoIUcLOVrI0UKOFnK0kKOFHC3kaCFHCzlaw+FoFZb1yNVCrhZytYbG1VLE5t1ytuSeA7lbyN1C7hZyt5C7hdwt5G4hdwu5W8jdQu4WcreQuzUa7pYXxT+ug4drxnR678XzR6RsIWULKVtI2ULKFlK2hk3ZkkxuPWBqaVqFBC0kaCFBCwlaSNBCghYStJCghQQtJGghQavXBC3Jah55WcjLQl7WAHhZmki8dTqW2k8gCwtZWMjCQhYWsrCQhYUsLGRhIQsLWVjIwkIWFrKwRsrC+hz6EJ0iDQtpWEjDQhoW0rCQhnVCNCw2u/WOh5VvFhKxkIiFRCwkYiERC4lYSMRCIhYSsZCIhUSsARGx2HIemVjIxEIm1uCYWPlYvBUqFjwnreXdckkGeonyAH73auW7UeZivncj78YLn/25yt3wsiqhfSR+IfELiV9I/ELiFxK/kPiFxC8kfiHxC4lfSPxC4tfIiF8/ePHnx/XKY1u/SPhCwhcSvpDwhYQvJHwNmfCVm9WOT/SSNgcJXkjwQoIXEryQ4IUELyR4IcGrQ4JXTHx6ZPNh9cAWJdSY+AIFGV7I8GrA8Koyr9OheOUW8kjtQmoXUrv6T+2SRt9tZ9eSeQZkVyG7CtlVyK5CdhWyq5BdhewqZFchuwrZVciuQnbVWNhV70lHP/vx4zu67UKcITKskGGFDCtkWCHDChlWg2ZYlWa247OslE1CphUyrZBphUwrZFoh0wqZVsi06pBpham0kGiFqbQa86xKS3nkWiHXCrlW/edaKWPwtvlWKg+BnCvkXCHnCjlXyLlCzhVyrpBzhZwr5Fwh5wo5V8i5Ghvniod7yLhCxhUyrpBxhYwrZFydBOOKz2v94VsVGoRsK2RbIdsK2VbItkK2FbKtkG2FbCtkWyHbaghsK25WyLVCrhVyrYbDtSrE310xrfLewYxnlScvGZOWlAkFaQnQmH8A60NKiTGuRGjTxUlQvWpLbUz8sBoCQkpZfyhlzPj/GwlmSDBDghkSzJBghgQzJJghwQwJZkgwa5lglvdygB3+sHXDxRdhHVpwd3m2BDcCRWVT5VhlmxnS7ScZoAy7EvmE+/ng5VxZUWmTQEWg+8zRI2TOIXMOmXPInEPmHDLnBs2cSya041Pmii1Brhxy5ZArh1w55MohVw65csiV65Arp9z8LK5JkDWHrLkuLoMs2tnp8OeSniFxDolzSJzrP3Gu6InaZswV/AFS5ZAqh1Q5pMohVQ6pckiVQ6ocUuWQKodUOaTKIVUOqXJIlRs0Ve6tGzx44Xobvfe91SJCxhwy5pAxh4w5ZMwhY27QjLnCvHZ84pyiQcifQ/4c8ueQP4f8OeTPIX8O+XMd8ucw1xyy5jDXXGOuXGEhj5Q5pMwhZa7/lDlF/N0Kcw6eK5T/brkkg7tE1wAve7Xy3ShzKN+7kXfjhc/+vOxceCkawB4vDcVLQ5G2hpeGIlENiWpIVEOiGhLVkKiGRDUkqiFRbWSXht7E69C79ubbMPKfPV4P0rmQzoV0LqRzIZ0L6VyDpnNJZ7fjk7q0zUJqF1K7kNqF1C6kdiG1C6ldSO3qkNqlTHahXaAg4wsZX13kSdMa3ekQwaTdRDoY0sGQDtZ/OpjWR7VGCpPWsic1TFdW5UYA0sSQJoY0MaSJIU0MaWJIE0OaGNLEkCaGNDGkiSFNbGQ0sWvPXSBLDFliyBJDlhiyxJAldlIsMdnkdnySmK5VyBFDjhhyxJAjhhwx5IghRww5YsfgiOnWJ0gRQ4pYFxQxnc2dDkNM1kskiCFBDAli/SeI6TxU29dtavwEMraQsYWMLWRsIWMLGVvI2ELGFjK2kLGFjC1kbCFjayyMrTfJqu0qWGCSL6RvIX0L6VtI30L61unRtypnuuNzuYybiMQuJHYhsQuJXUjsQmIXEruQ2HUMYpfxYgVZXsjy6oLlZWyAp0P5quwy8r+Q/4X8r/7zv4x9V9tkMFMPgswwZIYhMwyZYcgMQ2YYMsOQGYbMMGSGITMMmWHIDDttZpgQKn723G/X3tILYZV1ud+69rX1GVaAedJGMo9fkLpJ8RFYpsv27yhoyYkm4ksPJEANrPudSLnJT+CtkjvynWAbhCKJSLqz+GGhXavfe0T1xCWtv3lB/QV7xBN1K9+UJPUul1Rcico5JpXcknTHVLobnt9sZZCYX8JzEkjTcTLyAMXqHac4GBP5F8dcuWHEhT5t1jEx2F3CfKhhCcLb9ofs959YQdKdM1ZtSPenKQ2gSj/X9FFgIGjKewn92LC8z/TRqvI4pmhWIn+4oky2+W9SYMq50JQmDg7ylPinzP64gdMVNfu1armX2FCZoqQYy5o1X2r+domiBDQbwRraoEQyi9ERI9NHmTEYPXobukHkzkFTZkVzq2hG0BTZTtlIuCwuAUujSh35lR+dlSuQY8m8b7O5jEZaZpUUdC9/XDTcWdm0ZWwmyfpR2n/pfm8qLInnqxKa7JWUJZhfiqy09fwhfUuyVC9j/syw3NXK/sn/1VtwI4nelddE6f4cxZjucguSO7rrcMd1fcd2O8naQr7Ttzw7/412IPEDv59bsIe5Cb1nf72NVjuiOuJ6KH5Flhmuopyzhb+kDYitO97wO4DAYK3N2ewrMkq8ha0q4EMQxUSxCcfLtQLvRdo179kLd1kt0CoQGqzUVX1MpGET+5yUOjy9s88q7C/n5gT7k3g5YY5qw8sd3x9lM6nCHwk9rhpa4qOzcgXD9EeF/qM/Qn90UH8k2J/MH4lr3BPxSMJKXOWTxF5XeqXcwzNZNQP1TEUpoG9C33RY3yRaYME70Uj5NDxSGsor3FEGClQNKOHJWan0YXqhfOfRBaELOqgLyswv8z8MyHeuPfAaz95qd5nf3VFD+XIvJYG1O8bec2P6shJtLr/cDHY3P5ipAc3lwHn6u+JZHSSae+Vv+U6tiSGu1u6ipGhqbWUtOw7wf8qoO3zD/YTjXNaYOvSTUh04Mz9/yRrIj6cBH3NNlRlBW5NxRf/l59JkbwuvGJss9YTs+0hhM2U2wRWc/vwQ89Op8Xaz8r4UGsnInezQ6lciF/ZQ/ggr/ZfTL79+LZumbdtoGnrTaFHPCmcIe1h6R/Pf1qcAeHcz69PPN+9uZXvP7IigspiFP4+hLCCRAM9NW2KP7DE7Ba2wOEqJZ5vnEc8OAGczFp5LZ1K6aiCTPlksBZttfGFNfNuzLyTF0I3ylJmy9L3VglEpphfAcI8e11vyCaQaOXecxXp7v/KcbQCnTOdr2KF3ziWFPruh75In2Y7185o4fjfYWXSBFfvuitYAi6slmQriiDUXdqxZj84jWUPdkLwUwzFXybe3j7SBMCOQJmUP0yQnLBlKQDfI/cD6ZUcqCYo8TVaOn6P4U8In58LRgu7XpO/8E2JTaxDRVnJi7jU0hvmEc8tnSyO7htt4bb1Lkzp8F/JVCeN9Mv4oEFTI/Adnivx8fo310vKIOInV2TJBTa6mkB0icTxk5eMTyVxYa9Xz309TO6MygYwT7DgD0TDNHEOXda61WgObxn8ids8M0k8PbTx5JCC7tBhQHgHTMD29YZ+8y5RNsvIWGHlSB730kby0xmY4/zcxXMoDlgYzgnHLA+0vNaAHY4O/qGHvX+Xtevbd2XmYxkfn8qd4boVzevzwvAoVYB7m0/+y/CcyDT17cLDz0po/evNvzNcEzJORiSPyma2QWY4dALVe4GTlfE4C9yAGCr2kZEaGcq2H61/eJAkaKFnQNtBtjthNIuB00FPlinq0xG9msuE+baG+dNQb1adxWvU81VcpsT49n5km8ZE7xQtpiKE4tshBInlJpie5nfwrlCJOOaZCS4Xm6T3lVDGGU1ES4cibqz2mTlc/pHHUu+keTDyn+mH1MTy1PPYTvlSScp3vJ9SstnpCzauD25tobnA08AMsg9/D6laTHYUmeoEfBklYkl+Ms4k4aUKTWhM3cwtwdu4n/royM4WTg0I0tQgojmz1RXRFCvEXtRcY9C37Df3tw1ut53DkI/uyVlIk8dRNblRXLYCmqgPnQim2OPj07SuqlxpwuSCTSnNglmHFea0XKlfDYWnthfeV8LqyNhbF5JG4OlUxRr7oV4TJ1Xw9pJhWXlufGVc6PfKUhEr0BDcVMc2blyQqpPZ7HnEk0WIbHJCmh8U//sNjrKgIjpuTqGy+Df14B6uaBOmMrO+gtrkb0LOE8M3OikM4iwWBMSdnJtk8EzwcwmJFTdBQiO9JM+ckDGdhdQRH1GmseVFIEwjJskKybEv6uPCW7nZFcy1+l5xCVNTkbuPHC5qo8dkLQ8jUSMUAKoM1Oo0lWaiaE5j8dPvrV8rz/Uz0LEdGMSHj3YX1uH6BnYMLeiT/TrSjO7oUhLYkR9mky0FWEWfGZ5JJjuRvtiFZZdLaSWzNT5ZEPOYWM7JC+K0ovNRs2OwILJYDpNBmirTY5mMsHREmI1pwRRWjOee0ZAloiqs87cg0SNdYmmOk1PjybKKetQvpxkRRmSYdAxvPvwhGr5jZlV48cYOFLQ+tBpjh/EADlfU2lGdJlaZG5f4kHcoSOCurIDPp3GmRyCOjOA7dJZz/jNeV+fOUfcxbaMUWD9127czdF41LbFj6jWx5xpPoKSzSKMVebpe8OIyr9uEz4VbsxZcMXq6UC2VuRiqCWU5QRukjc+7ijzNRZpKsfbL3yXo83Dn37vzberlUSJp/a3/P/pUkpnl59FceTTSmMwFavDLeUSavzOB3ikrnzGfvXKFVK9l8ztB8Kice0ZxXZLwyNh8GopE5yUkb71y+qig7FagsoQyFhbLcoXQXXU1PKRScNEH77NT+/8ByqgvUNo8VkuTfrCxLBLR+UABasv+SVKCSUPR2zXLUGJVTCG6N3pnaN15IloL+v7zb9U0cEq9flSqtkIShMvIVvYD+taneqtgogwVY4hjStEEObB4kVndZ2bbX1psV8bV0fuPug2/OsAxNkOHHoBAyJtgmBikmoLOw/0QX5WSgG7y+8CPiKwJvDkkvDEy/4AztOfRhUiG0bLsLXoT5GzZkeOARxCQoYLtWtHCDkrLUdLCtRNYAK48WwpNawUofqDwGJQkUKuubt6PLXko+Cr05ZEZZ/BUEG9IU7gbFQaB0nxCJ0qSFyeYdm7oipl+D0iYkJgN602o3Je+GNAXXlkQMW9g4Deg6PeYbegal8QDOfwjWYTkrvGKBCB0qG7r9dzeiuFSW9/Nsemk01mFi8oOt9+qViRdJR5YmVWVus6QiI1yxXPsXN2RpuLjbkfS1OvtX8t+ObkRP8i60mOlLrH7K9nZU2cpyKXllZ+Yr0vByIEHM5U+cQm7Isxw97MKN8LmQLz5fDnsSnAsph22ZevaDfcHSAPmUdHfvFbMA5cvYbogL9kikD7kgBU8XxGzYJskJNUXAAVAX7jqgW/3/BDSCvb+m93fstOkL1fl+yCqELgVpGUADcJj4ybKU5UaosO/V+gFWVzThQvVMeZaQ9uj2MrRdunxiyVgi9mdVfk1GO1y6PlzYQpeBrpX2Jkk4cP4b/eX3yqyZtJX0JgkmVds+q5g2tbMmTTxdmj0qRmu1r2CTCjNd4hKjFw8SAYE5U7kyKQSs8xeaUpghu4VkjIwwu0jwF8YEII9pClp4gQ/psUkovg7JeiakKFSS/4DaOEwxbJ6QAI5ZSWleLVLcZOfFU05tZb1kzA6W1ks7XDJw8ILWSlOAkgmYpz6FPl2y8Q8t1EbjO3oPwYMHM056KQ9dclBhk2lp7nkLyH2z1met/OZ5G/oOcRYXDEel3mO7oa4lbbG+Z1G83lg+3UDntwBRHwAqm8JYz5Kd+pHOrfmwQ8sRtSe193itKePao9ry4y1P7M/9WCIkbqDxY+i96MwQIAa+SVwwRd31ADxf6sRgBCb+L0t3Q9ezLI0DCH2SrF/1I5NCRzy8KuW1Uoavej/hL5O+GG0hsKk8yc8q7KLlKBG5nK2VDo89t6ef0ycXrdNcSUKbyqaX88TVCGz4woUxS4RWal5Re/RCipj/hMEOg4D4wwc21rbBnO0vJJsXnM5F/MqatIMmXIOp51XJI9LpAIY5ULHYKmLLrxeCFfd5FLjfPAcQ+fOUAie7PAkehmryw4quKhPN7EW1vQ13t+s0CyvH/EbFypZKoO8sbUWjTfhX0le7YHGP17TGaRcZm9pQ88iuRnY1sqsHxa7WTZY9ZFv313siy9mY5RyT5XpM62DCTWobN/FZNxIPQYTW19+IGK0rui2itLb5YyROI8VZTnHWGYoR5RlJykhSRpIykpSRpIwkZSQpI0kZScpIUkaSMpKUkaQ8UJKyNCLcj7SsCy6RxIwkZiQxI4n5uCRmftt2ctGTTfQW76gDfQe/9Yi9rN28QTYzspn3ZzPLZ3xkNyO7GdnNyG5GdrOeLqyjRgyA7VzdfGQ/H4f9rCKGEOVJldYCi7WAO46YKF1o5rAI06XG16d4FYronkA9RtNDe9ERqystAgnWSLBGgvWACdbySfbUiNYH9a5IvN6feJ30ARnYpkP18ExsVTtaZGTLq+iGma3oDjK0kaEtZ2jLDQaZ2sjURqY2MrWRqY1MbWRqI1MbmdrI1EamNjK1kak9HqZ2wRO1wdiWB5vI3EbmNjK3kbmNzO19mNuK3SBkcCODuy0Gd3ElgExuZHIjkxuZ3MjkrkOFlnMuBsfo1nUDmd09YXYXmSclindBi/vxbckC4kcSGl5vg4A8+N6L54/jYnhLBNB7Yre0zUYMMsmbndC4x2pWLRoF/Pdv5Y+iFfFpDoRSTgQrhUWkrNUPYjCET0FEM+bTe94HangCH9zItJAGjjRwpIEPiwaunol7yP4es3dGPrk5nxyGAYx8J2SydZYg3JGzyNUj/SDkcV31zTjj6pJbo4prGj9GhrjQxrLvhaZSv4rEclNiudq8jPjk8jlwVv7oAunoSEdHOjrS0ZGOjnR0pKMjHR3p6EhHRzo60tGRjn5SdHRJPLknC10dmSL5HMnnSD5H8jmSzw3J55qNIuScI+e8AedcNt0j1Ryp5kg1R6o5Us0rONpqFsYQGOZVrUdi+ZGI5XIKCtDJJSrbi+77gxd/flyvvBs5knPC9PFcz/vOGy801oQZlnulC6b4+ExnHPrPCNsVGkamNjK1kak9KKa2bNIbfoLuDr0jEqaNCdOwN/gCMmXbceMmSssG2iEY0vJ6G1GjZUW2xYmWNhfTZSOrObEQmYFgemzkIyMfGfnIyEdGPjLykZGPjHxk5CMjHxn5yMhHPmU+ci4S3I+ILAsmkYGMDGRkICMD+bgM5Nx088C8FfWX3HP1iIIs3WxB7jFyj/fnHuendiQdI+kYScdIOkbSsZ62K6MwDIBtrG420oyPQzMuEDdAV6KO9iKHvifzM2z6vEtXGWPiFpd633d+saTBJiyq0mtd8IzHaUrjsoWMc2ygbeQdI+8YeceD4h2rJsThc48P4C2Rg2zMQQZYyAGPmsFb4+YhqwbeIbjI6rob8ZFVxbbFSVY2G3nJyEtOrERlJMhNRm4ycpORm4zcZOQmIzcZucnITUZuMnKTkZuM3ORT5iaXosH9+MmqoBI5yshRRo4ycpQxS7IZRVm5J4M0ZaQp709TLs/ySFVGqjJSlZGqjFRlPedXxXYYAF1Z33SkLB+HsizheRCdlXTViG/KFT1K4jLv+1Boy2lz61Cv+EtdUpbHZELjsYIyWVmpZ6QqI1UZqcqDpCrnp8DTISp35CWRpLwHSZkv35GiXB5whyQoF2tuhZ6cL7RtcnKhyUhNRmpykZqcNxEkJiMxGYnJSExGYjISk5GYjMRkJCYjMRmJyUhMRmLyGIjJV0qgqQYtOR9QIikZSclISkZSMpKS65GSC/svSElGSnJzSnIyvyMhGQnJSEhGQjISks1YvXlew4DoyLKGIxn52GRkLgGBiswVtBeLFFgq17ArE5H1wE+M+jcqNrJMAH2nJMvbbMK1kr3ZBTl5tGY1RqPIuMpmakfCMhKWkbA8KMKyZpYcPmv5YJ4T+cvG/GUYbqQyLlqH+/hxk5g1g/AQTGZt9Y3ozJqS2+I06xqPxGYkNieGorETZDcjuxnZzchuRnYzspuR3YzsZmQ3I7sZ2c3IbkZ28ymzm2UB4X4UZ01oiTxn5Dkjzxl5zsflOecmnwfmtKj31G2Q9Ij9rGsmUqCRAr0/BVq6CEAeNPKgkQeNPGjkQevpxBqSxADI0JWtR0b0cRjRcoYI0ZxMY1k/gaaYsVAmAHsWVhZkgt2GQWoAnz3327W3JDNZMPds5zp791UFPkch1UpsLsMB2fMaECeHMrKnxY8KJKisz8RzRZHlfEgiMRLuFHAf54X0Eipl3byU9/5ViefrOH7gx8SSyt0izSv34N/KHxnVXH5NCCtlTDvha/tD9ntBRJfSZtsFaRCbyn+geEuMdGdiA8tyi+aP3mK78prIjaz6q7bpYbEPkUL6S0bWS7+CHwtvldELJFw6xVi44b0oi1E/hm6UvVepwAzilr8Zu9G3SP4CyHAGP+RfCyqclVRcCZxTPW/cl2DgSoYu1NawvN+npN6M9Q4zkamO+Z7C5d4k3pyq6O7BpWzrVi4rTjcI9VuTdM1uXW8DsJp3+hXN2R3t/fQOikzBNIYaRtvNhp1VemE8jJQ4rYt2z35ZecAGgEn60QI0DiISEX7cwX7pNuKsARpakMo1JZJv/SdoCuAUEFqQEv5wZsrf4pbO1lBc8t+Tmm+4MFN9UW3YuWnWduTGoTbnREW6IaA1U8HKatjwS+jH3sGMmA5OqDG8lEr0Q7DyA+8zfQJ4AACZfDF98NqLtisZC1niX2ETTtaNjOIPe3NSinv2iPMpABLKrOKhn2/e3arHsmG3jjzYmZmc8mh/bd1R1jPt4ppPtZcMY10/+TFFT5kcwjvpYZ/EXwDji7EtAEuJZJs/UJNDYimnynhCL1qvnj0a41NwlFWiOSfAWnhBqzDa42/m5mh1zrO78hcU/3G85dKbx1F/XJ8gFDkvAHQR0kE243qRVwCHCRgznlL6is2y3dWLu1OsSLaBL4htVu9lWvNm7QfxjPfSzj6SbedO6x/ezGYEagItntlMZ4bb0A0il4IK+5xpkj6sPOFS+zww/fc4B4ALTWCbVC0dyh2tXltUkmINAedB9Yz7/7aSFYJkESCSKJTFLPx5DGVdWFBgRYmNjKnSUPD0bnnH64RO757kaJc59x6eWz1FB3OypzFFWzrE8ct8fY3OW4pFKc+D1TtfmWvd0A9U5k8UZn+RivQFqlh6vPF07iGtpkNK96B4Ao09vP/RT/ON0BM8+bm/yqSnQ0UrNzoOmrjvGfxQUw1SEm3yi+kRlA4OSOqBgYxsXojeFavFwpLiokrWF1WqVj0gBNGOIxyNqAPpD2r/mxI0E9NsEA/eePHV4p8e3dQeX7gv9v64UX++JR0F/+NUdvdLdDcRasN1uhve+3HohruEz6IsT0nWlli0/TP54S04F8agGSGcuCUiWUKhfyGxLVHYQtkU0oRVnYhhT0s3tWIEKBCgGCpAIRm8w8Ep0Am27gRPFj2RKOgQIIq02kZYiqTEliAVWVsRWZE3PnU9RvBKycEYvSX1B4jQ9AuhkQwaY6AmNaJZ+psmc0jRhmalT9QvS01pJv10eEiQfnWOgFBXgBBZdziZH5zloqQGkIGwjh43VKQQxHFRI2WjOgKQRm8NGEb1Koxqbv972DYiTIgwDRVh0s9iCDahlzxp3Elv/oeAoKpa0AiN0hfeEjBV0QPEqBCjQoxKg1Hpxw/CVYeFq4xX/YhcdYVcxZkKnCKKpVBPIwhjd7t+k6Rz4uvrMcJZEjEcG8ySNqkzKGvUdtBXJdZWEKIxiMYMF41RO+G+Xqy350A/YUhBrcPDAAq6+hvCCeqiWwMTNK0fNZSAwXo/gnW1fRreCNfn2NdohYWRb3eR7w4uEEmTCydCpoGvRDethTuFBc3Yw99CcX0Kg0tNO0g4PFr76LtS91YYhskYJp9GmCx31sMKl40dwEjCZrlODx8+q9rRYhgtr6KTcFrRGwyrMazuVVgtt9MTC68rV2gYZh8szE5WLMp4u6CsJnEV0dWP6+DhehsE5PH3Xjx/HGG4LZHCkaNsaYu6Cq5HbQTds4GjFXFG9JYDzkOKlLX6QVyLOtvMTOqaAEbpGKUPNkpX+/jhnCvoiyc53bhfbSUHCfd11TeL8tUltxXca9qOrHt548vjGenwPYMC1FZtzIUva3lW/miA3HSjNSPiBp3hBiCvFVGAEzINOEtQAaAFEs20Fx+ym39GjxIwMfQKJkiadBicYGx20Fcl1lYQhvEYxp9IGJ9zwr3fZK830McSZOd0eIQou1B/m2F2ruhu4ux863HzHCPmfkXMOfsc/qa52QoLg97DBb3s2sxy1Mt00+QuQi/+/LheefRK0RHeNSl2/8h3Tuab0tXdk+PUd9+UZqwQDGMxjB3sXY8S59r38NVwQJ/unYoSnR3kbkVpvc3uWJQU2dZdi7LWYliKYemRw1KZXQ4+HK1YIWEY2tn9hl7svIDknQhED2YmqqJBFPLe9VefyST57te5R8U+vsizJILjRp+S5nQUgY5Y931UXi3FYDSK0ehQo1GVw+17RFpjcJ9sVKrS3SEiU3XdjaJTVbEtRajKVmOUilHqkaNUlW0OPlI1WEFhtNpVtLokwndgSUeWElz8xORKKmkhcrm6X4extxhvzMoF0I+INW1Mx/Hq6LTeP8XVUApGqhipDj1SzbvZocSplcP65KPUvN4OGaMWa24lQs0X2nJ8WmgxRqcYnfYkOs1b5snEpsoVE0am3UemLhO+EJdydTSIT5IlSxeByWHDy6S248aVWSs6CiiHr7Aeid5ErBgLYizYl9iu4OP6HtRVj0gYel4YEiHwceFE281mRSO7iWI9T0IFYuKTL7lFoxBdxVNrSRZ1MRjgF51G6emXREX1cICvXxWNE5ZUy7PzRADnzKZf+J+k/cS0t0SB92Tck/h1sV2ReX1JVonkqfPfihHj1HYcGMeO8/u59ey71h1brn0hDu2rnRQwoX9OU6lP5knX2Bd3Z9IWq1f75n2ZuwGNokh3wESSvuh7cvZqrwXvfkvPL8oemo/5ixplmLsC+O+r/GPVyJiph4xs7TsaCKXgHg+BnZSqbIhsFMtDSEMbsGpuV84HtNHGfQkmgnNUvmjkTvTzeNU7Bg9ODSECxGqMsJpeGQ0f64WhbpwrjRpChyY2XKgkXZPM0niuQaT91g0evHC9jVQKOfUN+4IAjguslBrTEb4yWq13n5qXDGh34cZug4S8zJfT5jcuhRtQs2IABmlYBNdzw1LuPTf0Qidef/OCxqIBXTcsZLv1F01lG2/vGxYh7AooS4ri0Kgxbuw5mj5VF9OSP6vhqxC7ROxyqDwW+epjOInocbbD2Q5nu7qz3clik3J3dgiIUlVzI3qXvNCW6F2KFuMVCfLGJzNNdjGC5uHE7s2eZcPU6GGYG4weTK5sM3lW9POGTQYJGj0KPtusZ8QzGz0o+F/DgpmXxRst+kXik/sfY4A2GY+z5JcLzfYqLXoWqrC14gJulvyifhQG4gx+qB/hQ3A2r9rYFMffTPxD11JQwIz9o34MRt8Mfmg6QsbdDH6oHxFG3EzLACwubGbJL8O7VKQy6kcuZlcbDItE9A6FQCLiMgraaIA838Tr0Lv25tswIgvVnxjWMr5dB6kYjrv3oGhSRzsQI7eDQyAzVKTKqiCBcmSzmuwHZgPO5v7f7aJS6kTATW2otn0g9ovY71CxX90cMCQEuP9+5mTxNp0JHQJ109ffCHvTFd0SAqdtPeJwKhyOTZGI5vQKzdHZcg1Mh7424/8ODzUwXDUidtAVdhCBAojguAYS9j6xU6lqGgSQ12QpiTiCTArHhRHkLeoIRRi3EfRUhXXVgzE8xvBDjeE1/rfv51brjfKTDaE1GjxEBK2tvlEArSm5pfhZ13Y80och8ZFDYo15Dj5VkdnKCuPcruLckMhfGubKFNMgwCHrlSgOt/P4Kljg1jmddSpFctz416B5HQXDaCsH3PZaeJv4sQGTvTObaWQPGIpjKD7UUNx0XhjO1npffMzJxv6mJnMIIMC8LY1QAdNqWoIIjHuF2+3yxlMfgJvt/UIWTK3aeOOdanlGfw5v032PdSYCE10BE/NEGY4bLBz1dnyl0jIZzFfEpiznhiyCPyRii1e7iSP+RRx4/hABCUDSnI3SI9ZGS6CXR83RZ/7xgiysY//JS3/JVnjpV/Bj4a1i1yShJzHv69S6ab9veE8uVUPE4F35KABJlEaU4242KwgYSD+Vp3fkb8Zu9C2SvwCynMEP+dfiKSNWtukgqYIpwBZ80XKo+i0SU7qR/uw11xWxDOtx/SKLWYQ22n+nSbH0z/zy7tr5/PH6P9//+PGzTuuibee1nou49+w66c83Lzu+DifE7E+fPrztazdL3XilH83mqn2lcQCiiBRjP5WcvEBRmtWBWkHI5SL3k6TeRXxQipWO2dzwVhx4FEeuJkrnAbctPC73SVR7M/pT7iqIYmbk//Ivicxn5P9VOVqneevaeKGTZLar6x+mUnlTH5YzWlqgpF7IkEx9bVcVv5JKuCwhEF31uP5w++766vbDx58vdAJ1Vy/uLqI92ruZ1e25+vHz1X/dKBvClw6fyKJn9eYRDhFGN0TS0dL3oklevj94gRf68yRQ5e+QBSogfrdkNfu1uMTILe64zohy8s8UM7EYwFeFAngTivaQNO3Ll68Xha+uYL1Mv1N35mu+FliuX1LcQ/NOeYVFFriBT9bHDVZYciFWp7TZK5V0V8Is12Qk0ILdXr6Sr7FKIiLDv/SZ4t0kD8QsEaDqOd4ueJD/qngS+kSegn9UyP+cDTXZ4C+FdWV1Jm44srcgMScpTbMKLUlDt2TVnsfPS0P+DMXNMmFUBnCZYKLU+RgOGNLWBYU11RarMS+LyHRVtrLydJBpDrYUQhIyKwCxNFnJjKsvL6/JVHWZQNqRSVJEdW7/5EldsuH37iryXjU0scOYViLb5kYlTmvFSSm/YruUL/uM5rEuvL1R6/abJJTuM18nsdz8B42cbklGQMyoMbibTWm6eEC65hFOt7mx9/XSANVLW8KBvQQ0U18ToR0EX8z7qriv4dl3Z+d02J7LH2Cg1ewcVHFe6ZwL/i91ZJfVKc6lCAg1AN4lNaRZR2mTKriE2eKslr8ySk6TSGNmMB/mLKtS6ibMEtAHLfUAt3DVpwHRf498DVqdEc/by2bUry2Rf/qpou53xoHo0TD5Y2Xm0oU/j6GsC5jqvtbZau/WLjQ6R/oO0nc6GLgylzscFs2IfEUbq8fqS8YOt4Kk6ULMlpB1ODCiHbfEcxGLRC6LovHUv5ukDC3nekXeSx94L6KVG3NbQOsz+HHRNJdoe5GjksuiWFgZO0cj3ooRd+WwsauUGWMSv1ZKZJ8YNjfPnRY/h05pyYjaK967DXe365S+w2faXobo0pYOKGRXtL/9EL7/Kj0NfdSQNYbSGEp3GErrXGPvLzzvcsyeWggbhzsnpsVzWi6vqP2oVmdSLUW5uiow4wPGp8eOT3X2aZjyofMI03D9gRHnQSNO7TR1WhGoakYiw0gqhRYimsKR3wEEq4UWDzZoLfWj6+C1z6o+Lf3sIXsMajGoPVhQK3ehJxzcmo/lkw9yk2Qfh4p25bbWSdQrrwqjX4x++xX9yu20n1Fw5cIFo+EjRsOKee3Eo+LiFFYKjwti2S92Ilb64zp4uN4GAXnwvRfPH/sZHUsaOqSgWNr8DmLhvuuze7pltCKDnubbIHEVnDqL2spgdlCNm2sTg2oMqrsMqtWedzgc7GE6hZML08H4VqT/TsgE4CxBAh0E52qbbSsmV9eA9GtF48uDEPnVPYvg1VZtTLcua3lW/uho/GqzJRWG+4cN9zXT4olF+fIZEGJ7iQz2O47rxZ8f1yuPnsPu58lpsYVDOkGdb3cHJ6l7q7phy99AthhEYxDd5cllics7qZ1o07F5cieEvdh5gY47EfS8g7PCEstp68ywpGjcR8Yo9OinfCV22Zd944plBAaOhz2nK5t1Tuy8bn6CgVEidnqvOOO9668+kyXiu1/nHjWuXoaJpVYOKFSUtL39cLHfahy+HgxljKEjho4dho4qN3hS4WOdcXpqIeSS9N2BYed4Se/bDyNVVtRSKKkqHsNJDCePHU6qbLMvIaXBEgPDyoOGlcrZ6LRCS8nEQ0ZNqfONYpOr+3UYe4teB5i8jQMML9OWdxdc9lGBQ9eBkXwxrMSw8gBhZd75nWRQWT1CTzekdFnfuwso8/bTcjiZLxyDSQwm+xJM5i2zb6GkclGBgeRRAsnCDHSqYSSfbIQgknd8rwjkmqyoqm9y70EcKWvogIJJefPbjyh7r8+T0Ia5pDHAxACzwwBT4xVPKsqsOWBPLdSE6w5JPbz/DvcC7cebGnNqKejU1ICRJ0aex448NebZl/DTbN2BMehBY1Dd/HRagah8KiIjSCaCrJ9g/+wWcHpLs5XdL10YDAYmM6m48Homvwi6bEMSa5nmmxzNH73FdlUYYOXyC9kwXh69oGrltCCrV3paO/klW7ClX8GPhbeK3fJ6SreWuuGtriPZ5J0Ju+DY3WxWsMAmTSYD7ILfwhy70bfognZvBj/Kt6VnVTe+2DzfhBoLURiZkX2Vvf5hIVmA0b4US33Dh/wX3eLuNnSDyKXDk6/v5GttxWJQ+nCSiMwuJBz7mi6dbqG9N/H2/qvZHfDdm6BkYNXQkvCW/SH7XRM5wMeq6+fzxkLKyH+geIvaAHmY/qu62J4IkjziBdE29JxHN6Ii+Rdpy0QYB/J3hT7mL7YvTgBcx+ncw62zNgSULTY6uzC6bP2DutY7efE+dp7/4q42j+5fbCpsZ3P/7zYMsg+LlvC4nitjrJfytmQBw9Qu3vLcF4N6bX0MVjvLte7iTM131mRNan72ycd0CiGL2sn07gIeewl9orm7qaQkjv7epcvV6d1f6St85XGXPbFxXwLytd0/zKxs7TrYLOnq3pdLl6X46X9Z/tMmJL78iYRalxapYf6NAcyB55OQKLQ268hndmK54cMWnrNe3Mhy53MyuwcxMeydpOQHEhKRwN56uP7ljcXHKw0gTdTAlrNcBwH5MBnwVA+iyC3xm5n01uoW6hNQHYP68A7vVhBHvHG7T6jjoG/TdpzEdxpP2jQSfEtCwlvyC1AO4N//TfQAg3Ji+KwdrF8mU+uPIrQJsVNhACtEK75yoY5Sy46eWmahAJlQEjnWWskwX/lDuJn/xF9XuiknB1Q67UTKUhRUUvW954Ze6MTrb16gqZsuoXj7ZX7WkftB+bivmFnKs0nVSlE+XvPNskUfp29fUe35XZu0IJNKRfGaVpxXSaFy8ctXkgXF1WKRYJNAI/CD5Tp8omAHAL98h542335V0Wf5gJuUdfHouUAnsG+vbv7TuXnz93dvP/347kIxXDMXY/vRmrVuMmVyy75jY/P8fCpZoBFHMck1lbj8eLuBxa3UqcGKm4wC2qfiFgpdjVcuWcttsBWhndGmiTAiZ4XBr1yzMpcudlv+qGgfs6ItGW0LczRYkNuQ83eAmpI5twFOc+PFV4t/eqSTz15fsTOxjSOC0Pqsmu6BDzfpekP0ww3v/Th0w12ycacsD5KoRjZru/3AbI/qV2J/9s/kh7fgm34GzQi9Z1gCuEso9C88X7GyKaQJq6MAewO0OY2XGA7Mh9aOqOOgUUeiOSc14nGjj5IBdAgQUlptIyxSUmJLkKSsraeBTKZjwAieLLlro7ek3hURzsMhnBLzNQY6UwOZpb+pIc+SfcxKn6hflprJTPopIqmIpCKSikgqIqktIqn6WBoB1X4BqrkAhpiBqL0GIJ4QbA0BalU0d0So60AUhpDUaQKwwzY/MzeCsCyOAYRlDwLLCrJ1EKKdmfmnQ6C1VS1odk+xtvC2rirW9wDhXIRzBwLn6i0ZkV1EdhHZRWQXkV1EdjmyaxykI8jbs3vSVeEQ3JQuV2ojKHF3uyaxHPGf23nMg7r+Ir+Sxo4K9x2Asnoq6dOQoslI6GuKQcTg+ozB7ciMC5Uwi0qqGzsEpx5lhwHgdPU3hN/URbcGvmlaPyDoDcGt7sEttaXsm+ARsSLEihArQqwIsSITrMgoIkKkqG9IkXzRToEiiUZbQx4K2TCHARcVGj1a2KjnyhsYfDRMadYZIQgnIZzUGE5KEikjrmQ67A6PL6na0SLOJK+iE7xJ0RvEnRB3UuBOcotB/AnxJ8SfEH9C/OlQ+FNlSIU4VM9xqOJqvwRIFVTcBNsgJvDjOni43gYBefy9F88fe4tHSdo6JhhqAKrq/rhetCIDmy3fGPs9UtbqB/FxzncOV1EGQ204Jzv7YiqImR0EMwMjXxGbdUJmtM4SrHbkSJl6HB8EINNV3wwXU5fcFhymaftpHHws+0c8kXhA8ExtX8bHEcsanJU/wuOBCLkh5IaQG0JubUJuRjEeIm09Q9rkMQLgaxJ9tofVfKYB3UBwNdbY8QJr/VRW/3ldA5aiyUhAHhdiUs0xKSZGBKVUo+wIqFSh/jZhqVzR3eBS+dYjPQsRJhXClLMUpGUhRoQYEWJEiBEdDCNSRUQIEvUdJGKL9jJKxDTaAHn4wYs/P65X3k1M5qK+wkO5Ro4IFuq1cnoPBw1RejqLR/gH4Z+68M+DF5OIgRiSE4EljRv1kQ2qQ6A98noboTyyIltCd6StRVQHUZ0U1ZFZCKI5iOYgmoNoDqI53aE5FQENojj9QnEKa2+YP0UFNsAF3rv+Ciazd7/OPTpK+wrclBo6IvCm90rqPYAzVAlWWT8COQjk1AVylsSWnBdiTI6XWNO4wRzV4DoEoKOuuxGooyq2JWBH2WoEdxDcScEdlZUgwIMADwI8CPAgwNMdwGMQ8CDI0y+QR7IuJxZRUmQLOMLV/TqMvUXfoR7ezBECPT1V0GBgnmHJT2/3CPEgxLM/xOMyW0KApzywDgnvFGtuBdzJF9oytFNoMQI7COyUgJ28jSCsg7AOwjoI6yCs0z2sowxwENTpK6jDV+ICpMOV2AAv+Mwjnb4iOUn7RgTh9FUlvcduBiY4hYkjWoNoTV20JpHAuEGawkA6BDpTqrIRLFMorSU8pthGBGIQiEmBmIJxIAKDCAwiMIjAIALTHQKjDlMQeukX9JIsq4n2E6U1iOvfusGDF663kWpu7QfiUmjmiICXniuo+xuiEvfQ4F4o5gNo8xuXEm1IB7yGxQC+0LAIrr2GpYjOtLFoQNcNC9lu/UVT2cbb+4ZFCPOXfgVp0BiycHc0faouphtYcphuRT8dDOfWO/Rp6NPQpyF231vsfpE4WGdJPey4MXz5dHMIKF9VcyNEX15oS8C+osWncRujiLmxOxg1DydWavYsm4ONHgYPZ/RgcjW5ybNFZM+gySBAo0dhBjTrGZnnjB4UZjPDgtmchZdnHm4XR+4JjO/NTBHC5JcL5aO88lmogoWKS91Z8ov6URhkM/ihfoQPr9lcFd1IEUzxD11LQXEz9o/6MRhZM/ih6QgZUzP4oX5ERG+F33VlsuE0S37B+0txTw735HBPDvfkWtyTq8TocGuuX1tzxaiZGENBhw02gm7idehde/NtGJFY+CcvityH3t5HIW3siHbtBqGsQ+DctOPKquAal8hmNdkPzHaoWoqiO8oeyZCVaDIQh7Rf0ns7Qlz6ELh0BOZMquNadbhhjBue1o3xQ4DU+vobQdW6olsCrLWtPxXYmnYKwc/DgZ86q6oBgdLXZvxfBNkQZEOQDUE2BNlaBNkMgzyE2voFtSkCAWIZUoU2gHKuyaAYCuwma+uIULchqKr3CQsGLESDYYCJDBB0qgs6hcScEHPKYz6aIXYIyElbfSPESVNyS4CTru2YBgExpBRD0hgKpkRAZAiRIUSGEBnqDhkyC4QQGOoXMCRfrBO7kKmzAdZAwgviMbfz+CpYDIqaVdnwEQFGg1Ni91SbhbeJHxucNe0GlDoVRdUdhMOhaB3RbhAFOwQKNk9M1nGDhYNELAkqZTqqD4GQmbelEVxmWk1L2Jlxr06DuEWdKtK2Dge5mdqXMYWLanBGfyJ9C0E6BOkQpEOQrkWQbo/AEBG7fiF2RoEFsZlKVWcyIOPPuvtMozweAN1Zczegwx48luUGO97SiDTVunNuuMnfkW4KxWxC7xkiD9diMaO1JBO/tVjDmCZR4fv1mseVpMSFFYc7+CJXQjKWbOvv6xdSGIlJX4icXVIoEShpy/olK518kjwvFAETIrxEzCQTFm/BZ8/9du0tvZDYJmk8NE94U4x8Qc8whxMnAYVxE3Kh7+QhZf/Xz8T4aQRlRe7Si3csTKMNj2gL8mKWdt6aLGEJGENzppn25ysy1Vi5+iepJsgSPn+41gPX5Ac+GbMTafa58tBxN5uVP6duV5ewTDURXmWvf1hIQmjqtYqlviGice9X3pd6Eboc6UmeTzL96h4mn3sh6Y79jv+Sxv7J6hYAlOgm3t5/NYJ0wO6qZJYu8JJfsqaV135qQMkkO12tdZcCZZbP+XSUsDmIvEr/VTxDh+LM8oJoS7zUoxvRzv2LlDqBr2Z0vax4V8xZNBN7XPTdXFvUU4ElcTtrgHPTEruASHODX2/Cbexd0H9HtD8xdL11DzsH7pPXMJ9lZTLWhT+PoSyyVCIFHmX/40QNQTauh7PlcUq2x/dQkq2RiK5nc/spkWxv5MJyJUUNa7ckNwQurEPvq9B0BedGYd/JbpyI4/8QmyP5+hptgIhFtbTJkWvdaWxkgKs0StRZzrCKmx5db3qI9ma8sQEancGPi6YZPKevKseL4D9MHbli4HDYY8IAyOSwvhc++3MeH08q831WzjbsgCJkxgy9pfi47aQfK2RhK1Z6xsAlrZvPPLPCroy8yqnNUUTcicKdKNyJwp2oE9+JSpDvtragNB57wNtMg9pCojFUsqBpkrbRi68W//RIJ5+9E4BLxe6MKfnmaWixewDLTaTUEMVyw3s/Dt1w5+ydqFFiqvbP5Ie3MMvcyBz7M6wW3CUU+hcn8oga1Jt+pAmr46QVPWnz1Pie4SC7ODAQaD45oJlo00kNe+SAs2RUHSRTqqzaZglSyyW2lRdV0tbTAKPTQWCESJd8uOHtWBKXi6D2AROwls3XGNtODWSW/qYGW0v2MSt9orvmSWImM+mnCJ5Xg+f6pTVi6IihI4aOGDpi6L3D0KsdN0Lph4HSc1EipNMVNNMAkxUi2hMD2RU9GxHefnq6RYTxNKH30ViqmXNCQB6HCwLyRwPkBRk7CM5nKLneaR0Cp69qQSPIXl94S+h9RQ8QyEcgfyBAvt6SEdM/dUzfeM2O8D7C+wjvI7yP8H7v4P1aPhyR/sMg/crwk5ixQmGNQOLd7TpN4cTXJCcB/0v6NSrw/7T02vv7+UYicJPxdZKX+SEQewQgdkemeCdLRMirGz0Oqx56h0FhdfU3xGDVRbeGwGpaj/f8IcIpIJxqS9n3or9RA4ZGCySECxEuRLgQ4UKEC3sIFxp7cAQLDwUWykMkihVKtNUaolRIZn1yiGGhf6NFDk9HzwNDEE9e8HXGHSKKiCh2gigmlzMgtGg8Fg8PMara0SLUKK+iE8hR0RuEHhF6VECPcotBCLIhBFm5wkIoEqFIhCIRikQosudQpJEnR0jySJBkMcYqYZMF9TXBroh6f1wHD9fbICCPv/fi+eMpQJOSbo0JkTwtrXZ/LDtaEXfBVnrsQFOkrNUP4uMc+R+FTg0G8HAO+/fFqhA+PRp8Coa/InbshMyQnSVY8thBU/XgPghWqqu+GUSqLrktZFTT9tM4C192mnhI/YA4qtq+jE+olzU4K3+EJ8YN0FejJR+Crgi6IuiKoCuCrv0DXY0dOGKtB8Ja5QEZIKwSXbUHwbH1yOkhq6z28UKrg9dr/0me4xC4yfhCUieikt2gkkwHCEsqh94RcMlC/W0Ck7miu0Em861HriZijCqMMWcpyNFsihKqFkgIEyJMiDAhwoQIE/YdJtR5cMQJj4UTshCpDBQybTVAlH7w4s+P65V3AxP9CSCEuf6MCBk8FT32HhE8cUHrxhEigIgAtoEAPngxiU2IcbHwcuTAn2ykHQLwk9fbCOiTFdkSwCdtLQJ7COylwJ7MQhDQqw3oVaxvEMhDIA+BPATyEMjrHZBn4LkRwDsMgFeIcGCRIiqnAc7z3vVXMEO9+3Xu0aF3AphdqU8jwu1OSZ+9x+5GIOyqMYUYHmJ4bWB4S2JfzgsxMMdLLGzkOJ5qxB0Cy1PX3QjPUxXbEqanbDXieojrpbieykoQ26uN7RmsfxDfQ3wP8T3E9xDf6x2+Z+i9EeM7DMYniYCI6ZaU1AI2dHW/DmNvcUJIH+/RCHG+4etyMCjfyYpaP5oQ4UOEr12Ez2X2hfieZLQdEt0r1twKtpcvtGVkr9BixPUQ1yvhenkbQVRvb1RPud5BTA8xPcT0ENNDTK+3mJ7WdyOid2hEj0c8Ap7HFdQAAfrMY88TgPGSrowIvzsB7fUeuDtdGSsGDkJ1CNW1AdUlsho5QlcYXYeA5kpVNsLkCqW1BMYV24goHKJwKQpXMA6E32rDb+pVC+JuiLsh7oa4G+JuvcPd9E4bAbfDAG5J3ELMNFFIA4jmrRs8eOF6G6nWLoPD2Qo9GhHcdjq67P6i18ShNLjelblY2vzGpUQb0gGvYTGRt1o2LIJrr2EpovttLBrQdcNCtlt/0VS28fa+YRHCjKdfbBo0BsIrTZ+qi+kGjD55D6SfZIZzzzW6P3R/6P5wx2ZQOzaLxOk6S+p1R75zI5+DDrGBo6q50T6OvNCWtnMULT6N+9dFeI/duq55OLFSs2fZxGz0MEy/Rg9yuzZ6tggiGjQZBGj0KEyLZj0jk5/Rg8IUZ1gwm8iyh3Hvruu9O7knMNrCy2GSyS/qzSle+SxUIVDF9e8s+UWz4UUG2Qx+XFTu381VIY8UMxX/0LUUFDdj/6gfg5E1gx+6jcPt/Qx+qB8R8WLh96rNSFJ18ssF7sRW7sRWhuy4IYsbsrghixuyuCHbuw1ZI9+N+7KH2ZctohPEagv6abC1dxOvQ+/am2/DyH/2fvKiyH04hZvHpP0a0Zbtqen1EDsXVEbKquAawMhmNdkPzMyoBotSPsoG2Uj0bTK8h7RZ1nuTw02JY21KRGDipDquaYcby8j3JnQD/xA7FPr6G+1T6IpuabdC2/pT2bOgnULk+3DIt86qauDf9LUZ/xcR1mqE1XDNhzgr4qyIsyLOijhr73DWGh4c0dbDoK2KsIuYsFRZDSC6a2LpJ4i8yro1IuD1xLTa+zQ145C3weDC9DWIO7aBO4bExBB2LMB+mnF3CNRRW30j0FFTckuYo67tmPwGYcQURtQYCibCqQ0Omq2LEBtEbBCxQcQGERvsHTZo7sARGjwMNCiPjIgBy1TVAEIiKw/iBrfz+CpYnCo/s7KPI4IMT1nf3ZPoFt4mfmyQQqAbWHKEOq07tIfD0zyiiSEOeiwcdJ6YsUNE7iAbU4ZLmg71Q2Ck5m1pBJiaVtMSemrcq9Ngb1JPi9zNw4GupvZlzOOkGpzRn8jhrIZp91gnImaLmC1itojZImbbO8x2T2+OAO5hAFyjkI4Yd6UaMxkA1sNi6DyLtJRJqQArwHxS5czTeSr5JUNMylNYGdCgqEN67ZDnfrv2ll5IrMaznRto8mVBcDDt+hBLZjjBhUVcqXV2T2ziLAMLLHCwJDINvUIJ0Y7EqUT3cyvaPrihRUawdbch5pQUSKGJbbAiYrRevPNSAS9JE8AWwvXKWq3XmwuiYyIwf/5ogeZBwTuoPKuu2Ix85bBMpF6uhHMkGeNmunUmX2HaDx7xRa8K/lzIOad23/mlytwA0UgS8JutbrVZveyCCIRW20zcDgh5MlWWQt1tWlSmSsWSllkJGPiMrtQksZixQMjHXkiGhP0h8GPfXfn/8oxEQlub+sl4tZtI2vVK8qJuvEykmYFtx91sVv6cihdyg/FP6SRyYaX1vVJ40fmKLG2sZETmM394MPH5pOuOI6+87J/zjam9KL3KXv+wkKBotFfFUt8Qd+Der7wvX2qBdHqEujAEpA+n5vGO/5LCf4kiaYx3E2/vvxohvQdwy5I5vZ1VvWJLS+6SZJZLysh/oHiL2gB5mP6reAYESR7xgmhLJtlHN6Ii+Rdpi84zsHfFbJczUU7FpQfXMZ2OwP64dTbYiqMldrI108Ca6++u0n+Ps4OaawKMvta3Sweuo+63qwL3yWuYCb0yjf/Cn8dQFpntSIEm+1/7GMapK102XoezLTpYO+ObqmKgY01ItEAD0/U2jnz4F84WgZCmfLNUtqGaRER/pYWxPVqAHHI7tLIN2j7ut+ZHwkWt9ZZmuxVEVLHXSnMbSfdSR7OVKrqAQ2yX5utrticqltXSvmeueaextwnu0ih7ezntPu6Ddr0PKtqb8V4naHQGPy6apnWf4n4b7rfhfhvut532fpvjcH4B7VNr226K4HDgW2sSVDqNafZc/nPpzwQ9nNYOHw0kklm9SfpkL75a/NMjnXz2hg8Hir05LiootqQTcPA0FNc9duMmQmoI4LjhvR+Hbrhz9k5mLLFO+2fyw1uYZTdmfvIZVivuEgr9ixN5RGHqzS/ShFUdKGkPqx2JRWo8zHBwTBwLrY4FRFd7hq4SxTqpjY8bZZWMr4NkDZdV2zBbeLnItpKESxp7GghsOgiMYNiSOze8J1TifRHJPWA28rL5GgO6qYHM0t/U0G7JPmalT3QXXkrMZCb9FBFjRIwRMUbEGBHjFhNva4Py0wOOi1Eb4seK7N9iqAQ5vwW5NUAlBe7zaSHLio4dF2RWNKoTvPnkNItwW6/gtma2PD47NXNMiE3jYEGYumcwtSAtByHrmZknOwR6XdWCZkC2vvSWMO2KLiC8jfD2QOBtvSUj0o1INyLdiHQj0o1IN0O6jQP/0wO9NeEg4t9y/FsZgxGTVIizEXi6u12nyZZ4GHkKoLikW8eGxCVN6ggQPymd9lEhYxO2ybjq6+2Xe+gbgcneAZM7sgxxsuyBvFFjxyXVo/EwqKSu/qaYpLrs1hBJTfPxXkxE/ATET20phhdjIoCGABoCaAigIYC2D4BmFGOdInymCFkQPFOBZ/I4gWJnElm2hrIU4p1TQ9AKxfUJSSs07QCI2snous8KGqvw64y/YSFuRnaAyFvfkbekIoTgTIfp4aE4VTvahOTkdXQCzSm6gxAdQnQKiE5uMQjVIVSHUB1CdQjVHQiqqwzWTh2yk8Q8CN0ZQnfFQKOE4RWE2wTfIdb34zp4uN4GAXn8vRfPH08AwpP06sjInaRF3QB2J6XQ7s+4RiviKNhKlJ0DiZS1+kFc60Do/iofmToNhu1wDk33waAQS+wblghjYUV054RMec4StDdyBFE93A8CHOqqb4gXqotuCybUNP40DhSX/Sie9D0gqKi2L+NjvmUNzsof4bFbhCIRikQoEqHIFqFIo6DxBBFIRYCEwKMCeJRHJQA3SiTZHij1mcaRJwczsm71CmdkTToE0Dh0nfZRIWMTtsm46j3zz1zfiNL1HqVjskSYTjUaj4DTFepvFajLld0NUpdvPhL5EHNTYW45S0ECH6JmiJohaoao2aFQM1WMdfKwWRayIG5mipuxOKEMnDFZNkBZfvDiz4/rlXcTk+lv+IhZrjvHRcpyTekEITsR3fVJAWMRrm689B0BM9ArIl89Q74evJgES0RpTgRaGzfgJRt0hwC65PU2A7hkZbYEbEmbi4AWAlopoCWzEASyEMhCIAuBLASyOgOyKkKj0wOwShEHAldy4KqwzIeZWhRdA6zjveuvYN589+vcow5h+FhVqUvHxatKzekEszohPfZNEWMSctUY6juGZahjxLF6hmMtid6cF6I4UgPX3LixLNUAPASepa67GaalKrclXEvZbMS2ENtKsS2VlSC+hfgW4luIbyG+1Rm+ZRA+nR7GJY1IEOeS41ySMIAYYEmELeAkV/frMP4/7X1bc+M4ku67fgXD9SBpVs0+03vOefCGYtZTlxnvVHV12K6oM6fGQdMSbKtLFhUkZbdntv/7ZgIgBZIACV4k65Id0S5ZBnHJTCQyv0wm2PRw0C65oN3AuuRkNop07T0Hd4sJx0Pg8p2zLwhXKXcJ39pZfMsXfCN0q7j1tolt5UfuBtnK9toxrpWbMqFahGoVUK2sjBCmRZgWYVqEaRGmtXFMy+gsHS6ipXgghGdV4VnS7FfQLEm+FkhI4s/sP4iVjPa66FUyi43AVvvPrB0h+xGQ1LAtdh2aKmckYVI7hkklbDhuKCq3x7aBQRWGbAc+5brrCHXKT5LgJoKbUrgpJxyEMxHORDgT4UyEM20MZzL7OocHMKl+BCFLemQpMd5BxhJytQAn3vmLexYGq8h0gO8boJRb0OviSrnJbAReOhgObv6iv0SftbjeTygtPv3WvURLWABr2U3E5nctu5B8btmLqv1bkwZ53bKT1Wo2bUvbeHXbsgvlwC03eS0mA56GV7Km6m460E3Ho3fKD5T9ud2UlB4pPVJ6dZQexSt2LF4xTbjm3XG2HXfcQn8gbSN8YRq5XRRD32tHwQzDlA/jwl0VaBTX7JY0TsTUrq04pq0a42Fs1VAKtlXbPJxpMWUkoFVTPCTtVgZHoVVD5cCz7Fgca3Q/8vYiV3pNYH01cgqLJh9GxqZy8HFowp7y1vA4+WBuiptsjD/MTeT2Gk9MDpAWtlV/KZspMm4s/jE3w501xh8lC4E9NcYf5iYqZK18LutTbKdx8oGuqKY4JMUhKQ5Jccju4pCVeN/hhSM1aAFFJfVRybyLDpKXo16LENdlHITsgk1WYQSO9ycWRf79AVyto13W6wYstVPaSNjywHi6DRyfk8g4FF5xFbliJPde8NNb3v7k5olcBy9tIw/Hxmubbb1PYaPdFjcC6XcMpI+QdzCQZJ4nBei4sfoyXbANxL58/Ha4fVnfHaH3pdM/FAyfL4qQ4O0hwWVSVQMP5o+N5b+EOBLiSIgjIY6EOHaHOFq6jYeHOxrdIEIf9eijwfcAYdSSsgVsdQH78PCQSN2qXheI1M1oIzjkYTF0B9lxZKS22FK7Xs3DntkEwu0YCBcC6wiDy2JgJTtxGxBc6fDtELiSrjsC4MomT3VBCFNLMbUSQaEaIYSUEVJGSBkhZRtDyuw8q8MDykyeCuFkepxM7x6AJOoI2QJUAW8GdPRqEp8tpgeavFe5xNfFzyqntxEw7YD5vvmMqylbxg8t3rzeCP+Pmbd1t/r+JPftgqgRdrhj2OEk4aPnL6YepfNpsDxbTbANXNF+Lu1ARttxOkIcrZd1GOl/XBNT8t/2gEpb+bJOBOQcHPOflARI0CZBmwRtErTZHbTZwO08PJzTysUi0FMPelr5NSCylURe02CNiiCimiV8sUhLvtSgjd/XM7wfB8ftaU8jKWK/DbSVEl1//uy/RGLzyxFdvJtstvBWQPz5YKg1Hw2KiXe5BIFGR5trPG3P8yBYDvQHBu887SZx/zWNs98MXU5tOc5Qxw7u/W+UH/ifwBhSLPjPIJiXLHyaTYBF5ws4D9hX3uItnJ3+7Zx9s214waLVPO/I5/AbPLV1U0/ICMcDtNBiUesmXgLulDfKIj+qKFouJSurJycnv7AQjyLHXzgnM/6YoOaJI8QGPPtkAjkk8oZ7vzd4uAfSWjp10JR0gsdZHLPpKAV/+pHcFlkocwFGgTihoQ9QMFM3P7ucTvnKHJjssx9O09H9eQCnvTzhZ4sFC+WoN87g+WE2ech14c9B/YFxAMc27hE0S5Zofk2HrvMLfIB+wmB1/+Dwh9kTC3MdcGrhYDDh0IlWyyWo1anzww8O+w0+TmDXT+bYER7ODyz39I3g4Q3sAtSybM6nDir7Hjrj04IjjznT4Bl1H/Mf3eNVLhrdoWiLkdz1I74Bx/ijZzgh3ySbxImWbDK7m03kqRWtt0NVXGWt0nhf2WnpcXVbTP2CW5FliPpaC4otbdP0ao212nXdGbJfFanj/2qjcZtC3f+QH2YDfmd21IyVIBcsKy33jPEdksGNy+BeCxX+t/AfWYviy5XFx6ezSYz9gJsAnZX01kjCSYI3JcE65dow/unRhnnNDbOZYJ11oK77IJ0qksOWY1UF4bJj9ZrG2NRu9PBvvSBaZlpFCLR5kGxLATI5DO4lcz1lYxHsXusAmj54ViNw9ppBs2YBM22wTJUjq4AYcmyMPyowVHMR5QLS+DXBBdZ5IiNwq+fOya0fshMHiQGKKCy4vln370Y0HDmrxZyBu/zM+iFbgw6oVMIgj02imzkCP1l45w4ikOhkv+BwDtgWMR7VE/DK7/0QPXXdFBRHNpdw8iavh5OZ8e5P5Ny4E32Sm8R6/Xk0NaGGc5N65m6vEDjJHIWJPJ5Whu4V1WtvlBgi9RXYQiHuqOIMykyqsAYLzKEwlAZ/0IxYgkFkBs10W4JHmOPFAp/QmLC1gH6rsEhegYCKKtc/g6Ft1JvNa4lTaraeL8D08Oezf7IaApUSPZX0eP4y2D8i9rYXIm8Uo24ant5CaLpxWLpJSLpVOLpOKNocJczY+Hha/xIGcVCU9Xxo9p6h2YverId1+dV9WbpfKrfB5iKmtQO4Oay3120gs4MgpimAyStrJgZZA+TuksVn018ZLOiJdQl/7C7cq674mFDf7Lo7BH+PR4T2HnzyEz61QKD88HYWh3744jUuAazZgu7P8INN7WoChxgHheXfYYd/9CIGMmC+AhCGn9viYDU3CW2CYtXXIm8J96Wt18XWOzgkWsOMTQPS2iEb49Ka3kyeX52qzpo57i9InW78SqS6sL0rn9DuRgK6uwe6NSJphXenzB+nn/TeaoH348I3IwOqpRGBsfbbowbT9xXW7gRrro0zD12zQUugcl1QeU9pSdgyYcvm15yy4LLOeq+JMYv8WQ3GXL199uttHmNa8I5jzeDDeWtrdpzBPBrghgq0cXwotGHxxwRIG0nQITZ9lDJGWNmhY2XNtw5tjTI8q1wrE45Ne7PjvXlwkHb5Dto0ul01emOgu7zjDjDvipkT/E3w9yvC3+XSSUg4IeEHjIRbGcoEitcFxfefrISPEz5ui49XeAV1oXKpszRgea1tRbj5NnBzpcywl8fQDexqBHW+XAVpjSqpoOmN9jYQvYagxwXQawnQKTxPMkuQfydCR0K1fbDcrB+PHipvKtMHCAibpWTzcHDZ2C3AYHO3XVTnKJ32HiDBhLt2h7uaJaESdaVKGVQpgypl6BHdSguR8Nz6eO5+E5XQXEJzLStplNrzXVXWqLGfqNLGVlDcFyCDt74tQPKKg7gaVrWGw3I+OyEYXUG5ua6OF9ItEGJj0C7JMkG8nQkhCdluQL56PUrQb0tZP3AIWC8124WCTXPoCBLWd989NGxYBkHERwsR6yWCoGKCigkq7gAqLrUwCTJuBxnvL3EJOibouBF0bPAHNgMhW+0vgpJfA0pO1KsRU87xrgkeBzz9GCzuL1aLBTT9wOLJAyEkLSBlDT2PCknWrr9LAJkElnBjXnZoDtrci2ePTL69GRlHmi1i69f0m8kvyee2IWeznqV6HDuwOw4PrTYL3MZB6rKhm2PT5l47gaRLJr2/ZSuK24rqSmwAvDbLjlVRiSKXxsWv6A5BgrsJ7raEuyuNWkK5a6Pc+01TArcJ3LYFt0u8hs4wbevdRFD2NqBspO8c+OGFgiHeHXIEAWwNo9rDgALqOJIa0bqlHzHGnBBgcyDzMUgXiQex3xosyugcyuxtKH2HjpFmpGTLIGlu7K5Q0ky3XdT3LZs1JeweL+aZkQRK1N1/DPHVytRW2zKE3bXE7vaOqATeEXhnXaK2zKDt6i63GhuKitO+DoAneFdE8ASvGoAsf2Hx14dgzi5jP2aUItUcEMwQ8piAwNzCOwQASTYJTmwoZCRE2wIldXqPwMiasntwIKROKjYNPurHbAw66rrrIidTO01CGY8IZdRJAKGLlBdJeZGN8iJLLDwCVeuCqvtKTAJTCUy1zITU2uNdpUBa7B/KfdwCdMqBbmQE8Ag4gcaXypkGaNQHfzZHm+v9bxPGRY7AhOZoaYGYx4SYahbfIWpKckrIaUthI2HaJoJq0oWEojaQ44NDUk3SsWk01TxuY0TV1GUXqKpxuoSsHhGyapICQlcJXSV0tRG6WmEBEsJaF2HdZ4ISykooqyXKarTXu0JaLfcRoa1bQFvvgBceHlCgMyU3QGoKHGqBZp3dBmHMpgQ/tMdcJSmPEXFNl74BvJUklNDWBoJGgrR9pDWrAQlnrS3BB4uyZiVjWxhrftTWCGu2wy7x1dxUCV09QnQ1KwOErRK2SthqK2xVa/ERstoUWd0/chKuSrhqTVw1Z593jaqW7iHCVLeKqfqCFwqiKrnTAK1KTvIO0AWTq14LBKgHYSYPbw27zLjG69E7hA/3kyGvTN4q8r1xzhdyq0XSyEYDesrA1Fjccx8Btyg4XOi4jJzBzGXuKNfFEtUp9BJF/j1z7tC7cRY+/D4coUUfPQQr+AZ3et/zpsHqds7AZgW1Gk2CkE09r5/r8MkPZz60ilBX+E/BbOr4ixdHWDBgBfHeUaHczWeTOBLTROUgVtKP8hP0Q3gASBflvBDn6oFPKmLzO5jGuiEeUtwzesIRQcmBD/LLC3QO6i7I9TFbTGcTTJ3noA6KY6q8sJPbANYqv+EKEkgCtMh10k8Eue+gbQinjnsIcm7QRzuEJNbYWbiNWBjCwqWse9FquZxzYG8w1LqQILaDbyZzPx6i4+zEKFzfbJHmUT2g+fq63FG4O+kni+4LeU3cNJg7iO0KmHULe3jywKarOZytd2A/Qav+v/KA4dD1PNyXnvd733ma+c6NsKe+gUK6dpMOBvzXYUrpwSRZlvjDzUlP50m2WcPEX3CDE5aBomC7hpNer66F3qvlP32rAerX2K/XxZFMQjs2S/OoV4pMHRiqnVNPm4azC8O1wJvzfe0+0FwFvNYCCjSwtQW6lvP0oqX/vBgoSqkrQCTDMhtsxBZGGh4X7m4nCTsnCHKP5rao1aVgnMkdi8z+uPTp+T1O/ZYGHuM7f3HPwmAV6Qh9qPdt5BZ9TMlLhaV3iD4clSzt/X2yCZba8BZZcXhwyrTqQcpf8y4Ql2jxuBSZFj2oKHMrUiAfW3SwWs2mbegYr25bPK7IXnkUqGISfsy8knWUd9FS1ZEq0+FS+tOS7uQmHUo6lHToIUJdeo23acTLNGrjBE59hx3ccWSY6f5eAq8meoir3w0NEymsbic2SmVD1LyVjaS8VrbLp5BUTBGJVNkMNWL1KkDvVTZStJtFh0KHrRtS5m1Xmbf63WuFuKWpOMmHkSHmxLschzpgJW+2jJMP+ma4Qcb4Q/9nuTXGE53Bq00LUn8xzQyZMhb/6JvgrhjjD8OkYT+M8Ud1zpHy2dSX2Arj5MOILgujy8JsLwsrdWQpK7huVvD+kpOygikr2PaCMIPX19XVYFabiC4F20YQcZqwwuMpiREITI47DeJAl3EQsgs2WYURePCfRObMcUQWtUs/pviigQAdRhmPULoOACfnXDJ2j3cTRq7o3b0XouQtb39y83y2xS2biiGJmRlOLNNtFA3acSk/OIy+TBo3jdSXj90Yry/rtgPUvnTW+4zdi3dqCCnuHCkukxhLvJg/Mpb/EnJJyKU1cmlhgBF+WRe/3HeiEopJKKYtillqHXeFZdbYUIRobgPRjJAhQGnJkeTFPZAhLasaAFBY/3CTwMCxlZLV0fOYIFP9+jtETElgCYbtRORIpLYMuZaoRio020ygDw4ILZGRTeOgpUM3hkFLeu2i+GzZpKkC7RGhmyWCQGVolQZUhpbK0NoAnAK2rbYMCbWti9ruOU0JtCXQ1rIgbZkd31VVWvvdRKVptwDYIp+0eK2OTw3QL9C/sNlXk/hsMT3izNRKMhwT5GpBjA7x1yOXwL3P65uyZfzQ8LX+zsWOxMoOOrXVd5S5ugMSfnCgrK30bRqhtZ9HY7jWdogOMlitV7O/2ax8J1Iua/dor63sWOW1ci6N+U/KaaWcVuuc1pomGyGldZHSQyIwwaYEm9rmulrb3XXzXqVG08CoDbcaZcFuA1SdJMzx/MXUM+fEVjJRrHkyh83peJdsfveV+d8v2B0LGSr5zG+guNeFBdhdeiHKoFBrstTnfX4oqQEpvwYms3j2yNIPazc+/RP+mLL5WuWZLrRR1+DyRV7KmZ+WbLmy5wa4SNfzl8s5XnsEU8e6TY74Nvaj72DF4TLH+GNojykiVTMnHicm2JIzP7LR2SOgtfMQPOugHhUw+CsvK1/e5pf3F97Xzxd/+/Dx89cqep4rc24BqRqWD2v6ztYVM7Esl/vly/m7XV5qYSkVe8SexWVbSyWTYWel1NN3qFK0HggFhK6/Ec3UrN6M50byci0DD8BU5ROGCnPqWVTipEjD1VWaG67SQC6O+U/9AQUMGsP/+j8C7cfwv+U5JXX2hyAEW0nRzMCUgiCdoy90O2dckLJCCkcwGOieJ/da1cM5411ovBkvLAM/m0RPOIcpt7h55I//u91LLuezKP6WG1/Yn9edRNRIJnYuFodXwrUoWl1ZSX06m8TYD1hR0FlVPKKZAJYKGF0DesjXgJImyEZ11ENjt0Oke6p46kW+VHYc3/WFhklz1VZVSbxY2r38Djw5G34UzAL33sfYs96a/8O3qlvtXHAwyrO5Z1NzhrWrOYUaodZmPVD1jEVDcUEvlmpfKODhbBppn7imaxpbX9N4qCIqZ6TqOut7INXTYIw/RpVNLYvZp2vdib2yPxA0L3CXxN+b1Plk8dn0VwYLejqW4rHKil/RX89Oo0u3/XhYujlz108I2MLm9cPbWRz64YvXuGSlRlbdn+EHm1bXsBQH2hMGe/077PCP4FUCc8w3VsHw81qWd10ZtpFRAgCOAgDYv7q8xa242x47qbCOVFjN+q/F9RKUICedimQlnlAQPIuL1jRyso9whPloJFSCUIkDl9SkqGRRidbGKFJlM04/VaMVBb0zLnxT3YlWFY213xIY0mlVSgb0Tc+YccbLaOBIKzbq8cEkhsW/ImJinFGX4MlR8pyckNd1QlpIdk3JJXSF0JVdRFfKTxsCWo5Nx9XDXMqlh+AXgl/snVqrY5SQGEJijkdo5RzLtSzhM4TPVOEz8VqCvDxWY5CuRi78y1WQvnIprVR6jaENFKQh6KsCQdr5dAsDkQztErTUoRDUYjLhJfQ6yvG8jlKm6HcIg2mnDOpCC2aSHB+wsE8eUaVuJyeenPhjEdnUhTdrs1oOPHm+dT3fFy/mR70sGCT5xh1fDU9auyw584Bcl67c31xXO+MGF+a1OXeYZGtf3OIGQtGI6eQmk5t8rG6y/kDYI3fZTkm0cZv1JCL3eV98kVLdT240udHHJrpad1qv5cit3qZbnZz7Rv86x6QmvhAw9WOwuL9YLRbQ9AOLJw/kArVwrzX0fE2vWjudTp1pEqAdf2shmoPa45WtZRpQ1ObWpk7Eq474kDdO3vgReePm82O33xvYDS1T0683E5vS7OWki3zdyzz4ymOGHH9y/I9EYhN/36z9aqe/F7XEuPgVpZ93ihbgBpgD/7xQMNC7Qw4iRqBhbHvPTlhdR1IuQLf03XHjk/ls0I8/Bm7vHrtqsYMcY3r7fQ9c2Izy3O1Aco1t28rRzJCEAsd7Y4TrtDD5jeQ3HovI6h3HjDajAPFWXb5nTvuizyd40uSWNBZ/fQjm7DIGq4jieC1u0FMJ+Zo36WXn0emNeiQrO+qA1ma6FVPJ4aRI7BHdZqdR4Dvtvtps+po3yGlIQO7qDl+sZdbd5KaSm3rooprcBafRWuSWbvLWNhZ7z0hxL0KS4/1tKgsaeBYf/Nn8K9hp73+bME5r8i6ae6IFYr6iN6qZS5ceKcnNLnuljZhvzVzyTsk7PR7v1KTUd9pDtVUA9bxUEynIU91d879Cl5O3St7qMYirnJ1Jg5HXukGv9Q6I7qG5BQe1JDuIc4EVLbyQs9sgjNmUfJD2vqsk5Q54rulMNuG3ksTsrtdag/GWjCWPlTzW4/NYs6p8L/zV8q3fzFvNkoF81d03/rU6nDxV8lQPX1hzfmpWd5GXuhUv1RdEV3xUyYYG/sY7f3HPwmAV6Vh2qC915hb9ir5kYSZd+pJHxdvN1TOBLepP/dhvWMVEHBJ8yq16EJLRogv0rlo8LnnZoodbBk5t6MXBd7ZoRQrkZYsOVqvZtA0d49Vti8dnU/bIXejJS4uLdXl+jVeyjvIuOtFElpqGwA16O3kXYQi9FbDbtbXoLKKziM6iJmibfrdTcTc56USxWFyILtRkdTvBtMqGqAoqGyVlj6vaqdvaYopIpcpmuEWrVwEbsbKRst0sOhSbah9r7JWag4STEk56+MIq56Y/dWoX1Uu08zj5YHMZPB9qHOrALf0DQmGPkw/Vj6DqHuOP6qaSbOOJzoDX/adq8rH6i81KUCrH4p/q5qjfx/jDYsGg5cf4o7qpouvHymebMYTiHycfqFhilzD6NNmRHgcRIlBzuU3aAGm9jIOQXbDJKoxmT+yTQCmOA0vXLv0VEXXDfLrE1Y+Q25tENDj5jENgpZvIFSO494LJ3vL2JzfPgFoeZmMpqSUFhHwS8rmLyGeZzt51/HPXtUU9VKqME4RNpdiU0H17iIRYHBKEhxAeciwiK2dYpvUaYCP88bH8l7zlLr3lCDkFYi1Z5SWqeKw3fxs4U5gTv0lf6tjek9LR8xXdcf10uvTGSYB2/LWppiJQh8XkadMLVMfzAlWJjt/pt6hqaIJ6bnQJQeh9qt11Nar1OjnH5BwficTKCZaoMnq9aoOebgh01zq6OoY0cFPg/I/icDWJzxbTIw4XV5LhFX1Vi7l16bgeuURsLkg0Zcv4obM7pzuRisZcJ8eWQsi76ILa6vHdDifvhqao5+vaUp7Cx3LSnMn7GDyueVSQr0y+8jGKr5ytrV6sHWDm+mPMf1JwuUuXe5JwzPMXU88caq7krFjzf07msMPF8D3BuDukJuyfwWQejYCqUf6sPwfBQUOWv6LIT/RE9r0P/MnTXm6f5f4+gE6HJeNnthDOomf91mRRFUALFrn8Ko3zadHAUYwbq9db+WuZaicZAnxl/vcLdsdCBnrwVGHmV/AYVstlgK/lAQXQDblRNcbwhtv7yhOLwLlJlnuD+2Axf0GNu4hmIG4+lyq0ZlHCbuELYAh+xN7Br+ipljwMBwLKYzuj5NeQR4VQewao7hIJxMdBsGcwfaWLdCxu+98oPLuBsaYoqrAI6Au8gIm/6Md4qYnjKz2ECVFwjsEqBt/kCTwhP4JFgpsiabAWczDv1Jf5kNynureZgRUlFr803l2YTf4UgAGU9yOL/XPp9WewYS9WsJUf2fswDAynQv/TLIqQpfIISXtOXD4gmfjm5j+cvr4LdFBfghWoCOyI+1uczFwsgGDOBV/fn/pl2ksubMFf0EyP4+T1oRq+0bAFMW6kPKMosWk6f18VZxASBwUaJReUomgF2tt3kom4lQsFu+RpNuHXt8qd9GfQpZfyWxf9X/ERDgO9AKQ9bEMCksG2IAJ5rXsJOyyjmYqLeONcfX73efAQx8vo9Mcf72HE1a07CR5/FNLyw5Q9/fgYLIIfYaFgEfz47z/99H+Hp44/naaKDRVAotyEUvGXyzmiCHh4upox4TgAYX0Wa/Xnz/5LhNv+JUrkAc9ApRMBRkxAd8UIozywhM7FzpWn8L2wolebeW0s6UZcwQQ75M7VvUP2xjm/48Ny9Gg6m6Kqi5ZsMrt7QVCEHyCOeJEaVOGj/wJDgGHgMFCSq2XKWb6oH8BV5hBD5jndoGg64Mr7ERyPE1D/U4djMqBMQSydQMyJ27y9Fq8EJhI6Tj5kmyhClhOwEtnatlxtTKYq5aniFUQLPiQmUQkYXjCXFIyUr2BNfXAF5hmrebdhNc9L6IbuXUv0O2PzwYRSGIjTSPo0RVtQ62HCR+VVVBuUTx2kAZTn1R+6fAjtHJSO3fP1Z910ms7BaghuPserJbgTWnUyKjCvAAemQQPaOZ3vnPrC22YLbVaOO5iO9WiKWxnP4jlrWOYHQ0INH/WnvzIQxacmz3e6KWnjdXZkbX1DNpvFDmzUvTn/SFkIfCzx/28SrOlm5CCUdXILpvIJt/8jjOIrz9wswYZOmieIQzRyVos5Q6+Z9UO2BhZw84eBitHOg2CJeJhMEUAkFu3/F54sAEoqRo0yATfk3g/RCckPjXgadwgyyNUbpdmXZCa8yxM5F0QT5ie5gddrVVHkZNXOjStcGT6UZnPX3MKJDOp0mdcWXO11H5Du9Uxx3yoVrEO9MrPOQV0qIXjQqWqAulHpvFIb6VW9BoFTuG0Kh+U7r4785Z+oDFEX599VxNp+8nYzrpymQUGbo+JcO1dWoeN5PFWNUo2rb1kRt7VgfZ3YbPc83V3ZNDK9uKTs4KWiWrFZk3CrusOtYqpc4sb8pz7+icI2xh/6P6diNk4/jUpSBti8vn61UV951VVLqe6m1LeV+B2S9lqSbtZQckUDzV6o4rcx/SS/9ibHvZmHw5Fzcr548ueYixnerx7ZApQ8WAeu8w6+wmDMElZ1+o/FifOPzJMnjvODc+b0k/n0BYws08EQkYdenL4sqgKzcDNGR/9Phi77ciWyPzT9TB2qy+r/6aRUOPdmvzWWV5vt1+tYQZcq5xLFXKmUhxl712Dv5DUsCDA3tIUrljW3zxYvI4Rk0J7W7U9D1tAwb9xmrGMl9/FUE7V6F2B0bLaYzFdTpgZ/8YjhW+UGH73heTQo7Zo+wHN65t3cAmO+8+jMMohmwndYb9kpm644+uNq1ibo4vwbrFyd/mjYM7YrO81HPescpWGpb7CmecvAvJrLprciJLCW+pCClekEXOGYetwxHQy1XaC6d8x5X8kIOb/YMBB63oZx0rHUHtdOvvaZ4rdDN48tZrL4EmZXJk/W4lmKGJ4vZpjQP/sns+RastZ0n8fzl0HzNSgOeFL7toFX/5dwOfkkH9e49moMs6R3JV8qp9S0SdRZQpmmJk4o/ks2eboKTtAotPRpVy3nblZsKk2zCddpB2WD5Iutlw2UJXFuMPWPOcpmdXSxd9szRYOHADsHksZY/dfFH/97MLRJOi4gK2u1cM8WqDLYelJx2lgv/uKvKAAeP2iTHZQMkv7FlDcqcxzE00aISDT6GdoM+pkyedJe+CReMuobslhF1GPcFxu5r2+kFj3OgxblmztNqlNNmGICcubUyyYi5GWsV1SE+PTqNrWy0hFd757Fnsgq5E1U9TjMp4oMCrZX2lF2kTlDTEDFaIn9gu9jFYUhUaBikqUqs/QQr80JyV9RYlxVCvqmpWQfVRxEw0KSSPs85ZY5yrr8ZJFEg8nH/EODoDxGBTOHIM9BhqPUj6wycp0/jJyH4Pm0wrP4a/CsTRxV2/zy/sL7+vnibx8+fv6aTXJOU6vPlZm2TUfQrxyW852tr5nhKvfLl/N3u7TKypXoU7ntmaqLk6lUMRg0KbGKHanEqxfHA5qWpH9XES2fmKltnlOVqlKySHVWmmuUJdJ8zH8WVQ6QdAz/F/8A1BrD/6MKlaQVhIz13okgDAvkhN6yljPvsWpWay9lW9PqFViRJSnSuXq3nl+9vzi7Ov/8sx0DpMsHk6k7w+rpnH38evb3S2MCIx6HfEpgSaWfB3dh8E84Aq/CFROHnMhxNm2dnm4jnNojR42KDGiMiP19Vfn18yrbvDLdMv1lo4Uw2iU9tKmCQQK6mfTF16m90Sbpp2XiT9vkn03tBZL1V8sYPEBtTXvOsOfeOF/+nzN7XIZw2GAk5dSZPLDJdxF8XLAZf9tGF3F59iPHn+C7SIsYSP+S6/UeVoZJd/cXv7xNb7/kgdU6+O4CvkzkUGK9CgCv/mWsT0JoOZgCLNsMZgTdOkuo6ybnrzQq1XU+XfucugbVXioS6SyT6Tw9SGiMXfBXoXPv3tYp7XJqDIiJ11CvgMziHdS7k/e/LVF/LO6du2AVxg/aTSreDK/MHRg59zDp/r+k1OsoMXQ9iab/3j/R5MfZ58hZ58nZ58qZQw4pv6pq9+hZ1yjBpBkXwZ4JpzvARJuSKz2LDdU44c0q6c0i8c06+c0m7NtNElzrRLjdEeddF2UrMa7WH9loaknuWjnhWyet1WdCxMBSMnJBGnYqM8Dc7GMSly1XqtZUl0OVG+FAMmxr5Gr1mmdfpdlMY3NGUHmhqEzQuFk4tbJ2k1qrqeSyX7vkgvYL3tpyesZEoOwxUlxJmvVjzBfc/QJW+SBx703Jf05SzwUEHcseTf0lVjx1yp7pgVeLNWVuX/hD7q+RUunlETYcqkFRPIKXYp1M8CUtWQiV0wK1OLb/4QnG8l3o8ILN2ZMvtGfSGVbHCkPlD4KskdvriZhGcnOXbI+TOcMFgK5OGI0FQeYsDhZJrkk4PE0i/DfyOFj4qFRuYNyYF6gAHkg+RqtbMdJsXcECq2Uwf/IgO8lTQDDCW5cR+zVKC+Xk/cm3oP95oa9v1yOnoKSu8z35K6BgOPtnSUepFBR13vVapK29ZRxRGTZyz9LPsjs5yTj0YUNi4SuLqelQA0U3V4AK+Yistn1Sa/DDCjY/+4ZK/DpXL+QFmLn+qkidXBe8fXbRCmfX+TanxRVVvqftoW7yQLBgs0MXWNbJEDS945M51c9x3UyMcorZZIXo6fPDDPxHDA9mtfyU53cs2WKK9s1YX7sRvytqzW9iWtcjTQb3IwtW8fj/jHCvCKMpKsnhfeO85fgYHMbPrP8kCvBMHV7fCnTGPLjHymx+uBCGsKjSMwtzffAabQ9+BAYYWzgpTbmGFZnRompQuFpgR27eDpizxQDJMXTGY+d/FQ9DmMY97HQ5D/15eHeCku/wEtdcdff/JT783tdO7SWtMYRF5E60fZ78+cuV8/W9c3bx3rm8Ov/40fl6dn51/vNfRH1G0FEBqt+Yuc7fgxUvApYcKEsw1dCaNXSc1E9z0xndcIWbMGM9Nz759bzhhMO3OAzdTnlu+TRwgNAMTwE/fOGnHVrCXL5w4lGAlEk5ilWdFuwJi+dNJqvQPelV5yMnp2l2i2NOu3py/xw8Q88wa34qxSsEVp0bLug3fIlCjpN8ecyO5ytQunjwn/D4ggWBXRHOYJpTh/02Yct1qaN7PEa4iEz1by3//Pnq/amon/TMxZD7GdDpuiNJcik6vAGM88Syx3+wun9IWcMZ48+x7uCLQfAfwZ7As0zp5DEI0Vxhfphup9yoCTFwtg8v8q1vsIwzr1HHE84/3KPRM0wmeBa/vqzXtKaF0CyC1r00kcLzZgvQgt4A6xUq+oqXL9TrWsyX5X/VnrZJQTqepZGeW6J7RPc7OQULOR/5CeVGNqxETlU5EpCPgwwRRr1cbcbTGkG19cO/RsEisbTVEwJJAr+tFyTbrFPc8EkXI+bRQO1EMY550g08IP/CywL2+Zd9tZVAHfsPwTPWrU9aq9lj6z6+8WbXagI2/7su8S5JhIpk5oz29TkxR937cJKDst/7IADL0ePXFNyu7vjq8Yx+9GNXlni9Cv4rUvObsgIerZYohC7389JXQ1zOWMmmocnLkHPFlQKBvlWYROt1q+mGo1pPadKergsF6dqRxvQGTZZQmYw2mWmmwY0shEAlhhbQ1oy8zlrTDG1iXnH38rTtjWxfkRBu9iQwrFlwJpDwaUXh6xq6QJMvIFPSB5xmpyaRkIWSE3HIIWz86g1NnCv0JzjfaOlrdpXASzhadHfyr8Rgyb2O8Pugn/vTDCyu4YmmGiMMIno7kUtCr0/xIU90pSLx6g94iJ9ut8ET1qCEs48l7q3w4hE3QtjwchLOlpramUve1hOFLWcTnqtXHAz8XjYfm6l0Bf+yj9jIffvl8urzp/cXOdSiaLlyhocsWs3lCyCpoS+5qrXjam973vWwCplpLAkbkAatRDg/ODzo6rwNli/V0tGhhNhLSSeSYpAWofkzwmIwBdRWhsiX0LFISYSNzcEpC2H7xQ8j9m42icvr5KuT+ibeJO9fl5fDFyaa+o6TNyipoG96XbIs2NoX0+KWjzrDEuoD3bNrkV1cl8aJMY4gGnI/FvS5YQh+tIuWvR21/rZo/pUab7lzPXeia15dllXh98zO01lq9ay0lhZaXess4Uxaij0hPN8GY5D99L0uiQw7iV5NLjI7rSie2MCGU297zt2xAP6/+rrjvZiUt7z9KXn1caQwhcdNSh7JROXUqnFVD4ikNQUc3C3DTDlvJT/22ijbbStYEFhgOCwU79c7N1cpso8+xs0hGsUc2ucJAcrrfLex9/RHf7588P/oLUAMf434xsmSQ29/fJ8tpuOKfnTnQk63VHUhFYvZBrJ6O3otU0qZfn2J9bL3ww2CaO5AoMmZ93THaxC68LeSJKTl0ksq/ac9qF+WPLqKH8blNiRPOlnfZeLiI8ZiSoUTTH3KjQNhzXpc3krKc5QYnMnRicyqN3HlSfv5YzUCTQeNph6v3wrwQty2tZeg6aHZUjQd1V6S4Wsu/+KKAow4Cy16FVzGIUaKDA/JA34s/7V7cKhrlvU80gDAaVlcdK30sn/N9ybUpHREcoFIA4iujaHq86Tj8OV0X9CBdbT7WFAADe/T4MuaGubtXBL6KDkiTF5VQb7NTdZn+8iytJEao3tmabzwJpHl6AGT3W7UICEGWnlE2dDZJAhDNonnL+uYJ4/+SUJioFUGbnmMT0S/DX1hxbp03W4ZAKDjWdl1qnk+m3IABAEGmu5ziWQ88pd/+m0yd55TWZS29doiFsvuBzhfDaqisOkTSPSaujeayd04t2zii3j4LNL0Je5eE4bZDQaob5RzQtzDBgO9PfsZR4XVsclKg9q8cR5hzBlw04lm+NFfsGAVzV9cXRSjgkf6zSgRCr6lyjJHLDaxeeP0s6ly/ZEt1MXDxhpB0JWw++R/Rzcfy4gnUs0j0DdKGoKkikypBZopl++te1JC55jDFQbPC14yUcTRpUDDn3BRq3DB49qabjJhf+c7Zvr5Ib+KG7oIVuGEYRdzIAhXCrPYVFjvcXb/gFcRoryteBpcuFrwPJbgDgzzxyB84TkQQRixkRgInV1NT3dh8AjLm/G040SERRYLMl+8ohLKc8Ut2U/ik8bu1HBMmwOq6WpfTmwpABw4RvhZ2EvHheHXcW4v+BPumlR2WsVWR8zu5Jzcv/oRTx4fSHzesILGYrUh0cqJl4iO2ElXxxJWT8o6k7QSaasT7OGWfwUQaiWFWVF3zRGVcsOvpryuIh4W6Ze+QDKoutLa+Hd59p7dBiEcOOZmeER4Yj7lFLKNrdWisyTCqPKZ7OjhciLnzJl9KaZfcV31sH0oTlrHBX6GEgzv79WpxqdsoXmMJwOP91jGCdSdKOmXTEEpSFi80vXky4LxN6fYNDmLuFUjIf1C+gzfF20iLxf88uVtRF74IzUCL7J9Pu7SFQRtAz2Lm6lHvS4h5wRq5svrW1wEa0aYGyPLrRHlBkhyCYJcGzlugBhrtGU1QtwUGa6HCGumZo8At0V+myG+Q2MFvtrIbi1EtwLJ7Q7F3RyCW0BvmwKGtYBCI0BYAgyaAMH8eygdAIBdAH+lgF8DoK8rgK8+uGcL7CWkXy3ms++M06wElhsh+d99xmdyvXjIOI+/XmkPC3IQMNeROC8T/G/C39Pg2N8a6RNNotyDOfwPfD6QllvGXx/34ejD7sSLSM/yBUcs65Ov9BMEU+cOlnLrJ3WDENHCuj/F14hGfJYIlOW74fIAT4SPKWqUrFtc+S2XsBZl+Lvmtaq8CDbBMJvgl9bYZYpbmkyR/OvBGfBLB1V2A1N2AFF2Ak92A022giUrIMkcRwpQZBUMuRG0y4hyDQtVBOoiBWUoQRlCICS8DBywAwa6AQXqAgItwQDri0p6vTbOf5V/nHHnunaPeedF7/gSmJ5UwtiP9ER1xjV85exje5SqqE6cEhYpYZESFuslLKr7h9IWKW2R0hYpbZHSFiltkdIWKW2R0hYpbdEmbdHChqTkRUpepORFSl6k5EVKXqTkxc6TF9UTmFIYKYXxlVIYdVGEriM1GcC/ELBR7sPqKnZTvGKLAjgdBnAMHKNYDsVyDiGWowAE2wnoGPYTxXYotkOxHYrtUGyHYjsU26HYDsV2KLZjE9upZ05SmIfCPBTmoTAPhXkozENhns7DPIbDmCI+FPE54IiPKUKgCf68XAVvk+ugCojpDtS2EKLtJhvLZY/L+IU/8x4/KYGeipaHV85Cyzwqb9EIhabyFp2hyFTegspbUHkLKm9B5S0UoPTIylvYmiZU7oLKXRxGuQutxFP5i9Jvuyl/UeH3de9baxhd5Vm//004MeRh77GHnWMiedrkaZOnTZ42edrkaZOnTZ72Lnja1SYKedzkcR+ix52TfPK8D93zzjFc44GDRfoxWNxD3wuYwgcWTx7249oG3cyLLzYenzeuIQs54eSEkxNOTjg54eSEkxNOTvgrOeF2lgn53uR7H4jvrRF4crkP0OXW8LnS0xZXN+zU5Q8biHHvcoEgHT+oPBCVB6KrHmpWBtJtJKoL5NSAphpDVC2gqhJcyB66agthNYOyLKZOdYGoLhDVBaK6QFQXiOoCUV2gpsBgU3CwFkBYBhKWGpNUFYiqAu3DAU5VgagqEFUF6lDSSqQtJTlVBWpdFUh3FFNNICsmWrKWagLtWvBGhgEK0Zu/sPjrQzBnKBpsPxIkM1OuceWDHOrwUiMzBKGcSMqJpJxIyomknEjKiaScSMqJfJ2cyCqThJIhKRnyMJIhM5JOWZBbyIKsA2114UlnOFz0oD/4s/lXUDjvE81C9X32w20uMI5cZ3KdyXUm15lcZ3KdyXUm1/l1XGcbs4TcZ3KfD8N9Lkg7udBbcKG3HIsuMNnsRUv2kw+9Xz60ZBt50ORBkwdNHjR50ORBkwdNHvTretBmo4T8Z/KfD8t/lrJO3vPhes+St4nv/J+TOcxfOGI5Z/qrNM/XPJrMo5pFeGQXBTe6gVdsdLmTQZKbcF/HP06cmc14yMkayTUm1/jwXOPd9HbfOB9ni+/Oaikse42Jxl82QpNL0iJ16Wax0ktixGDr2ULaMc7TDLySlN3QZDC8gSagqlKnT+kDZHXp3+ObjDdZHwncD2HXg/F2/8DNK/fXyM1raXdtH8PS08/bcO0TRxzHnUeut/bMPfeexcrWkwfpLJotQCPBFAdJ01FivlzKL5RSZcORg5orbTtsgCqIJ6uQhaQVoQuELrwWupAnf3ooleILSaO9RhgEkbeIMHB1tTmAocSmI2SBkIXDQBYSISdIoWNIoU5Ke95D7hpbSPovBuTf+Yt7BrtfLCDaqYK+xkdyk25xbc4OF/jNLZJK+1JpXyrtW6+0b24LUVFfpwaG1xjLa4HplQBo9hhfW6yvGeZnMXUq6ktFfamoLxX1paK+VNSXivo2hf6aJhjVwgAzOKCdGUnlfKmc7z4c3VTOl8r5UjnfDiWtRNpSklM537blfHOHMBXytWKfJVOpkO+rp3/m4f5CpOYyDkI4jCarMJo9sU8sivx7th/xGu3Ua5T0NTyfzybd4WCOdgUU0qGQDoV06oV0tBuJAjsU2KHADgV2KLBDgR0K7FBghwI7FNixCezUMSYpvEPhHQrvUHiHwjsU3qHwTufhHe1RTEEeCvJsNsjTLOTQdexHHx0oRICw4mWXAaDt3eWom3mN+I/+8dcsJrLJYpu61VJZkUaINZUV6QxxpoqbVHGTamJQTQyquKmAqkdWcdPSMqHiGFQc4zCKY+gEngpllH674csfy1zBrt1y3VhFrxz8OTCLV5P4bDHtPEfzan0ub8NPr1xLDafdoq89SuCsXA0lc1Iy5yEkcyqewHYyOit3FmV3UnYnZXdSdidld1J2J2V3UnYnZXdSdqdNdmdTw5IyPSnTkzI9KdOTMj0p05MyPTvP9Kw8linrk7I+Xynr0zpm0XWoqTq8AGzq9d6U/OdcJI4pt7ocHyMXmH5Q9lDvjfMlgrncviQ3Ezlfmf993dUM3btHtgA+gSHKjT5/AhZjotTBAZxyaB56Qv/4hycY0ndhMqCSZQrGZD6DDiK31+N32SUqIjOQEmsZpPdvqA2Ao7nAG3eOTcG1PyhxNmjm384LmM9b+f23bwY98ShI70oWXI9yHZyhrYo9XK8H84Xy4tJ+yu89+pbZSC5sJFc2cqWmuy6E6DSPV04u7YOrtzTWB2KlROvgt9P8YGBDqcMOyu5nstao6iRGSf/5SxHkdk7c9YRRg0LzrEdeOTrfayApzhJ/81jRYU/YxP+kGJFFHl2+RDF7lJwqaj2N9enyToWa/7L4vgC3TafnJQNRUSrT/P0/nBOT0j+5kulUq2gFpHoRrhjfvD7sCLaErxZAN/gqoU0yysh5fphNHhIXPVotl3xB+Gxa4egfC+PQzsklY9ztnM8eZ3HkYD7UqfMQx8vo9Mcf0y6m7Al/uQejG+3AH+5XsymLxN9/EI/+eFKZMCS0tCQtctedrh6XmsP+X/p8JXHO9k9tBEbun6vg3WxSEq3KCAxGRKT9YZsW8bshM1JK9p99kNrU3QfJTX3/03zyi3L7WtpolNE7ugwYa5Kaybop0q7JACupJK3Z+Pm9V96uKuuptdilJlWX1Ek6bShn+TMzAodsupozi3NTBGiVE8Q2aSVTWMz573r5LeXtc/fVahvD9zx86r6XH4qZM5II+VWgnea9A4v0Cj7gXbz47/8PForjCerscRnEYJG8VMWQlCkpT7nn68+7e/C3Ped7eoWVBEaspSenymI/+p6aC/cM9EQcFrdO7irKK3jIoOiSXIbSgI3wUUJ2lwbpvfSrkc1LGmIj5bI9BinREmkcJx+6Pg6RaufTTrUSduniDxDtNppJAEdn02lCBQSPZgsxGTwK44BbHUBC8Gdi31W1E/9Gp4lQmiP3L+Byf5KtQGiyixkUn3oQ6dru1dnl37zLt399/+7Lx/dr9rizKBDzGgzVN00Ua1nQoyCgYG2xcDB0vZhLopSi4UgKxnCge88lKy6KAhkrn7ONEpKMkw/aWdqJU1GUWoiRJExWJn7vmU8pkTlvOqMaH0yZFx4rDppdP8M2eGCkfwr4iRaVniWyzdqH4hI1D/xpNFA7Uc+ETs/QQlIGHDl9pXEf9Ekyy1PTpsq7gFmOSeK7ygNF1ejPZ340lgN9y8zgmt+j3Oct+poD4jt7KX0Q/q577CF4NiQilVPv7OPXs79fah8E2pWv4Nl/ifoj54M/j9jQ/KJg+QR+eX/hnV+9vzi7Ov/8c5N5gD49h33Bj4h+yTS06QL5dxJ7OcXiPfiL6ZytReJutZjEQTCPXHDU45mfy64sqPl7Hv9HVQOGwuq2qPCzE8hkEspV82WeiL9c4R9OhjUPhGFe4avB90khRTTBXsYZGoy0oAkqm3GV9ZUs1vk3py/Rk77FFfOic/WXbDNVZY0zxmfJcSJSIzo/Tkjxk+InxX8Iih8lJ7HzzWLz/MAWa3nJ7zYED8AvfFyKtIPktxyMhX3w4NF/wRaRAaR0wekUrr/1sWH/WnuNsKrJi3hOLr9e53xaub6pW2qJkYiwbJEcA1yJRoitXJoaJ4Pl6bC5I1+cMlZHvtXaa9sFdOSvj3wlA5LOfTr36dync5/OfTr3N3LuJ++X0cm/E86+ZEfnxz5BwmQhkIVwZBaCTJ/VWgnrVm0thNrWQa+2aVBiFpSaBJs0B6wOw07Pit4b58Vf3p06bIEHYO9/APlTTMkB6xkA");
}
importPys();
