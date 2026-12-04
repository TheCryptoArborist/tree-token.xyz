Latest: [native branch binding result and provider clarification](native-branch-mapping.md).

# Hosted shared migration review packet — December 3, 2026

**Status: prepared for review; execution blocked by missing hosted evidence.**
This packet does not apply SQL, publish a site, stop native payments or enable
BNB continues. Existing Sui authentication, payments, games, scores and tournaments
continue unchanged. BNB continues remain proposed at 1 USDT each plus network gas.

## Exact proposal and evidence

Review source: `f300d6a563144371f662ab2cfdeeb339746b439a`, PR #280.
The [manifest](packet.json) pins the SQL and evidence files by SHA-256. Paths are
relative to `docs/multichain/generation-milestone/`. Any change to those files
requires a new manifest/review; their hashes are integrity records, not permission
to execute. The SQL hash is
`a127b9bbddf40d207c789d7cf83863df42355842a20286b63349bd483ba89b80`.

Target is the native game's existing Netlify branch
`feature/treeforce89-play-integration`, database identity
`df2f0abee059d9898495a125018fa0a291d50b9050c0d4557231f409bed53065`.
Do not substitute the site's default database binding. Use the existing documented
read-only binding for preflight. Never commit connection strings or credentials.

| Evidence | What it establishes | Limit |
| --- | --- | --- |
| [Hosted inventory](../native-database-audit/complete-inventory.md) | Native catalog matches; all 13 shared tables/private schema absent at observation | Repeat before execution; zero application rows examined |
| [Consolidated migration](../netlify-gateway/consolidated-migration.md) | Six components, 13 tables in one transaction; native preservation and late-failure rollback | Not installed on host |
| [PG18 owner rehearsal](../netlify-gateway/pg18-owner-rehearsal.md) | 70 checks with observed owner attributes and direct memberships | Provider-specific powers not emulated |
| [Backup/restore rehearsal](../netlify-gateway/backup-restore-rehearsal.md) | 77 checks; 17 populated tables restored with effective ACLs and guards | Same disposable cluster, roles preexist, no concurrent writers |

Last observed locked deployment was `6b0e5b1ed022077adfd5346b`. This is historical
context, never a deployment target to restore. Capture the current full inventory
before any later release; preserve concurrent TREE FORCE work. Historical root
builds and old r19 candidates must not replace production.

## Three separate approval scopes

1. **Inactive schema installation.** Create the private schema only. Keep every
   shared handler, payment-send UI and gameplay activation flag unchanged. No
   native data rewrite, offer cancellation or receipt consumption. This scope
   requires hosted backup/recovery and bounded database-impact evidence below.
2. **Payment-writer cutover.** A later release must fence legacy entry points,
   drain in-flight writers and reconcile money before shared admission. Installing
   tables does not satisfy this scope. Any native-payment interruption needs a
   separately reviewed window and player handling.
3. **Player access.** Real-wallet review, verified payment/finality, restricted
   recovery authentication and gameplay regression evidence precede any rollout.
   Schema or cutover approval does not authorize NFT deposits, public sales or
   new custody generations. Do not reopen retired pass/vault/routes.

## Required evidence before inactive installation

| Requirement | Acceptance evidence | Current state |
| --- | --- | --- |
| Correct target and current catalog | Fresh identity, roles, native catalog and whole private namespace report | Historical report only |
| Recoverable hosted backup | Provider backup ID or protected storage reference, creation time, retention, encryption/access controls, database identity | Unknown |
| Restore capability | Restore into an isolated target, verify native records/schema/ACLs, document role/secret/provider restoration and elapsed recovery time | Local rehearsal only |
| Operators | Named executor, reviewer and recovery operator; access verified without exposing secrets | Unassigned |
| Bounded impact | Reviewed lock/statement timeouts, fail-fast lock behavior, workload checks and maintenance/abort plan | Not established on host |
| Approval | Exact SQL hash, scope, target, window and stop conditions presented to user | Not requested yet |

