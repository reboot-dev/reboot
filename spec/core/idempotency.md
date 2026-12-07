# Idempotency keys

**Status: draft.** Requirement prefix: `IDEM`.

A *mutation* is a call to a writer or a transaction, or a call that
schedules a task. This document defines the key a caller attaches to
a mutation so that sending it more than once has the effect of
sending it once: what the key is, how a caller obtains one, and what
a server does when it sees one again.

Which calls an SDK must make idempotent, and how a workflow's keys
are scoped to the workflow, are defined in
`core/tasks-and-workflows.md` and `sdk/requirements.md`.

## 1. The key

**IDEM-1.** An idempotency key is a UUID as defined by RFC 9562.

**IDEM-2.** A caller MUST write an idempotency key as the 36-character
hexadecimal form of RFC 9562, section 4, using lowercase letters, for
example `b6f54524-3068-5f64-aeef-dcb431207769`.

**IDEM-3.** A server MUST accept that form with letters in either
case, and MUST reject any other text with the `InvalidArgument` error.

Where the key is carried in a request is defined in `core/wire.md`.

## 2. Scope of a key

**IDEM-4.** A key identifies one mutation of one state. A server
MUST treat the same key received for two different state references
as two unrelated mutations.

**IDEM-5.** A caller MUST NOT use one key for two mutations of the
same state that differ in method or in request.

*Note.* A server is not required to detect a violation of IDEM-5, and
the Python implementation does not: it answers the second call with
the first call's recorded response. See
[OPEN-ISSUES.md](../OPEN-ISSUES.md).

## 3. What a server does with a key

In this section, *the call* is a mutation that carries an idempotency
key, and *the record* is what the server keeps about a key.

**IDEM-6.** Before executing the call, the server MUST look for a
record of the same key for the same state.

**IDEM-7.** If a record exists, the server MUST NOT execute the
method. It MUST answer with the recorded response. If the earlier
call scheduled a task and returned its task ID, the server MUST
return the same task ID.

**IDEM-8.** If no record exists, the server executes the method. If
the method succeeds, the server MUST store a record holding the
response, and the IDs of any tasks the call scheduled, atomically
with the call's other effects: either the state change, the scheduled
tasks and the record are all durable, or none is.

**IDEM-9.** If the method fails, the server MUST NOT store a record.
A later call with the same key executes the method again.

*Rationale for IDEM-9.* A failed mutation changed nothing, so
executing it again is safe, and it may succeed where the first
attempt did not (see [DECISIONS.md](../DECISIONS.md), D-20).

**IDEM-10.** A server MUST NOT execute two calls with the same key
for the same state at the same time. The later call waits for the
earlier one to finish and is then handled by IDEM-6 as if it had
arrived afterwards.

**IDEM-11.** A record MUST survive a restart of the server for as
long as its key has not expired (section 5).

**IDEM-12.** A call to a reader that carries an idempotency key is
executed as if it carried none.

## 4. Obtaining a key

A caller obtains a key in one of three ways.

### 4.1 Explicit keys

**IDEM-13.** An application MAY supply any UUID as the key. Section 5
applies to it if it is a version 7 UUID.

### 4.2 Derived keys

A derived key is computed from a *seed* and a description of the
call. The same seed and the same call always give the same key, so a
caller that crashes and runs again sends the keys it sent before.

A seed is a UUID. `core/tasks-and-workflows.md` defines the seed of a
workflow. An SDK also lets code outside the application supply one
(`sdk/requirements.md`).

**IDEM-14.** The *call description* of a mutation is the string built
as follows:

