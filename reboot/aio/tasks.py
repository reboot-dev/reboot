from __future__ import annotations

import uuid
from google.protobuf.message import Message
from google.protobuf.timestamp_pb2 import Timestamp
from rbt.v1alpha1 import database_pb2, tasks_pb2
from reboot.aio.types import StateRef, StateTypeName
from reboot.time import DateTimeWithTimeZone
from typing import Optional


# TODO(benh): make this an immutable dataclass. This is currently
# tricky because `iteration` is mutated on an instance.
class TaskEffect:
    """An effect which represents running an asynchronous task. If this
    effect is successfully persisted then the task will be dispatched.

    NOTE: this is a user-facing interface while database_pb2.Task is
    (currently) only used internally.
    """

    def __init__(
        self,
        *,
        state_type: StateTypeName,
        state_ref: StateRef,
        method_name: str,
        request: Message,
        task_uuid: Optional[bytes] = None,
        schedule: Optional[DateTimeWithTimeZone] = None,
        iteration: int = 0,
        memoize_state_id_format: tasks_pb2.MemoizeStateIdFormat.ValueType,
    ):
        self.state_id = state_ref.id
        self.method_name = method_name
        self.request = request
        self.task_id = tasks_pb2.TaskId(
            state_type=state_type,
            state_ref=state_ref.to_str(),
            task_uuid=task_uuid or uuid.uuid4().bytes,
        )
        self.schedule = schedule
        self.iteration = iteration
        # How the IDs of this task's `Memoize` states are constructed.
        # A task keeps the format it was created with for as long as
        # it runs, because its memoized results are stored under IDs
        # in that format: constructing them in another format would
        # make the task run blocks again that it has already
        # completed. It is a required argument so that every place
        # that constructs a `TaskEffect` says which format it means.
        #
        # TODO: remove once no task that uses
        # `MEMOIZE_STATE_ID_FORMAT_V1` can still be running, at which
        # point every task uses `MEMOIZE_STATE_ID_FORMAT_V2`.
        self.memoize_state_id_format = memoize_state_id_format

    @classmethod
    def from_sidecar_task(
        cls, task: database_pb2.Task, request_type: type[Message]
    ) -> TaskEffect:
        request = request_type()
        request.ParseFromString(task.request)
        return cls(
            state_type=StateTypeName(task.task_id.state_type),
            state_ref=StateRef(task.task_id.state_ref),
            method_name=task.method,
            request=request,
            task_uuid=task.task_id.task_uuid,
            schedule=DateTimeWithTimeZone.from_protobuf_timestamp(
                task.timestamp
            ) if task.HasField('timestamp') else None,
            iteration=task.iteration,
            memoize_state_id_format=task.memoize_state_id_format,
        )

    def to_sidecar_task(self) -> database_pb2.Task:
        timestamp: Optional[Timestamp] = None

        if self.schedule is not None:
            timestamp = Timestamp()
            timestamp.FromDatetime(self.schedule)

        return database_pb2.Task(
            task_id=self.task_id,
            method=self.method_name,
            status=database_pb2.Task.Status.PENDING,
            request=self.request.SerializeToString(),
            timestamp=timestamp,
            iteration=self.iteration,
            memoize_state_id_format=self.memoize_state_id_format,
        )
