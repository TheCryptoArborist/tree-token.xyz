# Cutover observation adapter — December 3, 2026

Source-only `scripts/multichain/native-cutover-evidence.mjs` validates an observation
from a future trusted cross-instance drain controller. It is not wired into any
live handler and does not itself fence, count, reconcile or stop writers. Backup
provider clarification remains independently blocked; the support draft is unsent.

## Contract

Construct `createNativeCutoverEvidence` with independently reviewed runtime and
database hashes, a writer-inventory hash, a positive fence generation, and a trusted
`readObservation` function. The returned function is suitable for the existing
host's `readCutover` option only after the provider/controller has been implemented
and reviewed. No default provider, environment lookup or activation is introduced.

Each call reads a new observation with an AbortSignal and validates:

- Exact runtime, database, inventory and fence-generation binding.
- A consistent observation with all inventoried entry points fenced, admission
  paused, fence closed, zero active/unknown writers and zero unresolved payments.
- Reconciliation for the same fence generation.
- Provider timestamp at or before the request start, less than five seconds old
  at completion, and unexpired validity no more than sixty seconds from observation.

The adapter preserves provider time, caps returned expiry at observation + five
seconds, freezes the output, rejects clock reversal and slow calls, and aborts
reads at completion/failure. It never caches or coalesces calls. Errors propagate
into the existing gateway's fail-closed financial handling, with no legacy fallback.

## Required provider semantics (not implemented)

`consistentSnapshot` is a contract supplied by a trusted provider, not proof in
itself. All fields must come from one authoritative consistent observation, not
assembled from independently cached counters. The inventory digest must represent
all native financial routes, older deployments/instances, background retries and
any other writer able to touch these records. A digest cannot prove completeness.

A closed generation must remain closed while shared admission is permitted. A
controller cannot simply reopen old writers while a proof remains valid. A true
distributed fence must be enforced at the write/admission boundary and prevent
old-generation writers committing after the switch. This reader is not such a
fence; its timestamps do not close the check-to-use race. Every old writer must
participate or be otherwise excluded by independently verified enforcement.

Zero unresolved payments requires an exhaustive, reviewed reconciliation ledger:
confirmed-but-unimported transactions, lost responses, unknown submissions and
legacy payments without reservations cannot be omitted to obtain zero. Imported
unconsumed payments may be explicitly accounted for under a reviewed recovery
policy; zero means no unresolved classification, not no remaining entitlement.
Timeout or expiry is never evidence of non-payment. Pending native recovery and
expired/former-owner authentication remain separate requirements.

An arbitrary application callback can fabricate these fields. Only independently
verified deployment wiring and authoritative provider semantics can establish
trust. No claim of production drain or runtime authorization is made by these tests.

## Validation and next work

Passed 68 tests across the new adapter, composition, native host and gateway.
They cover binding/generation mismatch, pending/unknown writers, unresolved money,
stale/future/expired evidence, nonnumeric counters, reader failure/timeout,
backwards clock, reopened fence and downstream denial with zero service calls.
Evidence: `tests.txt`. CI watches and runs the new tests.

```sh
node --test tests/multichain-native-cutover-evidence.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-native-host.test.mjs tests/multichain-native-gateway.test.mjs
```

Next independent engineering step: inventory actual native financial entry points
and propose a durable fence at their commit boundary, with cross-instance race and
crash tests in disposable PostgreSQL. Do not install a mode flag or this reader
alone as a replacement for that enforcement. Keep production and current native
payments unchanged until the entire cutover has a concrete reviewed release plan.
