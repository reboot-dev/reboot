# The Reboot Specification

**Status: draft, internal.** Nothing here is stable. The spec leaves
draft when a second implementation passes the conformance suite (see
[Conformance](#conformance)).

This directory defines Reboot independently of any one implementation,
so that a team can build a Reboot runtime in another language from
this text and the `.proto` files it refers to, without reading the
Python source.

## What is published

The spec is four things, all in this repository:

1. **Message definitions.** The `.proto` files under `rbt/` are the
   source of truth for every message, service and option. Prose never
   restates a message's fields; it refers to them by name.
2. **Normative prose.** The Markdown documents in this directory. They
   state behaviour that a schema cannot: what happens on retry, on a
   crash, on a duplicate request.
3. **Test vectors.** Where the spec defines a derivation (a hash, an
   identifier, an encoding), the document gives inputs and expected
   outputs. An implementation can check itself against them before any
   test harness exists.
4. **A conformance suite.** Planned, and built after the prose (see
   [DECISIONS.md](DECISIONS.md), D-11). It will be a fixed test
   application that every implementation serves, and a runner that
   drives it over the public protocol, including killing and restarting
   it mid-operation.

## Scope

In scope: a Reboot **application process**, i.e. the runtime that
serves an application's state types, and the SDK surface an
application author writes against.

The spec assumes each application runs on exactly one implementation.
It does not define calls between applications; that is future work.

Out of scope, and deliberately so:

- The contract between the runtime and Reboot's own tooling (the `rbt`
  CLI, the dashboard, Envoy configuration, the placement controller).
  This is an internal engineering document, not part of the spec.
- How an API is written in a particular language (Pydantic, Zod). The
  normative form of an API is its protobuf descriptors.
- The on-disk format of the database. Implementations reach storage
  through the `Database` service.

## Conventions

**Requirement keywords.** The words MUST, MUST NOT, REQUIRED, SHALL,
SHALL NOT, SHOULD, SHOULD NOT, RECOMMENDED, MAY and OPTIONAL are to be
read as in [BCP 14](https://www.rfc-editor.org/info/bcp14) (RFC 2119,
RFC 8174) when, and only when, they appear in capitals.

**Requirement identifiers.** Every requirement has an identifier of the
form `AREA-n`, for example `ADDR-4`. An identifier is never reused or
renumbered. A removed requirement keeps its number and is marked
withdrawn. Conformance tests cite these identifiers.

**Normative and informative text.** Numbered requirements, algorithms
and tables are normative. Sections titled "Examples", "Rationale" or
"Relation to the Python implementation", and anything marked *Note*,
are informative.

**Algorithms.** An algorithm describes a result, not a method. An
implementation MAY compute it any way that produces the same
observable result.

**Who a requirement binds.** Each requirement names its subject: a
*caller* (anything that sends a request, including an SDK acting for
application code), a *server* (the runtime receiving it), or an *SDK*
(the library an application author uses).

**Protobuf names.** The spec uses the package `rbt.v1`. The files in
this repository still say `rbt.v1alpha1`; the rename is tracked in
[OPEN-ISSUES.md](OPEN-ISSUES.md).

## Documents

| Document | Contents | State |
|---|---|---|
| [core/addressing.md](core/addressing.md) | State IDs, type tags, state references, shard keys | Drafted |
| [core/idempotency.md](core/idempotency.md) | Idempotency keys: forms, derivation, expiry, duplicate handling | Drafted |
| core/api-model.md | State types, methods, kinds, options, validation, schema evolution | Outlined |
| core/execution.md | What each method kind may do; locking; construction; durability | Outlined |
| core/transactions.md | Atomicity and isolation as a caller observes them | Outlined |
| core/tasks-and-workflows.md | Scheduling, retry, loops, memoized steps, recovery | Outlined |
| core/errors.md | Declared and system errors and their status codes | Outlined |
| core/wire.md | gRPC and HTTP/JSON surface, headers, protocol version | Outlined |
| core/reactivity.md | Reactive readers; the browser query and mutate protocol | Outlined |
| core/auth.md | Token verification, authorizers, app-internal calls | Outlined |
| core/effect-validation.md | The development mode that re-executes methods | Outlined |
| storage/database.md | The `Database` service a runtime persists through | Outlined |
| sdk/requirements.md | What every language SDK must expose | Outlined |
| profiles/streaming-readers.md | Streaming reader methods | Outlined |
| profiles/legacy-grpc.md | Plain gRPC services beside Reboot state types | Outlined |
| profiles/std.md | Standard library state types | Outlined |
| profiles/mcp.md | MCP tools and UI methods | Outlined |
| profiles/oauth-user.md | OAuth server and the built-in `User` type | Outlined |
| informative/server-to-server.md | How Python servers of one application coordinate | Outlined |

Outlines for the undrafted documents are in [OUTLINE.md](OUTLINE.md).

## Conformance classes

- **Core.** Everything under `core/`, `storage/` and `sdk/`. An
  implementation that claims to be Reboot implements all of it.
- **Profiles.** Each document under `profiles/` is optional. An
  implementation states which profiles it supports.

`informative/` is description, not requirement. It records how the
Python implementation solves problems the core leaves open, so that
another implementation need not rediscover them.

## Conformance

A second implementation is what proves the spec is sufficient. Until
the suite exists, each drafted document cites the Python tests that
exercise its requirements, in its "Relation to the Python
implementation" section.

## Changing the spec

A change to a drafted document states which requirement identifiers it
adds, changes or withdraws. Where a requirement differs from what the
Python implementation does today, the difference is recorded in
[OPEN-ISSUES.md](OPEN-ISSUES.md) until Python matches.

Decisions that shaped the spec are in [DECISIONS.md](DECISIONS.md).
