from __future__ import annotations

import grpc
import logging
import rbt.v1alpha1.errors_pb2
from google.protobuf import any_pb2, text_format
from google.protobuf.message import Message
from google.rpc import code_pb2, status_pb2
from reboot.aio.types import assert_type
from reboot.api import Model
from typing import Optional, Sequence, TypeAlias, TypeVar, Union

logger = logging.getLogger(__name__)


def is_retryable_status_code(code: grpc.StatusCode):
    return code == grpc.StatusCode.UNAVAILABLE


def is_grpc_retryable_exception(exception: BaseException):
    """Helper that returns if this exception is a gRPC "retryable" error
       (e.g., network disconnect)."""
    # TODO(benh): determine what other codes, if any, are retryable.
    return (
        isinstance(exception, grpc.aio.AioRpcError) and
        is_retryable_status_code(exception.code())
    )


def is_retryable(aborted: Aborted):
    """Helper that returns whether or the method aborted with a
    "retryable" error (e.g., network disconnect).
    """
    return is_retryable_status_code(aborted.code)


# Type aliases of possible errors.
GrpcError: TypeAlias = Union[
    rbt.v1alpha1.errors_pb2.Cancelled,
    rbt.v1alpha1.errors_pb2.Unknown,
    rbt.v1alpha1.errors_pb2.InvalidArgument,
    rbt.v1alpha1.errors_pb2.DeadlineExceeded,
    rbt.v1alpha1.errors_pb2.NotFound,
    rbt.v1alpha1.errors_pb2.AlreadyExists,
    rbt.v1alpha1.errors_pb2.PermissionDenied,
    rbt.v1alpha1.errors_pb2.ResourceExhausted,
    rbt.v1alpha1.errors_pb2.FailedPrecondition,
    rbt.v1alpha1.errors_pb2.Aborted,
    rbt.v1alpha1.errors_pb2.OutOfRange,
    rbt.v1alpha1.errors_pb2.Unimplemented,
    rbt.v1alpha1.errors_pb2.Internal,
    rbt.v1alpha1.errors_pb2.Unavailable,
    rbt.v1alpha1.errors_pb2.DataLoss,
    rbt.v1alpha1.errors_pb2.Unauthenticated,
]

RebootError: TypeAlias = Union[
    rbt.v1alpha1.errors_pb2.StateAlreadyConstructed,
    rbt.v1alpha1.errors_pb2.StateNotConstructed,
    rbt.v1alpha1.errors_pb2.TransactionParticipantFailedToPrepare,
    rbt.v1alpha1.errors_pb2.TransactionParticipantFailedToCommit,
    rbt.v1alpha1.errors_pb2.TransactionShouldRetry,
    rbt.v1alpha1.errors_pb2.NestedTransactionShouldRetry,
    rbt.v1alpha1.errors_pb2.UnknownService,
    rbt.v1alpha1.errors_pb2.UnknownTask,
    rbt.v1alpha1.errors_pb2.InvalidMethod,
    rbt.v1alpha1.errors_pb2.EventRejected,
    rbt.v1alpha1.errors_pb2.StateMachineNotSettled,
]

GRPC_ERROR_TYPES: list[type[GrpcError]] = [
    rbt.v1alpha1.errors_pb2.Cancelled,
    rbt.v1alpha1.errors_pb2.Unknown,
    rbt.v1alpha1.errors_pb2.InvalidArgument,
    rbt.v1alpha1.errors_pb2.DeadlineExceeded,
    rbt.v1alpha1.errors_pb2.NotFound,
    rbt.v1alpha1.errors_pb2.AlreadyExists,
    rbt.v1alpha1.errors_pb2.PermissionDenied,
    rbt.v1alpha1.errors_pb2.ResourceExhausted,
    rbt.v1alpha1.errors_pb2.FailedPrecondition,
    rbt.v1alpha1.errors_pb2.Aborted,
    rbt.v1alpha1.errors_pb2.OutOfRange,
    rbt.v1alpha1.errors_pb2.Unimplemented,
    rbt.v1alpha1.errors_pb2.Internal,
    rbt.v1alpha1.errors_pb2.Unavailable,
    rbt.v1alpha1.errors_pb2.DataLoss,
    rbt.v1alpha1.errors_pb2.Unauthenticated,
]

