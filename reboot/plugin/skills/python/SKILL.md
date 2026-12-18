---
name: python
description: Reboot Python framework for building transactional microservices with durable actor state. APIs are defined in pydantic Python (`reboot.api`). Use this skill when writing Python code for a Reboot application, defining APIs with reader/writer/transaction/workflow methods, changing an API of an application that has already been deployed or has persisted state (schema evolution rules), implementing Servicers, calling actor refs across services, scheduling work (including recurring / "cron" jobs), building durable workflows with the right call primitive (`.per_workflow(alias)` / `.per_iteration(alias)` / `.always()` for Reboot calls; `at_least_once` / `at_most_once` for external calls; `until` / `until_changes` for reactive waiting on Reboot state), calling an LLM / building an AI agent in the backend via the durable `reboot.agents.pydantic_ai.Agent`, or testing Reboot applications with Gherkin feature files run by `reboot.bdd` (and, for crash recovery, the `Reboot()` test harness).
license: Apache-2.0
metadata:
  author: reboot
  version: "1.0.0"
  organization: Reboot
  date: April 2026
  abstract: Comprehensive guide for building Reboot Python applications. Covers pydantic API definitions, the Servicer pattern, reader/writer/transaction/workflow contexts, the workflow call-classification model (Reboot scopes `.per_workflow` / `.per_iteration` / `.always()` for Reboot calls; external-call primitives `at_least_once` / `at_most_once`; reactive-waiting primitives `until` / `until_changes`), actor refs, scheduling, the standard library (OrderedMap, Queue, PubSub, Presence, Item), and testing.
---

# Reboot Python Best Practices

> **Version notices:** if `rbt` reports a version mismatch or that a
> newer Reboot is available, the [upgrade skill](../upgrade/SKILL.md)
> says how and when to react.

