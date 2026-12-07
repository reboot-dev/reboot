# Open issues

Three lists: differences between the drafted spec and today's Python
that Python must close; questions the spec has not answered; and
claims in drafted documents not yet checked against a running Python
server.

Entries are numbered within each list and never renumbered. A closed
entry is marked closed and kept.

## A. Differences Python must close

Each of these follows from [DECISIONS.md](DECISIONS.md), D-3.

**A-1. Package rename.** The spec uses `rbt.v1`; the code uses
`rbt.v1alpha1` in service paths, error type URLs and the options in
every application's `.proto`. Python needs a release that renames,
migrates stored data in place and regenerates clients (D-12).

**A-2. Protocol version on the wire.** Nothing carries a version
today. `core/wire.md` will define a header and a rejection response
(D-17). Python and every client must add both.

**A-3. `pickle` in idempotency seeds.** Python derives a key under
`idempotency_seeds` from a `pickle` serialization. `IDEM-18` replaces
it with canonical JSON. Keys derived under seeds change, so a
workflow in flight across the upgrade re-executes its seeded steps.

**A-4. `pickle` in memoized results.** Results of `at_least_once`,
`at_most_once` and `until` are stored as `pickle` bytes in the
`reboot.memoize.v1.Memoize` state. `core/tasks-and-workflows.md` must
define a portable encoding.

**A-5. State ID characters.** `ADDR-2` and `ADDR-3` forbid control
characters and leading or trailing spaces. Python forbids only NUL,
line feed and `\`.

**A-6. Readable state references.** `ADDR-17` decides the form of
each component by looking for a `.`. Python decides the form of the
whole reference from its last component, so a reference that mixes
forms is misread.

**A-7. Shard key in Envoy.** `ADDR-22` hashes the root component, as
the Python server and the C++ database do. The Envoy filter hashes
the whole reference and so routes a colocated state to a different
shard than the one that holds it.

**A-8. Idempotency key text.** `IDEM-3` accepts one textual form.
Python accepts every form `uuid.UUID` parses.

## B. Questions the spec has not answered

**B-1. Retention.** Completed tasks and idempotency records are never
deleted (D-20 declines to endorse this). The spec needs a rule for
when a server may or must discard each. `IDEM-26` permits discarding
expired records but nothing requires it, and records whose keys never
expire have no rule at all.

**B-2. A workflow loop's final iteration.** Completing an iteration
is recorded when the next begins, so the last is never recorded and
runs again after a restart (D-20 declines to endorse this).
`core/tasks-and-workflows.md` must say what is required.

**B-3. Version 7 UUIDs as explicit keys.** Under `IDEM-24` the
timestamp of any version 7 key is its expiry. An application that
supplies a version 7 UUID from an ordinary library, whose timestamp
is the creation time, is refused as expired. Options: keep the rule
and have SDKs reject such keys with a clear message; or mark
expiring keys some other way.

**B-4. Detecting misuse of a key.** `IDEM-5` forbids reusing a key
for a different method or request, but a server cannot detect it: the
record holds no method name and no request digest. Decide whether the
record should hold them and the server should reject a mismatch.

**B-5. Request metadata and key reuse.** Python rejects, on the
caller's side, reuse of a derived key with different request
metadata. `IDEM-19` does not require this. Decide whether it should.

**B-6. Must key derivation be exact?** Under D-4 a derived key is
produced and consumed within one application, so interoperation does
not need two implementations to derive the same key. The draft makes
the derivation exact anyway (`IDEM-14` to `IDEM-18`), because that
makes it testable with fixed vectors and keeps open a later move to
mixed implementations. The alternative is to require only that a
derivation be deterministic and stable across releases.

**B-7. Shape of the protocol version.** D-17 decides there is one.
Open: its name, whether it is a single number or `major.minor`,
whether a client sends one version or a range, and what the rejection
carries.

**B-8. The storage interface and its history.** `database.proto`
carries fields that exist for compatibility with older Python
releases (for example the legacy forms of transaction records).
Decide which belong in `storage/database.md` and which are dropped
with the `rbt.v1` rename.

**B-9. Generated code and the runtime.** Code generation stays in
Python (D-7), but what it generates for TypeScript today embeds
Python code for the embedded interpreter. The interface between
generated code and a runtime is per implementation and outside the
spec, but the internal tooling document (D-8) has to cover it.

**B-10. The `Memoize` state type.** Memoized steps are stored in a
state type that is itself implemented in Python. Decide whether the
core specifies that state type by name, or only the behaviour of
memoized steps, leaving storage to the implementation.

## C. Claims not yet checked against a running server

**C-1.** `ADDR-8`: whether Python detects two state types with the
same type tag.

**C-2.** `ADDR-21`, `IDEM-3`: which error a Python server returns for
a malformed state reference or idempotency key.

**C-3.** `IDEM-12`: that a Python server ignores an idempotency key on
a call to a reader.