Do not ask for blanket approval while these fields are unknown. First discover
provider backup/restore capabilities read-only; prepare a concrete plan. Creating
a hosted backup/branch or reading application records needs its own specific scope
and protected handling. Do not put real session tokens, wallet lists, receipts or
financial dumps in this public repository.

## Proposed installation sequence (not an executable runbook)

**Mechanism unresolved:** [provider discovery](backup-capability-discovery.md)
requires a reviewed deploy-driven migration mechanism for this exact binding.
The direct-owner transaction below describes local rehearsal semantics only;
it is not authorization or an approved hosted execution command.

1. Refresh identity/catalog/private namespace and current deployment observations.
   An existing private namespace or drift stops installation; never drop/reuse it
   automatically. Confirm the tested SQL hash and independently review the diff.
2. Validate the approved protected backup and separate-target recovery evidence.
   Record operator assignments and approved window. Decide bounded timeouts based
   on observed workload; do not silently choose unbounded waits.
3. In the approved schema-only session, connect as the reviewed owner to the
   verified target and execute the single transaction with error-stop behavior.
   On any failure, rollback and inspect metadata; do not retry partially or mark
   success from a lost client response. Reconcile the catalog before retrying.
4. Compare all 13 shared objects, constraints, indexes, functions, triggers,
   owners/ACLs and native catalog against the approved proposal. Verify native
   readiness and shared flags remain unchanged. Save a redacted receipt containing
   SQL hash, database identity, timestamps and transaction outcome.
5. Close the schema milestone. No deployment or writer switch follows implicitly.

Owner credentials bypass RLS and can alter triggers. Ordinary DML guards passed
but are not a security boundary against owner DDL. Do not change the existing
native connection or roles as an incidental part of this installation.

## Writer drain and money reconciliation before cutover

The [composition contract](../netlify-gateway/composition.md) requires independently
sourced drain evidence bound to the runtime/database. Its five-second freshness
and sixty-second maximum expiry are validation limits, not proof of a distributed
fence. No production drain controller exists. A mode flip, elapsed sleep or a
single process reporting idle cannot prove older instances stopped writing.

Inventory every payment entry point, scheduled/background retry, old deploy and
in-flight request. Define a fence that rejects new legacy financial work across
instances while allowing an explicitly reviewed reconciliation path. Observe all
admitted work to terminal/uncertain state before issuing a drain attestation.
Preserve authentication and nonfinancial game routes during the reviewed window.

Reconciliation must distinguish native pending offers, submitted/unconfirmed
payments, confirmed but unimported receipts, imported/unconsumed payments,
consumed claims/native counter changes, and unresolved reservations. Legacy
payments without reservations need explicit treatment. Check both chain evidence
and durable records; timeout, expiry, wallet error or absence from a local journal
never proves that payment was not sent. Retain uncertainty and prohibit a second
charge until adjudicated. Do not release reservations or discard paid history to
make the inventory appear empty. Expired-session/former-owner recovery requires
a separately reviewed authentication path, not weakened game eligibility.

## Stop and recovery rules

Before commit: rollback on error, identity/hash mismatch, catalog drift, unexpected
locks or loss of the approved backup guarantee. After commit but before shared
writes: keep shared paths disabled and prefer a forward fix; do not drop financial
tables as a routine rollback. After shared writes: stop new admission through the
reviewed fence, preserve evidence and reconcile before selecting any writer.
Restoring an old database alone cannot reverse on-chain payments or account for
receipts submitted since that backup. Never revert a site to a stale snapshot as
an attempt to roll back this database milestone.

## Next action

Read-only provider capability discovery for the pinned native branch: available
backup/PITR retention, separate-target restoration, permissions and recovery
procedures. Record verifiable sources and unknowns. No database migration or
payment interruption is proposed for that discovery step.
