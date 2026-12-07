# Outline of undrafted documents

For each document: its requirement prefix, what it depends on, its
sections, and the questions that must be settled while drafting it.
Documents are listed in the order they should be drafted, since each
depends only on those before it.

## core/api-model.md (`API`)

Depends on: nothing.

1. Applications, state types, methods
2. The normative form: a `FileDescriptorSet` with `rbt.v1` options
3. State messages and the `state` option
4. Method services: naming (`<State>Methods`), the `service` option
5. Method kinds: reader, writer, transaction (exclusive or shared),
   workflow
6. Constructors; `default_constructible`; when a state type requires
   a constructor
7. Declared errors
8. Descriptions
9. Validation rules a descriptor set must satisfy (package, naming,
   reserved method names, no `google.api.http`, streaming only on
   readers)
10. Schema evolution: which changes between two descriptor sets of
    one application a server accepts
11. Hand-written `.proto` as an authoring path

To settle: whether options that exist only for one implementation
(`pydantic_type`, the `zod` and `pydantic` file options, `api_digest`)
are specified, reserved or removed; whether the extension number
50000 is registered or changed with the rename.

## core/errors.md (`ERR`)

Depends on: api-model.

1. The three classes: declared errors, Reboot errors, status errors
2. Encoding: one `google.rpc.Status` with exactly one detail
3. Status code for each class
4. Each Reboot error and when a server returns it
   (`StateNotConstructed`, `StateAlreadyConstructed`,
   `UnknownService`, `InvalidMethod`, `UnknownTask`,
   `TransactionShouldRetry`, and so on)
5. Which errors a caller retries, and which it does not

To settle: whether the transaction-retry errors are visible to an
application or consumed entirely by the SDK.

## core/wire.md (`WIRE`)

Depends on: addressing, idempotency, errors.

1. Transports: gRPC over HTTP/2; HTTP `POST` with a JSON body
2. Paths: `/<package>.<Service>/<Method>` and the form that carries
   the state reference in the path
3. Request headers: one subsection each, with syntax and meaning
4. Response trailers
5. Protocol version: the header and the rejection response (new)
6. JSON mapping: field naming, defaults, enums, error bodies
7. Calling a workflow, and scheduling any method for later
8. The `Tasks` service: wait, list, cancel
9. A call for a state the server does not hold
10. Limits: header sizes, bearer token length

To settle: the shape of the version (OPEN-ISSUES B-7); which headers
are core and which belong only to the informative server-to-server
document; whether the JSON mapping is specified exactly, since Envoy
provides it today and is reused.

## core/execution.md (`EXEC`)

Depends on: api-model, errors.

1. The context a method receives, and what it identifies
2. What each kind may read, write, call and schedule
3. Construction: implicit, by constructor, and the errors for each
   wrong combination
4. Concurrency on one state: readers, writers, transactions
5. Atomicity of a writer: state, scheduled tasks and idempotency
   record
6. Durability: what is guaranteed once a response is sent
7. Ordering guarantees a caller can rely on
8. Initialization of an application

To settle: what a reader observes while a transaction on its state is
prepared but not committed; the lock-acquisition deadline and whether
it is a requirement or a default.

## core/transactions.md (`TXN`)

Depends on: execution.

1. Atomicity across states
2. Isolation, stated as what concurrent callers can observe
3. Exclusive and shared modes
4. Nested transactions, and a nested transaction that fails
5. When the caller receives its response (after prepare; D-20)
6. Failure and retry: what the SDK does, what the application sees
7. Deadlock: the guarantee, not the mechanism
8. Recovery after a crash at each point

To settle: which numeric values (deadlock grace period, ownership
deadline) are requirements. Under D-4 the mechanism itself is
informative.

## core/tasks-and-workflows.md (`TASK`)

Depends on: execution, idempotency, transactions.

1. Tasks: identity, states, when a scheduled task becomes runnable
2. Retry and backoff; a declared error ends the task
3. Cancellation
4. Workflows: what a workflow method may do; no state argument
5. The workflow's seed, and scoping of its keys per workflow and per
   iteration
6. Loops and iterations
7. Memoized steps: `at_least_once`, `at_most_once`, `until`, and how
   each behaves on re-execution
8. Encoding of memoized results (new; replaces `pickle`)
9. Recovery: what is re-dispatched after a restart

To settle: OPEN-ISSUES B-1, B-2 and B-10; whether the backoff
parameters are requirements; whether a task's retry policy is
configurable.

## core/reactivity.md (`REACT`)

Depends on: execution, wire.

1. Reactive execution of a reader: when it re-executes, and when a
   new response is sent
2. Reactivity across states a reader calls
3. The `React.Query` stream
4. The WebSocket protocol: query, mutate, heartbeat
5. How a client learns its own mutation is reflected in a query
6. Bearer tokens in message bodies
7. Reconnection and retry

To settle: whether the status inside these messages stays a JSON
string or becomes a `google.rpc.Status` with the rename.

## core/auth.md (`AUTH`)

Depends on: execution, wire.

1. The `Auth` message
2. Token verification
3. Authorizers and their three outcomes
4. App-internal calls and the default rule
5. What a method learns about its caller

To settle: how a server recognises an app-internal call, which today
rests on a proxy stripping a header rather than on anything a server
can verify.

## core/effect-validation.md (`EFFECT`)

Depends on: execution, tasks-and-workflows.

1. Purpose: surfacing code that is unsafe to retry
2. What is re-executed, and how many times
3. What the application may observe
4. Modes, and which is the default in development and in production
5. State types exempt from it

## storage/database.md (`DB`)

Depends on: execution, transactions, tasks-and-workflows.

1. The `Database` service and how a runtime reaches it
2. Loading and storing state
3. Tasks and idempotency records
4. Transaction participant and coordinator records
5. Recovery
6. The database clock
7. Export and import items

To settle: OPEN-ISSUES B-8.

## sdk/requirements.md (`SDK`)

Depends on: all core documents.

1. A servicer per state type; one method per API method
2. A context type per method kind, and what each permits
3. Referring to a state; constructing one; generated IDs
4. Calling methods: plainly, idempotently, by scheduling
5. Workflows: loops, memoized steps, idempotency seeds
6. Errors as the language's native failures
7. Calling from outside an application; supplying a seed
8. Uncertainty after a failed mutation without a key
9. Naming across languages

To settle: how far names are fixed (`at_least_once` against
`atLeastOnce`); whether compile-time enforcement of the method-kind
rules is required where the language allows it.

## profiles/

- **streaming-readers.md** (`STREAM`): client- and server-streaming
  reader methods; the option that gives a reader a stream of states.
- **legacy-grpc.md** (`GRPC`): plain gRPC services served beside
  Reboot state types, and how they are routed.
- **std.md** (`STD`): each standard library state type and its
  methods; colocation and ordered ranges, which `SortedMap` relies
  on.
- **mcp.md** (`MCP`): methods as tools; tool naming and arguments; UI
  methods.
- **oauth-user.md** (`USER`): the OAuth endpoints; the `User` state
  type; one state per signed-in user.

## informative/server-to-server.md

A description, not a set of requirements (D-4).

1. Transaction identifiers and how they nest
2. The headers and trailers that carry a transaction
3. Participants, the coordinator, and two-phase commit
4. Read-only participants
5. Restart detection
6. Deadlock: ages, the grace period, which transaction yields
7. Recovery of participants and coordinators