> **Plugin tools:** the plugin's pinned tools (`rbt`, `uv`, `uvx`,
> `node`, `npm`, `envoy`, `cloudflared`, `portless`,
> `mcpjam-inspector`) are in `../../bin` relative to this file. If
> that directory is not the first entry on PATH, put it first in
> every command, for example `PATH="<plugin>/bin:$PATH" rbt dev run`.
> Calling `<plugin>/bin/rbt` alone is not enough, because
> `rbt dev run` looks up `envoy` and `npm` on PATH. Under Codex on
> Linux, ask to run `rbt` commands outside the sandbox; inside it they
> hang (openai/codex#24933).

Guide for building transactional microservices in Python with the Reboot
framework. Reboot APIs are defined in pydantic Python
(`reboot.api`) and code-generated into typed Servicer base classes;
you implement `async` methods that receive a typed context
(`ReaderContext`, `WriterContext`, `TransactionContext`, or
`WorkflowContext`).

## When to Apply

Reference these guidelines when:

- Scaffolding a new Reboot Python project (`.rbtrc`, `pyproject.toml`,
  application entry point)
- Defining or modifying an API in pydantic Python (state,
  reader/writer/transaction/workflow methods, errors, constructors)
- Changing the API of an application that has persisted state or has
  been deployed — read `references/api-schema-evolution.md` first
- Implementing or modifying a Servicer
- Calling another actor via `Service.ref(id).method(context, ...)`
- Building a durable workflow with `WorkflowContext`, picking the right
  primitive per `servicer-workflow.md` (Reboot calls use
  `.per_workflow(alias)` / `.per_iteration(alias)` / `.always()`;
  external calls default to `at_least_once`, with `at_most_once` for
  the rare non-retryable call)
  plus `until` / `until_changes` for reactive waiting
- Scheduling work via `ref.schedule(when=...).method(context)`,
  including recurring / "cron" jobs (self-rescheduling at an absolute
  wall-clock time)
- Calling an LLM or building an AI agent in the backend via the
  durable `reboot.agents.pydantic_ai.Agent`
- Using the standard library (`OrderedMap`, mailgun, etc.)
- Writing tests: Gherkin feature files run by `reboot.bdd`, and
  crash-recovery tests on the `Reboot()` harness
- Verifying any change: **type-check with `mypy backend/ tests/` and fix all
  errors** before considering Python work done (see "Type-checking"
  below)

## Rule Categories by Priority

| Priority | Category   | Impact     | Prefix        |
| -------- | ---------- | ---------- | ------------- |
| 1        | Lifecycle  | CRITICAL   | `lifecycle-`  |
| 2        | API        | CRITICAL   | `api-`        |
| 3        | Servicer   | HIGH       | `servicer-`   |
| 4        | Agent      | HIGH       | `agent-`      |
| 5        | Stdlib     | HIGH       | `stdlib-`     |
| 6        | Crypto     | HIGH       | `crypto-`     |
| 7        | State      | HIGH       | `state-`      |
| 8        | Auth       | HIGH       | `auth-`       |
| 9        | RPC        | MEDIUM     | `rpc-`        |
| 10       | Scheduling | MEDIUM     | `scheduling-` |
| 11       | Testing    | LOW-MEDIUM | `testing-`    |
| 12       | Patterns   | LOW-MEDIUM | `patterns-`   |

The `Workflow(...)` context method is the fourth servicer context
type alongside reader / writer / transaction; its (large) reference
is `servicer-workflow.md`.

## Critical Rules

### Servicer Pattern

A Reboot Servicer subclasses the generated `<Type>.Servicer` base class and
implements one `async def` per RPC. Each method takes a typed context as the
second argument; that type is determined by the API method factory
(`Reader`/`Writer`/`Transaction`/`Workflow`):

```python
from chat_room.v1.chat_room_rbt import ChatRoom
from reboot.aio.contexts import ReaderContext, WriterContext


class ChatRoomServicer(ChatRoom.Servicer):
    # No `authorizer()` defined — fine for `rbt dev` (the runtime
    # warns and allows). Before going to production, add a
    # `TokenVerifier` and a real `authorizer()` rule (see
    # references/servicer-authorizer.md).

    async def messages(
        self,
        context: ReaderContext,
    ) -> ChatRoom.MessagesResponse:
        return ChatRoom.MessagesResponse(messages=self.state.messages)

    async def send(
        self,
        context: WriterContext,
        request: ChatRoom.SendRequest,
    ) -> None:
        self.state.messages.append(request.message)
```

### Application Entry

A Reboot application's `main` constructs an `Application` with the list of
Servicer classes and runs it under `asyncio`:

```python
import asyncio
from reboot.aio.applications import Application
from reboot.aio.external import InitializeContext
from chat_room.v1.chat_room_rbt import ChatRoom
from chat_room_servicer import ChatRoomServicer


async def initialize(context: InitializeContext):
    # Implicitly construct the singleton on first write.
    await ChatRoom.ref("reboot-chat-room").send(context, message="Hello!")


async def main():
    await Application(
        servicers=[ChatRoomServicer],
        initialize=initialize,
    ).run()


if __name__ == '__main__':
    asyncio.run(main())
```

### The API File Drives Code Generation

Never hand-edit generated `*_rbt.py` files. The pydantic API definition
file is the source of truth (see `references/api-pydantic.md`):

```python
from reboot.api import API, Field, Methods, Model, Reader, Type, Writer


# Every Field needs an explicit default and a description (see Key
# Constraints below).
class ChatRoomState(Model):
    messages: list[str] = Field(
        tag=1,
        default_factory=list,
        description="Every message posted to the room, oldest first.",
    )

class SendRequest(Model):
    message: str = Field(
        tag=1,
        default="",
        description="The text to post, as the sender typed it.",
    )

class MessagesResponse(Model):
    messages: list[str] = Field(
        tag=1,
        default_factory=list,
        description="Every message posted so far, oldest first.",
    )

api = API(
    ChatRoom=Type(
        state=ChatRoomState,
        methods=Methods(
            messages=Reader(
                request=None,
                response=MessagesResponse,
                description="Every message posted so far, oldest first.",
                mcp=None,
            ),
            send=Writer(
                request=SendRequest,
                response=None,
                description="Post one message to the room.",
                mcp=None,
            ),
        ),
        description="One chat room, and everyone posting into it.",
    ),
)
```

`rbt generate` (run automatically by `rbt dev run`) emits
`<pkg>/<v>/<name>_rbt.py` with the `<Type>` class, request/response
messages nested as attributes, the `Servicer` base class, and the
`.ref(id)` factory.

### Key Constraints

- The context type in each method **must match** the API method
  factory. `Reader(...)` requires `ReaderContext`; `Writer(...)`
  requires `WriterContext`; `Transaction(...)` requires
  `TransactionContext`; `Workflow(...)` requires `WorkflowContext`.
- `self.state` is read-only inside `ReaderContext`. Mutate it only inside
  `WriterContext` or `TransactionContext`. Workflows mutate state by
  calling `Service.ref().write(context, callback)` — not `self.state` —
  because workflows can re-execute on replay.
- `.rbtrc` is **line-based**, not YAML. Each line is `<subcommand> <flag>`.
  Use `--application-name=<app>` (canonical since Reboot 1.0.4; `--name`
  still works as a deprecated alias but warns).
- The actor's ID is `self.ref().state_id` inside writer/reader/
  transaction methods, and `context.state_id` inside workflows.
  `self.state_id` does not exist and raises `AttributeError`.
- **Every `Field(tag=N)` needs an explicit zero-value default**
  (`default=""`, `default=0`, `default=0.0`, `default=False`,
  `default_factory=list`, etc.). Two layered rules:
  (1) `model_construct()` drops fields lacking declared defaults, so
  reads `AttributeError`; (2) only the type's zero value is accepted —
  non-zero defaults raise `UserPydanticError` at import time. Set
  domain defaults (`turn="r"`, `delay=1.0`, etc.) inside the
  constructor method, not on the Field. Applies to state,
  request/response, and error Models.
- **Every `Field(tag=N)` gets a `description=`** saying what the
  value means, in state, request, response, and error Models alike.
  The dashboard shows it beside the property, and a property without
  one shows a request to add it. Never add a property without a
  description, and describe the value, not the type: "What the
  account holds, in dollars, never below zero", not "The balance
  (float)".
- Cross-actor and external-service calls belong in `TransactionContext`
  (one-shot) or `WorkflowContext` (durable, long-running).
- **Changing an API after the application has persisted state or has
  been deployed?** Read `references/api-schema-evolution.md` to
  understand the rules you must follow for API schema evolution.
- Pass arguments to actor methods as **kwargs**, not as Request wrappers:
  `await ref.deposit(context, amount=10)`, not
  `await ref.deposit(context, DepositRequest(amount=10))`.
- **`Queue`, `Topic`, `OrderedMap`, `Presence`, `Item` are
  stdlib actor names — use them, don't redefine them.** If a
  design or task names any of these (e.g. "publish to a
  `Topic`", "track members in an `OrderedMap`", "subscribe a
  `Queue`", "presence shows who's online"), the answer is to
  _import_ the stdlib actor — not to declare a pydantic `Model`
  with the same name. Defining your own `Topic` / `Queue` /
  etc. forfeits durability, ordering, blocking semantics, and
  concurrency guarantees the stdlib already provides. See the
  trigger table under "How to Use → Using stdlib state types"
  below.

## How to Use

Most footguns in this skill are **distributed across reference files**
— skipping the right reference means hitting a runtime error that the
docs would have prevented. Before writing code, load the references
the task actually requires from the lists below. "Common gotchas"
should be loaded for almost every task.

Read a reference at the step that needs it rather than all of them
up front, and read each one **once**. Never learn a fact from
generated or installed source — `*_rbt.py`, `*_rbt_react.ts`,
`site-packages/`, `node_modules/`, codegen templates: it runs to tens
of thousands of lines, and the shapes worth knowing are written out in
the references below. When something
genuinely isn't covered, bound the output hard (a targeted
`grep -n … | head -40`, or `sed -n '<start>,<end>p'` over a known
range), never a whole generated file.

### Building a workflow

- `references/servicer-workflow.md` — **the** single, comprehensive
  workflow reference; read it top to bottom before writing the body.
  Covers the `@classmethod` / `WorkflowContext` declaration shape and
  scheduling; the call-classification model that routes each call
  to the right primitive (Reboot scope `.per_workflow(alias)` /
  `.per_iteration(alias)` / `.always()` vs. external `at_least_once` /
  `at_most_once`); `context.loop(...)` iteration; inline state
  mutation via `Service.ref().<scope>.write(context, fn)`;
  `until` / `until_changes` reactive waiting; and the declared-vs-
  undeclared exception rule for how a workflow exits

### Calling an LLM / building an AI agent

Backend LLM calls — chat completions, AI agents, tool-using
assistants — go through the durable `reboot.agents.pydantic_ai.Agent`,
**never** a raw `anthropic` / `openai` SDK or a bare
`pydantic_ai.Agent`. A raw call re-hits (and re-bills) the provider
on every workflow replay. Read both before writing agent code:

- `references/agent-pydantic-ai.md` — **always read** for any
  backend LLM work: constructing the `Agent`, the required
  `name=`, running it inside a `WorkflowContext`, `variant=` for
  repeated runs, and the streaming / replay caveats
- `references/agent-tools.md` — `@agent.tool` /
  `@agent.tool_plain` so the agent can read and mutate Reboot
  state

The `Agent` runs only inside a `WorkflowContext`, so also read the
"Building a workflow" references above.

### Defining an API

- `references/api-pydantic.md` — **always read**: the zero-default
  rule bites at import time
- `references/api-methods.md` — `Reader` / `Writer` / `Transaction` /
  `Workflow` factories and the `factory=True` constructor option
- `references/api-errors.md` — typed error declaration
- `references/state-collections.md` — **always read when modeling
  any collection**: decide whether each contained item should be
  its own state `Type`, and pick between in-state `list[Sub]`,
  in-state `list[str]` of foreign IDs, or an `OrderedMap` of
  foreign IDs. The most common modeling mistake — packing an
  entity collection like `list[Person]` into one parent's state —
  fails silently in demos and forces a full rewrite later.
- `references/state-nested-models.md` — same rule from the nested-
  `Model` angle: state Models never appear as fields of other
  state Models
- `references/api-schema-evolution.md` — **always read before
  modifying an API that has already been deployed or run with
  persisted state**: the rules you must follow for API schema
  evolution

### Implementing a Servicer

- `references/servicer-{reader,writer,transaction,workflow,constructor,authorizer}.md`
  — one per context type and the constructor / authorizer concerns.
  `servicer-workflow.md` is the large one — see "Building a workflow"
  above for when to reach for it
- `references/rpc-refs.md` — **always read**: `self.ref().state_id` vs.
  `self.state_id` (which doesn't exist) is a recurring trip
- `references/rpc-calls.md` — **always read**: the kwargs-not-Request
  trap (`await ref.deposit(context, DepositRequest(amount=10))`) is a
  recurring miss; passes type-check and fails at runtime
- `references/rpc-constructor-calls.md` — **always read** when the
  agent invokes a constructor: use `<X>.create(context, id, ...)` or
  `<X>.<CtorMethod>(context, id, ...)`, NEVER `<X>.ref(id).<ctor>(...)`
  (the trap that skips creation semantics). The factory-declaration
  side is `servicer-constructor.md`; the call-site side is here

### Using stdlib state types

If your design calls for any of the concepts in the left column,
the stdlib already provides the canonical actor. Read the
reference **before** writing your own actor type — defining your
own `Queue` / `OrderedMap` / etc. is almost always wrong
and forfeits durability, ordering, and concurrency guarantees:

| You need...                                       | Use                 | Reference                |
| ------------------------------------------------- | ------------------- | ------------------------ |
| Durable FIFO — work queue, job queue, intake      | `Queue`             | `stdlib-queue.md`        |
| Sorted key-value with pagination / ordering       | `OrderedMap`        | `stdlib-ordered-map.md`  |
| Presence — who's online / connected               | `Presence`          | `stdlib-presence.md`     |
| Pubsub / broadcast / fan-out to subscribers       | `PubSub`            | `stdlib-pubsub.md`       |
| Item builder for `Queue` / `PubSub` payloads      | `Item`              | `stdlib-item.md`         |
| Store OAuth access/refresh tokens from a provider | `OAuthTokenManager` | `stdlib-oauth-tokens.md` |
| A field holds a password/API key/secret/PII       | `Ciphertext`        | `stdlib-ciphertext.md`   |
| Encrypt at rest / crypto-shred (right-to-erasure) | `Ciphertext`        | `stdlib-ciphertext.md`   |

Each stdlib reference also lists its library registration —
forgetting `<thing>_library()` and the stdlib actor's
`<thing>.servicers()` in your `Application(...)` fails at boot
with "unknown actor type."

### Encryption & key derivation

- `references/stdlib-ciphertext.md` — **encrypting sensitive data at
  rest** or **crypto-shredding** (GDPR right-to-erasure): the
  `Ciphertext` library handles envelope encryption, per-scope erasure,
  and automatic root-key rotation for you. Reach here before
  hand-rolling any encryption.
- `references/stdlib-oauth-tokens.md` — **storing an external provider's
  OAuth access/refresh tokens**: use the purpose-built
  `OAuthTokenManager` (with `store_tokens=True` the OAuth server captures
  them for you), not a `str` field and not hand-rolled `Ciphertext`.
- `references/crypto-root-keys.md` — only when building your **own**
  key-deriving library/feature: HKDF-deriving purpose-specific keys
  from Reboot's managed root keys, and the rotation control loop +
  `use_root_key_version` / `disuse_root_key_version` markers. Most apps
  want `Ciphertext` instead.

### Authorization

- `references/auth-allow-deny.md` — minimal/correct shape
- `references/auth-allow-if.md` and `references/auth-built-in-predicates.md`
  — composition patterns
- `references/auth-custom-predicates.md` — for app-specific rules
- `references/auth-context-propagation.md` — **always read when a
  method calls another servicer or records who acted**: a nested call
  carries the caller's `context.auth` and stays app-internal (so
  writers can audit who did what and owner rules still match), what
  is not carried (the bearer token, scheduled calls), and why a
  reader's body must not read `context.auth` (the answer must be the
  same for every admitted caller, or the reader cannot be cached).