REBOOT_ERROR_TYPES: list[type[RebootError]] = [
    rbt.v1alpha1.errors_pb2.StateAlreadyConstructed,
    rbt.v1alpha1.errors_pb2.StateNotConstructed,
    rbt.v1alpha1.errors_pb2.TransactionParticipantFailedToPrepare,
    rbt.v1alpha1.errors_pb2.TransactionParticipantFailedToCommit,
    rbt.v1alpha1.errors_pb2.TransactionShouldRetry,
    rbt.v1alpha1.errors_pb2.NestedTransactionShouldRetry,
    rbt.v1alpha1.errors_pb2.UnknownService,
    rbt.v1alpha1.errors_pb2.UnknownTask,
    rbt.v1alpha1.errors_pb2.InvalidMethod,
    rbt.v1alpha1.errors_pb2.EventRejected,
    rbt.v1alpha1.errors_pb2.StateMachineNotSettled,
]

# Errors that only Reboot generates, never a proxy or other component,
# and which a caller can catch with the transaction still committing.
#
# We consider it a recoverable pattern to either check if something is
# already constructed, e.g., by calling a reader on it, or try to
# construct something to ensure it is constructed, e.g., by calling a
# constructor.
FROM_BACKEND_AND_RECOVERABLE_ERROR_TYPES: tuple[type[Message], ...] = (
    rbt.v1alpha1.errors_pb2.StateNotConstructed,
    rbt.v1alpha1.errors_pb2.StateAlreadyConstructed,
    # A call that no transition accepted changed nothing.
    rbt.v1alpha1.errors_pb2.EventRejected,
    # Status codes that the gRPC library never generates, only user
    # code: https://grpc.io/docs/guides/status-codes/
    #
    # A backend raising one of these persisted nothing, so nothing
    # about the transaction is doomed: a developer can branch on the
    # error and go on to finish the transaction some other way.
    rbt.v1alpha1.errors_pb2.InvalidArgument,
    rbt.v1alpha1.errors_pb2.NotFound,
    rbt.v1alpha1.errors_pb2.AlreadyExists,
    rbt.v1alpha1.errors_pb2.FailedPrecondition,
    rbt.v1alpha1.errors_pb2.Aborted,
    rbt.v1alpha1.errors_pb2.OutOfRange,
    rbt.v1alpha1.errors_pb2.DataLoss,
    # Raised by a participant asking for one nested transaction to be
    # started over because it is presumed deadlocked with a sibling.
    # That nested transaction rolls back the way one aborting with a
    # declared error does, and the rest of the transaction goes on.
    rbt.v1alpha1.errors_pb2.NestedTransactionShouldRetry,
)

# Reasons a `TransactionShouldRetry` may carry after which the caller
# skips its backoff before the first retry, because the cause was not
# load: a participant with a stale timestamp, or a state being handed
# to an older transaction, rather than a busy server.
TRANSACTION_SHOULD_RETRY_REASONS_WITHOUT_BACKOFF: frozenset[int] = (
    frozenset(
        {
            rbt.v1alpha1.errors_pb2.TransactionShouldRetry.RESTART_DETECTED,
            rbt.v1alpha1.errors_pb2.TransactionShouldRetry.PRESUMED_DEADLOCK,
        }
    )
)

# Errors that tell us a backend raised them, and thus that no mutation
# happened, but which a transaction can not commit through.
FROM_BACKEND_AND_UNRECOVERABLE_ERROR_TYPES: tuple[type[Message], ...] = (
    # Raised by a participant asking for the transaction to be started
    # over, e.g., because the participant restarted or because the
    # transaction is presumed deadlocked with an older one.
    rbt.v1alpha1.errors_pb2.TransactionShouldRetry,
)

