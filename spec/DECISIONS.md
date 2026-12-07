# Decisions

Each entry records a decision that shapes the spec, and what follows
from it. Entries are numbered and never renumbered. A reversed
decision gets a new entry that names the one it replaces.

All of these were decided on 2026-12-06.

## D-1. This effort produces the spec only

No new implementation is built as part of it. A from-scratch
TypeScript runtime, with no Python in the application process, is the
expected first consumer and is used for illustration.

*Follows:* the current TypeScript developer-facing API is not a
constraint on anything here.

## D-2. Python is the behaviour being specified

Where the spec describes existing behaviour, the Python implementation
is the reference for what that behaviour is.

## D-3. The spec decides; Python changes to match

Where Python is tied to Python (for example, `pickle` in stored data)
or disagrees with itself, the spec defines the behaviour and Python
changes. Breaking changes to the wire format and to stored data are
acceptable.

*Follows:* every deliberate difference from today's Python is listed
in [OPEN-ISSUES.md](OPEN-ISSUES.md) until Python matches.

## D-4. One implementation per application

The spec assumes an application is served entirely by one
implementation. Two implementations do not share an application's
shards or take part in one transaction.

*Follows:* the messages exchanged between servers of one application
(the `Participant` and `Coordinator` services, the transaction
headers and trailers) need not match across implementations. The core
states only what a caller can observe. The Python design is described
in `informative/server-to-server.md` and can be made a requirement
later without restructuring.

## D-5. Calls between applications are out of scope

They are not designed or implemented yet. The spec defines no caller
identity between applications and no transaction that spans
applications.

## D-6. Implementations reuse the C++ database

A runtime persists through the existing database process, over the
gRPC `Database` service.

*Follows:* `storage/database.md` specifies that service as an
interface. The spec defines no on-disk format.

## D-7. "No Python" means the application process

The `rbt` CLI, code generation, Envoy and the placement controller
remain as they are and are reused by other implementations.

## D-8. The tooling contract is not in the spec

How those tools launch, configure and inspect a runtime (environment
variables, the `Inspect`, `ExportImport` and `PlacementPlanner`
services) is an internal engineering document.

*Follows:* a team building a runtime inside Reboot needs that document
as well as this spec. An outside implementer brings their own tooling.

## D-9. Existing TypeScript data is not carried over

The TypeScript backend is alpha. A new TypeScript runtime may require
a fresh database.

*Follows:* the spec defines only portable encodings. Legacy encodings
are not described.

## D-10. Protobuf descriptors are the normative API form

An API is a `FileDescriptorSet` whose services, messages and methods
carry Reboot options. How Pydantic or Zod maps to protobuf is not in
the spec.

*Follows:* the same API written in Pydantic and in Zod may yield
different descriptors. That is acceptable under D-4.

## D-11. Prose first, conformance suite after

The documents are written in full before the suite is built.

*Mitigation:* every requirement is numbered and written so that a test
could check it, and each document cites the Python tests that exercise
it today.

## D-12. The package is `rbt.v1`

The spec uses `rbt.v1` in place of `rbt.v1alpha1`. Python moves to it
in one release, with stored data migrated in place and clients
regenerated. The spec describes only `rbt.v1`.

## D-13. The spec lives in `spec/` in this repository

Beside `rbt/`, so that prose and message definitions change in one
commit. Internal first; public once a second implementation passes
conformance.

## D-14. Reactive readers and the browser protocol are core

Server-side re-execution of readers and the query and mutate protocol
used by the React client are required of every implementation.

## D-15. Standard library, MCP and OAuth/`User` are profiles

Each is optional and gets its own document.

## D-16. Effect validation is required

Every implementation MUST offer a development mode that re-executes
methods and memoized steps to catch code that is not safe to retry.

## D-17. The wire carries a protocol version

Every request states the spec version it was built against. A server
that does not support it rejects the call with a defined error that
lists what it does support. This is new behaviour.

## D-18. Three undocumented features are specified

Streaming reader methods, legacy gRPC servicers, and hand-written
`.proto` as a way to author an API are included. The first two are
profiles. The third is covered by `core/api-model.md`, since
descriptors are the normative form already.

## D-19. SDK requirements are normative

`sdk/requirements.md` states, with MUST-level requirements, what every
language SDK exposes to application authors.

## D-20. Two existing behaviours are intended

- A transaction's caller receives its response once every participant
  has prepared. Commit is sent afterwards.
- Only a successful mutation is recorded against its idempotency key.
  A failed call retried with the same key executes again.

Two others are not endorsed and are open issues: a workflow loop's
final iteration is not recorded, and nothing is ever deleted.