- `references/auth-external-api-calls.md` — **acting as the user at an
  external service**: capture a provider's OAuth tokens (your own
  authorize/callback HTTP endpoints → `OAuthTokenManager.store`), read
  them back with `fetch`, and make the outbound call **inside a
  `Workflow`**. Also the **user-provided API-key path** for services
  without OAuth (`Ciphertext`-encrypted, the ciphertext id kept in
  state; the developer's own service keys are env-var secrets instead).
  Host-agnostic (MCP Apps and web apps). Pairs with
  `stdlib-oauth-tokens.md` (the `OAuthTokenManager` type).
- `references/auth-http-routes.md` — **a plain HTTP route only a
  signed-in user may call** (a file download, an image or video the
  page shows, an export): `require_oauth_token=True` on
  `application.http.get(...)`, and the page-side fetch-with-bearer
  pattern that replaces `<img src>` / `<a href>`. Read it before
  checking a bearer or writing CORS headers in a route yourself.

### Testing

An application's tests are Gherkin `.feature` files run by
`reboot.bdd`. The [`build` skill](../build/SKILL.md) says when to
write them and when the user reviews them.

- `references/testing-project-setup.md` — `tests/` layout,
  `pytest.ini`, `reboot[dev]` and the other dev-deps, `.gitignore`,
  `uv run pytest`
- `references/testing-features.md` — **always read before writing a
  scenario**: the built-in steps' spelling (who calls, factories
  making ids up, saved values, assertions, `eventually`, attempts
  and aborts, tasks), `@wip` / `@blocked`, feature / rule / scenario
  structure, custom steps as plain Reboot code, mocks and stand-ins