# Every error that tells us a backend raised it. The recoverable and
# unrecoverable types above partition this: each error belongs to
# exactly one of them, and together they are every error we know a
# backend to be the source of.
FROM_BACKEND_ERROR_TYPES: tuple[type[Message], ...] = (
    FROM_BACKEND_AND_RECOVERABLE_ERROR_TYPES +
    FROM_BACKEND_AND_UNRECOVERABLE_ERROR_TYPES
)

assert len(
    set(FROM_BACKEND_ERROR_TYPES)
) == len(FROM_BACKEND_ERROR_TYPES
        ), ("An error is either recoverable or it is not, never both")

# Any possible error type, i.e., possibly a `GrpcError`, a
# `RebootError`, or a user declared error.
ErrorT = TypeVar('ErrorT', bound=Message)

AbortedT = TypeVar('AbortedT', bound='Aborted')


class Aborted(Exception):
    """Base class of all RPC specific code generated errors used for
    aborting an RPC.

    NOTE: Given the issues[1] with multiple inheritance from `abc.ABC` and `Exception`
    we do not inherit from `abc.ABC` but raise `NotImplementedError` for
    "abstract" methods.

    [1] https://bugs.python.org/issue12029
    """

    def __init__(self):
        super().__init__()
        # NOTE: we deliberately _do not_ want `Aborted` to be directly
        # instantiated, but instead want to keep it an abstract base
        # class, but can't make it an `ABC` due the reasons mentioned
        # above in the class docstring. We want to keep it an abstract
        # base class so that code uses `raise MethodAborted(...)`
        # rather than `Aborted` in their methods.
        if type(self) is Aborted:
            raise NotImplementedError

    def __str__(self):
        result = f"aborted with '{self._protobuf_error.DESCRIPTOR.name}"

        # NOTE: we use `text_format` to ensure `as_one_line=True`.
        body = text_format.MessageToString(
            self._protobuf_error,
            as_one_line=True,
        ).strip()

        if len(body) == 0:
            result += "'"
        else:
            result += f" {{ {body} }}'"

        if self.message is not None:
            result += f": {self.message}"

        return result

    @property
    def error(self) -> Message | Model:
        raise NotImplementedError

    @property
    def _protobuf_error(self) -> Message:
        raise NotImplementedError

    @property
    def code(self) -> grpc.StatusCode:
        raise NotImplementedError

    @property
    def message(self) -> Optional[str]:
        raise NotImplementedError

    @classmethod
    def from_status(
        cls: type[AbortedT],
        status: status_pb2.Status,
    ) -> AbortedT:
        raise NotImplementedError

    @classmethod
    def from_grpc_aio_rpc_error(
        cls: type[AbortedT],
        aio_rpc_error: grpc.aio.AioRpcError,
    ) -> AbortedT:
        raise NotImplementedError

    @classmethod
    def is_declared_error(cls: type[AbortedT], error: Message | Model) -> bool:
        raise NotImplementedError

    def to_status(self) -> status_pb2.Status:
        detail = any_pb2.Any()
        detail.Pack(self._protobuf_error)

        return status_pb2.Status(
            # A `grpc.StatusCode` is a `tuple[int, str]` where the
            # `int` is the actual code that we need to pass on.
            code=self.code.value[0],
            message=self.message or "",
            details=[detail],
        )

    @classmethod
    def error_from_google_rpc_status_details(
        cls,
        status: status_pb2.Status,
        error_types: Sequence[type[ErrorT]],
    ) -> Optional[ErrorT]:
        for detail in status.details:
            for error_type in error_types:
                if detail.Is(error_type.DESCRIPTOR):
                    error = error_type()
                    detail.Unpack(error)
                    return error

        return None

    @classmethod
    def error_from_google_rpc_status_code(
        cls,
        status: status_pb2.Status,
    ) -> GrpcError:
        if status.code == code_pb2.Code.CANCELLED:
            return rbt.v1alpha1.errors_pb2.Cancelled()

        elif status.code == code_pb2.Code.UNKNOWN:
            return rbt.v1alpha1.errors_pb2.Unknown()

        elif status.code == code_pb2.Code.INVALID_ARGUMENT:
            return rbt.v1alpha1.errors_pb2.InvalidArgument()

        elif status.code == code_pb2.Code.DEADLINE_EXCEEDED:
            return rbt.v1alpha1.errors_pb2.DeadlineExceeded()

        elif status.code == code_pb2.Code.NOT_FOUND:
            return rbt.v1alpha1.errors_pb2.NotFound()

        elif status.code == code_pb2.Code.ALREADY_EXISTS:
            return rbt.v1alpha1.errors_pb2.AlreadyExists()

        elif status.code == code_pb2.Code.PERMISSION_DENIED:
            return rbt.v1alpha1.errors_pb2.PermissionDenied()

        elif status.code == code_pb2.Code.RESOURCE_EXHAUSTED:
            return rbt.v1alpha1.errors_pb2.ResourceExhausted()

        elif status.code == code_pb2.Code.FAILED_PRECONDITION:
            return rbt.v1alpha1.errors_pb2.FailedPrecondition()

        elif status.code == code_pb2.Code.ABORTED:
            return rbt.v1alpha1.errors_pb2.Aborted()

        elif status.code == code_pb2.Code.OUT_OF_RANGE:
            return rbt.v1alpha1.errors_pb2.OutOfRange()

        elif status.code == code_pb2.Code.UNIMPLEMENTED:
            return rbt.v1alpha1.errors_pb2.Unimplemented()

        elif status.code == code_pb2.Code.INTERNAL:
            return rbt.v1alpha1.errors_pb2.Internal()

        elif status.code == code_pb2.Code.UNAVAILABLE:
            return rbt.v1alpha1.errors_pb2.Unavailable()

        elif status.code == code_pb2.Code.DATA_LOSS:
            return rbt.v1alpha1.errors_pb2.DataLoss()

        elif status.code == code_pb2.Code.UNAUTHENTICATED:
            return rbt.v1alpha1.errors_pb2.Unauthenticated()

        return rbt.v1alpha1.errors_pb2.Unknown()

    @classmethod
    def grpc_status_code_from_error(
        cls,
        error: Message,
    ) -> Optional[grpc.StatusCode]:
        if isinstance(error, rbt.v1alpha1.errors_pb2.Cancelled):
            return grpc.StatusCode.CANCELLED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Unknown):
            return grpc.StatusCode.UNKNOWN

        elif isinstance(error, rbt.v1alpha1.errors_pb2.InvalidArgument):
            return grpc.StatusCode.INVALID_ARGUMENT

        elif isinstance(error, rbt.v1alpha1.errors_pb2.DeadlineExceeded):
            return grpc.StatusCode.DEADLINE_EXCEEDED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.NotFound):
            return grpc.StatusCode.NOT_FOUND

        elif isinstance(error, rbt.v1alpha1.errors_pb2.AlreadyExists):
            return grpc.StatusCode.ALREADY_EXISTS

        elif isinstance(error, rbt.v1alpha1.errors_pb2.PermissionDenied):
            return grpc.StatusCode.PERMISSION_DENIED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.ResourceExhausted):
            return grpc.StatusCode.RESOURCE_EXHAUSTED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.FailedPrecondition):
            return grpc.StatusCode.FAILED_PRECONDITION

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Aborted):
            return grpc.StatusCode.ABORTED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.OutOfRange):
            return grpc.StatusCode.OUT_OF_RANGE

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Unimplemented):
            return grpc.StatusCode.UNIMPLEMENTED

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Internal):
            return grpc.StatusCode.INTERNAL

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Unavailable):
            return grpc.StatusCode.UNAVAILABLE

        elif isinstance(error, rbt.v1alpha1.errors_pb2.TransactionShouldRetry):
            # Behaves like `Unavailable` (it is retryable), but its
            # distinct type carries why, whether to skip the backoff
            # before the first retry, and the age the retry should
            # carry.
            return grpc.StatusCode.UNAVAILABLE

        elif isinstance(
            error, rbt.v1alpha1.errors_pb2.NestedTransactionShouldRetry
        ):
            # Re-issued in place by the level of the transaction that
            # started the nested transaction; `Unavailable` so that,
            # should it ever reach a transaction's client instead, the
            # whole transaction is retried.
            return grpc.StatusCode.UNAVAILABLE

        elif isinstance(error, rbt.v1alpha1.errors_pb2.EventRejected):
            # `FailedPrecondition` exactly so that it is considered
            # recoverable: a caller in a transaction can catch it and
            # still commit.
            return grpc.StatusCode.FAILED_PRECONDITION

        elif isinstance(error, rbt.v1alpha1.errors_pb2.StateMachineNotSettled):
            # `Unavailable` so that the call is retried, and is
            # handled once the state machine has settled.
            return grpc.StatusCode.UNAVAILABLE

        elif isinstance(error, rbt.v1alpha1.errors_pb2.DataLoss):
            return grpc.StatusCode.DATA_LOSS

        elif isinstance(error, rbt.v1alpha1.errors_pb2.Unauthenticated):
            return grpc.StatusCode.UNAUTHENTICATED

        return None

    @classmethod
    def error_from_grpc_aio_rpc_error(
        cls,
        aio_rpc_error: grpc.aio.AioRpcError,
    ) -> GrpcError:
        if aio_rpc_error.code() == grpc.StatusCode.UNIMPLEMENTED:
            # Log detailed diagnostic info to help trace the
            # source of UNIMPLEMENTED errors. The
            # `debug_error_string` contains the peer address
            # (which tells us if the error came from Envoy or
            # the backend server) and raw C-core error info.
            logger.warning(
                "Received UNIMPLEMENTED gRPC error: "
                "details=%r, "
                "debug_error_string=%r, "
                "trailing_metadata=%r, "
                "initial_metadata=%r",
                aio_rpc_error.details(),
                aio_rpc_error.debug_error_string(),
                aio_rpc_error.trailing_metadata(),
                aio_rpc_error.initial_metadata(),
            )
        if aio_rpc_error.code() == grpc.StatusCode.CANCELLED:
            return rbt.v1alpha1.errors_pb2.Cancelled()

        elif aio_rpc_error.code() == grpc.StatusCode.UNKNOWN:
            return rbt.v1alpha1.errors_pb2.Unknown()

        elif aio_rpc_error.code() == grpc.StatusCode.INVALID_ARGUMENT:
            return rbt.v1alpha1.errors_pb2.InvalidArgument()

        elif aio_rpc_error.code() == grpc.StatusCode.DEADLINE_EXCEEDED:
            return rbt.v1alpha1.errors_pb2.DeadlineExceeded()

        elif aio_rpc_error.code() == grpc.StatusCode.NOT_FOUND:
            return rbt.v1alpha1.errors_pb2.NotFound()

        elif aio_rpc_error.code() == grpc.StatusCode.ALREADY_EXISTS:
            return rbt.v1alpha1.errors_pb2.AlreadyExists()

        elif aio_rpc_error.code() == grpc.StatusCode.PERMISSION_DENIED:
            return rbt.v1alpha1.errors_pb2.PermissionDenied()

        elif aio_rpc_error.code() == grpc.StatusCode.RESOURCE_EXHAUSTED:
            return rbt.v1alpha1.errors_pb2.ResourceExhausted()

        elif aio_rpc_error.code() == grpc.StatusCode.FAILED_PRECONDITION:
            return rbt.v1alpha1.errors_pb2.FailedPrecondition()

        elif aio_rpc_error.code() == grpc.StatusCode.ABORTED:
            return rbt.v1alpha1.errors_pb2.Aborted()

        elif aio_rpc_error.code() == grpc.StatusCode.OUT_OF_RANGE:
            return rbt.v1alpha1.errors_pb2.OutOfRange()

        elif aio_rpc_error.code() == grpc.StatusCode.UNIMPLEMENTED:
            return rbt.v1alpha1.errors_pb2.Unimplemented()

        elif aio_rpc_error.code() == grpc.StatusCode.INTERNAL:
            return rbt.v1alpha1.errors_pb2.Internal()

        elif aio_rpc_error.code() == grpc.StatusCode.UNAVAILABLE:
            return rbt.v1alpha1.errors_pb2.Unavailable()

        elif aio_rpc_error.code() == grpc.StatusCode.DATA_LOSS:
            return rbt.v1alpha1.errors_pb2.DataLoss()

        elif aio_rpc_error.code() == grpc.StatusCode.UNAUTHENTICATED:
            return rbt.v1alpha1.errors_pb2.Unauthenticated()

        return rbt.v1alpha1.errors_pb2.Unknown()

    @classmethod
    def is_from_backend_and_recoverable(cls, exception: BaseException):
        """Helper to determine if an exception is from the backend, i.e., the
        developer or Reboot raised it, and thus we know that there is
        not any network connectivity issue or concerns about
        idempotency. Such errors are recoverable: a caller can catch
        them and the transaction can still commit (in contrast to an
        undeclared or transport error, which leaves the transaction in
        an unrecoverable state that must abort).
        """
        # We are only looking to see if this is an instance of
        # `Aborted` vs `cls` because we allow a developer to just
        # declare an error and then we'll propagate it rather than
        # requiring them to catch and re-raise the error
        # themselves. This is useful if they are making another call
        # that has a declared error and they just want that error to
        # propagate as though they raised it themselves.
        return (
            isinstance(exception, Aborted) and (
                cls.is_declared_error(exception.error) or isinstance(
                    exception.error,
                    FROM_BACKEND_AND_RECOVERABLE_ERROR_TYPES,
                )
            )
        )

    @classmethod
    def is_from_backend(
        cls: type[AbortedT],
        exception: BaseException,
    ) -> bool:
        """Helper to determine if an exception came from the backend, i.e.,
        the developer or Reboot raised it, as opposed to a transport
        error which may have been raised before or after the server
        processed the call. Because the backend raised it we know
        whether or not a mutation happened.

        This is a weaker property than
        `is_from_backend_and_recoverable()`: an error may tell us that
        no mutation happened while still leaving the transaction
        unable to commit.
        """
        return (
            isinstance(exception, Aborted) and (
                cls.is_declared_error(exception.error) or
                isinstance(exception.error, FROM_BACKEND_ERROR_TYPES)
            )
        )