1. If the call is to a method, start with `'`, the full name of the
   state type's service, `.`, the method name, and `'`. If instead
   the caller is a workflow writing its own state directly, start with
   `inline writer of '`, the state type name, and `'`.
2. Append `@` and the state ID, not encoded.
3. If the application gave an *alias* or the call is scoped to a loop
   iteration, append `: ` and the scoped alias defined in IDEM-15.

**IDEM-15.** The scoped alias is the alias the application gave, or
`-` if it gave none, followed, if the call is scoped to loop
iteration *n*, by ` (iteration #`, *n* in decimal, and `)`.

**IDEM-16.** The derived key is the version 5 UUID (RFC 9562, section
5.5) whose namespace is the effective seed (IDEM-18) and whose name
is the UTF-8 encoding of the call description.

**IDEM-17.** An application MAY attach *idempotency seeds*, a set of
named JSON values, to a region of a workflow. Regions nest; where an
inner region names a seed that an outer one also names, the inner
value is used.

**IDEM-18.** The effective seed is the seed itself when no
idempotency seeds are in effect. Otherwise it is computed as follows:

1. Form the JSON object whose members are the seeds in effect.
2. Serialize it with the JSON Canonicalization Scheme (RFC 8785).
3. Let *S* be the version 5 UUID whose namespace is
   `3455d656-6e04-5673-9fd0-f3c825adac17` and whose name is that
   serialization.
4. The effective seed is the version 5 UUID whose namespace is the
   seed and whose name is *S* written as in IDEM-2.

*Note.* The namespace in step 3 is the version 5 UUID of
`idempotency_seeds.reboot.dev` in the DNS namespace of RFC 9562.

**IDEM-19.** An SDK MUST reject, before sending anything, a second
use of a derived key within one execution of the calling code when
the second use differs from the first in state, method or request.

**IDEM-20.** An SDK MUST reject a second call to the same method of
the same state within one execution of the calling code when both
calls ask for a derived key and neither gives an alias, since both
would derive the same key.

### 4.3 Expiring keys

When there is no seed, a key is needed only to make immediate retries
of one call safe, and need not be remembered for long.

**IDEM-21.** An expiring key is a version 7 UUID whose 48-bit
timestamp field holds the time at which the key expires, in
milliseconds since the Unix epoch. The remaining bits are random.

**IDEM-22.** An SDK that generates an expiring key SHOULD set its
expiry seven days after the time of generation.

**IDEM-23.** When an application asks for an idempotent call and
there is no seed, the SDK MUST use an expiring key.

## 5. Expiry

**IDEM-24.** A version 7 UUID used as an idempotency key expires at
the time in its timestamp field. A key of any other UUID version
never expires.

**IDEM-25.** A server that receives a call whose key has expired MUST
NOT execute it, and MUST answer with the `FailedPrecondition` error.
The server makes this check before IDEM-6.

**IDEM-26.** A server MAY discard the record of an expired key.

*Note.* IDEM-24 applies to every version 7 UUID, including one an
application supplies under IDEM-13. A version 7 UUID produced by an
ordinary UUID library has the time of its creation in the timestamp
field, so it is already expired when sent. See
[OPEN-ISSUES.md](../OPEN-ISSUES.md).

## 6. Examples

All derived keys below use the seed
`123e4567-e89b-12d3-a456-426614174000`.

| Call | Call description | Derived key |
|---|---|---|
| `Deposit` on `bank.v1.Account` with ID `alice/savings` | `'bank.v1.AccountMethods.Deposit'@alice/savings` | `b6f54524-3068-5f64-aeef-dcb431207769` |
| The same, with alias `first deposit` | `'bank.v1.AccountMethods.Deposit'@alice/savings: first deposit` | `f3aaf195-abe6-5e11-a822-3958b85db65e` |
| The same, no alias, scoped to iteration 3 | `'bank.v1.AccountMethods.Deposit'@alice/savings: - (iteration #3)` | `0845932f-4790-5acf-a598-0c10195ef566` |
| A workflow writing its own `bank.v1.Account` state | `inline writer of 'bank.v1.Account'@alice/savings` | `9b5f9f16-ab22-51a8-ad83-574ac1ea7d25` |

With the idempotency seeds `customer` = `"ada"` and `order` = `7` in
effect:

| Step | Value |
|---|---|
| Canonical serialization | `{"customer":"ada","order":7}` |
| *S* | `df0a3919-22a1-59b5-ba71-7488bac806fd` |
| Effective seed | `709cb373-1968-5351-9e99-3692e7cb6f40` |
| Derived key for the first row above | `3c344c8c-64e1-5d54-9d9f-14405d00df65` |

## 7. Relation to the Python implementation

*Informative.*

Sources: `reboot/aio/idempotency.py` (`Idempotency`,
`IdempotencyManager`, `make_derived_idempotency_key`,
`make_expiring_idempotency_key`), `reboot/aio/state_managers.py`
(`check_idempotency_key_not_expired`,
`check_for_idempotent_mutation`), `reboot/templates/reboot.py.j2`
(the check before a writer or transaction executes),
`rbt/v1alpha1/database.proto` (`IdempotentMutation`, `StoreRequest`).

Tests that exercise these requirements today:
`tests/reboot/idempotency_tests.py`,
`tests/reboot/idempotency_seeds_tests.py`,
`tests/reboot/idempotency_checkpoint_tests.py`,
`tests/reboot/idempotency_uncertainty_tests.py`.

Where this document differs from Python today (tracked in
[OPEN-ISSUES.md](../OPEN-ISSUES.md)):

- **IDEM-3.** Python parses the key with `uuid.UUID`, which also
  accepts braces, a `urn:uuid:` prefix and text without hyphens. Not
  verified which error a Python server returns for text that does not
  parse.
- **IDEM-12.** Not verified against a running Python server. The
  generated server code checks for a record only in writers and
  transactions.
- **IDEM-18.** Python serializes the seeds with `pickle` (protocol 4)
  and uses the hexadecimal text of the result as the name in step 3.
  Seed values may be any picklable Python value. This document
  replaces that with canonical JSON and restricts values to JSON.
  Keys derived under seeds therefore change.
- **IDEM-19.** Python also rejects reuse with different request
  metadata.
- **IDEM-26.** Python never discards a record. It filters expired
  records out when reading them.