- `../frontend/references/testing-web-app.md` (in the `frontend`
  skill) — scenarios that open the web app:
  the `frontend` fixture, the web app steps, the accessible markup
  the page needs, sign-in, recordings
- `references/testing-harness.md` — the `Reboot()` harness the
  scenarios run on, and how a custom step or a harness test
  impersonates a user
- `references/testing-external-context.md` — `create_external_context`
  in custom steps and harness tests, asserting on `<Method>Aborted`,
  waiting on tasks/workflows, mocking external services / LLMs
- `references/testing-failure-recovery.md` — restarting the app under
  test with `rbt.down()` / `rbt.up(revision=...)`, landing the crash
  inside a method with a stalling mock, and asserting work happened
  exactly once across it; the one kind of test that stays on the
  harness instead of in a feature file
- `references/testing-convert-suite.md` — only when an app has
  `unittest` tests and the user wants them as feature files

### Type-checking (do this after every change)

The generated `*_rbt.py` stubs are fully typed, so mypy checks the
code you write against them and catches the mistakes that pass a
visual read — a field set to the wrong type, a missing or misspelled
keyword argument, a method called with the wrong context type, a
response field that doesn't exist, a servicer method returning the
wrong type. Treat a clean type-check as part of finishing, not an
optional extra:

- Every project ships a project-root `.mypy.ini` (config and rationale
  in `references/lifecycle-project-setup.md`). It puts `backend/src`,
  `backend/api`, `tests`, and `api` on `mypy_path` with
  `explicit_package_bases = True` so the generated `*_rbt.py` modules
  resolve. If it's missing, create it first — `mypy` is useless
  without it.