class SystemAborted(Aborted):
    """Encapsulates errors due to the system aborting."""

    Error = Union[GrpcError, RebootError]

    ERROR_TYPES: list[type[Error]] = [*GRPC_ERROR_TYPES, *REBOOT_ERROR_TYPES]

    _error: Error
    _code: grpc.StatusCode
    _message: Optional[str]

    def __init__(
        self,
        error: Error,
        *,
        message: Optional[str] = None,
    ):
        super().__init__()

        assert_type(error, self.ERROR_TYPES)

        self._error = error

        code = self.grpc_status_code_from_error(self._error)

        if code is None:
            # Must be one of the Reboot specific errors.
            code = grpc.StatusCode.ABORTED

        self._code = code

        self._message = message

    @property
    def error(self) -> Error:
        return self._error

    @property
    def _protobuf_error(self) -> Error:
        return self._error

    @property
    def code(self) -> grpc.StatusCode:
        return self._code

    @property
    def message(self) -> Optional[str]:
        return self._message

    @classmethod
    def from_status(
        cls,
        status: status_pb2.Status,
    ) -> SystemAborted:
        error = cls.error_from_google_rpc_status_details(
            status,
            cls.ERROR_TYPES,
        )

        message = status.message if len(status.message) > 0 else None

        if error is not None:
            return cls(error, message=message)

        error = cls.error_from_google_rpc_status_code(status)

        assert error is not None

        # TODO(benh): also consider getting the type names from
        # `status.details` and including that in `message` to make
        # debugging easier.

        return cls(error, message=message)

    @classmethod
    def from_grpc_aio_rpc_error(
        cls,
        aio_rpc_error: grpc.aio.AioRpcError,
    ) -> SystemAborted:
        return cls(
            cls.error_from_grpc_aio_rpc_error(aio_rpc_error),
            message=aio_rpc_error.details(),
        )