- After writing or editing any Python under `backend/`, run
  `uv run mypy backend/ tests/` (or `mypy backend/ tests/`) from the project root and
  fix **every** error.
- "Done" means both `mypy backend/ tests/` and `uv run pytest` are green.

### Always relevant

- `references/patterns-common-gotchas.md` — the consolidated trip-list
  including the pydantic zero-default rule, `self.state_id`
  non-existence, and `--name` vs. `--application-name`. Read it once
  per task.

## Building an MCP App

What an MCP App adds to the
[Step-by-Step Build Flow](../build/references/build-steps.md#step-by-step-build-flow):
**Design** goes with designing the model,
**Project files** with "Create `.python-version`, …", **API
definition** with "Write the API definition", **Servicers** and
**Authorizers** with "Write the servicer", **`main.py`** with "Write
`main.py`", **Scenarios** with the scenarios step, and **Updates**
with the [Update Flow](../build/references/build-steps.md#update-flow). The React side
is the frontend skill's
[Building MCP App UIs](../frontend/SKILL.md#building-mcp-app-uis).

**Design:**
[`references/mcp-app-concepts.md`](references/mcp-app-concepts.md)
— the `User` front door, tool exposure, `UI()`, `oauth=` and
example prompts the design names.

**Project files:**

- [`references/lifecycle-mcp-app-project-files.md`](references/lifecycle-mcp-app-project-files.md) —
  `.python-version`, `.rbtrc` deltas (the `portless`, `ports` and `dist` configs),
  `pyproject.toml` extras, `main.py` shape, the `example_prompts.py`
  module wired into `Application(example_prompts=...)`,
  durable-state setup.

**API definition:**

- [`references/api-method-types.md`](references/api-method-types.md)
  — the pydantic API file for an MCP App: `User`-type front door,
  `mcp=Tool()` / `mcp=None`, `UI()` (including parameterized UI
  props), `factory=True` on `create`, the `Workflow(...)`
  declaration shape. Full Counter API example.
- [`references/api-state-shapes.md`](references/api-state-shapes.md)
  — two recurring state shapes: `list[Item]` with
  `default_factory=list`; single nested `Model` sub-objects as
  `Optional[X] = Field(tag=N, default=None)` hydrated in factory
  `create` (the gotcha "Nested `Model` fields can't take
  `default_factory` or `default`" in `patterns-mcp-app-gotchas.md`).
  The state-inside-state regression and how to compose state actors
  via string ID + `ref(id)`.
- [`references/patterns-mcp-app-gotchas.md`](references/patterns-mcp-app-gotchas.md)
  — the numbered MCP App backend trip list: `mcp=Tool()`/`mcp=None` required,
  `factory=True` on app-type `create`, `MyType.ref()` not
  `cls.ref()`/`self.ref()` in workflows, `.schedule()` from a
  Transaction, Optional+`default=None` for nested Models, `.read()`
  only on a no-arg ref inside a workflow, method-name PascalCase →
  generated `<Type>.<Method>Request`.

**Servicers:**

- [`references/servicer-patterns.md`](references/servicer-patterns.md)
  — the MCP App servicer shapes: `UserServicer` calling
  `<X>.create(context)`, a Workflow Servicer with `MyType.ref()`
  (no-arg) magic, inline writers via
  `.per_workflow("alias").write(context, fn)` /
  `.per_iteration("alias").write(...)` / `.always().write(...)`,
  scheduling a workflow from a Transaction with `.schedule()`.

**`main.py`:** also write `backend/src/example_prompts.py` (the
wizard's example prompts), which `main.py` imports and passes as
`example_prompts=` to `Application` — see
[`references/lifecycle-mcp-app-project-files.md`](references/lifecycle-mcp-app-project-files.md).

**Authorizers:**

- [`references/auth-store-tokens.md`](references/auth-store-tokens.md)
  — **acting on the user's behalf** at an external service: when the
  API belongs to your `Application(oauth=...)` identity provider,
  add extra OAuth `scopes=[...]` + `store_tokens=True` (needs
  `oauth_library()` + `ciphertext_library()` +
  `ordered_map_library()`) and the server captures its tokens.
  Reboot stores **the provider's own tokens only** (an `Auth0`
  sign-in stores an Auth0 token, not the upstream Google token). The
  full host-agnostic recipe — custom OAuth endpoints for any _other_
  service, reading tokens back, calling the API **inside a
  `Workflow`**, refresh tokens, erasure — is
  [`references/auth-external-api-calls.md`](references/auth-external-api-calls.md).

**Scenarios:** every action through the MCP tool surface ("create a
new todo list", "add an item and see it listed", "rename a list") is
a scenario, calling the methods the tools call.

**Updates:** when the change adds a new user-facing capability, add
or update an example prompt in `backend/src/example_prompts.py` so
the wizard surfaces the new flow.

## Building a web app

What a web app adds to the
[Step-by-Step Build Flow](../build/references/build-steps.md#step-by-step-build-flow):
**Project files** goes with "Create `.python-version`, …", **API
definition** with "Write the API definition", and **Authorizers**
with "Write the servicer". The React side is the frontend skill's
[Building a web app](../frontend/SKILL.md#building-a-web-app).

**Project files:** in `.rbtrc`, point the React codegen at
`frontend/api`:

```sh
generate --react=frontend/api
```

**API definition:** every `Reader`, `Writer`, `Transaction` and
`Workflow` still requires the `mcp=` argument: write `mcp=None` on
each one. Do **not** add `mcp=Tool()` or `UI()`; those are MCP App
only.

**Authorizers:** the dev-vs-prod sign-in sequence is
[`references/auth-web-apps.md`](references/auth-web-apps.md). Calling
an external service as the user:

- `python/references/auth-external-api-calls.md` and
  `python/references/stdlib-oauth-tokens.md` — **calling an external
  service's API as the user**: custom OAuth endpoints (web apps use
  Path B — no `store_tokens=True` shortcut) → `OAuthTokenManager.store`
  → read back + call inside a `Workflow`. Never a plain `str` token
  field.

## Available Reference Files

Reference files live in `references/` and are named
`{prefix}-{topic}.md` (e.g., `servicer-transaction.md`). Load only
the files relevant to the current task; the "How to Use" section
above lists the right ones grouped by task type. The full catalog:

**Lifecycle** (`lifecycle-`):

- `references/lifecycle-project-setup.md`
- `references/lifecycle-rbtrc.md`
- `references/lifecycle-application-entry.md`
- `references/lifecycle-initialize-hook.md`
- `references/lifecycle-sample-data.md` — test data for a new app:
  `seed.py` through the real methods, `.idempotently()` aliases, run
  only under `rbt dev run`
- `references/lifecycle-mcp-app-project-files.md` — what an MCP App adds to the
  project files: `.rbtrc` configs, `pyproject.toml`, the example
  prompts module, `main.py`
- `references/lifecycle-secrets.md`
- `references/lifecycle-dockerfile.md`
- `references/lifecycle-reboot-cloud.md`
- `references/lifecycle-signals.md` — usually nothing to do on
  `SIGTERM`/`SIGINT`; when something is, `install_cleanup()`, never a
  signal handler of your own

**MCP App**:

- `references/mcp-app-concepts.md` — what makes an app an MCP App: the
  `User` front door, `mcp=Tool()`, `UI()`, `oauth=`, example prompts

**API** (`api-`):

- `references/api-pydantic.md`
- `references/api-methods.md`
- `references/api-errors.md`
- `references/api-schema-evolution.md` — schema evolution rules for
  deployed applications / persisted state
- `references/api-method-types.md` — an MCP App's API file: the
  `User` front door, `mcp=Tool()` / `mcp=None`, `UI()`
- `references/api-state-shapes.md` — `list[Item]` and nested `Model`
  sub-objects in state

**Servicer** (`servicer-`):

- `references/servicer-reader.md`
- `references/servicer-writer.md`
- `references/servicer-transaction.md`
- `references/servicer-workflow.md` — the single, comprehensive
  workflow reference (declaration, call-classification, scopes,
  `context.loop`, external `at_least_once` / `at_most_once`,
  `until` / `until_changes`, and workflow exit semantics)
- `references/servicer-constructor.md`
- `references/servicer-authorizer.md`
- `references/servicer-patterns.md` — an MCP App's servicers: the
  `User` front door creating application types, workflows on
  `MyType.ref()`

**Agent** (`agent-`):

- `references/agent-pydantic-ai.md`
- `references/agent-tools.md`

**Stdlib** (`stdlib-`):

- `references/stdlib-ordered-map.md`
- `references/stdlib-queue.md`
- `references/stdlib-pubsub.md`
- `references/stdlib-presence.md`
- `references/stdlib-item.md`
- `references/stdlib-ciphertext.md`
- `references/stdlib-oauth-tokens.md`

**Crypto** (`crypto-`):

- `references/crypto-root-keys.md`

**State** (`state-`):

- `references/state-scalar-fields.md`
- `references/state-collections.md`
- `references/state-nested-models.md`

**Auth** (`auth-`):

- `references/auth-allow-deny.md`
- `references/auth-allow-if.md`
- `references/auth-built-in-predicates.md`
- `references/auth-custom-predicates.md`
- `references/auth-context-propagation.md` — `context.auth` follows a
  call through the application; audit in writers, never in readers
- `references/auth-external-api-calls.md`
- `references/auth-http-routes.md`
- `references/auth-oauth-providers.md` — choosing the
  `Application(oauth=...)` sign-in provider, for an MCP App or a web
  app
- `references/auth-custom-oauth-provider.md` — writing a provider of
  your own
- `references/auth-store-tokens.md` — `store_tokens=True`: calling the
  sign-in provider's API as the user
- `references/auth-web-apps.md` — sign-in for a web app's browser users,
  and the order to write authorizers in

**RPC** (`rpc-`):

- `references/rpc-refs.md`
- `references/rpc-calls.md`
- `references/rpc-constructor-calls.md`
- `references/rpc-forall.md`

**Scheduling** (`scheduling-`):

- `references/scheduling-basic.md`
- `references/scheduling-recurring.md`

**Testing** (`testing-`):

- `references/testing-project-setup.md`
- `references/testing-features.md`
- `references/testing-harness.md`
- `references/testing-external-context.md`
- `references/testing-failure-recovery.md`
- `references/testing-convert-suite.md` — turning a `unittest` suite
  into feature files

**Frontend**: the React references and the browser scenarios are in
the `frontend` skill's `references/`. `react-generated-client.md`
says what `rbt generate --react=` emits, and `testing-web-app.md`
covers the browser scenarios.

**Patterns** (`patterns-`):

- `references/patterns-error-handling.md`
- `references/patterns-idempotency.md`
- `references/patterns-common-gotchas.md`
- `references/patterns-mcp-app-gotchas.md` — the MCP App's backend gotchas:
  `mcp=` on every method, `factory=True`, workflow refs,
  nested `Model` defaults

## External References

- https://docs.reboot.dev/
- Public examples:
  - https://github.com/reboot-dev/reboot-bank-pydantic (pydantic API definition)
