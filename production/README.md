# Non-superuser expanded installer rehearsal completed

Passed 24 local scenarios on PostgreSQL 17 and 24 on PostgreSQL 18 using a separate
installer matching the observed hosted NOSUPERUSER/CREATEROLE/BYPASSRLS attributes.
Verified late-failure rollback, namespace/role collision preservation and unchanged
authentication definitions/grants. The proposed SQL is unchanged; CI covers both
installer modes. Evidence:
`docs/multichain/generation-milestone/pass-expansion/installation-review/local-installer/README.md`.
No hosted changes. Backup/restore evidence and provider connection review remain.

---

# Expanded hosted installation packet — December 10, 2026

Prepared the pinned schema-only installation/rollback packet and refreshed project,
installer and default-ACL metadata. Installation is not yet ready for approval:
actual backup/isolated-restore evidence, provider connection policy and a matching
non-superuser installer rehearsal remain. No hosted changes or secrets retrieved.
Packet: `docs/multichain/generation-milestone/pass-expansion/installation-review/README.md`.

---

# Disabled expanded server and database diagnostic — December 10, 2026

Added a source-only wrapper that always denies HTTP access and a private catalog
probe with fixed TLS/pool limits and server-pinned connection configuration.
Passed 8 unit tests and 21 PostgreSQL scenarios each on versions 17 and 18.
Evidence: `docs/multichain/generation-milestone/pass-expansion/disabled-server/README.md`.
No hosted route, schema or credentials changed. Next: concrete hosted installation
packet with backup/restore and provider connection/role evidence before approval.

---

# Minimal expanded migration and restricted-role rehearsal — December 9, 2026

Added a source-only atomic two-table migration and dedicated runtime role. Passed
15 checks on PostgreSQL 17 and 15 on PostgreSQL 18, including failed-DDL rollback,
default grants, restricted auth locking, logout races and duplicate-score denial.
Evidence and setup:
`docs/multichain/generation-milestone/pass-expansion/minimal-migration/README.md`.
No hosted schema, login, route or game changed. Next: disabled server wrapper and
protected connection/binding checks; hosted backup and installation review remain.

---

# Expanded runtime/database review — December 9, 2026

Read-only checks confirm the existing Supabase BNB-auth schema and unchanged five
RPC definitions; expanded storage is not installed. The live Netlify deployment
still has 64 functions and five schedules. The session coordinator requires a
server-only PostgreSQL connection to the same auth database; current hosted SQL
connection/role readiness remains unverified. Migration and rollback proposal:
`docs/multichain/generation-milestone/pass-expansion/runtime-review/README.md`.
Next: minimal atomic migration and restricted-role local rehearsal. No live change.

---

# Production-matched r25 browser/database verification — December 9, 2026

Passed five actual r25 engine/HTTP/PostgreSQL scenarios and 37 database checks.
The harness checks and serves immutable JavaScript bytes matched by the saved
production audit, with all external traffic blocked. CI retains the older-engine
check and adds r25. Evidence and setup:
`docs/multichain/generation-milestone/pass-expansion/community-score/R25-BROWSER.md`.
No live changes. Next: concrete isolated host runtime/database wiring and
migration/rollback review against a fresh production inventory.

---

# Read-only expanded integration production comparison — December 9, 2026

Observed stable ready/locked deploy `6b1976498d9c922714abee89` (64 functions,
five schedules). Native TREE FORCE API ZIP still matches the recovered archive.
Live frontend uses r25; 27 of 30 observed public JS/CSS/HTML files matched pinned
Git bytes. Three files need fresh preservation/source resolution. Details:
`docs/multichain/generation-milestone/pass-expansion/production-comparison/README.md`.
This is a focused audit, not a full deployment baseline. No live changes. Next:
run the isolated integration harness against the matched r25 module set.

---

# Combined expanded game/HTTP/database browser verification — December 9, 2026

Passed five Chromium scenarios using the actual preserved Phaser engine, real
community HTTP handler and disposable PostgreSQL, plus all 37 database regressions.
Confirmed committed-result recovery after dropping the successful response,
logout/expiry pause behavior and denial of direct submissions after closure.
Details: `docs/multichain/generation-milestone/pass-expansion/community-score/FULL-STACK-BROWSER.md`.
Chain state remains fixture-based. No published game, runtime, database or route
changed. Next is a read-only comparison with current published source/package IDs.

---

# Expanded community Phaser lifecycle — December 9, 2026

Added an isolated lifecycle adapter using preserved TREE FORCE engine hooks.
Actual Chromium/Phaser checks cover lease pause, renewal, native completion,
lost-response receipt recovery and teardown races. Passed 10 browser scenarios
and 94 unit/regression tests. Details:
`docs/multichain/generation-milestone/pass-expansion/community-score/GAME-LIFECYCLE.md`.
The browser API is synthetic in this suite; current live package parity and a
combined browser/HTTP/database run remain next. No published game or route changed.

---

# Expanded community host/client composition — December 9, 2026

Added an unpublished cookie-authenticated community host and unmounted client
controller with lease checks and durable lost-response recovery. Passed 37
PostgreSQL scenarios and 94 unit/regression tests, including client-to-host-to-DB
recovery after a dropped successful response. Details:
`docs/multichain/generation-milestone/pass-expansion/community-score/HOST-CLIENT.md`.
No published game, leaderboard, payment, route or database changed. Actual engine
pause/renew/finish integration and browser validation remain next.

---

# Expanded community-score adapter — December 9, 2026

Added an isolated BNB community-score adapter using byte-preserved TREE FORCE
stat/badge rules, exact session-derived run identity, atomic completion and labeled
receipt recovery. Passed 35 auth/result/community database cases, 18 storage
regressions and 82 unit tests. Details:
`docs/multichain/generation-milestone/pass-expansion/community-score/README.md`.
No live game, leaderboard, payment, reward policy, schema or route changed.

---

# Expanded result recovery and score audit — December 9, 2026

Added authenticated, read-only recovery for committed review results after a lost
response. Passed 27 database scenarios and 79 unit/regression tests. Source audit
found that TREE FORCE's inspected leaderboard intentionally uses client-recorded
community scores, not an authoritative prize verifier. Preserve that distinction
in the next community-score adapter; do not reinterpret its validator as stronger
proof. Details: `docs/multichain/generation-milestone/pass-expansion/sessions/RECOVERY-AND-SCORE-AUDIT.md`.
No live game, score policy, database or deployment changed.

---

# Expanded transactional game-result boundary — December 9, 2026

Added an isolated verified-result ledger committed atomically with session
transitions. Logout, stale revisions, replay, failed writes and expiry during
writes cannot produce an accepted result. Passed 20 auth/result database cases,
18 storage regressions and 77 unit/regression tests. Details:
`docs/multichain/generation-milestone/pass-expansion/sessions/GAME-RESULTS.md`.
The authoritative game verifier remains an explicit dependency that denies by
default. No live score, game, payment, migration or route changed.

---

# Expanded sessions use existing BNB authentication — December 9, 2026

Added a same-database authentication adapter and unpublished cookie-based host
interface. Existing logout and expanded session transitions lock the same auth
record; no copied credential is needed. Passed 9 existing-auth database checks,
18 storage regressions and 77 HTTP/reader/authentication tests. Details:
`docs/multichain/generation-milestone/pass-expansion/sessions/EXISTING-AUTH.md`.
No hosted migration, published route or live game/score acceptance changed.

---

# Durable expanded review sessions — December 8, 2026

Added separate exact-allocation session storage and coordinator with transactional
revocation/freshness checks, bounded leases and terminal closure. Passed 18
PostgreSQL 18.7 concurrency/failure scenarios and 54 reader/review regressions.
Details: `docs/multichain/generation-milestone/pass-expansion/sessions/README.md`.
Source-only: no hosted migration, game integration or production change. Next is
host/authentication composition and lease/score enforcement, not activation.

---

# Expanded reader assembly — December 8, 2026

Both concrete readers now compose with authenticated exact-allocation review.
Tests cover real local EVM ownership transfer and GraphQL-shaped custody changes.
No game session is issued. Legacy storage lacks the required per-original/token
binding; a separate durable session proposal is next. Details:
`docs/multichain/generation-milestone/pass-expansion/access-boundary/ASSEMBLY.md`.
No live changes.

---

# Expanded Sui custody reader source milestone

Added a single-query reader validating registry/allocation types and identity,
actual dynamic NFT custody, source lifecycle and freshness. All 54 reader/boundary
tests passed; generated GraphQL query passed live schema validation with synthetic
IDs (not eligibility evidence). Details:
`docs/multichain/generation-milestone/pass-expansion/access-boundary/SUI-READER.md`.
No live gameplay or production change.

---

# Expanded BNB contract reader — December 6, 2026

Added actual contract-state reads for expanded ownership/provenance, deployment
identity/code and block consistency. Local deployed-contract tests compose the
reader with the authenticated review boundary; Sui remains synthetic in that test.
See `docs/multichain/generation-milestone/pass-expansion/access-boundary/BNB-READER.md`.
No live changes or gameplay activation.

---

# Expanded-pass review boundary — December 6, 2026

Added a separate exact-original/token/generation eligibility boundary with session
revalidation, bracketed chain reads and bounded freshness/timeout denial. It is
review-only and has no production reader or gameplay grant. All 85 focused/legacy
regression tests passed. Details: `docs/multichain/generation-milestone/pass-expansion/access-boundary/README.md`.
Live Sui access and old-generation coordinators remain unchanged.

---

# Purchase/transport composition — December 6, 2026

Added production-sale lifecycle scenarios covering transfer, failed/retried sends,
delayed acknowledgment, burn, completion, second generation and paused redemption.
This is BNB-side composition with a synthetic endpoint, not paired EVM/Move or
live delivery evidence. See `docs/multichain/generation-milestone/pass-expansion/purchase-transport.md`.
No production contract or live setting changed.

---

# Fixed Sui receiver metadata — December 4, 2026

Registration now derives the exact generic custody receiver metadata on-chain,
including package/object bindings and incoming Call ID. All 94 Move tests,
independent SDK fixture check and release build passed. Details:
`contracts/nftree-expansion/RECEIVER-METADATA.md`. No live changes; composed
delivery, governance and actual game integration remain launch gates.

---

# Expanded purchase source milestone — December 4, 2026

Added a separate undeployed sale adapter with immutable token/treasury/price,
paused-by-default public purchase, exact original/generation selection and atomic
payment/activation. No launch price or live deployment is approved. Details:
`contracts/bnb-generation/expansion/PURCHASE.md`. Other launch-audit gates remain
open; existing games, payments and production are unchanged.

---

# Launch audit — December 4, 2026

Consolidated source completion and remaining implementation/deployment gates.
Expanded public purchase/activation, live game integration and production
continues cutover remain open; more worker observations alone do not finish them.
Next recommended source milestone is purchase/activation with adversarial tests.
See `docs/multichain/generation-milestone/launch-audit-2026-12-04.md`.
Documentation only; no live changes.

---

# Sui worker state evidence milestone — December 4, 2026

Resolved four shared workers and observed BNB destination settings, pause state
and verifier quorums. The three selected verifiers share an active admin address;
independence and governance require explicit review. Five identity tests and the
live read passed. No live changes or policy approval. [Evidence and next gates](docs/multichain/generation-milestone/pass-expansion/security-reference/SUI-WORKERS.md).

---

# Worker identity evidence milestone — December 4, 2026

Fresh metadata maps six selected addresses to matching Horizen, Twinstake and
LayerZero Labs operators across both chains; all eight protocol deployment
identities match. BNB destination reads and Sui package-presence checks passed.
Sui remote settings, worker governance and liveness remain unverified. No live
changes or expansion policy approval. [Evidence and remaining checks](docs/multichain/generation-milestone/pass-expansion/security-reference/WORKERS.md).

---

# Read-only security reference milestone — December 4, 2026

Captured fresh completed-pilot Sui and BNB configuration. Directional confirmation
settings agree and seven BNB code hashes match the pinned record. This is reference
evidence, not expansion policy approval or worker-liveness verification. No live
changes. Collector syntax check and both chain reads passed.
Details: [evidence and remaining checks](docs/multichain/generation-milestone/pass-expansion/security-reference/README.md).

---

# Security configuration encoding source milestone — December 4, 2026

Added policy-bound executor/verifier encoding and parity tests against pinned ULN
Move parsers. Passed 22 JavaScript and four Move tests; test-package build passed.
No live settings verified or changed. Actual policy selection and fresh deployment
review remain required. Details:
docs/multichain/generation-milestone/pass-expansion/security-encoding.md.

---

# Pre-inventory security setup source milestone — December 4, 2026

Added one-time library/executor/ULN setup before peer binding, guarded by paused,
empty custody, plus voluntary SetupCap handoff. Passed 92 Move tests and build.
Actual verifier policy validation and lost-key/upgrade governance remain launch
prerequisites. No live changes. Details:
contracts/nftree-expansion/SECURITY-SETUP.md.

---

# Empty singleton setup source milestone — December 3, 2026

Added a paused/empty initializer for the approved original collection and dev
wallet, with one-time endpoint registration and BNB peer binding. Passed 86 Move
tests and non-test build. Production security configuration/governance review
remains required. No live deployment, inventory admission or gameplay activation.
Details: contracts/nftree-expansion/BOOTSTRAP.md.

---

# Sui endpoint transport source milestone — December 3, 2026

Implemented authenticated endpoint Call reception, GUID conflict checks and
atomic deposit/reserve sending with a mandatory checked completion proof.
Passed 78 expansion Move tests and non-test build. No live release or changes
to the original deployed package/vendor sources. Singleton initialization and
reviewed configuration remain next. Details:
contracts/nftree-expansion/TRANSPORT.md.

---

# Sui message validation and BNB send source milestone — December 3, 2026

Expanded custody validates v4 registry/original/artwork domain and derives outgoing
reserve/ack messages. BNB supports fixed-state return/completion sends with exact
native fee and receipt checks. Passed 70 Move tests and 68 EVM checks; Move build
passed. Sui authenticated endpoint wrapper and atomic sending remain unfinished.
No live deployment or gameplay change. Details:
docs/multichain/generation-milestone/pass-expansion/README.md.

---

# Expanded BNB receiver source milestone — December 3, 2026

Added an isolated authenticated receive boundary for v4 reserve/ack messages.
It checks endpoint, peer, full original/artwork identity and replay lifecycle
before changing a pass. Existing deployed contracts and live runtime unchanged.
Sui v4 integration, outbound sends and sale activation remain unfinished.
Details: contracts/bnb-generation/expansion/ADAPTER.md.

---

# Expanded message protocol source milestone — December 3, 2026

Matching isolated Move/Solidity v4 codecs now bind each original and its artwork
commitments to a registry, route, destination and generation. Passed 54 Move and
61 EVM wire/pass checks; non-test Move build passed. Existing v3 contracts and
live runtime remain unchanged. Authenticated adapter/custody integration is next.
Details: docs/multichain/generation-milestone/pass-expansion/wire-v4.md.

---

# Multi-original Sui custody source milestone — December 3, 2026

Added a separate undeployed custody kernel with per-original admission, typed NFT
storage and generations that remain allocated until destination burn completion.
Passed 17 new Move tests and 52 existing regressions; non-test build passed.
No production release or existing contract changes. Authenticated transport,
singleton identity pinning and artwork commitment integration remain next.
Details: docs/multichain/generation-milestone/pass-expansion/README.md.

---

# First multi-original BNB allocation/artwork component — December 3, 2026

Added an isolated undeployed ERC-721 component with per-original state, immutable
artwork/provenance metadata and generation-bound token IDs. Passed six new EVM
scenarios plus 16 existing pass regressions (22 total). Existing contracts unchanged.
This is not a bridge or sale: Sui global custody/allocation, authenticated adapter,
payment flow and actual media/wallet validation remain required. No live changes.
Next: authoritative multi-original Sui admission/custody and metadata commitment.
Details: docs/multichain/generation-milestone/pass-expansion/README.md.

---

# Separate multi-chain launch critical paths — December 3, 2026

Mapped public backed-pass expansion/artwork/gameplay separately from 1 USDT BNB
continues for existing Sui holders. Both remain requested scope. Next source priority:
individual-original allocation and metadata architecture/tests; no deployment choices
or Sui implementation changes made in this planning milestone. Backup clarification
still blocks the shared-payment hosted migration path. No live changes.
Details: docs/multichain/generation-milestone/launch-critical-paths.md.

---

# Disposable native writer-fence prototype — December 3, 2026

Traced pinned offer/redemption/recovery writes and tested a pause-only database
fence. Passed 76 PostgreSQL 18 checks, including transaction blocking, late-write
rejection, stale-snapshot abort and persisted counter/redemption outcomes.
Prototype changes native triggers only in a disposable cluster; it is not in the
shared migration. Shared writer handoff and credential recovery remain unresolved.
No live changes. Separate public-pass and BNB-continue launch paths next.
Details: docs/multichain/generation-milestone/writer-fence/README.md.

---

# Source-only cutover evidence adapter — December 3, 2026

Added a per-call drain-observation adapter with runtime/database/inventory/generation
binding, freshness/timeout checks and fail-closed unresolved-writer/payment handling.
Passed 68 adapter/composition/host/gateway tests. No live wiring or writer fence is
claimed; the trusted controller and commit-boundary enforcement remain unimplemented.
Backup clarification is still blocked externally. No hosted changes or activation.
Details: docs/multichain/generation-milestone/cutover-evidence/README.md.

---

# Native backup source binding verified — December 3, 2026

Documented GET metadata confirms the listed branch ID matches the native database
identity. None of 24 snapshots reports that source ID; backup coverage and physical
provider mapping remain unverified. Five tests and hosted read-only run passed.
Prepared an unsent Netlify clarification request covering ID mapping, retention
and isolated restoration. No hosted changes or live behavior changes.
Details: docs/multichain/generation-milestone/migration-review/native-branch-mapping.md.

---

# Native snapshot inventory result — December 3, 2026

Read-only inventory succeeded: 24 site snapshots, zero source-ID matches for the
native logical branch. This does not prove backup absence; provider ID mapping
and native-branch coverage remain unverified. Three tests passed. Durable report
retrieved via redacted GitHub notice after artifact downloads returned Forbidden.
Next: resolve native provider/source identity through documented read-only metadata.
No hosted mutation, migration or live behavior change.
Details: docs/multichain/generation-milestone/migration-review/native-backup-inventory.md.

---

# Native-branch backup capability discovery — December 3, 2026

Confirmed Pro/Owner account metadata and documented production-branch backup
retention. That does not establish coverage for the native game's feature branch.
Added a redacted GET-only snapshot inventory with three passing tests; hosted
result pending GitHub workflow registration. No provider mutation or live change.
Next: obtain native-branch snapshot evidence and confirm separate-target restoration.
Details: docs/multichain/generation-milestone/migration-review/backup-capability-discovery.md.

---

# Hosted migration review packet — December 3, 2026

Prepared the exact SQL/evidence manifest and separated inactive schema installation,
payment-writer cutover and player-access approvals. Hosted backup/restore, operator,
impact, drain and reconciliation evidence remain open. No execution approval is
requested yet, and no hosted change or activation occurred.
Next: read-only provider backup/restore capability discovery for the pinned branch.
Details: docs/multichain/generation-milestone/migration-review/README.md.

---

# Populated financial backup/restore rehearsal — December 3, 2026

Passed 77 PostgreSQL 18 checks, including restore of all 17 native/shared tables,
records, sequences, schema and effective permissions. Paid/consumed/unresolved
fixtures survive; truncated archives fail; restored history guards remain active.
Same disposable cluster only, not hosted disaster recovery. No live changes.
Next: concrete hosted migration/cutover review packet and outstanding evidence.
Details: docs/multichain/generation-milestone/netlify-gateway/backup-restore-rehearsal.md.

---

# PostgreSQL 18 owner-permission rehearsal — December 3, 2026

Passed 70 PostgreSQL 18 checks with observed hosted owner flags and direct
memberships, plus 67 PostgreSQL 17 regression checks. Ordinary owner writes remain
subject to history triggers; owner DDL can disable them, as explicitly tested.
Provider-specific role powers are not emulated. No hosted or live changes.
Next: disposable backup/restore rehearsal of native/shared financial state.
Details: docs/multichain/generation-milestone/netlify-gateway/pg18-owner-rehearsal.md.

---

# Complete hosted shared-object inventory — December 3, 2026

Expanded read-only audit passed: all 13 proposed tables and the private schema
are absent, native catalog matches, and the locked native deployment is unchanged.
Read zero application rows; passed 18 local audit checks. Hosted owner has BYPASSRLS,
CREATEROLE and CREATEDB, unlike the prior local role model. No live changes.
Next: PostgreSQL 18 rehearsal with observed owner permissions before migration review.
Details: docs/multichain/generation-milestone/native-database-audit/complete-inventory.md.

---

# Complete shared migration rehearsal — December 3, 2026

Consolidated six proposal components into one 13-table transaction, including
reservations and immutable checkpoints. Passed 67 Netlify-role and 63 restricted-role
checks, including late-failure rollback, pending native offer preservation and
readonly privilege checks. No hosted changes or activation.
Next: complete read-only hosted object/permission inventory before migration review.
Details: docs/multichain/generation-milestone/netlify-gateway/consolidated-migration.md.

---

# Read-only production evidence refresh — December 3, 2026

Read-only production evidence refresh passed: published native archive/runtime
identity unchanged, native database catalog compatible, and native status ready.
Hosted audit read zero application rows. Seven audited shared-payment tables are
absent; no shared activation or migration occurred. Passed 46 guard tests.
Next: consolidate and rehearse the complete shared migration/permission inventory.
Details: docs/multichain/generation-milestone/production-evidence/README.md.

---

# Fresh native ownership adapter — December 3, 2026

Added an uncached-call ownership adapter around the pinned native NFTree reader,
with start-time freshness, bounded timeout and fail-closed errors. Passed 123
focused tests and 68/66 database checks with native bundle integration. No live
provider wiring, NFT query, wallet action or activation occurred.
Next: independently sourced runtime/database/release proof inputs.
Details: docs/multichain/generation-milestone/fresh-ownership/README.md.

---

# Authenticated checkpoint sequence bootstrap — December 3, 2026

Added a read-only authenticated counter lookup and connected it to the disabled
candidate. Removed the browser sequence prop; stale observations are rejected
at save. Passed 111 focused tests, 65/63 database checks, 24 controls checks and
nine preserved-candidate checks. No live changes or activation.
Next: fresh-ownership adapter contract and failure/staleness tests.
Details: docs/multichain/generation-milestone/native-checkpoints/sequence-bootstrap.md.

---

# Disabled checkpoint candidate mount — December 3, 2026

Mounted the checkpoint controls behind a separate default-off candidate flag,
with pending native payments retaining native checkout. Passed 32 unit checks
and offline preserved-runtime browser checks. The native snapshot lacks the
server continuation counter, so missing sequence data blocks saving explicitly.
Next: authenticated read-only session/run sequence bootstrap; no zero assumption.
No live publication, database change, payment or gameplay activation.
Details: docs/multichain/generation-milestone/native-checkpoints/candidate-mount.md.

---

# Disabled interrupted-run review controls — December 3, 2026

Added default-off save/retry/cancel controls around the interrupted-run controller.
Passed 20 Chromium checks at mobile/desktop widths and 108 unit/preservation tests.
Lost responses require explicit retry; account changes and teardown reject late
results. No live publication, database operation, wallet signature or payment.
Next: disabled mounting at the preserved candidate interruption boundary.
Details: docs/multichain/generation-milestone/native-checkpoints/review-controls.md.

---

# Disabled interrupted-run controller — December 3, 2026

Added a default-off interrupted-run controller that saves a checkpoint before
reading BNB context. Explicit retries preserve the original snapshot; account,
session and run changes cancel pending results. Passed 108 focused tests and
62/60 disposable PostgreSQL checks. No live changes or payment/gameplay grants.
Next: disabled save/retry/cancel review controls and Chromium lifecycle tests.
Details: docs/multichain/generation-milestone/native-checkpoints/interrupted-controller.md.

---

# Disabled checkpoint host and transport — December 3, 2026

Connected checkpoint saving to the source-only host, HTTP dispatcher and browser
transport behind an explicit default-off option. Lost responses remain safe to
retry explicitly; responses cannot grant payment or gameplay. Passed 91 focused
tests and 61/59 disposable database checks. No live or hosted schema change.
Next: disabled interrupted-run client controller before BNB checkout context.
Details: docs/multichain/generation-milestone/native-checkpoints/host-transport.md.

---

# Payment-independent checkpoint adapter — December 3, 2026

Implemented an isolated payment-independent checkpoint writer/reader with immutable
run/sequence binding and shared reservation locking. BNB context now works in
local tests without a Sui offer. Passed 60 Netlify-role and 58 restricted-role
PostgreSQL checks plus 55 trust-boundary tests. No live/schema/route activation.
Next: compose a separately disabled checkpoint-save operation into host and
transport, preserving credential and retry behavior.
Details: docs/multichain/generation-milestone/native-checkpoints/README.md.

---

# Production trust-adapter assessment

Completed the source-backed trust-adapter assessment. Identified the missing
payment-independent checkpoint writer/reader and the expired-session recovery
login boundary. Existing native game/database evidence remains valid within its
recorded scope; no fresh production authorization is claimed. Passed 55 existing
trust-boundary tests. No live, database, wallet or application-source change.
Next: implement and test the isolated checkpoint adapter with flags disabled.
Details: docs/multichain/generation-milestone/netlify-gateway/trust-adapter-assessment.md.

---

# Recovery launch-gate review — December 1, 2026

Consolidated completed local recovery milestones and the remaining production
gates. Fixed a reproduced synchronous wallet-subscription cleanup race; failure
paths now detach once and keep status visible. Passed 105 unit/preservation tests
and 18 browser UI checks. No live or database change. Next: source-backed trust
adapter and native-session issuance assessment before current-baseline preparation.
Review: docs/multichain/generation-milestone/netlify-gateway/integration-milestones.md.

---

# Independent candidate recovery entry — December 1, 2026

Added a separately disabled Recover BNB payment entry on the signed-in candidate
surface. It opens without checkout, closes on account/session changes and is
disabled during checkout. Original bundle bytes remain recoverable exactly.
Passed 30 unit/preservation tests and 64/62 database/browser checks. No live change.
Next: consolidated recovery/launch-gate review before current-baseline preparation.
Details: docs/multichain/generation-milestone/netlify-gateway/independent-recovery-entry.md.

---

# Separate authenticated recovery context — December 1, 2026

Recovery now obtains session identity without ownership/game-over/checkpoint
requirements. It persists only the existing idempotent mapping and grants no
payment or gameplay permission. Offer guards remain unchanged. Passed 103 unit
and preservation tests, 14 UI checks, and 53/60 database/browser checks. No live
change. Next: an independent signed-in candidate recovery entry outside checkout.
Details: docs/multichain/generation-milestone/netlify-gateway/recovery-context.md.

---

# Preserved candidate recovery mount — December 1, 2026

Mounted receipt recovery behind a separate disabled flag in the preserved r19
candidate. Server context supplies the account/run mapping; close and Sui-session
changes tear down controls. Passed 28 unit tests, 14 UI checks and 61/59
database/browser checks. Candidate only; no live change. Current context still
requires a zero-life checkpoint. Next: a separate authenticated recovery context
without relaxing offer or gameplay gates.
Details: docs/multichain/generation-milestone/netlify-gateway/preserved-recovery-mount.md.

---

# Candidate BNB recovery controls — December 1, 2026

Added explicit receipt search/retry, saved-receipt lookup, paid-run recovery and
completion controls. Conflicting records stay intact; pending requests disable
actions and teardown ignores late UI results. Passed 114 unit tests, 12 Chromium
control checks and 52/50 database/browser checks. Source-only mount adapter; not
installed on the live game. No payment or activation. Next: preserved candidate
authenticated-surface integration and session/navigation checks.
Details: docs/multichain/generation-milestone/netlify-gateway/bnb-recovery-controls.md.

---

# Authenticated browser receipt discovery — December 1, 2026

Connected pending BNB discovery to the strict authenticated host and browser
journal. Missing receipts can be reconstructed; uncertainty stays blocked and
conflicting journals are never overwritten. Passed 90 focused unit tests and
52/50 database/browser checks. No public UI control, deployment or live change.
Next: candidate recovery controls and conflict/retry UX tests.
Details: docs/multichain/generation-milestone/netlify-gateway/operational-payment-recovery.md.

---

# Pending-payment identifier discovery — December 1, 2026

Added a source-only authenticated read-only lookup for lost BNB identifiers.
It returns only one verified imported payment matching an unresolved reservation;
unknown evidence never permits reset or repayment. Operational recovery rules
are documented. Passed 58 unit tests, 48 Netlify-role and 50 restricted-role
checks (including browser recovery). Not wired to HTTP or browser; no live change.
Next: strict authenticated discovery endpoint and conflict-safe journal recovery.
Setup/evidence: docs/multichain/generation-milestone/netlify-gateway/operational-payment-recovery.md.

---

# Browser consumed-payment recovery — November 30, 2026

The browser journal now has offline host/database coverage for lost completion
responses, reloads, fresh same-wallet login and concurrent archival. One consumed
continue and one reservation resolution survive every retry. Passed 58 unit tests
and combined database/browser checks (53 Netlify-role, 50 restricted-role),
including native bundle and Phaser checks. No live change.
Next: define evidence-based operational recovery for unresolved/missing-ID cases.
Setup/results: docs/multichain/generation-milestone/netlify-gateway/browser-journal-completion.md.

---

# Browser reservation recovery checks — November 30, 2026

Added phone/desktop tests that drop a successful checkout-open response, clear
browser state, reload and retry using either the same session or a fresh
same-wallet login. The integrated host retains one reservation and denies the
second offer. No payment, receipt or game-counter change occurs.
This uses the pinned preserved r19 candidate offline, not a current live capture.
Next: browser payment-journal consumption/completion recovery.
Evidence and setup: `docs/multichain/generation-milestone/netlify-gateway/assembled-browser-database.md`.
No deployment or hosted migration.

---

# Continue reservation host integration — November 30, 2026

Both offer paths in the undeployed host now require durable admission. Verified
completion resolves the matching reservation from server records. Concurrent
cross-chain requests, lost native responses and aborted BNB writes retain one
reservation without a second offer. 82 unit tests and 47/45 disposable database
checks passed. No live deployment, hosted migration or payment activation.
Next: assembled browser/database recovery coverage.
Setup and evidence: `docs/multichain/generation-milestone/payment-reservations/README.md`.

---

# Continue reservation completion resolution — November 30, 2026

Source-only completion resolution now appends immutable evidence for the exact
consumed Sui or BNB reservation. Pending payments remain blocked; old completion
replays cannot release a newer reservation. Both role models and 38 unit tests
passed. No hosted schema, live deployment, payment or gameplay change.
Next: integrate both offer paths and authenticated resolution together.
Details: `docs/multichain/generation-milestone/payment-reservations/README.md`.

---

# Durable continue reservation foundation — November 30, 2026

Added a source-only account-scoped Sui/BNB reservation primitive and a wrapper
that never repeats an offer callback after an uncertain result. Twelve racing
requests yield one winner. 38 unit tests, 44 Netlify-role and 42 restricted-role
checks passed. The proposal is disposable-test-only, with no expiry/release API;
live host integration waits for evidence-bound resolution. No deployment or
payment change. Details: `docs/multichain/generation-milestone/payment-reservations/README.md`.

---

# BNB lost-response payment lookup — November 30, 2026

Added an undeployed authenticated lookup for an already imported BNB payment ID
using checkout/hash, including fresh same-wallet login. Browser journal validates
and retains the old run; lookup grants no payment or gameplay permission.
107 unit tests, 43 Netlify-role and 41 restricted-role checks passed.
Unimported payments and server reservation coordination remain open. No live
change. Evidence: `docs/multichain/generation-milestone/netlify-gateway/bnb-payment-lookup.md`.

---

# BNB/native browser pending-payment coordination — November 30, 2026

The source-only native checkout and BNB journal now share a per-wallet Web Lock
and reject new attempts when either chain or the local legacy journal is pending.
31 unit tests and the disposable Netlify-role database regression passed. This
protects cooperating same-origin adapters only; server reservations, old tabs and
missing-ID recovery remain gates. No live change. Details and evidence:
`docs/multichain/generation-milestone/netlify-gateway/browser-payment-coordination.md`.

---

# BNB assembled browser/database review — November 30, 2026

The pinned preserved browser now exercises the real host, HTTP boundary and
PostgreSQL store using disposable-key wallet signatures. Passed 51 Netlify-role
and 49 restricted-role checks (including browser review/interrupted signing),
89 boundary tests and twelve preservation tests. Login, ownership, checkpoint
and runtime/cutover proofs remain fixtures. No hosted database, RPC, publication
or payment activation. Evidence/setup:
`docs/multichain/generation-milestone/netlify-gateway/assembled-browser-database.md`.

---

# BNB integration milestone review — November 30, 2026

Consolidated frontend/backend evidence and launch gates. Next: the preserved
browser review through the actual host/HTTP composition and disposable database,
with real disposable-key signatures and payments still disabled. Re-ran 89
boundary tests successfully. No live deployment, migration or state change.
Acceptance checks and superseded historical notes:
`docs/multichain/generation-milestone/netlify-gateway/integration-milestones.md`.

---

# BNB candidate native restoration regression — November 27, 2026

Five local browser checks passed: integrity and valid/invalid native payment
recovery at phone/desktop widths, comparing the captured r19 game and candidate.
A valid fixture restores three lives and the exact authorized run fields; an
invalid grant retains the saved receipt. Twelve preservation tests also passed.
No real payment, publication, NFT movement or activation. Evidence and next gates:
`docs/multichain/generation-milestone/netlify-gateway/preserved-native-restoration.md`.

---

# BNB preserved-runtime review lifecycle — November 25, 2026

Nine local Chromium checks passed: integrity and complete/interrupted BNB review
flows at phone/desktop widths. Closing or changing wallets while signing removes
controls/listeners and blocks late verification. Twelve preservation tests passed.
The enablement/callback exists only in test-intercepted bytes; the saved candidate
remains disabled. No publication, transaction, NFT or gameplay change. Fresh-cloud
setup, evidence and remaining work:
`docs/multichain/generation-milestone/netlify-gateway/preserved-review-lifecycle.md`.

---

# BNB preserved r19 session regression — November 25, 2026

Seven local browser checks passed: hash integrity plus captured/candidate parity
for authenticated account switching, expiry suspension and pending native-payment
recovery at phone/desktop widths. Twelve offline preservation tests also passed.
Synthetic wallet/server fixtures only; no real payment, publication or activation.
The current r19 paused-run expiry behavior is preserved. Setup, limitations and
remaining gates: `docs/multichain/generation-milestone/netlify-gateway/preserved-session-regression.md`.

---

# Isolated BNB r19 preservation candidate — November 25, 2026

A concurrent r19 game release invalidated the old capture; the guard stopped
before output. The new offline candidate pins 25 current static files, copies
current game modules and applies only a reversible checkout entry wrapper.
BNB review is hard-disabled. Twelve offline tests and three captured/browser gate
checks passed at phone/desktop widths with local leaderboard/media fixtures.
No live publication, payment, gameplay or NFT change occurred. Full game/wallet
regression and preservation inventory remain gates. Evidence/setup:
`docs/multichain/generation-milestone/netlify-gateway/preserved-review.md`.

---

# BNB focused frontend reconciliation — November 25, 2026

The 22-path focused check is reconciled: 20 recorded static matches, one documented
emoji-release match and one historical served-HTML match. The prior CSS drift flag
was a case-only manifest lookup error; the checker now handles unique case-folded
paths and rejects collisions. Twelve offline tests passed. This does not prove
old-TSX rebuild parity or authorize publication; the BNB candidate remains blocked.
No live bytes, game behavior, payment or NFT state changed. Corrected evidence:
`docs/multichain/generation-milestone/netlify-gateway/frontend-reconciliation.md`.

---

# BNB frontend release compatibility check — November 25, 2026

Read-only checks inspected 22 live static paths against recorded r18: 19 matched;
game HTML, main CSS and seasonal-message module differed. The r18 entry bundle
matched. The older TSX candidate has not reproduced the current frontend and is
explicitly blocked from publication. Ten offline checker/candidate tests passed.
No live asset, backend, wallet, game or NFT state changed. Preserve all newer
release bytes; do not rebuild the historical root. Evidence and required lineage
reconciliation: `docs/multichain/generation-milestone/netlify-gateway/frontend-release-check.md`.

---

# Explicit BNB wallet selection candidate — November 25, 2026

The offline gateway candidate now includes an opt-in EIP-6963 wallet picker.
Only explicit selection requests account access; chain/account changes invalidate
selection. Default Sui checkout and pending-payment recovery are preserved. No
app root enables the flag. Passed 20 unit/compiled-source and six picker Chromium
checks with injected wallets. No live deployment, payment, NFT or gameplay change.
Setup, evidence and remaining gates:
`docs/multichain/generation-milestone/netlify-gateway/bnb-provider-choice.md`.

---

# Native BNB session and wallet host candidate — November 25, 2026

The offline candidate now wires the pinned native gateway sessionRef/epoch and
dApp Kit stores into BNB review through an explicit provider prop. Default Sui
checkout and pending-native-payment recovery remain selected unless separately
opted in. No caller enables the prop. Passed 20 unit/compiled-source and six
assembled Chromium checks using store/provider fixtures; actual extensions remain
untested. Nothing published or enabled. Setup and remaining gates:
`docs/multichain/generation-milestone/netlify-gateway/bnb-native-host.md`.

---

# Native BNB checkout entry candidate — November 25, 2026

An offline generator now prepares an opt-in patch against the actual pinned native
ContinuationReview source on the game integration branch. Existing callers retain
the original Sui checkout; no caller has been switched. Tests passed: five entry
and six assembled browser checks. Candidate generation never overwrites a checkout
or publishes; current source/release parity and host activation remain pending.
No production, payment, gameplay or NFT change occurred. Details:
`docs/multichain/generation-milestone/netlify-gateway/bnb-native-entry.md`.

---

# Assembled BNB checkout review mount — November 25, 2026

A source-only mount now joins session transport, selected-wallet adapters,
authenticated context and review controls. Navigation during loading/signing
removes subscriptions and blocks late mounting, preserving the host checkout.
Local checks passed: 35 unit tests and six assembled Chromium checks with injected
wallet/server responses. No live frontend, game, payment or NFT change occurred.
Evidence and remaining native-entry-point integration:
`docs/multichain/generation-milestone/netlify-gateway/bnb-review-mount.md`.

---

# BNB authenticated context and wallet adapters — November 25, 2026

Undeployed context/assembly code now binds the review controller to authenticated
native run identity and selected Sui/BNB wallets. Personal-message adapters check
accounts/networks before and after signing and invalidate results on wallet events.
Local checks passed: 66 unit, 43 Netlify-mode database/bundle, 40 restricted-role
and six Chromium regression checks. Real disposable-key signatures verify against
the server; no extension or live chain transaction was exercised. No deployment,
payment, gameplay or existing wallet integration changed. Setup and remaining
host mounting/launch gates: `docs/multichain/generation-milestone/netlify-gateway/bnb-context-wallets.md`.

---

# BNB wallet-link review controls — November 24, 2026

An undeployed controller/DOM component now displays the exact wallet-link message,
requests each personal-message signature separately and reviews fixed 1 USDT BNB
terms. Context changes, altered messages and uncertain verification responses
block progress. No payment/send control is included. Local validation passed:
50 unit tests and six Chromium checks with injected wallet/endpoint fixtures.
No live wallet, route, payment, game, NFT or production change occurred. Host
context/wallet wiring and remaining gates are documented in
`docs/multichain/generation-milestone/netlify-gateway/bnb-review-ui.md`.

---

# Authenticated BNB checkout boundary — November 24, 2026

Source-only host/HTTP/transport actions now connect wallet-link challenge,
signature verification and BNB receipt reconciliation to native sessions. Exact
request fields and bearer/origin checks reject injected identity or payment terms;
responses remain review-only. Local validation passed: 86 unit tests, 43 Netlify
mode and 39 restricted-role database checks, including the native host/HTTP path
with test signatures and synthetic chain evidence. No route, wallet UI, database
migration, payment or gameplay change was deployed. Setup, evidence and remaining
work: `docs/multichain/generation-milestone/netlify-gateway/bnb-http.md`.

---

# Native BNB checkout/session bridge — November 24, 2026

The v2 BNB coordinator now has a source-only bridge to real native session/run
records and reviewed checkpoints. Disposable database tests exercise real test
wallet signatures, synthetic receipt verification and idempotent shared import,
with no native counter change. Invalid credentials/checkpoints, lost entitlement
and challenge replay deny admission. Local unit, both database permission models
and Phaser regression checks passed; evidence and remaining HTTP/UI work are in
`docs/multichain/generation-milestone/netlify-gateway/native-bnb-checkout.md`.
No hosted migration, deployment, live payment or gameplay activation occurred.
Individual NFT/artwork requirements remain separate launch gates.

---

# Individual inventory requirements and BNB protocol isolation — November 24, 2026

The owner's 5,000-original collection/unique-artwork requirement is now explicit
in `docs/multichain/generation-milestone/individual-inventory-requirements.md`.
Each admitted original needs exact identity, artwork and a global one-to-one
allocation. No batch selection, expanded custody or metadata deployment occurred.
BNB link/store code now supports explicit v2 configuration while preserving v1
by default and rejecting cross-protocol signatures/rows. Local checks passed:
43 unit, 21 database per protocol, and 40 native/shared regression checks.
No live changes. Evidence: `docs/multichain/generation-milestone/netlify-gateway/link-protocol-v2.md`.

---

# BNB recorded-payment import and recovery journal — November 24, 2026

The shared gateway now imports an already-verified BNB ledger receipt with an
exact transaction-hash check. A separate recovery-only browser journal records,
recovers and archives matching completed BNB payments without wallet calls.
Local checks passed: 90 unit, seven Chromium, 41 Netlify-role and 38 original-role
database checks. The chain receipt is synthetic; live services are unchanged.
Native v2 checkout/link verification/receipt ingestion and mounted UI remain
pending. Evidence: `docs/multichain/generation-milestone/netlify-gateway/bnb-journal.md`.

---

# BNB completion verification — November 24, 2026

The read-only completion action now verifies consumed BNB USDT checkout/receipt,
shared claim, exact payment terms and native run counter. The real database
loader/settlement path passes replay and mismatch tests using synthetic verified
chain evidence. Local checks passed: 83 unit, seven Chromium, 40 Netlify-role
and 37 original-role database checks. Nothing changed live. BNB browser journal
integration and wallet/RPC E2E remain pending. Evidence:
`docs/multichain/generation-milestone/netlify-gateway/bnb-completion.md`.

---

# Verified native payment completion — November 24, 2026

A read-only completion action now verifies matching consumed claim, native
redemption and run counter before the browser archives a pending native payment.
Reported wallet cancellation retains its marker; it does not authorize repayment.
Local checks: 83 unit, seven Chromium, 39 Netlify-role database/Phaser and 36
original-role database checks passed. No live changes. BNB completion, unresolved
cancellation recovery and release integration remain gated. Evidence:
`docs/multichain/generation-milestone/netlify-gateway/completion.md`.

---

# Shared checkout recovery controls — November 24, 2026

The opt-in browser adapter now reads both shared localStorage and legacy
sessionStorage before payment. Recovery controls verify a supplied digest and
recover a paid run without signing, payment or restoration. All 79 unit, six
browser-control, 38 Netlify-role database/Phaser and 35 original-role database
checks passed locally. No live/UI deployment occurred. Journal completion and
cancellation recovery remain gated; no unsafe clear action exists. Evidence:
`docs/multichain/generation-milestone/netlify-gateway/recovery-controls.md`.

---

# Bundled native offer/shared checkout rehearsal — November 24, 2026

The released native offer service now runs in an isolated test bundle with the
shared host. A separate checkout adapter records mocked payment evidence and
reconciles without re-signing; it does not restore gameplay. All 73 unit, 38
Netlify-role database/browser and 35 original-role database checks pass locally.
The old checkout/UI, deployed bundle and live database are unchanged. Public UI
wiring, cross-store pending checks, journal completion and operational cutover
remain gates. Evidence: `docs/multichain/generation-milestone/netlify-gateway/bundled-checkout.md`.

---

# Native host assembly and checkout transport — November 24, 2026

The source host assembles shared services against one verified database/runtime
identity. The canonical browser transport now drives the actual Phaser restore
fixture. Local checks passed: 66 unit, 37 Netlify-role database/browser, and 34
original-role database checks. No native game files or live services changed.
Packaged host/UI integration, full financial E2E and operational drain/fencing
remain release gates. Evidence and wiring:
`docs/multichain/generation-milestone/netlify-gateway/host.md`.

---

# Shared gateway composition tested — November 24, 2026

Strict offer, receipt-recording and paid-run recovery adapters now compose with
prepare/activate. Fifty-two unit checks, 37 Netlify-role database/browser checks
and 34 original-role database checks pass locally. Actual Phaser restoration
crosses the composed gateway for both typed payment fixtures. A drain overlap
test confirms a mode flip cannot cancel an already admitted legacy writer; the
composition blocks shared mode without a fresh trusted drain attestation.
No live change occurred. Exact host wiring, checkout client and operational drain
remain pending: `docs/multichain/generation-milestone/netlify-gateway/composition.md`.

---

# Netlify shared-schema rehearsal — November 24, 2026

The review-only Netlify proposal passed 35 disposable database checks; the
original role model still passed 33. Five gateway boundary tests passed. The
owner-role rehearsal caught and fixed native payment-evidence mutation access.
No hosted database or live game changed. Full gateway adapters and a drained
legacy-writer cutover remain required before activation. Setup, evidence and
limits: `docs/multichain/generation-milestone/netlify-gateway/README.md`.

---

# Native hosted schema audit passed — November 24, 2026

The existing Netlify game branch was audited using its read-only role. All four
native tables match the verified backend SQL, accounting for PostgreSQL 18's
validated/enforced NOT NULL catalog entries. Sixteen local guards and the hosted
audit passed. No player rows were read; no data, schema or deployment changed.
The seven shared tables, private schema and Supabase-style roles are absent, so
the proposed SQL needs a Netlify-specific permission/migration review. No owner
credential setup is needed. This supersedes the binding-access blocker below.
Evidence: `docs/multichain/generation-milestone/native-database-audit/README.md`.

---

# Approved native database audit: binding unavailable — November 24, 2026

The owner-approved single-binding audit passed eleven local checks but stopped
before connecting: the named Netlify value is not a parseable URL and the same
GitHub Actions secret is unavailable. A usable existing game-database binding
must be added securely as the repository secret `TREEFORCE89_DEV_DATABASE_URL`.
The deployed native status check remains separate evidence; full catalog parity
is still unknown. No database connection, migration or deployment occurred.
Failure receipt and setup: `docs/multichain/generation-milestone/native-database-audit/README.md`.

---

# Native database runtime readiness check — November 24, 2026

The existing canonical status endpoint confirms native schema/payment readiness
and database isolation; this describes the existing Sui path only. The complete
catalog audit stopped before connecting, and an environment-list request was
rejected by automatic approval review. A narrower single-binding audit is
prepared but not run pending specific access approval. Eleven disposable audit
tests pass. No migration, live payment or deployment occurred. Evidence:
`docs/multichain/generation-milestone/native-database-audit/README.md`.

---

# Native backend package identity verified — November 24, 2026

The native game backend was reproduced from its released source and locks with
an exact match to the live package SHA-256 and byte count. All 11 pinned session
and payment source entries match the released source. Nine archive/configuration
guards pass. Hosted database parity, frontend/gateway integration and activation
remain separate gates. No deployment or live behavior changed. See
`docs/multichain/generation-milestone/native-runtime-parity/README.md`.

---

# Authenticated restore transport source — November 24, 2026

A source-only Fetch handler now carries the native bearer credential into the
transactional restore checks. Strict origin/body/identity validation and generic
review-only errors pass 23 HTTP tests plus 11 authorization tests. Both payment
fixtures traverse the handler, actual PostgreSQL and recovered Phaser game.
No route, migration, deployment or live behavior changed. Current production
source parity remains unverified. Evidence and integration gates:
`docs/multichain/generation-milestone/restore-http/README.md`.

---

# Server restore boundary and Phaser source validation — November 24, 2026

A default-deny server boundary now binds positive restore responses to fresh
trusted release-policy observations and the shared consumption result. Isolated
Sui/BNB fixtures traverse actual PostgreSQL consumption and mount the recovered
Phaser game once, restoring three lives and preserving run/score/wave. Eleven
boundary tests, 18 browser checks and 34 native database checks pass locally.
No live release policy, HTTP route, database migration or deployment is installed.
Evidence, fixture limits and current-inventory cross-reference:
`docs/multichain/generation-milestone/phaser-restoration/README.md`.

---

# Browser continue restoration source — November 24, 2026

An isolated browser controller and native render adapter now cover persistent
restore-attempt journalling, cross-tab locking and interrupted-response handling.
Seventeen headless Chromium checks passed with all requests intercepted; no live
site or wallet requests occurred. Native helpers and scene props are tested, not
a full Phaser mount. Current shadow responses are rejected before activation.
No deployment, payment or existing gameplay changed. Evidence and release gates:
`docs/multichain/generation-milestone/browser-restoration/README.md`.

---

# Native Sui payment evidence source — November 24, 2026

Native Sui TREE verification now records immutable payment evidence and a shared
sequence-bound payment without restoring a run. Shared consumption writes the
native redemption atomically with counter/claim/journal updates. Fresh-login
reconciliation preserves timely payments after native logout or offer expiry.
The expanded native checker passes 33 tests; 17 shared regressions also pass.
This remains source-only, with no live endpoint, migration or deployment change.
Evidence and remaining renderer/runtime gates:
`docs/multichain/generation-milestone/native-sui-payments/README.md`.

---

# Repeated continues and paid-run recovery source — November 24, 2026

Shared claims now bind payment to account/run/continue sequence. Native counter
advancement, consumption, BNB reservation release and the consumption journal
commit together. A fresh same-wallet session can recover an unconsumed paid run;
consumed or competing payments remain review-only. Local checks passed: 22 native,
17 shared-delivery, 20 ledger and 41 payment-policy tests. This is source-only:
no hosted migration, deployment, payment or live gameplay change occurred.
See `docs/multichain/generation-milestone/repeated-continues/README.md` for setup,
recovery limits, evidence and remaining native runtime integration.

---

# Native Sui session source recovered — November 24, 2026

The native PostgreSQL gateway source is now pinned and a source-only adapter
maps its wallet/run IDs while locking the real session row used by logout.
Fourteen database checks pass, including the unmodified native logout service.
Current published-package parity is still unverified. Native receipt storage,
client-reported checkpoints and repeated-continue behavior differ from the earlier
preview delivery schema; those require coordinated integration before release.
No production behavior or hosted schema changed. See
`docs/multichain/generation-milestone/native-sui-session/README.md`.

---

# Shared continue delivery source — November 24, 2026

A proposed v2 consumption record now accepts separately typed Sui TREE and BNB
USDT receipts. Sixteen disposable PostgreSQL checks cover competing payments,
activation retries, revocation, expiry, rollback and both persisted receipt
adapters. This remains a shadow implementation: every response denies live
restoration. Production session authority, game integration and a coordinated
cutover of both payment paths remain required. No deployment or hosted migration
occurred. Setup, evidence and limitations:
`docs/multichain/generation-milestone/shared-delivery/README.md`.

---

# Mixed-chain delivery compatibility check — November 24, 2026

The inspected delivery schema is Sui TREE-only and the paired identity gateway
maps preview sessions only. Nine actual-schema checks establish that a BNB adapter
cannot be connected unchanged. Pending ledger records now explicitly declare
incompatibility; all 20 ledger checks still pass. No production session mapping,
Sui/BNB delivery bridge, hosted migration or deployment is claimed. Evidence and
the revised shared-delivery implementation sequence:
`docs/multichain/generation-milestone/delivery-compatibility/README.md`.

---

# Mixed-chain checkout store source — November 24, 2026

A source-only PostgreSQL adapter now atomically records signed checkouts, BNB
receipts and pending delivery-review records. Twenty disposable database checks
and 40 existing payment-policy tests passed. No hosted schema, site package,
Sui authentication/payment behavior or game delivery changed. The pending records
do not grant lives. Next is the reviewed bridge to the existing paid-delivery
protocol and authoritative Sui session/flight mapping. Evidence:
`docs/multichain/generation-milestone/mixed-chain-store/README.md`.

---

# Mixed-chain continues source requirement — November 24, 2026

Existing Sui holders must be able to pay for continues using BNB USDT without
buying another pass. The user selected 1 USDT plus BNB network gas. Source-only
wallet-link and receipt validation now targets the existing paid-delivery protocol;
no live endpoint, database, payment or gameplay behavior changed. Durable ledger,
game delivery, recovery and canonical wallet UI integration remain launch gates.
See `docs/multichain/generation-milestone/mixed-chain-continues/README.md`.

---

# BNB run boundary source milestone — November 24, 2026

An isolated shadow-run coordinator and proposed local-only schema now cover atomic
ticket allocation, bounded leases, completion replay protection and diagnostic
recovery. The default score verifier denies all submissions. No HTTP handler,
hosted migration, deployment, gameplay or leaderboard change accompanied this work.
See `docs/multichain/generation-milestone/run-lifecycle/README.md` for tests and
remaining integration. The user's original-artwork requirement and current pass
metadata gap are documented alongside it in `artwork.md`.

---

# Generation-1 wallet review accepted — November 24, 2026

The user reported successful BNB sign-in for account ending 8789 and the expected
review denial. A subsequent aggregate database read found zero review tickets;
a separate mainnet check confirmed generation 1 retired/completed and ineligible.
The generic UI denial alone does not establish its internal server-side cause.

No production or database writes accompanied this acceptance record. Existing
site deployment and disabled gameplay/payment boundaries remain unchanged.
Evidence and the next isolated run/score source milestone:
`docs/multichain/generation-milestone/review-acceptance/README.md`.
No further wallet transaction is requested for this completed check.

---

# Generation review 404 repaired — November 24, 2026

Current ready/locked deployment: `6b060f725f10a0dbfc4f05d6`, published at
**16:28:19 America/Chicago** (22:28:19 UTC). The canonical page is serving again:
https://tree-token.xyz/play/generation-review/.

The original page release was superseded 27 seconds later by manual Canopy
Defense deployment `6b060d444f7305e01efe5019`, which changed `/_redirects` from
its earlier baseline but omitted the two newly published review files. The repair
captured that newer deployment, preserved its exact redirect change and every
other existing hash, and added only the two review files. No old site was restored.

All 691 current static paths, 61 complete function/provider records, five
schedules, runtime and protected settings were preserved; total is 693 paths.
Run 45500974455 passed five source/preservation checks and 17 browser scenarios
against source and live assets. Three delayed full-state/canonical checks and
an independent cloud HTTP request confirmed the page remained available. The
publisher now checks the live ID immediately before locking its new candidate.
Real wallet acceptance is still pending; gameplay/payments remain disabled.
Evidence: `docs/multichain/generation-milestone/review-page/repair-404.json`.

---

# Canonical generation review page — published November 24, 2026

Deployment `6b060d9d9feb3f962c534534` is current, ready and locked, published at
**16:20:30 America/Chicago** (22:20:30 UTC). The new page is live at
https://tree-token.xyz/play/generation-review/.

Exactly two static paths were added. All 691 previous static hashes, all 61
complete backend/provider records, five schedules, runtime and protected
configuration were preserved. The current total is **693 static paths**.
No backend was rebuilt or uploaded; no historical root build was deployed.

Publication run 45499597917 passed four source/preservation checks and all 17
browser scenarios against both source and live canonical assets. Wallet and API
responses were simulated for browser checks. Separate live endpoint checks
still deny missing/nonexistent sessions with 401/403 and false gameplay. Real
MetaMask/Ledger acceptance is pending; gameplay, payments and new deposits remain
disabled. Evidence: `docs/multichain/generation-milestone/review-page/`.
Before future publication, capture this complete current live baseline anew.

---

# Generation-1 review endpoint — published November 24, 2026

Deployment `6b05eac4008e25aba5f361e1` is current, ready and locked, published at
**15:43:59 America/Chicago** (21:43:59 UTC). The isolated review endpoint now uses
a fixed generation-1-only policy. All 691 static paths, 60 other complete backend
provider records, five schedules, runtime and protected environment settings were
preserved. Totals remain 61 functions. No historical root build was deployed.

Publication run 45493842003 passed 46 focused tests and verified the exact reviewed
ZIP before switching. Canonical missing-session requests return 401; nonexistent
sessions return 403. Existing BNB authentication is unchanged. Fresh chain reads
confirm generation 1 retired/completed and non-playable, and the review table is
still empty. Gameplay, payments and new custody allocations remain disabled.
No authenticated live-wallet acceptance is claimed.

Evidence and exact provider/package identity:
`docs/multichain/generation-milestone/fixed-review-candidate/published.json`.
Before any future release, capture this full current baseline anew. Retain the
exact published ZIP as server deployment material, never a public static file.

---

# Isolated BNB review replacement — candidate verified November 24, 2026

Unpublished candidate `6b05eac4008e25aba5f361e1` replaces only the review handler
with a fixed generation-1, review-only policy. Forty-four focused tests and hosted
verification passed. All 691 static paths, the other 60 complete function/provider
records, five schedules, runtime and protected settings remain exact. No
site-wide environment change or unrelated function upload was required.

This is not a publication: current locked production is still
`6b053b8285e0ee251b84ad06`; the canonical review endpoint remains disabled (503).
Gameplay, payments and new NFT deposits remain disabled. The complete candidate
receipt and remaining publication checks are in
`docs/multichain/generation-milestone/fixed-review-candidate/`.

---

# BNB exact function archive recovery — November 24, 2026

Eleven original live function ZIPs were recovered from GitHub Actions and
independently verified against their production SHA-256 hashes. Combined with
38 existing archives, 49 of 61 packages are now durable in GitHub. Twelve remain
unavailable in the 117 inspected artifacts. No handler was rebuilt, no settings
changed, and no deploy was created or published. Live remains
`6b053b8285e0ee251b84ad06`, with review and gameplay disabled.

Evidence and remaining implementation option:
`docs/multichain/generation-milestone/package-recovery/`.
Recovered ZIPs are server deployment archives, never public static files.

---

# BNB review enablement — blocked safely November 24, 2026

The generation-1 enablement attempt did not publish. Netlify required all 61
function ZIPs after the two production/function flags changed; the preservation
guard stopped before any upload or publication. Both new flags were removed.
Candidate `6b05e3d127c690a986593ce7` was cancelled and is in `error` state.
[Recovery check 45469679175](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45469679175)
verified the entire protected baseline matches its starting snapshot, including
all 691 static paths, 61 functions, five schedules and environment fingerprints.
Current locked production remains `6b053b8285e0ee251b84ad06`; review returns 503
`review-disabled`. Gameplay and payments were not activated.

Forty-three focused tests passed. Fresh chain reads confirmed generation 1 is
Retired on BNB and phase 3 on Sui. Before retrying, recover the 23 missing exact
function ZIPs from their original release artifacts; 38 match local archives.
Verify every SHA-256, refresh the complete current baseline, and only then
prepare a new preservation candidate. Do not rebuild unrelated handlers or
retry the cancelled candidate. Evidence, hashes and remaining tasks:
`docs/multichain/generation-milestone/run-enablement/`.

---

# BNB run-review database foundation — applied November 24, 2026

The single reviewed Supabase migration is recorded as
`20261124184014_arcade_bnb_run_review` in project `lehswszuekjqottolmsf`.
It adds the private review-ticket table/index and service-only RPC. Hosted role
checks, RLS/grants, exact RPC source hash and unchanged BNB identity metadata
passed. The table is empty and the canonical endpoint remains disabled (503).
No website deployment or environment change accompanied this migration.

Evidence: `docs/multichain/generation-milestone/database-applied/`.
The current site baseline remains the locked 691-path, 61-function, five-schedule
release below. Gameplay, payments and new-generation custody remain separate.

---

# Disabled BNB run-review endpoint — published November 24, 2026

Deployment `6b053b8285e0ee251b84ad06` published at **09:31:15 America/Chicago**
(`2026-11-24T15:31:15.993Z`), verified ready, current and locked.
[Publication run 45426140480](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45426140480)
rechecked the exact reviewed candidate and baseline `6b053a10d32f94ea6fc35ef1`,
waited for all pending builds, then published and verified the canonical route.

All **691 static paths**, **60 existing complete backend/provider records** and
**five schedules** were preserved. The only addition is `arcade-bnb-run-review`:
there are now **61 functions**. Runtime and protected environment configuration
are unchanged; newer Tree Army arm-proportions work is retained. No historical
root build was published.

`/api/arcade-bnb-test/run-review` is disabled: canonical GET/POST return 503
`review-disabled`, false gameplay, no-store and no session cookie. Existing BNB
authentication retains its unauthenticated 401 response. No SQL migration,
environment enablement, payment, NFT deposit, sale or gameplay activation occurred.
No wallet interaction is required for this release.

Receipt: `docs/multichain/generation-milestone/run-candidate/published.json`.
Full preserved inventory: `docs/multichain/generation-milestone/run-release/plan.json`;
new complete provider record: `docs/multichain/generation-milestone/run-candidate/verified.json`.
Source `58f9d9a3a0792199c933a3a03656bedbf61a2114`; 53 focused tests passed.
Before another release, capture the complete current live baseline anew.

---

# Tree Army hero arm proportions — published November 24, 2026

[Prototype 0.18](https://tree-token.xyz/play/tree-army/test/) restores fuller hero
arms beside the broad chest. Melee muscle thickness increases with a smooth
taper to the original wrist; the metal fist and chainsaw retain their dimensions.
The gun-side upper arm and lower forearm/grip are broader, with the shoulder
moved outward to reveal the elbow. The shared muzzle follows the shoulder;
barrel dimensions, arm lengths, walking proportions and combat rules remain.

Deployment `6b053a10d32f94ea6fc35ef1` published at **01:19:22 America/Chicago**
(`2026-11-24T07:19:22.221Z`), verified ready and locked.
Source PR #316, commit `ee24097ac4146e33a55608e8c2b0122746b72413`;
[release run 45345427663](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45345427663).
Fresh baseline: `6b053183229603fcba59509e`.

Only playtest HTML changed; no new assets. All **690 unrelated
static paths**, **60 complete backend/provider records**, **5 schedules**,
runtime and protected configuration were preserved. Total **691 paths**.
No backend packages were rebuilt.

Gameplay, shared muzzle, progression, enemy spacing, preservation and preview
checks passed. Candidate and canonical game/cabinet checks passed at four
viewports, including earned-seed chainsaw purchase and equipped wave two.
Opening simulations clear in 49.04–49.72 seconds. Inspected diagnostic idle,
aim and both-facing fist/chainsaw images and a normal-speed mobile recording
are in `docs/tree-army-arm-proportions-*`.

Records: `production/tree-army-arm-{release,backend,browser,cabinet}-20261124.json`
and `docs/tree-army-arm-live-phone-20261124.png`.
Release artifact #14899305123 SHA256:
`e69f24263759605d2676d0e0318ffff51f1ba1987c5f23b0b78a7339c1a972ba`.
Capture a fresh full live baseline before subsequent publication.

---

# Tree Army illustrated hero walking — published November 24, 2026

[Prototype 0.17](https://tree-token.xyz/play/tree-army/test/) replaces the rejected
thigh/shin/boot cutout gait with eight connected whole-leg illustrations. Both
legs traverse the full cycle half a cycle apart. Fuller legs, a smaller upper
body and a planted idle stance address the compressed proportions and high
knees in the user's recording. Weapon muzzle coordinates share the resized
upper-body transform. Natural-motion acceptance remains pending user playtest.

Deployment `6b053183229603fcba59509e` published at **00:43:03 America/Chicago**
(`2026-11-24T06:43:03.245Z`), verified ready and locked.
Source PR #314, commit `4c67a1d333b8b3d01940fd6c247c18ddc437b2b4`;
[release run 45339983272](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45339983272).
Fresh baseline: `6b0525020b1bdef34dace0f1`.

Only playtest HTML changed and `hero-walk-legs.webp` was added. All
**689 unrelated static paths**, **60 complete backend/provider records**,
**5 schedules**, runtime and protected configuration were preserved.
Total **691 paths**. No backend packages were rebuilt.

PR verification run `45338662053` hit its ten-minute timeout during browser
installation after a GitHub checkout connection retry and slow Ubuntu mirror
downloads; browser checks did not run in that attempt. The publication run
repeated verification and passed before creating/publishing the candidate.

Pose alternation/idle/reduced motion/stopping, shared muzzle, combat, progression,
enemy spacing, preservation and preview checks passed. Candidate and canonical
game/cabinet checks passed at four viewports, including earned-seed chainsaw
purchase, equipped wave two and failure of either required hero atlas.
Opening simulations clear in 49.00–49.68 seconds. Normal-speed mobile and desktop
recordings and sampled poses are in `docs/tree-army-drawn-walk-*`.

Records: `production/tree-army-drawn-walk-{release,backend,browser,cabinet}-20261124.json`
and `docs/tree-army-drawn-walk-live-phone-20261124.png`.
Release artifact #14896203328 SHA256:
`6287a16293e46437d0c43aaa2a7e67ff263898e29fbabb8baaaca20a951d02ff`.
Capture a fresh full live baseline before subsequent publication.

---

# Tree Army enemy attack spacing — published November 23, 2026

[Prototype 0.16](https://tree-token.xyz/play/tree-army/test/) starts enemy attacks
at distances matched to their blade/body scale. Center-to-center reach is 88px
for ordinary machines, 108px for heavy machines, 64px for thorn runners and
150px for the boss (formerly 58/58/58/100). Approach stops within four pixels
of the bound. Wind-up and contact use the same reach; retreat still dodges.
Damage, attack timing, movement speed, art and opening spawns remain unchanged.

Deployment `6b0525020b1bdef34dace0f1` published at **23:49:36 America/Chicago**
(`2026-11-24T05:49:36.311Z`), verified ready and locked.
Source PR #312, commit `297e82d9a4c7094375eb742307e40381c80c324b`;
[release run 45334582545](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45334582545).
Fresh baseline: `6b051af87755a75a0915a338`.

Only playtest HTML changed; no new assets. All **689 unrelated
static paths**, **60 complete backend/provider records**, **5 schedules**,
runtime and protected configuration were preserved. Total **690 paths**.
Gameplay, both-facing/type approach/stop/wind-up/contact/dodge tests, preservation
and preview checks passed. Candidate and canonical game/cabinet checks passed
at four viewports, including earned-seed chainsaw purchase and equipped wave two.
Opening simulations clear in 49.04–49.68 seconds. Mobile contact screenshots
were inspected, with a full-speed controlled-enemy diagnostic recording.

Records: `production/tree-army-spacing-{release,backend,browser,cabinet}-20261123.json`
and `docs/tree-army-spacing-live-phone-20261123.png`.
Release artifact #14894022923 SHA256:
`6d367632ca7810487e85d253b89d46cd297506ed9983c5087f723ea0964e0c93`.
Capture a fresh full live baseline before subsequent publication.

---

# Tree Army hero walking — published November 23, 2026

[Prototype 0.15](https://tree-token.xyz/play/tree-army/test/) refines the hero's
walk: longer stride at the same movement speed, slower cadence, ankle flex,
more visible knee passing, coordinated body/arm motion and a raised cape hem.
Both fist and chainsaw walking are recorded in both directions. This is a
playtest revision; natural-motion acceptance remains with the user.

Deployment `6b051af87755a75a0915a338` published at **23:06:46 America/Chicago**
(`2026-11-24T05:06:46.856Z`), verified ready and locked.
Source PR #310, commit `b447709a91ffe8d9c41519de5b6c09baa5de5976`;
[release run 45329775899](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45329775899).
Fresh baseline: `6b0514cbcf9d22003b6d784e`.

Only playtest HTML changed; no new assets. All **689 unrelated
static paths**, **60 complete backend/provider records**, **5 schedules**,
runtime and protected configuration were preserved. Total **690 paths**.
Gameplay, foot contact/clearance/continuity, release-preservation and preview
checks passed. Candidate and canonical game/cabinet checks passed at four
viewports, including earned-seed chainsaw purchase and equipped wave two.
Opening simulations remain 47.04–49.44 seconds. Sampled phone walking poses
were inspected; diagnostic recording and sequence are in `docs/tree-army-walk-*`.

Records: `production/tree-army-walk-{release,backend,browser,cabinet}-20261123.json`
and `docs/tree-army-walk-live-phone-20261123.png`.
Release artifact #14891384312 SHA256:
`3c3a14c4c54ad734ada8979d11f46df92c31819e4c8b2c2443a8e8eb59556386`.
Capture a fresh full live baseline before subsequent publication.

---

# Tree Army metal fist and chainsaw upgrade — published November 23, 2026

[Prototype 0.14](https://tree-token.xyz/play/tree-army/test/) starts each run with
a metal fist. An 80-seed between-wave purchase replaces it with a wrist-mounted
chainsaw for the rest of the run. The chainsaw adds melee damage, reach and
knockback with a distinct cutting animation. Ordinary enemies can have their
attacks interrupted; tanks resist displacement and bosses retain their attack
commitment. The shotgun's ranged role and opening spawn schedule/count remain.

The user identified incorrect fist handedness in the initial preview. The first
release run `45326131972` was cancelled during verification before publication.
The published atlas uses the outside/back view of the right metal fist, with
the thumb on the inner side. The chainsaw replaces that same wrist.

Deployment `6b0514cbcf9d22003b6d784e` was published at **22:40:29 America/Chicago**
(`2026-11-24T04:40:29.033Z`), verified ready and locked by
[run 45326594565](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45326594565).
Source: `5d136a162e5eb40bd23b72fe095e3021fdb34b01`, PRs #307 and #308.
Fresh baseline: `6b04bdf56959e6a5452c7622`.

Only playtest HTML changed and original `hero-melee.webp` was added. All
**688 unrelated static paths**, **60 complete backend/provider records**,
**5 schedules**, runtime and protected configuration were preserved;
total inventory **690 paths**. No backend packages were rebuilt.

Gameplay outcomes, purchase/persistence/reset, knockback/interruption/resistance,
release preservation and historical preview checks passed. Candidate and
canonical game/cabinet checks passed at four viewports. Each game check also
played wave one with normal UI actions, earned 110 seeds, purchased the chainsaw
for 80 and verified it equipped in wave two. Live shop/equipped screenshots were
inspected. Opening simulations remain 47.04–49.44 seconds. Existing leg-gait
feedback remains separate and unresolved.

Records: `production/tree-army-melee-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-melee-live-{equipped,shop}-20261123.png`, the corrected diagnostic
recording and the development task list. Release artifact #14889818921 SHA256:
`08f3970f67eb512cf497947fb82033c52058a50ea9e5543b7283a67967dfb070`.
Capture a fresh full live baseline before subsequent publication.

---

# Tree Army bent-elbow carry — published November 23, 2026

[Prototype 0.13](https://tree-token.xyz/play/tree-army/test/) corrects the rigid
raised gun arm. Upper arm and forearm now rotate independently at the elbow:
carry keeps the upper arm beside the torso and the gun lower; aiming blends
both joints. The muzzle follows the same transforms. Combat rules, opening
schedule/count, assets and other characters are unchanged.

Deployment `6b04bdf56959e6a5452c7622` was published at **16:29:15 America/Chicago**
(`2026-11-23T22:29:15.614Z`) and verified ready and locked by
[run 45278903790](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45278903790).
Source: `9881c476412b539250dbd2a7f8648c2d43d5d92d`, PR #304.
Fresh baseline: `6b048faddcf2eb2d8c595f60`.

Only playtest HTML changed. All **688 unrelated static paths**, **60 complete
backend/provider records**, **five schedules**, runtime and protected
configuration were preserved; total inventory **689 paths**.

Gameplay/muzzle and release-preservation checks passed. Candidate and canonical
game/cabinet checks passed at four viewports. Phone-size carry/aim renders,
both-direction walking recording and the canonical phone screenshot were inspected.
Opening simulations still clear in 47.04–49.44 seconds. Existing leg-gait feedback
remains a separate unresolved visual issue.

Records: `production/tree-army-carry-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-carry-{phone,live-phone}-20261123.png`,
`docs/tree-army-carry-mobile-20261123.webm` and the development task list.
Original release artifact #14867469950 SHA256:
`b001c4246ec907fb7a31d9f5ea98d0d339b782f7c33977bc59c351a08f5ff310`.
Capture a fresh complete live baseline before subsequent publication.

---

# Tree Army timed combat and articulated weapons — published November 23, 2026

[Prototype 0.12](https://tree-token.xyz/play/tree-army/test/) implements stop-to-attack,
a distinct close-range punch, neutral gun carry/aim/fire/recovery, and spinning
machine saws with wind-up/contact/recovery. Ordinary ranged hits resolve at the
firing moment; Power Shot remains a separate travelling special. Retreat can
dodge enemy strikes. Approved opening spawn timing/count and troop artwork remain.

Deployment `6b048faddcf2eb2d8c595f60` was published at **13:11:50 America/Chicago**
(`2026-11-23T19:11:50.734Z`) and verified ready and locked by
[run 45243887801](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45243887801).
Source: `40110da43b62a3df930801081cd9893aa925a5ac`, PR #302.
Fresh baseline: `6b047fa4c9ac1e8b32621216`.

Only playtest HTML changed and the original `combat-parts.webp` atlas was added.
All **687 unrelated static paths**, **60 complete backend/provider records**,
**five schedules**, runtime and protected configuration were preserved;
total inventory **689 paths**. No backend packages were rebuilt.

Gameplay outcomes, release preservation, historical preview inventory and four
viewport checks passed. Candidate and canonical game/cabinet checks passed.
The canonical phone screenshot was inspected. A normal UI mobile run cleared
wave one in **47.786 seconds**; simulations cleared in 47.04–49.44 seconds.
An unaccelerated diagnostic recording exercises the new attacks in both facings
and retreat. The existing hero leg rig remains a separate, unaccepted visual issue.

Records: `production/tree-army-combat-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-combat-live-phone-20261123.png`, the development task list,
and `docs/tree-army-combat-{mobile-20261123.webm,walltime-20261123.json}`.
Original release artifact #14853897524 SHA256:
`e521fdd3f37dabe34519256fd402945fe846c191b631af85ecf8ac597394738a`.
Capture a fresh complete live baseline before subsequent publication.

---

# Tree Army hero projectile origins — published November 23, 2026

[Prototype 0.11](https://tree-token.xyz/play/tree-army/test/) aligns ordinary
rounds, Power Shot and firing flashes with one mirrored barrel anchor, including
recoil/bob. Hero rounds keep their firing height; trails do not extend behind the
emission point. Forward target selection while moving prevents the transient
retreat-facing flip. Damage, cooldowns, opening pacing and artwork are unchanged.
Full melee and the hero animation/weapon-art redesign remain outstanding.

Deployment `6b046c3ccb8dfd3eb651353c` was published at **10:40:36 America/Chicago**
(`2026-11-23T16:40:36.320Z`) and verified ready and locked by
[run 45217408843](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45217408843).
Source: `4d073f056f28f59017c2c050adab0f3b4aa60583`, PR #300.
Fresh baseline: `6b0466dbe649f3c4abd225f9`, including the newer BNB return handoff.

Only playtest HTML changed. All **683 unrelated static paths**, **59 complete
backend/provider records**, **five schedules**, runtime and protected configuration
were preserved; total inventory **684 paths**. No new published assets or backend rebuilds.

Gameplay, projectile-origin, retreat-facing, release preservation and historical
preview checks passed. Opening simulations still clear in 47.68–49.60 seconds.
Candidate and canonical game/cabinet browser checks passed at four viewport sizes.
The live phone screenshot and local diagnostic right/left/special firing renders
were inspected. These checks do not establish acceptance of natural hero motion.

Records: `production/tree-army-weapon-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-weapon-{right,left,special}-20261123.png`, and the development task list.
Original artifact #14838034595 SHA256:
`fddd6b65758469a46e1c66643f6a4a22eb7078a19ea06512b39772d610ef689b`.
Capture a fresh complete live baseline before subsequent publication.

---

# Tree Army opening-wave pacing — published November 23, 2026

[Prototype 0.10](https://tree-token.xyz/play/tree-army/test/) spreads ten opening
enemies over 45 seconds of active battle. Victory still requires defeating all
scheduled enemies. Waves 2–10 and hero combat/artwork are unchanged.

Deployment `6b0465140cb614081b5a0f52` was published at **10:10:09 America/Chicago**
(`2026-11-23T16:10:09.898Z`) and verified ready and locked by
[run 45211270718](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45211270718).
Source: `66aabdbc44c703f0586140d185d0108a18192c4b`, PR #298.
Fresh baseline: `6b045ada195938dd6638275a`.

Only the playtest HTML changed. All **681 unrelated static paths**, **59 complete
backend/provider records**, **five schedules** and protected configuration were
preserved; total inventory remains **682 paths**. No new assets or backend rebuilds.

Gameplay and release-preservation tests passed. Normal summon/special simulations
cleared the opening in 47.68–49.60 seconds. An unaccelerated local 390×844 browser
run cleared it in **48.046 seconds**, with no browser errors. Candidate and
canonical game/cabinet checks passed at all four viewport sizes; the live phone
screenshot was inspected. Physical-player timing and feel still need feedback.

Records: `production/tree-army-opening-{release,backend,browser,cabinet,walltime}-20261123.json`,
`docs/tree-army-opening-cleared-phone-20261123.png`, and the development task list.
Original artifact #14838405273 SHA256:
`e2f3a3e20f1031ed0d4fa9f4bd1ed4bc1ffb9781dce5fd77afe0b355046c0e7d`.
Capture a fresh complete live baseline before any subsequent publication.

---

# Tree Army single battle lane and controls — published November 23, 2026

[Prototype 0.9](https://tree-token.xyz/play/tree-army/test/) implements Task 1:
one horizontal battle lane, labeled Left/Right hold controls, release to stop,
visible mobile troop cards and specials, and a tutorial explaining automatic
ranged attacks. The special cannon button is now labeled Power Shot. Hero melee,
combat-facing changes and natural hero animation remain later tasks.

Deployment `6b045ada195938dd6638275a` was published at **09:26:16 America/Chicago**
(`2026-11-23T15:26:16.118Z`) and verified ready and locked by
[release run 45204472155](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45204472155).
Source: `8311f08cf61771503d6dc19464fc0fa4a36164bc`, PR #296.

Fresh baseline `6b0458db91d3250f95aef932` included the newer private-purchase
backend and Root Rage release. Only `/play/tree-army/test/index.html` changed;
no paths were added. Verified **682 static paths**, **681 unchanged unrelated
hashes**, all **59 complete backend/provider records**, **five schedules**,
runtime and protected configuration. No backend package was rebuilt.

Gameplay, real first-wave completion, release-plan and historical preview
preservation tests passed. Candidate and canonical browser checks passed at
1440×1000, 390×844, 320×568 and 844×390, including held movement with second-finger
summoning and specials. All four cabinet checks passed. The final phone screenshot
was inspected. These checks do not establish acceptance of the hero animation.

Records: `production/tree-army-lane-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-lane-live-phone-20261123.png`, and
`docs/tree-army-development-plan.md`. Original release artifact #14831989587
SHA256: `5d772a43dfa01f4ba03f2513656fe0bd8e2eb5995bf12448d411fa5cb48ca3a6`.
Capture a new complete live baseline before later releases; this publisher's
replacement hash describes a completed one-time release.

---

# Tree Army hero stride — published November 23, 2026

Deployment `6b03da694fbbb07f59b07001` was published at **00:18:26 America/Chicago**
(`2026-11-23T06:18:26.162Z`) and verified ready and locked by
[release run 45122756229](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45122756229).
Source: `24b681a8385c97335d308c3b6cb7bb0c1039effe`, PR #294.

[Tree Army Prototype 0.8](https://tree-token.xyz/play/tree-army/test/) now uses
independently articulated hero legs with alternating planted/swinging phases,
travel-driven stepping, an idle blend, and upper-body-only firing recoil. The
approved troop walks and courtyard controls are preserved. Physical-phone
feedback remains the next visual acceptance check.

Fresh baseline `6b03d785177d7651c28d69aa` included the newer generation reserve
handoff. Only the pinned game HTML changed; one hero parts atlas was added.
The release verified **680 static paths**, **678 unchanged unrelated hashes**,
all **58 complete backend/provider records**, **five schedules**, runtime and
protected configuration. No backend package was rebuilt.

Gameplay, gait/contact, eight-direction input, firing, release-plan and build
preservation tests passed. Candidate and canonical browser checks passed for
1440×1000 desktop, 390×844 phone, 320×568 small phone and 844×390 landscape,
including eight-direction joystick movement and multitouch summons. All four
canonical cabinet checks also passed. The final phone screenshot was inspected.

Records: `production/tree-army-hero-{release,backend,browser,cabinet}-20261123.json`,
`docs/tree-army-hero-live-phone-20261123.png`, and
`docs/tree-army-hero-stride.md`. Original workflow release artifact #14794786667
SHA256: `21a42ba65c996e76318b17e2b9bef0ee6053570ca801609d6325f1e769aeff53`.
Capture a new complete live baseline before later releases; this publisher's
replacement hash and addition allowlist describe a completed one-time release.

# Generation 1 lifecycle completed — November 23, 2026

The approved final BNB completion independently verifies at source and on Sui.
BNB `0x3e62c5a7479937bc2e07756a8e8fdcf106c39a07131cdcb70542983dfe077bee`
cost **0.004594741974304116 BNB total**, within 0.006 approval. Sui delivery
`EPyf5Kc1BzjFq519ng7F3Q5Gs2g3oVML2Cay4npq7TaR` emitted the exact Completed
and PacketDelivered events. The vault is empty **phase 3 / generation 1**;
NFTree #2720 remains in dev wallet **45c4**. BNB pass stays Retired, paused and
nonplayable. No more transaction is required to close this generation; do not resend.

Evidence, reproducible read-only verifier, **59 passing focused checks**, setup
and remaining tasks: `docs/multichain/generation-milestone/completion-completed/`.
Public sales and gameplay remain disabled. The earlier 25-USDT purchase is not
refunded by redemption/completion. Later deposits, spending and activation require
separate reviewed milestones.

This is evidence/documentation only: no website or contract deployment. Preserve
newer unrelated main/production work, including Tree Army updates. Before any
future release capture the actual current full inventory and preserve all existing
static files, complete backend/provider/runtime records, settings and five schedules.
Never replace live production with the historical root snapshot.

---

# Final BNB completion signing page published — November 23, 2026

Locked deploy `6b047fa4c9ac1e8b32621216`, published at **12:05:12 America/Chicago**
(`2026-11-23T18:05:12.849Z`). Canonical page:
**https://tree-token.xyz/play/bnb-completion/**.

One user-approved `send(4)` from MetaMask + Ledger admin 8789, maximum
**0.006 BNB total (0.0059 message fee + 0.0001 gas)**. NFTree #2720 stays in
Sui dev wallet 45c4. No USDT, deposit, mint, security change, sales or gameplay
activation. User signature is pending; Codex submitted no live completion.
After source confirmation independently verify actual Sui Completed/phase 3.
Do not resend an uncertain submission.

Preserved all **686 existing static paths, 60 complete backend/provider records,
runtime/protected configuration and five schedules** from locked baseline
`6b046d714f59325f88ea55af`. Added two static page files: **688 paths**, no backend
uploads. Never publish the historical root snapshot. Before later releases,
recapture actual current production and preserve any newer unrelated work.

Source `d76e874`, control `6033a78`; candidate/publication runs
`45233815169` / `45234330517`. Source contract CI `45233815244` passed; 234 local
regression/preservation/preview checks and nine browser scenarios on each of
source/candidate/canonical passed. Exact served script bytes and current review
are independently checked. Setup, source/fork evidence, artifact digests,
release IDs and remaining tasks: `docs/multichain/generation-milestone/completion-handoff/`.

---

# Final BNB completion handoff approved — November 23, 2026

The user approved one new adapter `send(4)`, capped at **0.006 BNB total**
(0.0059 message fee + 0.0001 gas), signed by MetaMask + Ledger admin 8789.
The canonical handoff is being prepared at `/play/bnb-completion/`. No live
completion transaction has been submitted. NFTree #2720 stays in dev wallet
45c4; purchases and gameplay remain disabled. Source confirmation must be
followed by independent Sui Completed/phase-3 verification; do not resend.

Static-only preservation release: recapture locked `6b046d714f59325f88ea55af`,
preserve all 686 existing static paths, 60 complete backend/provider records,
runtime/protected settings and five schedules; add exactly two new page files.
Stop if the baseline changes. Evidence and setup:
`docs/multichain/generation-milestone/completion-handoff/`.

---

# Final BNB completion review prepared — November 23, 2026

The new adapter's first `send(4)` passed a no-balance/storage-override local
mainnet-fork review. Current combined maximum quote: **0.004599629374304116 BNB**
(0.004577084124304116 message fee plus padded gas). Proposed new authorization:
**one completion, 0.006 BNB total** (0.0059 message + 0.0001 gas). Approval is
pending; no live completion transaction has been submitted.

NFTree #2720 stays in Sui dev wallet 45c4. BNB remains Retired/paused/nonplayable;
Sui is empty phase 2/generation 1 with ack_sent true. Actual completion delivery
must independently confirm phase 3; simulation does not establish that outcome.
No new deposit, USDT, mint, security change, sales or gameplay activation.

Exact review, 26 passing focused tests, setup and remaining work:
`docs/multichain/generation-milestone/completion-review/`. This review does not
change the live website. Before any approved signing-page release, recapture and
preserve the complete current production baseline; never publish the root snapshot.

---

# Acknowledgement delivered; BNB pass burned — November 23, 2026

The approved Sui acknowledgement and actual BNB burn independently verify.
Source `ENfwF1vVK1ozuYgVZcyr422UZTjnzUEk7f3iQeGDGEeh` cost **0.099892457 SUI**
total. BNB transaction `0x938da761ac35a1635edc0568c04bebbf0e94eea288c0374797de17ca92cf8c7c`
contains the exact packet delivery, burn and RedemptionFinalized events. Token 1
no longer exists; pass state is **Retired, paused, nonplayable**.

NFTree #2720 remains in Sui dev wallet 45c4. Vault phase 2/generation 1 is empty,
ack_sent true. Completion has not been sent; BNB outbound nonce is still 1. Do not
resend the acknowledgement. Next is a separately quoted/reviewed BNB kind-4
completion to close generation 1 on Sui. Purchases/gameplay remain disabled.

Receipts, canonical evidence, reproducible verifier, 14 passing focused tests and
remaining tasks: `docs/multichain/generation-milestone/acknowledgement-completed/`.
No website or contract deployment occurs in this update. Preserve all newer
production changes before a future signing-page release; never publish the
historical root build.

---

# Sui acknowledgement signing handoff — published November 23, 2026

Locked deployment `6b046d714f59325f88ea55af` was published at **10:47:27
America/Chicago** (`2026-11-23T16:47:27.549Z`). Canonical Slush page:
**https://tree-token.xyz/play/generation-acknowledgement/**.

One approved Sui `send(3)` acknowledgement, dev account 45c4, maximum **0.2 SUI
(0.15 message fee + 0.05 gas)**. NFTree #2720 stays in the wallet. No USDT payment,
new deposit, sales or gameplay activation. The user's signature remains pending;
Codex submitted no live acknowledgement. Source receipt confirmation explicitly
leaves BNB burn unchecked; verify actual destination delivery afterward. BNB
completion remains a separately reviewed later transaction.

Preserved **684 static paths, all 59 existing complete backend/provider records,
five schedules, runtime and protected settings** from Tree Army projectile-origin
release `6b046c3ccb8dfd3eb651353c`. Added two static page files and one fixed GET-only
service: **686 paths, 60 functions, five schedules**. The first preparation stopped
safely when its baseline changed. Never publish the historical root build.

Source `96b6225`, control `6e42d5d`; candidate/publication runs
`45219737786` / `45220208588`. All 388 regression checks, 11 preservation/preview
checks, hosted 52 Move/16 EVM lifecycle tests, and eight browser scenarios against
source/candidate/canonical passed. Exact canonical script bytes and a complete
fresh live review were independently verified. Evidence, artifact digests, setup
and remaining tasks: `docs/multichain/generation-milestone/acknowledgement-handoff/`.

---

# Approved acknowledgement handoff preparation — November 23, 2026

The user approved one Sui `send(3)` acknowledgement, maximum **0.2 SUI total**
(0.15 message fee + 0.05 gas). The canonical
`/play/generation-acknowledgement/` page and fixed GET-only review/receipt service
are prepared and tested; publication is pending. Original NFTree #2720 stays in
dev wallet 45c4. BNB burn delivery is verified separately after source execution.
No live acknowledgement has been submitted by Codex.

Preserve freshly observed locked baseline `6b046c3ccb8dfd3eb651353c`: **684 static
paths, 59 full backend records, five schedules**. Add only two static files and one
read-only service; preserve runtime/protected settings and all newer releases.
Never publish the historical root build. Source tests, setup, evidence and remaining
tasks: `docs/multichain/generation-milestone/acknowledgement-handoff/`.

---

# Sui burn acknowledgement review prepared — November 23, 2026

The next single `send(3)` review passed checked Sui simulation and read-only BNB
receiver simulation. NFTree #2720 remains in Sui dev wallet 45c4 and is untouched.
BNB remains Locked/nonplayable with purchases paused. Current estimated total:
**0.099892457 SUI** (0.094851295 fee + 0.005041162 net gas). Proposed new cap:
**0.2 SUI total** (0.15 message fee + 0.05 gas). Explicit fee approval is pending;
no acknowledgement has been submitted and no website was changed.

Exact packet/fee/effect checks, 42 passing tests, two negative Sui simulations,
setup and remaining tasks: `docs/multichain/generation-milestone/acknowledgement-review/`.
After approval, use a canonical `/play/` signing page and preserve a newly
captured full production baseline. Actual BNB burn and later completion must be
verified separately; no sales or gameplay activation is authorized.

---

# NFT return independently verified — November 23, 2026

The approved BNB return message and actual Sui delivery are complete. Original
NFTree #2720 is back in Sui dev wallet ending **45c4**. The new vault is empty at
phase 2/generation 1, acknowledgement not sent. BNB remains **Locked, purchases
paused, canPlay false**. The generation remains allocated pending burn
acknowledgement and completion. Do not resend or repeat completed actions.

Total source cost: **0.004595594974304116 BNB**, within the 0.006-BNB cap. No
additional USDT was spent. BNB source ends `87e3b0`; Sui delivery digest is
`CYqYhXynf4fvaUNN8TnQxX6J1YMB3T2ab5avAbtnwZzn`. Complete receipts, canonical
reads, reproducible verifier, 37 passing focused tests and remaining milestones:
`docs/multichain/generation-milestone/return-completed/`.

This evidence update does not deploy or change the live website. Later Sui
acknowledgement and BNB completion require fresh transaction/fee reviews. Preserve
the current full production inventory, including unrelated newer releases, before
any future signing-page release. Never publish the historical root build.

---

# Return-message signing handoff — published November 23, 2026

Locked deployment `6b0466dbe649f3c4abd225f9` was published at **10:19:04
America/Chicago** (`2026-11-23T16:19:04.644Z`). Canonical page:
**https://tree-token.xyz/play/bnb-return/**.

One approved new-adapter `send(2)`, MetaMask + Ledger admin 8789, to return the
original NFTree #2720 to Sui dev 45c4. Maximum **0.006 BNB total** (0.0059 message
fee + 0.0001 gas). No USDT. The user signature remains pending; Codex submitted
no live return transaction. Source confirmation is not proof of Sui delivery.
Verify actual release/ownership independently afterward. Acknowledgement,
completion, sales and gameplay remain separate reviewed milestones.

Preserved all **682 existing static paths, 59 complete backend/provider records,
and five schedules**, runtime and protected settings from newer Tree Army release
`6b0465140cb614081b5a0f52`. Exactly two static paths were added; no backend changes.
Total: **684 static paths, 59 functions, five schedules**. The initial publication
attempt safely stopped when its older baseline changed. Never publish the
historical root build or overwrite newer unrelated updates.

Source `8757aaf`, control `674af45`; candidate/publication runs
`45214517145` / `45214868520`. All 365 regression/preservation checks, hosted 52
Move and 16 EVM lifecycle tests, and nine browser scenarios across source,
candidate and canonical site passed. Exact canonical bytes and current custody
were checked independently. Setup, artifact digests, evidence and remaining work:
`docs/multichain/generation-milestone/return-handoff/`.

---

# Approved return-message handoff preparation — November 23, 2026

The user authorized one BNB `send(2)` for the locked redemption request to Sui dev
45c4, **0.006 BNB total maximum** (0.0059 message fee + 0.0001 gas). The new
`/play/bnb-return/` signing handoff is being prepared; no live send has occurred.
The page prevents a repeat first-send, reconciles exact source events/fees and
keeps source confirmation separate from actual Sui NFT release.

This is a static-only addition using the existing read-only custody endpoint
before signing. Fresh locked baseline `6b0465140cb614081b5a0f52` has 59 functions
and five schedules; preserve its complete inventory and newer unrelated updates.
Evidence, setup and remaining tasks:
`docs/multichain/generation-milestone/return-handoff/`.

---

# Redemption return-message review prepared — November 23, 2026

A local mainnet-fork review passed the first new-adapter `send(2)` with exact
locked request, original NFT, dev recipient 45c4, first GUID/nonce and security
settings. The current native fee is **0.004577084124304116 BNB**; including padded
gas, the quoted maximum is **0.004600695624304116 BNB**. Proposed authorization
is one send, **0.006 BNB total** (0.0059 message + 0.0001 gas caps). Explicit
approval for this new native fee remains pending. No live send occurred.

The pass remains Locked/nonplayable and NFTree #2720 remains in Sui custody.
Source-send simulation is not proof of Sui release. Verify actual delivery and
ownership before separately reviewing acknowledgement/completion. No further
USDT payment, gameplay or security change is included. Evidence, exact calldata,
fee allocation, focused tests and remaining tasks:
`docs/multichain/generation-milestone/return-review/`.

This review changes no live website. Recapture and preserve the complete current
production inventory before any later canonical signing handoff.

---

# Private purchase and redemption lock complete — November 23, 2026

All five approved user-signed transactions independently verify. Exactly **25 USDT**
reached unchanged treasury 3720; total gas was **0.00001482515 BNB**, below the
0.0001-BNB ceiling. Allowance is zero. The BNB pass is **Locked, generation 1,
purchases paused, canPlay false**, with redemption fixed to Sui dev 45c4.

NFTree #2720 remains in new-vault custody on Sui, phase 1/generation 1. The return
message has not been sent by Codex. Next is a fresh return-message quote/send
review with its own native fee/gas authorization. No repeat purchase, allowance,
unpause or lock is needed. Website gameplay remains disabled.

Exact hashes, user receipt, independent chain evidence, setup and remaining tasks:
`docs/multichain/generation-milestone/private-purchase-completed/`.
This receipt update changes no production website or contracts. Earlier pending
signature/Ready-state notes below are historical; recapture the current complete
live inventory before any future release, preserving newer unrelated deployments.

---

# Private purchase and lock handoff — published November 23, 2026

Locked deployment `6b04578a357874523bed70a8` was published at **09:13:46
America/Chicago** (`2026-11-23T15:13:46.906Z`). Canonical MetaMask/Ledger page:
**https://tree-token.xyz/play/bnb-purchase/**.

Five approved actions: exactly 25-USDT allowance, private unpause/buy generation 1,
re-pause, redemption lock to Sui dev 45c4. Combined gas ceiling: **0.0001 BNB**.
The private payment goes to unchanged treasury 3720 and is not refunded by
redemption. The NFT-return message and subsequent fees are separate reviews.
User signatures remain pending; Codex submitted no live transactions. The original
remains in Sui custody and live website gameplay remains disabled.

Preserved all **680 existing static paths, 58 complete backend/provider records,
and five schedules** from `6b03da694fbbb07f59b07001`. New inventory: **682 static
paths, 59 functions, five schedules**. Only two signing-page files and one fixed
GET-only custody service were added. Runtime and protected configuration were
preserved. Never publish the historical root build.

Source `aa26cb5`, control `2a41acc`; candidate/publication runs
`45202130222` / `45202579789`. All 336 local checks, hosted 52 Move/16 EVM lifecycle
tests, and nine browser scenarios against source/candidate/canonical passed.
A complete no-balance-override local fork using the actual signing/reconciliation
code cost 0.00001482515 BNB in simulated gas. Fresh live preflight confirms Ready,
paused state, correct nonce and zero allowance. Canonical bytes and custody API
were independently checked. Exact evidence, artifact digests, setup and remaining
tasks: `docs/multichain/generation-milestone/private-purchase-handoff/`.

---

# Private purchase review prepared — November 23, 2026

A local mainnet-fork rehearsal passed the proposed exact 25-USDT approval,
private unpause, generation-1 purchase, re-pause and redemption lock to dev 45c4.
No balances/storage were overridden and no live transaction was submitted.
The five-action proposed cap is **25 USDT + 0.0001 BNB gas**; observed gas limits
at current price sum to 0.00001975075 BNB. Separate explicit payment/lock approval
is still required before a signing handoff. The subsequent return message quote
is 0.004577084124304116 BNB plus gas and is outside that cap.

Live state remains original in Sui custody and BNB Ready/paused/nonplayable.
Purchase would make the contract pass Active until redemption lock; pausing alone
does not revoke it. Website gameplay remains disabled. Evidence, calldata, fee
boundaries and remaining return steps:
`docs/multichain/generation-milestone/private-purchase-review/`.
No website or contract changes were deployed. Preserve the full current live
inventory before any later canonical signing-page release.

---

# First reserve delivered — November 23, 2026

The approved atomic deposit and reserve is complete. Sui digest
`i6nTSPBKFSUf7GXhsnocnFfuuMtkqvQASR91YTZZdfE` independently verifies at
**0.09884395 SUI total** (0.094851295 message fee + 0.003992655 net gas).
Original NFTree #2720 is now in new-vault custody, phase 1, generation 1.

The initial pending BNB message has delivered. Destination transaction
`0x689d2c8683f56af38d9e94ee032872829bef97a2673b77dd2f72c060e0860024`
confirms the exact GUID and ReserveConfirmed(1). The pass is **Ready, generation 1,
purchases paused, canPlay false**. Do not repeat the deposit or reserve send.
No USDT purchase occurred. Private purchase/redemption and gameplay remain later
reviewed milestones; no direct admin withdrawal exists in the published lifecycle.

Evidence, reproducible verification and remaining tasks:
`docs/multichain/generation-milestone/reserve-completed/`.
This receipt update makes no website or additional chain changes. The prior release
below is historical; recapture current full live inventory before any later release.
Earlier pending-signature/empty-custody notes below are superseded by this receipt.

---

# Atomic reserve handoff — published November 23, 2026

Locked deployment `6b03d785177d7651c28d69aa` was published at **00:07:42
America/Chicago** (`2026-11-23T06:07:42.830Z`). Canonical signing page:
**https://tree-token.xyz/play/generation-reserve/**.

The approved single transaction deposits original NFTree #2720 and sends its
reserve announcement atomically. Maximum message fee is 0.25 SUI plus 0.1 SUI
gas; current checked estimate is 0.106791186 SUI total. User Slush signature and
source/destination receipt reconciliation remain pending. No transaction was
submitted by Codex. USDT spending, purchase unpause, redemption, public sales and
gameplay activation remain separate milestones.

Preserved all **677 existing static paths, 57 complete backend/provider records,
and five schedules** from `6b03d4e9938b4d8d124cfdaf`, including its Canopy Defense
update. New inventory: **679 static paths, 58 functions, five schedules**. Only
two new signing files and one GET-only service were added. Runtime and protected
configuration remain preserved. Never publish the historical root build.

Source `d1046d6`, publication control `8063912`, candidate/publication runs
`45121661258` / `45121910926`. All 299 local checks passed; hosted CI passed
52 Move and 16 EVM lifecycle tests. Eight mock-wallet browser scenarios passed
against source, candidate and canonical served assets, without chain submission.
Canonical script bytes and fresh transaction review were independently verified.
Setup, exact evidence, durable artifact digests and remaining tasks:
`docs/multichain/generation-milestone/reserve-handoff/`.

---

# Atomic reserve quote review — November 22, 2026

Read-only preparation now verifies an atomic new-vault deposit plus reserve send.
Observed message fee is 0.102798531 SUI, net gas 0.003004754 SUI, total
0.105803285 SUI. Proposed (not approved) first-step ceiling is 0.35 SUI: 0.25
message fee plus 0.1 gas. Original #2720 remains in the wallet; no live action or
website change occurred. Source effects/payees and local-fork BNB receiver budget
passed. 12 focused checks and 140 Sui regressions passed.

Review, exact simulation evidence, hypothetical later return-fee estimates and
recovery gates: `docs/multichain/generation-milestone/reserve-review/README.md`.
Explicit deposit+reserve approval is required before a signing handoff. USDT
purchase, redemption fees, sales and gameplay remain outside that first-step scope.
Preserve the full current site and recapture its live baseline before any release.

---

# Delivery validation plan — November 22, 2026

Read-only review confirms that the new route cannot send a heartbeat while its
vault is empty. A reserve requires depositing the exact original; a full round
trip requires the deployed private 25-USDT purchase/redemption lifecycle. There
is no direct admin withdrawal. Do not deposit solely to test connectivity.

Checked simulations reject both empty-vault outbound kinds, produce the expected
generation-1 reserve payload only after simulated funding, and confirm the actual
NFT/vault remain unchanged. Inactive BNB outbound quotes reject; 16 BNB lifecycle
tests passed. Plan/evidence: `docs/multichain/generation-milestone/delivery-review/`.

No additional transaction, fee, deposit, purchase or gameplay activation is
approved by this plan. Next prepare the full new-route reserve quote/send effects,
fee recipients, receiver budget and private round-trip recovery review before
requesting further live authorization. This planning milestone changes no live
website or chain state. The published preservation baseline below remains a
historical record; recapture the current full inventory before any future release.

---

# Final binding receipt complete — November 22, 2026

All six approved security-configuration/binding steps are complete. Final Sui
digest `EkZHu7fFx93QkttEekqXuqHrnQnfS6pNbZLUmeCcVf1a` independently verifies
at **0.009266747 SUI** net gas. Combined Sui configuration/binding fees are
**0.024218288 SUI**; four BNB configuration calls cost **0.00002372695 BNB**.
Both are within the approved caps. Do not repeat completed transactions.

The Sui vault is **bound and empty**, generation zero. Original NFTree #2720
remains in the dev wallet; BNB purchases and gameplay remain disabled. Exact
peer/options/channel state, security, retained admin ownership and completed BNB
receipts/settings reverified. Evidence and reproduction:
`docs/multichain/generation-milestone/binding-completed/`.

This receipt/documentation update changes no website or additional chain state.
Next is an end-to-end delivery validation plan, followed by separately reviewed
deposit/sales/gameplay milestones. Earlier pending-signature notes below describe
historical handoffs. The live release baseline below must be freshly recaptured
before any subsequent release. Pre-binding reviews now correctly reject the
bound vault; use the final binding receipt verifier for current-state checks.

---

# Final Sui binding handoff — published November 22, 2026

Locked deployment `6b03cc46411c5bac0b910909` was published at **23:19:01
America/Chicago** (`2026-11-23T05:19:01.448Z`). Canonical Slush signing page:
https://tree-token.xyz/play/generation-binding/.

This release preserves all **675 existing static hashes**, **56 complete backend/
provider records**, **five schedules**, runtime and protected configuration from
freshly captured Root Rage baseline `6b03c711ca6052a6cd8f7399`. It adds two static
paths and one isolated GET-only review/receipt service. Totals: **677 paths,
57 functions, five schedules**. Existing functions were not rebuilt. The historical
root build was not published. Always recapture the current full inventory before
another release.

The page exposes only approved final step 6: binding the empty Sui custody slot
to the verified new BNB adapter, capped at **0.1 SUI**. Fresh checked simulation
estimates **0.009266747 SUI**. The prior Sui configuration and four BNB calls are
complete and must not be repeated. User signing is pending; custody remains
empty/unbound and the BNB pass paused/non-playable. No NFT deposit, sale or
gameplay activation is included.

Validation: 46 focused checks, 128 Sui review regressions, full hosted contract
regressions, eight mock-wallet browser scenarios on source/candidate/canonical
assets, and fresh exact live simulation. Preparation passed 189 checks; publication
passed 194. Canonical source bytes match; original backend records/schedules and
published ID/lock were independently checked. Cloud submitted no mainnet transaction.

Source `6d988b2385f348aed146bca7dd4331fd3b599a54`; control `76224a3`.
Preparation: [45116610999](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45116610999).
Publication: [45116895004](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45116895004).
Control: `production/generation-binding-publish.json`. Setup, evidence and remaining
tasks: `docs/multichain/generation-milestone/binding-handoff/`.

---

# BNB configuration receipts complete — November 22, 2026

Approved steps 2–5 are complete and independently verified. All four BNB calls
match exact reviewed transaction contents, successful canonical receipts and final
security settings. Combined fees: **0.00002372695 BNB**, below the **0.0001-BNB**
ceiling. Do not repeat them. Evidence and reproduction:
`docs/multichain/generation-milestone/bnb-configuration-completed/`.

The final Sui binding remains approved (0.1 SUI maximum). Fresh checked simulation
estimates 0.009266747 SUI and verifies an empty generation-zero bound post-state;
it has not been submitted. Its canonical signing handoff remains to be prepared.
Current custody is empty/unbound, and purchases/gameplay are disabled. This
receipt update changes no live website or chain state. Recapture the full current
live inventory before publishing the final handoff.

---

# BNB configuration handoff — published November 22, 2026

Locked deployment `6b03c667c92f828214793fb9` was published at **22:53:35
America/Chicago** (`2026-11-23T04:53:35.913Z`). Canonical signing page:
https://tree-token.xyz/play/bnb-configuration/.

This static-only release adds two paths to freshly captured Root Rage baseline
`6b03c2e83a5903c9f492dbf6`. All **673 prior static hashes**, **56 complete backend/
provider records**, **five schedules**, runtime and protected configuration are
preserved. Totals: **675 paths, 56 functions, five schedules**. No backend was
uploaded or rebuilt; the historical root build was not published. Recapture the
full current inventory before every subsequent release.

The page exposes approved steps 2–5 of the six-step configuration sequence:
four BNB calls with **0.0001 BNB combined maximum fees**, using MetaMask with
Ledger admin ending 8789. It verifies the completed Sui configuration receipt,
exact BNB state, nonce and remaining aggregate fee budget before each signature.
User signatures are pending. Final Sui binding remains approved (0.1 SUI maximum)
after all four receipts are independently verified. Custody remains empty/unbound;
purchases and gameplay remain disabled. Deposits, sales and gameplay activation
are excluded.

Validation: 42 focused checks; 207 checks in each release job; full hosted contract
regressions; eight mock-wallet browser scenarios on source, candidate and canonical
assets; a complete four-call local fork with unauthorized-caller rejection. Fork
fees totaled 0.00002372695 BNB. Canonical JavaScript matches source and the live
Sui receipt/current state verified. Cloud submitted no mainnet transaction.

Source `a859f396611b5aa8678e5eafa1050c2b6fe99f32`; control `3ab6f8f`.
Preparation: [45114093569](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45114093569).
Publication: [45114413903](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45114413903).
Control: `production/bnb-configuration-publish.json`. Setup, validation and remaining
tasks: `docs/multichain/generation-milestone/bnb-configuration-handoff/`.

---

# Sui configuration receipt complete — November 22, 2026

Step 1 of the approved six-step configuration/binding sequence is complete.
Independent verification confirms digest
`6sbCjzYbNLWYBY8QuZjLyKeGnGZjtLUWktmrZZb1fRU8`, exact explicit security
settings and receiver metadata. Net gas was **0.014951541 SUI**, below the
**0.1-SUI** step ceiling. Do not repeat this transaction.

Evidence: `docs/multichain/generation-milestone/configuration-completed/README.md`.
This documentation/receipt update changes no website or additional chain state.
The four BNB calls (0.0001 BNB combined) and final Sui binding (0.1 SUI maximum)
remain approved, subject to fresh state/fees and prior receipt verification.
Custody remains empty/unbound; purchases and gameplay stay disabled. Earlier
pending-signature notes below describe the historical handoff. Recapture the
current full live inventory before any new site release.

---

# Sui configuration handoff — published November 22, 2026

Locked deployment `6b03c120638a62e773a0de91` was published at **22:31:35
America/Chicago** (`2026-11-23T04:31:35.930Z`). Canonical signing page:
https://tree-token.xyz/play/generation-configuration/.

This adds exactly two new static paths and one isolated GET-only review/receipt
service to baseline `6b03bf7710cd526cae89e2ef` (Root Rage complete free Greenbelt).
All **671 prior static hashes**, **55 complete backend/provider records**, **five
schedules**, runtime and protected configuration are preserved. Totals are
**673 paths, 56 functions, five schedules**. Existing backends were not rebuilt;
the historical root build was not published. Capture a fresh full live inventory
before any subsequent release.

The user approved all six configuration/binding transactions: 0.2 SUI total for
two Sui steps (0.1 each), and 0.0001 BNB total for four BNB steps. This page exposes
only **step 1**, Sui security configuration and receiver metadata, with **0.1 SUI**
maximum gas. Fresh simulation estimates **0.014951541 SUI**. No transaction was
submitted by Cloud. After its receipt, the four BNB calls and final Sui binding
remain approved but require fresh state/fee checks and prior receipt verification.
Custody remains empty/unbound; purchases and gameplay are disabled. Deposits,
sales and gameplay activation are excluded.

Validation: 158 local checks, 178 checks in each release job, eight mock-wallet
browser scenarios on source/candidate/canonical assets, and full hosted contract
regressions passed. Canonical JavaScript matches source. Actual signing remains
pending. The working Slush helper and server-based review clock are preserved.

Source `6ba8e211ec0ce70a82c903034b8a4cf17a5ff7ce`; control `8389a7a`.
Preparation: [45112070048](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45112070048).
Publication: [45112287530](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45112287530).
Contract regressions: [45112074417](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45112074417).
Control: `production/generation-configuration-publish.json`. Approval, setup,
remaining tasks and evidence: `docs/multichain/generation-milestone/configuration-handoff/`.

---

# Sui registration receipt complete — November 22, 2026

The user completed the single approved registration in desktop Slush. Independent
verification confirms digest `DF8dMqSXXtYBoemHsPYk2QJDkuUY2m8zTRDdcu6Y9DFt`
and actual messaging channel
`0x63ee0fb967cf71aecd39d095a02aae6607d18b087c9537f4d7c4d0c8cf199023`.
Net gas was **0.004668124 SUI**, below the **0.02-SUI** cap. Do not repeat it.
Custody remains empty and unbound; the BNB pass remains paused/non-playable.

Evidence and reproducible verification:
`docs/multichain/generation-milestone/registration-completed/README.md`.
This receipt/documentation update changes no website or chain configuration.
The website release baseline is recorded below; always recapture the current
live inventory before another release. Peer/security configuration, NFT deposits,
sales and gameplay activation remain subsequent reviewed milestones. Earlier
pending-registration notes describe the historical handoff.

---

# Sui registration handoff — published November 22, 2026

Locked deployment `6b03b87be261d7f909354675` was published at **21:54:50
America/Chicago** (`2026-11-23T03:54:50.706Z`). The approved desktop Slush page is
https://tree-token.xyz/play/generation-registration/.

The release adds two new static paths and one isolated GET-only simulation/receipt
function to freshly captured baseline `6b03b6a483cce56f74fa4bfc`. It preserves all
**669 existing static hashes**, **54 complete backend/provider records**, **five
schedules**, runtime and protected configuration, including the newer Canopy
mobile story review. Totals are **671 paths, 55 functions, five schedules**.
No existing backend was rebuilt; the historical root build was not published.
Always capture the current full inventory before another release.

The user approved one LayerZero registration transaction for the new Sui package,
with a **0.02-SUI** maximum. Fresh canonical simulation estimates **0.004668124
SUI**. Cloud has not submitted it; desktop Slush signing and receipt verification
remain pending. The empty custody slot remains unbound, and the completed BNB
pass remains paused/non-playable. No peer/security configuration, NFT deposit,
sale or gameplay activation is included.

Validation: 133 local automated checks, 153 checks in each release CI job, and
eight mock-wallet browser scenarios on source, candidate and canonical assets.
Canonical JavaScript matches source. Actual Slush acceptance remains separate.
The connection getter-lag and server-clock review protections are retained.

Source `befedcec41c1e1de7691d0eda42152a7ff29ab83`; control `b3c510e`.
Preparation: [45108444152](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45108444152).
Publication: [45108631810](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45108631810).
Control: `production/generation-registration-publish.json`. Setup, approval,
validation and remaining tasks: `docs/multichain/generation-milestone/registration-handoff/`.

---

# BNB deployment receipts complete — November 22, 2026

The user completed adapter deployment, pass deployment and binding through
MetaMask/Ledger. Independent verification confirms the reviewed runtime, immutable
settings, reciprocal binding and admin/delegate. Total gas fees were
**0.0001740542 BNB** against the **0.001 BNB** ceiling. Purchases remain paused,
state Unconfirmed, generation zero and gameplay disabled. Sui custody is still
empty and unbound. Do not repeat deployment or binding.

Evidence: `docs/multichain/generation-milestone/bnb-deployed/README.md`.
This receipt/documentation update does not change the site or deploy any assets.
The website preservation baseline is recorded in the publication section below;
re-capture the live inventory before any future release. Cross-chain security
configuration, Sui peer binding, deposits, sales and gameplay remain subsequent
reviewed milestones. Earlier pending-signature/RPC-retry notes are historical.

---

# BNB handoff RPC repair — published November 22, 2026

Locked deployment `6b03af26a54fc9961a7944cc` was published at **21:14:43
America/Chicago** on November 22 (`2026-11-23T03:14:43.997Z`). The canonical page
remains https://tree-token.xyz/play/bnb-generation/.

After the user's successful adapter deployment, a wallet RPC error blocked the
next review. The page now uses a chain-checked, read-only public BNB fallback when
wallet reads fail. Account access, network selection and all signing/submission
remain in MetaMask/Ledger. Transaction bytes, fee limits and saved progress are
unchanged. The specific failed read is now identified if both transports fail.

This replaces only `/play/bnb-generation/app.js` from fresh baseline
`6b03a2c688e99f705a3b9f3e`, preserving the newer Canopy mobile review and **668
other static hashes**, **54 complete backend/provider records**, **five schedules**,
runtime and protected configuration. Totals remain **669 paths, 54 functions,
five schedules**. No backend or historical root build was published.

Validation: 39 focused tests, 171 CI release checks and six browser scenarios on
source, candidate and canonical assets passed. A browser with simulated wallet
read failure and actual live chain data resumed the user's adapter receipt at
step 2 without submitting a transaction. Canonical JavaScript matches source;
backup RPC CORS preflight passed. The user's actual wallet retry remains pending.

Source `62dfcbb38d1845b4e763587fbcd10f53200767d2`; control `6a17ab1`.
Preparation run: [45104505657](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45104505657).
Publication run: [45104692560](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45104692560).
Control: `production/bnb-rpc-publish.json`. Evidence and setup:
`docs/multichain/generation-milestone/bnb-rpc-repair/`.
The adapter is already deployed; pass deployment and binding remain pending.
No NFT deposit, sale, peer configuration or gameplay activation is included.
Capture a fresh complete live baseline before any future release.

---

# BNB generation signing handoff — published November 22, 2026

Locked deployment `6b03a1ca204de42e6892dd3a` was published at **20:17:27
America/Chicago** on November 22 (`2026-11-23T02:17:27.188Z`). The approved
MetaMask/Ledger page is https://tree-token.xyz/play/bnb-generation/.

This release adds exactly two static paths to fresh live baseline
`6b0391dcbf530645497f3393`. It preserves all **667 existing static hashes**,
all **54 complete backend/provider records**, **five schedules**, runtime and
protected configuration. Totals are **669 static paths, 54 functions, five
schedules**. No backend was rebuilt. The current Sui receipt endpoint is reused.
The historical root build was not published and must never replace the live site.

The user approved three BNB mainnet transactions: new adapter deployment, new
pass deployment and one-time binding, with total fees capped at **0.001 BNB**.
MetaMask/Ledger admin ends in **8789**; treasury remains unchanged. Cloud has
submitted no BNB transaction. The adapter deployment is now independently verified (receipt in
`docs/multichain/generation-milestone/bnb-deployed/adapter-receipt.json`);
pass deployment and binding remain pending. Sui custody remains empty and unbound; no deposit, sale,
message-path configuration or gameplay activation is included.

Validation: 194 local contract/handoff/regression tests plus the preview-build
preservation test passed; CI release checks passed 159 tests. Five browser
scenarios passed against source, served candidate and canonical assets, with
mocked wallet responses and zero real transactions. Actual browser-core fork
execution completed all three steps with paused, Unconfirmed, generation-zero
state. Canonical JavaScript matches source byte-for-byte; a fresh canonical Sui
receipt check confirmed the empty slot. The user has completed the first MetaMask/Ledger transaction; the remaining
two transactions are pending.

Source: `dbcc0faa8c4209f420a7c7c82f72b717041044a5`. Publication control:
`efdc436`. Preparation run: [45099075862](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45099075862).
Publication run: [45099281724](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45099281724).
Control file: `production/bnb-generation-publish.json`. Setup, fork evidence,
browser results, actual release verification and remaining tasks:
`docs/multichain/generation-milestone/bnb-handoff/`.
Capture the current live inventory anew before any subsequent release.

---

# Tree Arcade single launch countdown — published November 22, 2026

Deployment `6b03810de27178ba36227c42` was published at **17:58:49.627 America/Chicago**
on November 22 (`2026-11-22T23:58:49.627Z`) and verified ready and locked by
[publication run 45086007525](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45086007525).
Final canonical verification passed at `2026-11-22T23:58:53.931Z`.

The [Daily page](https://tree-token.xyz/play/#daily) now shows one Up Next launch
countdown, labeled **December launches in**, with **Tree Hero’s Advent Grove and
Christmas Guardians badges** described together. Daily, Monthly Progress and
Badge Collection each retain one accessible timer. The exact UTC launch date,
badge eligibility qualification and unannounced January collection wording are
preserved. Root directly checked canonical Daily after publication and observed
the single timer and the intended description; the live tab was retained for review.

Fresh baseline: `6b03741d72033c45517f32e3`, including the newer Slush connection
repair. The release replaced only `/scripts/arcade-next-month-unlocks.js` and
`/styles/arcade-organization.css`, added no paths, and verified **667 static
paths**, **665 unchanged unrelated hashes**, **54 complete backend/provider
records**, **five schedules**, runtime and protected configuration. No backend
package was rebuilt.

Validation: **20 focused tests** and **6/6 exact candidate browser scenarios**
at **320, 390 and 1280 pixels**, covering one timer, three tab placements,
accessible labels, ticking, UTC month rollover and responsive layout. Every
named check passed with zero unresolved browser errors, asset failures or
unexpected writes. Existing image-request cancellations were resolved only
after independent HTTP, image MIME and browser decoding checks; retained logo
nodes and seasonal replacement artwork were also decoded in the actual DOM.
Three earlier failed previews were never published and are listed in the index.

Source `34b342f3f0b2c3c61d5984d05ea3a5d6bde1f979` and merged main
`5f9b58a2fd39286b00897fea8b176a62d3a34699` share tree
`1351b345ece0299c4e7f05364c7aaeb8bf7aa986`, incorporating PRs #289–#292.
Publication control: `fe5cfadbbbed13a2c8799ac4ada424d0aca3031f`.
Preparation run: [45085802059](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45085802059).

Complete records: `docs/arcade-countdown-release-20261122.json`,
`docs/arcade-countdown-browser-20261122.json`, and
`docs/arcade-countdown-deployment-20261122.json`. Verified original archives
are retained at `docs/arcade-countdown-records-20261122/{prepare,publish}.zip`.
The index records their SHA256 values, canonical UI observation and current
Mysten guidance consulted. Capture the complete current site before any later
release; this completed publisher is pinned to its reviewed prior baseline.

---

# Tree Arcade autumn grove and Advent preview — published November 22, 2026

Deployment `6b037118d43fee18f79fb7a4` was published at
16:53:36.766 America/Chicago on November 22 (22:53:36.766 UTC) and verified ready and locked in
[publication run 45080110220](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45080110220).
The separate GET-only [canonical audit 45080216008](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/45080216008)
passed at `2026-11-22T22:54:37.602Z`.

The live [Daily grove](https://tree-token.xyz/play/#daily) now gives November's
trees autumn leaves and the shared Tree Hero chest emblem. December adds a
31-date Advent Grove and four approved illustrations. The
[interactive Advent preview](https://tree-token.xyz/play/advent-preview/) lets
visitors try reveal, recovery and reset with sample progress. Saved attendance,
wallet switching, UTC deadlines and confirmed recovery retain the existing
attendance and wallet logic. November's verified-recovery rain remains visible.

Fresh baseline: `6b036cc41e40ebe1a1df7990`. Publication and audit verified
**667 static paths**, **657 unchanged existing hashes**, all **54 complete
backend/provider records**, **five schedules**, runtime settings and
API-visible protected configuration. Exactly three existing presentation files
changed and seven seasonal assets were added. No backend package was rebuilt.

Validation: **130 code tests** and **24/24 candidate browser scenarios** at
**320, 390 and 1280 pixels**, with every named check passing and zero browser,
asset or unexpected-write errors. Candidate screenshots and direct interaction
confirmed the corrected artwork crops. A separate canonical preview reveal
showed the Christmas artwork, rendered thumbnails, sample progress 3/31 and
streak 1 day; canonical Daily showed the signed-out grove and December
countdown. No real login, payment or chain transaction was performed. The
candidate browser suite uses synthetic wallets and attendance data.

Source `46a28dad0dfb777ebc8f533bd45616164a9feb68` and merged main
`e853dee8b654e32199ffbc52c3be06cba4ade456` share tree
`33c208a94eddd9a7762dd2a3e8e7698a09bf77cc`, incorporating PRs #286 and #287.
Publication control: `42c6ddad3d65105dd779190f3c424c7729851689`.
Audit control: `f9c3244cbcf3f84c83886f3cc6e20ccb8c13eb4d`.

Complete reports and provenance:
`docs/arcade-seasonal-release-20261122.json`,
`docs/arcade-seasonal-browser-20261122.json`,
`docs/arcade-seasonal-canonical-20261122.json`, and
`docs/arcade-seasonal-deployment-20261122.json`.
Original bounded archives are retained at
`docs/arcade-seasonal-records-20261122/{prepare,publish,audit}.zip`; the index
records their verified SHA256 values and the excluded earlier attempts.

Capture the complete current site before any later release and preserve its
current inventory and configuration. This completed publisher pins its prior
baseline and must not be reused blindly.
# Desktop Slush slot connection repair — published

Current locked production is `6b03741d72033c45517f32e3`, published November 22,
2026 at 17:02:51 America/Chicago (`2026-11-22T23:02:51.415Z`). Source `eb832e9`,
control `123db0b`, workflow `45080969461`.

Only `/play/generation-slot/index.html` and `app.js` changed. Fresh baseline
`6b037118d43fee18f79fb7a4` includes the newer seasonal-grove release. Preserve
all its other content: **667 static paths total, 665 unchanged hashes, all 54
complete backend/provider records, five schedules**, captured runtime and
API-visible protected configuration verified unchanged. No backend rebuild/upload.

The page uses Slush's returned accounts when its getter is delayed, reuses an
already-authorized account, follows account-change events, and displays shared
addresses on a mismatch. It shows connection progress, a bounded timeout and
script-loading errors. The initial status identifies `connection update 2`.
Transaction, gas budget, signature checks, receipt lock and backend are unchanged.
No chain transaction was submitted during this repair.

Validation: 133 local/CI tooling tests, preview-preservation test, contract CI,
five source/candidate/live mock-wallet connection scenarios, exact served-file
hashes, and independent complete backend-record comparison. The user's actual
Slush account sharing still needs confirmation on their desktop. Evidence is in
`docs/multichain/generation-milestone/slot-review/connection-live.json` and
`connection-repair.md`. GitHub artifact `14776944137` has SHA256
`ec35189de1a2ad8d0c80deb3aea44fb623677961685a4f555c7a51d1d1197548`.
Capture current production afresh before any later release.

---

# Canonical empty custody slot handoff — published

Current locked production is `6b036cc41e40ebe1a1df7990`, published November 22,
2026 at 16:31:58 America/Chicago (`2026-11-22T22:31:58.136Z`). Workflow
`45078167893`, source `0d57f9907eddba3e27a26179f6e4b88fbbb71d37`, control `8f7ffd6`.

The approved desktop Slush handoff is live at
https://tree-token.xyz/play/generation-slot/ . It prepares only the single empty
slot in the already-published Sui generation registry, with maximum 0.02 SUI gas.
The user still must sign; no slot creation, NFT deposit, BNB deployment, sales or
gameplay activation was performed by this website release.

Fresh baseline `6b0341e7545ba49e00a0e496`: preserved all **658 existing static
hashes, 53 complete backend/provider records, five schedules**, runtime and
API-visible protected configuration. Added only two slot-page files and the
isolated GET-only `generation-slot` function. Totals: **660 static paths and
54 functions**. The historical root/preview build was never published. The
release waited for all Git builds before switching and locking the new candidate.

Validation: 120 tooling/release tests; source/candidate/live mock-wallet browser
clock-skew, stale-review and reload checks; fresh exact-byte mainnet simulation;
matching served bundle; independent backend-record comparison with no changes.
Estimated slot gas: 0.003892851 SUI. Source contract CI also passed. These checks
do not substitute for real installed Slush acceptance or a completed signature.

Evidence: `docs/multichain/generation-milestone/slot-review/live-verification.json`
and `handoff.md`. Publication artifact `14775903521`, SHA256
`86041f31bb0f011dcdb600e0589da63a22bee69c69b9ed07d496b1f559b7a598`.
Capture production afresh before any future release; completed release scripts
are pinned to earlier baselines and must not be reused blindly.

---

# Empty Sui package publication — verified

The user completed the approved desktop Slush publication. Receipt and independent
mainnet verification are recorded in
`docs/multichain/generation-milestone/published/README.md`. Gas was 0.0697236 SUI;
the new registry has no slot and all three capabilities remain in the dev wallet.
No NFT deposit, BNB deployment or gameplay activation was performed.
This receipt update makes no website release; the current locked production
baseline remains `6b0341e7545ba49e00a0e496` (658 static paths, 53 functions,
five schedules), described below. Earlier pending-signature statements are
historical release-time observations, superseded by this verified receipt.

---

# Canonical publication review clock repair — published

Current locked production is `6b0341e7545ba49e00a0e496`, published at
`2026-11-22T19:28:47.582Z` by workflow `45060902548`. Source
`e8c4294ab54358fc32aa4569d2a440f2dd323b68`, control `44c2f28`, PR #280.

Only `/play/generation-publication/app.js` changed. Fresh baseline
`6b032a964276045ddedb18ca`: all **657 unrelated static hashes, 53 complete
backend records, five schedules**, runtime and API-visible protected
configuration were preserved. Totals remain **658 static paths, 53 functions**.
No backend upload or rebuild occurred. The release waited for all real Netlify
builds before publishing and locking the verified new candidate.

The review timer now uses the same-origin server response time plus monotonic
elapsed time instead of the desktop wall clock. It still enforces the two-minute
review limit before/after signing and after signature verification. This fixes
fresh reviews being rejected when desktop time differs from server time.

All 76 tooling/release tests passed. Three mock-wallet browser cases passed on
source, the served candidate and the live canonical page: desktop a day behind,
a day ahead, and a genuinely stale review. The served bundle SHA256 matches
committed bytes. No real signature, Sui publication, NFT deposit or payment was
performed. Real Slush acceptance remains the user's next action.

Evidence: `docs/multichain/generation-milestone/review-clock-live.json` and
`review-clock-repair.md`. Publication artifact `14769636004`, SHA256
`36a53a5cc3ddb4e82af9998e5e703020ecdbde4d0a46b7c371ff9ba6f4a852fc`.
Capture current production afresh before future releases; completed publishers
are pinned to their old baselines and must not be reused blindly.

---

# Canonical generation signing page — published

Current locked production is `6b032a964276045ddedb18ca`, published at
`2026-11-22T17:49:33.817Z` by workflow `45051525680`. Source
`2e2c440caba28ffd2fe0a5c5483c5a3e68e8957b` and publication control
`51c3b5232f6f01034018d33e6659547440b7d7b4` are on PR #280's isolated branch.

The new https://tree-token.xyz/play/generation-publication/ page supports the
user-approved empty Sui package publication through desktop Slush. It requires
the exact canonical origin/path and approved dev wallet, fresh exact-byte
simulation, a verified wallet signature, and a maximum 0.1 SUI gas budget.
External preview signing remains disabled. The user clarified that `www` is not
required; its existing redirect to the apex domain is preserved.

Fresh baseline: `6b0282d222b49cfa17fa3731` (attendance forest). The release adds
exactly two static paths and one isolated read-only simulation/receipt function:
**658 static paths, 53 functions, five schedules**. All **656 existing hashes**
and **52 complete existing backend/provider records**, schedules, runtime
settings and API-visible protected configuration were preserved. Only the new
function was packaged/uploaded; no existing backend was rebuilt. All real Git
builds finished before switching and locking the exact new candidate.

The canonical page returns HTTP 200 without redirect. Its served JavaScript
SHA256 matches committed bytes, and its fresh hosted full-byte Sui simulation
passes independently at estimated 69,723,600 MIST. All 73 tooling/release tests
and canonical-origin mock-wallet rejection/reload checks passed. Real Slush
signing and actual blockchain publication remain pending; no NFT was deposited,
no BNB contract deployed, no sale enabled and no gameplay activated.

Evidence: `docs/multichain/generation-milestone/canonical-live-verification.json`
and `canonical-candidate-review.json` in the same directory. Publication artifact
`14765961630`, SHA256
`c9f7f2e88d89396f4a0fd5d691ee91d5236ab746053c729cc99800e73ed7ecd7`, contains
the complete capture, plan, candidate/provider record and publication report.
Protected secret verification covers API-visible metadata/value IDs, not masked
secret bytes. The completed publisher is pinned to its prior baseline; do not
reuse it blindly. Capture the entire current inventory before any later release.
Never publish the historical root build or preview directory as production.

---

# Tree Arcade attendance forest — published November 21, 2026

Current locked production is `6b0282d222b49cfa17fa3731`, published at
23:56:03.580 America/Chicago on November 21 (November 22, 05:56:03.580 UTC).
The complete publication verification passed at `2026-11-22T05:56:07.980Z` in
[workflow 44991408033](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44991408033),
job `137113138472`. Source `ac4696ea26e72fca6a3a997f1b0370acc37184d6` was merged
through PR #283 as `2d4e356d56dcaf6667f94f3c256646f8033d2310`; publication control
commit: `081bb5269e243270ad1fb177fbef9fe5ed1cf63b`.

The live https://tree-token.xyz/play/#daily page now shows this month's saved
check-in count, current streak, next check-in countdown and exact UTC streak
deadline. One tree represents each saved attendance date. A confirmed lapse
shows an ember patch while keeping prior trees, and a matching server-verified
recovery receipt brings rain. Rain waits until Daily is visible. The existing
20,000 TREE recovery price plus SUI gas and attendance-only reward rules remain
in effect. Sign-out, wallet switching, stale progress and reduced motion are
covered by the new presentation. Older pending status reads cannot undo a
confirmed recovery.

Fresh baseline: `6b027652b3eb61d8107261d0`. The release replaced three existing
frontend assets and added `/scripts/arcade-attendance-forest.js`. The publication
workflow verified **656 static paths**, **652 preserved unrelated hashes**,
all **52 complete backend/provider records**, **five schedules**, captured
runtime settings and API-visible protected configuration. The separate canonical
audit records its directly observed coverage and any limits.

Validation: **111 focused code tests** and **18 browser scenarios** at **320,
390 and 1280 pixels**, with every named check passing and no browser exceptions,
missing assets or unexpected writes. The exact final candidate's phone
growing/rain, desktop growing and month-rollover screenshots were reviewed.
The browser tests use synthetic wallets, API data and a mocked payment
boundary. They do not establish installed-wallet or physical-device acceptance
and performed no real wallet signature, payment or chain transaction.

Complete publication report: `docs/arcade-attendance-forest-release-20261121.json`.
Candidate browser report: `docs/arcade-attendance-forest-browser-20261121.json`.
Independent canonical audit: `docs/arcade-attendance-forest-canonical-20261121.json`.
Implementation and behavior: `docs/arcade-attendance-forest.md`.

Prepare artifact `14741813001`, SHA256:
`eadc01faff83eeb68da8c42f9a68e52747eb09eab204844a0a53a14e3312c9b9`.
Publication artifact `14741594720`, SHA256:
`5bdfcf102c352856872b64b5db938e666000ed1301700f3934bb4e84b3cd9e20`.

Capture the full current site before any later release. This completed publisher
pins its prior baseline and must not be reused blindly. Preserve the current
inventory and configuration, and wait for all Git builds before publication.

---

# Tree Arcade wallet switching — published November 21, 2026

Current locked production is `6b027652b3eb61d8107261d0`, published at
23:02:23.776 America/Chicago on November 21 (November 22, 05:02:23.776 UTC).
The publication report passed at `2026-11-22T05:02:28.550Z` in
[workflow 44987535226](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44987535226),
job `137101391951`. Source `5c85fad4a8248a8098783916c78e3a5b033640a3` was merged
through PR #281 as `9a6403a159e0fdf74b12a479e5dea4661d177721`; publication control
commit: `abd9e0f3a35522bc79627b029d51ceb963608f69`.

The live https://tree-token.xyz/play/ Daily panel now keeps **Switch wallet**
available while signed in. **Sign out** clears the login and selected wallet;
reconnection offers an explicit account choice when a provider shares multiple
accounts. Pending responses cannot restore the previous identity, and monthly
progress follows the active wallet. Saved recovery checkouts and payment digests
remain associated with the wallet that created them.

Fresh baseline: `6b0274526be03dc8db2280df`, including the intervening Root Rage
update. Only four existing frontend assets changed. The publication workflow
verified **655 static paths**, **651 unchanged unrelated hashes**, all **52
complete backend/provider records**, **five schedules**, runtime settings and
protected configuration. The independent post-publication check confirmed the
ready, locked deployment, all 52 provider records, schedules, runtime settings,
and HTTP 200 responses with exact planned hashes for the four canonical assets.

The final served candidate passed browser checks at **320, 390 and 1280 pixels**
in [workflow 44987253606](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44987253606).
Signed-in and account-picker screenshots were visually reviewed. The tests used
synthetic wallet accounts and intercepted every API request. No real wallet
signature, payment or chain transaction was performed; acceptance in an
installed user wallet or on a physical device is not established by this test.

Complete publication report: `docs/arcade-wallet-switch-release-20261121.json`.
Candidate browser report: `docs/arcade-wallet-switch-browser-20261121.json`.
Independent canonical audit: `docs/arcade-wallet-switch-canonical-20261121.json`.
Implementation and release provenance: `docs/arcade-wallet-switch.md`.

Prepare artifact `14740192235`, SHA256:
`aed17e38e8dda67943835bbc2eb55eac92540592fd4aa80ad38e2abc0466dae5`.
Publication artifact `14740522896`, SHA256:
`3013b1fa6367f89dee8926754315f7defcd1bd7238512cadefe3e77721321adf`.

Capture the full current site before any later release. This completed publisher
pins its prior baseline and must not be reused blindly. Preserve the current
inventory and configuration, and wait for all Git builds before publication.

---

# BNB original-NFT backing check — published November 21, 2026

Current locked production is `6b01bbf2b66675f3aebc4a74`, published at
09:43:38 America/Chicago (15:43:38.172 UTC) by
[workflow 44920394429](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44920394429).
Published source: `e5e3b1255846eb33b408f2fece7750befba69ff7`, through PR #278.

The existing https://tree-token.xyz/play/multichaintest/game/bnb/ page now offers
**Check trial backing** for original NFTree #2720 after BNB sign-in. The isolated
handler reads current Sui custody and a finalized BNB pass state, then rechecks
the authenticated session. The actual canonical result is **retired/released**.
Every diagnostic result denies gameplay, including simulated Active/held cases;
a new production custody/generation/pass route is still required.

Fresh baseline: `6b01240f1a94cf48c5b89830`. Only the two existing BNB page files
and isolated BNB function were replaced. **651 static paths, 51 functions and
five schedules** remain. All **649 unrelated hashes, 50 other complete provider
records**, schedules, runtime fields, protected environment and snippets were
preserved. Independent post-publication API checks confirm the new ready,
locked deployment and exact complete backend records. Database definitions and
privileges remain unchanged for the 31 existing Arcade and five BNB procedures.

All **174 focused tests**, **24 source browser cases** and **12 candidate browser
cases** passed at 320, 390 and 1440 pixels. The real-chain preflight passed.
Canonical acceptance verified a fresh unfunded identity's login, the structured
backing report, gameplay denial, logout and rejection of its stale cookie.
No user wallet or chain transaction was used. The canonical signed-out page and
the 320-pixel candidate screenshot were visually inspected. Simulated browser
checks and Peter's earlier screenshots are recorded separately.

Complete inventory: `docs/multichain/bnb-backing-page-release.json`.
Independent release audit: `docs/multichain/bnb-backing-publication-verification-20261121.json`.
Canonical evidence: `docs/multichain/bnb-backing-canonical-live-20261121.json`.
Implementation and remaining boundary: `docs/multichain/bnb-backing-check.md`.
Publication artifact 14713910332 SHA256:
`ce6eb4b9cbf71d4c3e744c2d6c62d2d2c96a100d529d0a4ae0209586a5bb6745`.

Capture the full current site before any future release. The completed publisher
pins its prior baseline and must not be reused blindly. Preserve all current
games, packages and configuration; never replace production with the historical
root snapshot. All real Git builds must finish before the final lock switch.

---

# Isolated BNB sign-in test — published November 20, 2026

Current locked production is `6b01240f1a94cf48c5b89830`, published at
22:55:20 America/Chicago (November 21, 04:55:20.522 UTC) by
[workflow 44868193543](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44868193543).
Published source: `75495d9577c56e6e44b4c8ef4a71420f9ee26a79`, through PR #276.

The new page is https://tree-token.xyz/play/multichaintest/game/bnb/ and its
isolated handler is `/api/arcade-bnb-test`. It verifies a BNB wallet login
message and manages a private test-only session. Gameplay, payment and active
backed-pass entitlement remain disabled. Retired original pass #1 cannot play.

The fresh baseline was the just-published Tree Army deployment
`6b01217f8e1995306b794031`. All **649 existing static path hashes, 50 complete
backend records, five schedules**, runtime settings and protected configuration
evidence remain identical. Only two page files and one isolated handler were
added, for **651 paths and 51 functions**. The Tree Army courtyard update is
preserved. No environment variables or existing backend packages were changed.

All **58 focused tests** and **12 candidate browser scenarios** at 320, 390 and
1440 pixels passed. Canonical live verification accepted a real login signature
from a disposable unfunded identity, persisted its session, rejected nonce
replay and gameplay, then revoked the session and rejected its stale cookie.
No chain transaction or user-wallet action occurred. The database audit found
one consumed challenge, one revoked session and zero active sessions; all 31
preexisting public Arcade procedure definitions and privileges remain unchanged.

The canonical desktop page and signed-out status were visually verified;
the 320-pixel candidate screenshot was also inspected. Peter's installed Brave
wallet acceptance is the remaining manual check.

Complete release: `docs/multichain/bnb-test-auth-page-release.json`.
Independent audits and acceptance evidence:
`docs/multichain/bnb-test-auth-publication-verification-20261120.json`.
Artifact 14691744903 SHA256:
`dcdbdd2f1333c1bdbae3e49e288b9af0d89b3b4387d027a5f0ba6a21a1b7bb71`.

Capture and review the actual current site before any subsequent release.
This completed one-time publisher must not be reused blindly, and the historical
root snapshot must not replace the preserved live inventory.

---

# Tree Army courtyard movement — published November 20, 2026

Current locked production is `6b01217f8e1995306b794031`, published and verified
by workflow [44867337174](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44867337174)
on November 20 at approximately 22:45 America/Chicago (November 21 04:45 UTC).
Published source: `bcb8df4d0cecc94eb33fa918554a58e6a380a7f6`.
Implementation PR #269 and bounded deployment-error diagnostics PR #272.

Prototype 0.7 enables free movement within the courtyard floor: mobile joystick
or battlefield dragging, WASD/all four arrow keys, and normalized diagonals.
Combat now uses both coordinates for pursuit, range and swept projectile hits;
actors draw in depth order. Secondary-touch summoning/abilities work while the
joystick stays held. Existing illustrated assets and cabinet media are retained.

Fresh baseline: `6b00892b6acd6fc92a18fd20`. Only the playtest HTML changed:
**649 static paths**, **648 unrelated static paths preserved**, all **50 complete
backend records and five schedules** preserved, with runtime configuration,
protected environment and site snippets unchanged. No dependency/backend change.

Candidate and canonical game/cabinet checks passed at 1440×1000, 390×844,
320×568 and 844×390. They cover directional touch, diagonal joystick movement,
second-finger summoning while held, release cleanup, layout, gameplay controls
and asset failure. The canonical small-phone screenshot was inspected. These
are emulated touch tests, not physical-device testing.

The earlier Netlify credit block is resolved after the user added credits.
Evidence: `production/tree-army-courtyard-release-20261120.json` holds the complete
published inventory; adjacent courtyard game/cabinet check reports and
`docs/tree-army-courtyard-live-20261120.png` record canonical results. Artifact
14691898478 has SHA256
`92ac7fa305c60e0ff23f298e01dfd786c1915eb83b188f77a7b6587b4240281c`.
Implementation/history: `docs/tree-army-free-movement.md`.

Capture a fresh baseline and revise the one-time HTML replacement hash before
any subsequent release. Do not publish the historical root build.

---

# Original NFTree final acknowledgement page — published November 20, 2026

Current locked production is `6b00892b6acd6fc92a18fd20`, published at
17:54:20.217 UTC (11:54:20 America/Chicago) by workflow
[44787344354](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44787344354).
Published source: `be0e85498dd218e5418055f02ed97ebda5f66c37`, through
implementation PR #263 and hosted-HTML correction PR #264.

`/play/multichaintest/original/sui/ack/` provides the final Sui acknowledgement
for the verified original NFTree #2720 release. BNB send
`0xa33612db18691d9805ebbc69ac24501d6e4476bd4edf2476b9b9b1710c50fe6f`
was delivered by Sui transaction
`Ay5gtMkYp5mjYidC3TJn4YuJLKYcHLg3Yxm8qRhTy9mU`, returning the exact
original NFT to the dev wallet ending 45c4. At the final preflight, the
acknowledgement remained unsent and the original BNB pass was Locked.
The new page requires the user's Sui wallet approval before sending kind 3;
confirmed Sui sending and final BNB retirement are verified separately.

The fresh release baseline was `6b00812738f2bd1e7367809f`. The page adds only
HTML, app and core files, reusing the exact existing shared wallet module:
**649 static paths** total. All **646 prior path hashes, 50 complete backend
records, five schedules**, runtime settings, protected environment evidence
and site snippets were independently confirmed identical. Canonical JavaScript
bytes and the reused wallet module match source; HTML differs only by the exact
preserved site-wide Arboretum snippet.

Protocol/preservation tests, exact bundle regeneration, and full Chromium
checks at 1440, 390 and 320 pixels passed. The canonical page was opened and
visually inspected, with the expected recipient and disconnected signing
controls verified. A fresh unsigned preflight from the verified browser bundle
passed at 17:56:27 UTC in 10.705 seconds: message fee 94,962,136 MIST, net gas
4,053,255 MIST, total 99,015,391 MIST. The page refreshes current fees and state
before user approval. No installed-wallet signing or assistant chain submission
is claimed.

The initial candidate `6b00877b5a588bd2bdef44c7` was never published.
The unchanged served-content gate caught a newline between the new HTML's
closing tags. PR #264 joined those tags and added an actual-page snippet
regression test; the successful release created a fresh candidate.

Complete inventory and runtime evidence:
`docs/multichain/original-redemption-ack-page-release.json`.
Independent inventory, canonical delivery, browser, fresh preflight and
format-correction evidence:
`docs/multichain/original-redemption-ack-verification-20261120.json`.
Protocol and current Mysten guidance:
`docs/multichain/original-redemption-ack-flow.md`.
Artifact 14655052416 SHA256:
`ab872169b4a5df2d3a412e69d4286ccd032eea7cfb651d6f02f39c46a9747322`.

Capture the actual current live inventory before any later release. This
completed one-time publisher must not be reused blindly against a newer
baseline. Preserve all games, backend packages and settings; do not deploy
the historical root snapshot.

---

# Original NFTree redemption send page — published November 20, 2026

Current locked production is `6b00812738f2bd1e7367809f`, published at
17:19:59 UTC (11:19:59 America/Chicago) by workflow
[44781788410](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44781788410).
Source: `a2b7c9b002f31805f8bf8a04f2c2d02320a2378d`, merging reviewed PR #261
head `7ae3f676afb85e634bf6b053e42d0fe764ee049d`.

`/play/multichaintest/original/bnb/send/` now provides the separate LayerZero
send for the already locked original-backed BNB pass #1 and NFTree #2720.
The only wallet call offered is `sendRedemption()` on the existing adapter,
with the fixed Sui recipient ending 45c4 and current exact native BNB quote.
It verifies the outgoing receipt; Sui delivery and the return acknowledgement
remain separate steps requiring their own verification.

The freshly captured baseline was `6b007400b0b6efcc0896ac43`. This release adds
exactly the send page's HTML, app module and core module: **646 static paths**
in total. All **643 pre-existing path hashes, 50 complete backend records,
five schedules**, runtime settings, protected configuration and snippets were
preserved. The final report was independently compared with the preceding
lock-page release record. Canonical JavaScript bytes match reviewed source;
HTML matches except for the exact preserved site-wide Arboretum snippet.

The merged-source test suite and browser checks at 1440, 390 and 320 pixels
passed. A fresh unsigned mainnet preflight at 17:16:39 UTC verified Locked,
unsent state, original custody and prior lock receipt, exact route/GUID,
sufficient BNB, message quote 0.004577068618141518 BNB and gas estimate 404306.
These are timestamped observations; the page refreshes them before approval.
The canonical page was separately opened and visually inspected. No installed
wallet connection, signature, send transaction, Sui delivery or acknowledgement
was performed by this page release.

Complete inventory and runtime evidence:
`docs/multichain/original-redemption-send-page-release.json`.
Additional preflight, canonical-byte and browser verification:
`docs/multichain/original-redemption-send-verification-20261120.json`.
Workflow artifact 14652448214 SHA256:
`d83924b7e5093ffd7eca04281ba473a5b6ae7e8844b821bf67d8c994cdb966e2`.
Protocol continuation: `docs/multichain/original-redemption-send-flow.md`.

Capture the actual current live inventory before future releases. This
one-time publisher is pinned to its completed input and must not be reused
against a newer baseline without a reviewed update. Preserve all other games
and backend records; never deploy the historical root snapshot.

---

# Tree Army mobile controls and gait — published November 20, 2026

Current locked production is `6b0070b57616d3344ac98c01`, published and verified
by workflow [44769918848](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44769918848)
at 16:11 UTC. Published source: `0f8bb69dcb250d03d935d811df882fa06939a525`,
through PRs #256 and #257. Prototype 0.6 keeps the complete mobile command deck
visible, labels movement/summon/ability controls, supports horizontal battlefield
dragging with lift-to-stop, preserves portrait artwork proportions, and adds
six travel-driven stepping poses for the three troops and thorn runner.

The initial update replaced playtest HTML and added one walk atlas. The final
320px typography correction replaced only HTML against fresh baseline
`6b0062b486ca536dd1768394`, preserving **639 other static paths, all 50 backend
records and five schedules**, runtime/configuration and site snippets.
The complete current inventory contains **640 static paths**. No dependency,
wallet, payment, reward, database or backend change was included.

Candidate and canonical checks passed at 1440×1000, 390×844, 320×568 and 844×390.
They exercise trusted touch drag/reverse/release, visible buttons, fitted troop
names, correct canvas proportions, gameplay and the existing cabinet preview.
The small-phone production screenshot was inspected. These are browser-emulated
touch tests, not physical-device tests. The cabinet video remains the prior
actual-gameplay preview. Six-pose cycles still allow further animation polish.

Evidence: `production/tree-army-mobile-release-20261120.json` (complete final
inventory), adjacent mobile game/cabinet checks, and
`docs/tree-army-mobile-controls-20261120.png`. Initial release inventory is
`production/tree-army-mobile-initial-release-20261120.json`. Final workflow
artifact 14647016833 has SHA256
`711c3b7bbbbe6b85d67ab720aa03da70f7a7d0bcf75b44ed7d6f6c081cc02ffb`.
Implementation and asset provenance: `docs/tree-army-mobile-movement.md`.

Capture a fresh live inventory and revise the one-time replacement hash before
any later release. Never publish the historical root build.

---

# Tree Army illustrated playtest and preview — published November 20, 2026

Current locked production is `6b000d7e752506183abed5ad`, published and verified
by workflow [44707502086](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44707502086)
at 09:07 UTC (03:07 America/Chicago). Published source:
`bb36b82ce841a1e5b3b95ab4497367f125f1f103`, through PRs #253 and #254.

Tree Army: Defend the Grove now serves illustrated Prototype 0.5 at
`/play/tree-army/test/`. One existing Coming Soon cabinet on `/play/` opens a
10-second actual-gameplay preview in a keyboard/touch accessible modal. Its
still is captured gameplay, not the separately referenced original concept.
Hero/archer projectile origins were corrected with point-blank collision coverage.

The fresh baseline was `6affc81a0ebcfd39b2efbbb0`: 631 static paths, 50 backend
records, five schedules. Only the playtest HTML and Arcade organization module
changed; eight named art/media/module/style files were added. The release
preserved **629 unrelated static paths, all 50 complete backend records, five
schedules**, runtime settings, environment/build configuration and site snippets.
Current inventory: **639 static paths and 50 backend records**. No wallet,
payment, access policy, reward, database or dependency change was published.

Both candidate and canonical game/cabinet checks passed at 1440×1000, 390×844,
320×740 and 844×390. They cover actual video decoding/duration, keyboard/touch
open/close, focus return, playback pause, gameplay controls and required-artwork
failure. CI used normal certificate verification. Separate local live visual
inspection required accommodation for this cloud workspace's proxy certificate;
it is not evidence about the public site's certificate. Canonical desktop and
phone screenshots were inspected.

Evidence: `production/tree-army-release-20261120.json` contains the complete
published static inventory. The adjacent `tree-army-game-browser-20261120.json`
and `tree-army-cabinet-browser-20261120.json` contain canonical results. Original
workflow artifact 14615478901 has SHA256
`e7f1f0a5f92f250f997d667be6e97b6c1a9b719d65da7938bf4874e2402b1de4`.
Details and remaining art/animation work: `docs/tree-army-continuation.md`.

Capture a fresh live inventory for every later release. Do not reuse the Tree
Army publisher's one-time replacement/addition plan for another update without
reviewing its exact hashes and paths. Never publish the historical root build.

---

# Market Overview — published and verified 2026-11-20 UTC

Current locked production is `6affc81a0ebcfd39b2efbbb0`, published at
`2026-11-20T04:18:30.303Z`. Reviewed source
`21861aea559c59bd67a371c1f00811fd09e92896` merged through PR249 as
`70dbf26e010238dcbe18722b6d6178bf62a6084b`; the complete merged source tree is
`a384970a220343e18ce37a19b0f27986d204aae2`. Publication workflow
`44673293820` passed, verifying canonical delivery, the complete inventory,
protected configuration and the production lock at `2026-11-20T04:18:46.818Z`.

**Market Overview** at `/market-insights/` now organizes fourteen charts into
**Market Size**, **Dominance**, **Sectors & Ecosystems**, and **Metals & Ratios**.
The five additions are OTHERS, ETH Dominance, Stablecoin Market Cap, DeFi Market
Cap, and Altcoins vs. BTC. Every chart has a consistent reading guide and source
link. Chart selections are remembered, and copied links open the selected
chart. The other Explorer tools remain available.

The fresh baseline was `6affc6cb821278e5a2a481e2`. Only
`/market-insights/index.html` and `/market-insights/insights.js` changed.
The release preserves **629 other static paths, all 50 complete backend
records, five schedules**, runtime settings, protected configuration and site
snippets. Current production contains **631 static paths and 50 backend
records**.

Preservation checks passed. Provider-mocked browser checks verified all fourteen
charts, the seven Explorer sections, selection and link behavior, keyboard
operation and layouts at 320, 390, 768 and 1363 pixels. Separate actual-provider
review confirmed all five new TradingView instruments displayed populated data
and the 3M range control worked. The canonical browser review records the
separate observed live checks after publication. No wallet or payment actions
were used.

Release evidence: `production/market-overview-release-20261120.json`.
Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/249
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44673293820
Release procedure: `docs/market-overview-release.md`.

Capture the actual current live inventory afresh before any future release.
This release's baseline hashes describe its completed input. Do not replace
current production with an earlier release or the historical snapshot build.

---

# Gold/Silver Ratio correction — published and verified 2026-11-20 UTC

Current locked production is `6affb404f25e798bc619e2a8`, published at
`2026-11-20T02:48:42.578Z`. Reviewed source
`31909de7bce24b2deda7f7855521e06a4e955f95` merged through PR244 as
`32cc4aadf536b5fc55aa6b56d9ec6ef6cd3c8643`; the complete merged source tree is
`429d5a8f6467598001bb7caf214f5d6d34400226`. Publication workflow
`44663246197` completed successfully and verified canonical asset delivery,
the complete inventory, protected configuration and production lock at
`2026-11-20T02:48:49.792Z`.

**Market Caps** at `/market-insights/` now uses TradingView's dedicated
**Gold/Silver Ratio** index, `TVC:GOLDSILVER`, after the Gold and Silver choices.
The label, source link, reading guide and copied summary are corrected.
The guide explains that a ratio of 80 means one troy ounce of gold is worth
about 80 troy ounces of silver, and that a falling ratio means silver is gaining
value relative to gold. This is a relative-value comparison; it does not by
itself establish a rise in silver's U.S. dollar price.

The fresh baseline was `6affb0e47dc837eae9bdc12d`, the preceding precious-metals
release. Only `/market-insights/index.html` and
`/market-insights/insights.js` changed. The release preserves **623 other static
paths, all 50 complete backend records, five schedules**, full runtime settings,
protected configuration and site snippets. Current production contains
**625 static paths and 50 backend records**.

All nine preservation guard tests passed. Provider-mocked checks verified the
choices, correct symbols and source links, guide visibility, keyboard behavior
and layouts at 320, 390, 768 and 1363 pixels. Separate actual-provider review
confirmed populated Gold, Silver and Gold/Silver charts. A cloud-browser visit
to the exact candidate verified the real 3M range control. The canonical page
was opened after publication and showed the corrected label, explanation and
populated native ratio data. No wallet or payment actions were used.

Release evidence: `production/gold-silver-ratio-release-20261120.json`.
Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/244
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44663246197
Release procedure: `docs/precious-metals-release.md`.

Capture the actual current live inventory afresh before any future release.
The existing release script's baseline hashes describe this completed
correction's input; update and review them for a new operation. Do not replace
current production with an earlier release or the historical snapshot build.

---

# Stablecoin Dominance — published and verified 2026-11-20 UTC

Current locked production is `6aff8d6c44e257067443ba98`, published at
`2026-11-20T00:03:37.405Z`. Reviewed source
`12318adb226a20a0fdb9b8c558a4c6a25b3320b3` merged through PR240 as
`bf57326c41989edcbba09dced015cb018d6836f5`; its complete tree equals reviewed candidate tree
`a805f9318da65de375d2d697535fce305dd50b49`. Publication workflow
`44642541103` completed successfully and verified canonical asset delivery,
the complete inventory, protected configuration and production lock at
`2026-11-20T00:03:44.588Z`.

**Market Caps** at `/market-insights/` now includes **Stablecoin Dominance**
immediately to the right of **BTC.D**, using TradingView's
`CRYPTOCAP:STABLE.C.D` percentage index. A short reading guide explains a rising
or falling market share; source notes link TradingView's methodology. The
existing TOTAL, TOTAL2, TOTAL3, TOTAL3ES and Bitcoin dominance charts remain
available.

The fresh baseline was `6aff527173dc08672f92903f`, including the previously
published Daily dashboard and all other current pages. This release replaces
only `/market-insights/index.html` and `/market-insights/insights.js`. It
preserves **623 other static paths**, **all 50 complete backend records**,
**five schedules**, full runtime settings, protected configuration and site
snippets. Current production has **625 static paths and 50 backend records**.

All source PR checks and nine focused preservation guard tests passed.
Separate automated checks verified tab ordering, keyboard activation, chart
symbols and links, guide visibility and layouts at 320, 390, 768 and 1363
pixels. Those checks explicitly mock external providers. Real browser review
of the exact candidate confirmed populated stablecoin percentage data and
working 3M range control. The canonical page was then reloaded and visually
verified with the real TradingView chart and the requested tab placement.

Current release evidence:
`production/stablecoin-dominance-release-20261120.json`. It records the complete
static inventory, preserved backend/runtime/configuration records, exact
source and artifact identities, separate candidate and canonical browser
reviews, and the provider-mocked layout evidence.

Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/240
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44642541103
Release procedure: `docs/stablecoin-dominance-release.md`.

Capture the actual current live inventory afresh before any future release.
Do not use an earlier release or the historical snapshot build as a new
production baseline.

---

# Isolated free pilot sign-in — published and verified 2026-11-19

Current locked production is `6afe4d06ab2e466f455605db`, published at
`2026-11-19T01:17:08.058Z`. Reviewed source
`6c8622c64186e7b08c475cf2ae79758149f1545e` merged through PR229 as
`204861cdea1e095e383cffd940a691523760d188`; the complete merged tree equals
the reviewed candidate tree `b707c5224968ca9e3fbe1e9b4548df0a0194de27`.
Publication workflow `44435573744` verified canonical asset delivery, the full
inventory, protected configuration and production lock at
`2026-11-19T01:17:11.739Z`.

The free **Arborist Trials — Test challenge, no prizes** flow at
`/play/challenge/` now works for a fresh Sui wallet without an NFTree, purchase
or gas payment. New sign-in uses a separate pilot-only personal-message
challenge and session. It preserves the published wallet bridge, pinned SDK,
existing Arcade eligibility and both shared Arcade session storage locations.
Existing Arcade sessions remain usable for pilot gameplay. Pilot tokens cannot
authorize original Arcade actions, and pilot logout cannot revoke an Arcade
session.

The correction addresses the initial canonical `nftree-required` failure
recorded below. The original Arcade gate was correct; it was never disabled or
bypassed. The hosted auth migration was applied as `20261119010740`. All twenty
pilot definitions/grants match the reviewed source, all six protected Arcade
auth definitions/grants and existing session records remained unchanged, and
the original enabled no-prize game configuration was preserved. Browser roles
cannot access the six private pilot tables or nine public RPCs.

Fresh baseline `6afe412cc313992199456506` was captured before preparing the new
candidate. This release replaces exactly three existing pilot browser modules
and the one isolated `arcade-challenge-pilot` function. It preserves **622 other
static paths**, **49 other complete backend records**, **five schedules**, full
runtime settings and protected configuration. Current production contains
**625 static paths and 50 backend records**. The exact reviewed function ZIP
was carried into publication with SHA256
`4051add0bae6a9c5fcf8080eee11b4c564cd36d96f04d5cd1cbd1923f248f7a5`.
All other live game, wallet, payment, monthly, event and styling assets retain
their captured bytes.

All seven source PR workflows passed. Pilot workflow `44434933521` passed
**129 automated tests**, including thirteen
browser cases. Both independent-worker PostgreSQL suites passed: seven
gameplay scenarios across 100 workers and seven auth scenarios across twenty
workers. The exact candidate was reviewed at 1440, 390 and 320 pixels, including
keyboard focus, images, Campaigns navigation and the no-prize label. Its API
continues to reject preview origins.

Canonical workflow `44435875741` passed at `2026-11-19T01:19:09.001Z` with one
fresh unfunded operator wallet, one actual personal-message signature, one
pilot-only session, one test attempt and three distinct legal moves. Fourteen
API calls verified a committed response lost in transit, its identical retry
without a duplicate move, and same-session reload without another signature or
attempt. It observed zero Growth API calls and zero browser errors, retained
shared Arcade storage, then revoked only its own pilot session. All server
responses were HTTP 200; the recorded failed delivery was the deliberate lost
response after commitment. The bounded test ended with an active match at
version three, not a completed win. Completed/winning states are covered by
the source tests. This operator-provider check does not establish installed
Slush extension prompt UX, unique-human identity or automation resistance.

The pilot remains free and nonpaying. It awards no prizes, attendance, badges
or monthly quest credit. Its November 18 ruleset and November 19–December 1 UTC
window, four standard cards, fifteen-minute limit and no-paid-advantage terms
remain unchanged. Funded campaigns, verified-person eligibility and payouts
remain future work.

Current release evidence:

- `production/arcade-challenge-auth-release-20261119.json`, SHA256
  `4e50b69e291fbd41d18c37e40a72bc668219ca44efc0243af27336320942b336`.
- `production/arcade-challenge-auth-deployment-20261119.json` records the complete
  backend/runtime/schedules, exact package, source and artifact identities.
- `production/arcade-challenge-auth-candidate-review-20261119.json` and
  `production/arcade-challenge-auth-canonical-review-20261119.json` record the
  separate preview and live verification boundaries.
- `production/arcade-challenge-auth-db-readiness.json` and
  `docs/arcade-challenge-auth-ci-validation-20261119.json` record hosted SQL and
  source verification. Local PostgreSQL 17.11 and CI PostgreSQL 18.6 both passed
  the independent worker checks.

Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/229
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44435573744
Canonical verification: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44435875741

---

# Initial Arborist Trials pilot — published 2026-11-19

That release locked production at `6afe412cc313992199456506`, published at
`2026-11-19T00:33:21.154Z` from reviewed source
`cabecd68d34d605988a5550fa45b3cd33caffd1b`. PR228 merged as
`a2fae47e5c0b1fe9259d1c08409a48086a8e194a`; its complete tree equals the reviewed
candidate tree `1577cdca4ef7e31903d198d74da5de0d85c73b55`.
Publication workflow `44429745020` passed with final inventory, canonical asset
delivery, public API and lock verification at `2026-11-19T00:33:26.574Z`.

Campaigns now links to **Arborist Trials — Test challenge, no prizes** at
`/play/challenge/`. The forest-green and gold page presents four standard cards,
Growth meters, current effects, round feedback and saved practice results. It
uses the existing Arcade session and unchanged personal-message wallet bridge.
Starting a match requires an explicit action. A pending move retains its exact
request identity across interruptions; the original session can resume the
match after reload. Changed sessions, unavailable storage, expiry and pilot
closure have explicit states.

The pilot terms promise free entry without an NFTree, purchase or paid
advantages. The fresh-wallet canonical check exposed an integration mismatch:
the reused Arcade authentication returned `nftree-required` before issuing a
session. Existing Arcade eligibility is correct and remains unchanged. The
isolated pilot sign-in correction is documented in
`docs/arcade-challenge-auth-release.md`; its production verification is a
separate release gate. The test awards no prizes, badges, attendance or
monthly quest credit. Its
fixed November 18 ruleset is configured for November 19 at 00:00 UTC through
the exclusive close of December 1 at 00:00 UTC. Attempts last at most fifteen
minutes and 100 moves, shortened by original-session expiry or pilot close.
Funded qualification, unique-player review and payouts remain future work.

The newly captured baseline was `6afe22a623fe04c7a4a9d0c0`. The release adds
five static paths and the single isolated `arcade-challenge-pilot` function,
and replaces only `/scripts/arcade-organization.js` to add the Campaigns entry.
All **619 other original static files**, **49 complete existing backend
records**, **five schedules**, runtime settings and protected configuration
were preserved. Current production has **625 static paths and 50 backend
records**. The exact reviewed function ZIP was carried from preparation to
publication, with SHA256
`297ca0cd39d392d52378b985f35d224a1a2c9d49824df0a6fbbdf984964e8342`.
Existing game, wallet, payment and monthly assets remain byte-identical, as do
the existing Event terms and November badge cutoff.

The hosted migration was applied separately as version `20261119000653`.
All eleven live function definitions match the reviewed migration exactly;
browser roles cannot access the three private tables or four public RPCs.
The enabled configuration and every pilot result retain explicit nonpaying,
not-prize-eligible flags. No migration is run by the Netlify publication job.

All seven final-head PR workflows passed. Twelve browser cases exercised the
actual service, SQL and engine with clearly labeled synthetic sessions at
desktop and narrow phone widths. Seven PostgreSQL contention scenarios passed
across 100 independent workers. The exact candidate passed layout, keyboard,
image, Campaigns-link and no-prize-label review at 1440, 390 and 320 pixels;
its API remains blocked on the preview origin.

The canonical signed-message run `44432319554` verified the generated
signature locally and received HTTP 403 `nftree-required` from the original
Arcade session endpoint. It created no session, attempt or move. This initial
release did **not** pass fresh-wallet sign-in. The exact failure report is
retained below; it must not be presented as successful play verification.

Publication evidence:
`production/arcade-challenge-release-20261119.json` (file SHA256
`68c0e52c2d7de91380d84bd26573787a43de24ff447fcb9d357f2ce558eeb55a`).
Complete backend/runtime/schedule and artifact binding:
`production/arcade-challenge-deployment-20261119.json`.
Browser evidence:
`production/arcade-challenge-candidate-review-20261119.json` and
`production/arcade-challenge-canonical-review-20261119.json`.
Hosted database and independent-worker evidence:
`production/arcade-challenge-db-readiness.json` and
`docs/arcade-challenge-postgres-validation-20261119.json`.

Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/228
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44429745020
Release procedure: `docs/arcade-challenge-release.md`.

This is the newest live preservation baseline. Capture the complete current
inventory afresh before any later release. Earlier sections below describe
their historical deployment states; ordinary Git builds and archived snapshots
must not replace current production.

---

# Earlier Arcade tab design polish — published 2026-11-18

Current locked production is `6afe22a623fe04c7a4a9d0c0`, published at
`2026-11-18T22:17:52.239Z` from reviewed source
`ac7005ff02bdb7d3e45ae71312a2ae4135026205`. PR225 merged as
`90d95b6303c7ce4578d5be210d99153551536cee`; its entire tree equals the reviewed
candidate tree `3d436765752955fe0c7475420e9dd11b8df967e4`.
Publication workflow `44410001644` passed end to end, with final inventory,
canonical delivery and lock verification at `2026-11-18T22:17:56.113Z`.

Daily's task panels, heading sizes, utility buttons and community surfaces now
share the forest-green and gold treatment used by Monthly Progress. Fresh
signed-in attendance reduces duplicated confirmation text while retaining the
original controls and loading/stale/error guidance. Games retains its cabinet
artwork and individual play-button accents; LIVE labels are consistently green,
PREVIEW purple and COMING SOON subdued. Active season countdowns place details
on the left and timer values on the right at desktop widths, and stack on
phones. Accessible keyboard focus and the existing UTC deadline are preserved.

The fresh baseline was `6afe0141248c1062e8414ed7`. Exactly three existing assets
changed: `/styles/arcade-organization.css`,
`/styles/arcade-season-deadline.css` and `/scripts/arcade-organization.js`.
All **617 other static paths**, **49 complete backend records**, **five
schedules**, runtime settings and protected configuration were preserved. There
are still **620 static paths and 49 backend records**. No backend package was
uploaded. The page HTML, wallet and monthly JavaScript, database, payment flows,
November cutoff enforcement and existing 25 SUI Event terms remain unchanged.

The same reviewed Git tree adds an **offline campaign/skill-challenge planning
foundation**. It includes an incomplete real draft, content-hashed rules,
evidence consistency checks and exact-unit equal shares per input canonical
player identity. It is excluded from the production payload. Every allocation
report remains nonpayable and not launch-ready; actual budget, asset, network,
dates, game/target and verifier choices remain unset. No funded campaign, live
score verification, payout route or monthly cash program is activated.
See `docs/arcade-campaign-foundation.md` for source-backed integration boundaries
and the remaining implementation work.

Validation passed: **94 focused tests**, covering 32 organization/countdown/
preview checks, 34 current/historical preservation guards and 28 campaign
foundation tests. All four PR workflows and the deploy-preview checks completed
successfully. Independent release and campaign reviews found no blocking issues.
The exact candidate's six tabs passed desktop (1363 CSS pixels) and phone
(390 pixels) review; the countdown also passed at 320 pixels. Both monthly
disclosures opened by keyboard with visible focus and 76-pixel summary targets.
Canonical review of all six tabs and the Monthly Progress deep-link reload
passed at `2026-11-18T22:19:35.662Z`. No document overflow or failed visible image
was observed. Live browser review was signed out; fresh completed/stale/loading
attendance presentation was tested with DOM fixtures. No wallet, signature,
check-in, vote, recovery, payment or new award was submitted during review.

Complete static inventory and publication report:
`production/arcade-polish-release-20261118.json` (file SHA-256
`8cfbb16a666369978dcaaaae69ab9478238c991edea17a47e98c3bb24d78a2f4`).
Complete published backend/runtime/schedule records and source/artifact binding:
`production/arcade-polish-deployment-20261118.json`.
Browser evidence: `production/arcade-polish-candidate-review-20261118.json`,
`production/arcade-polish-canonical-review-20261118.json`,
`docs/arcade-polish-live-month-20261118.jpg`,
`docs/arcade-polish-live-daily-20261118.jpg`,
`docs/arcade-polish-daily-phone-20261118.jpg`, and
`docs/arcade-polish-monthly-phone-20261118.jpg`.

Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/225
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44410001644
Release procedure: `docs/arcade-polish-release.md`.

This is the newest live preservation baseline. Capture the complete live
inventory afresh before a subsequent release. The earlier release sections below
are historical records; ordinary Git builds and archived snapshots must not
replace current production.

---

# Arcade organization and November cutoff — published 2026-11-18

Current locked production is `6afe0141248c1062e8414ed7`, published at
`2026-11-18T20:01:47.679Z` from reviewed source
`09f77e96556bbbb39a8b1eee26c2cf712d4f3b9b`. PR223 merged as
`e5dcee4d07a2483b1bb989641d0026650b438dca`; its entire tree equals the reviewed
candidate tree `6a601123f7ca9ccee3199b6191cd63e2bc6f1909`.
Publication workflow `44386363937` passed end to end, with final inventory,
canonical delivery and lock verification at `2026-11-18T20:01:52.861Z`.

Games now leads with the cabinets and compact attendance shortcuts. Daily
contains check-in and quest actions followed by the Spotlight and Stay Connected
panels. Campaigns explains the route from practice to Events and groups existing
onboarding activities. Monthly Progress has polished action panels, and both it
and Badge Collection display the November earning deadline: **December 1, 2026
at 00:00 UTC**. This release does not activate a funded campaign or monthly cash
program and preserves the existing Event terms.

New attendance recovery expires at the earlier of fifteen minutes and the next
UTC month boundary. For November 2026 and later, the successful checkpointed
payment must precede the exclusive cutoff. Server and database checks enforce
the rule independently. Eligible earlier payments remain verifiable after the
month closes, existing receipts and earned badges remain intact, and earlier
seasons retain their issued terms. Recovery remains 20,000 TREE plus SUI gas and
does not award completed-game quest credit. Migration `20261118193129` was
applied and its live RPC definitions and existing privileges verified.

The fresh baseline was `6afde69b28000c929ce7a0a4`. The release replaced only
`/play/index.html`, `/scripts/arcade-monthly.js` and the isolated `arcade-monthly`
function, and added the four organization/countdown assets. All **614 other
existing static paths**, **48 unrelated complete backend records**, **five
schedules** and protected configuration were preserved. Current production has
**620 static paths and 49 backend records**. The monthly package retained the
existing pinned dependencies and wallet integration.

Validation passed: **85 monthly/session tests**, **32 organization/countdown/
preview checks**, **18 release-preservation tests**, and all five PR workflows.
The existing public-chain payment diagnostic passed separately without writes or
signatures. All six tabs passed candidate review at 390 and 1200 CSS pixels.
Canonical review passed at 1363 pixels, including tab navigation, the monthly
deep-link reload and recovery disclosure, at `2026-11-18T20:03:36.982Z`.
No document-wide overflow or failed visible image was observed. No wallet was
connected, no payment was made and no production check-in or sample award was
created during review.

Complete static inventory and publication report:
`production/arcade-cutoff-release-20261118.json` (SHA-256
`5f8e0bd444ce343922121475d5ccbb7eaa08abbcf0e62d1d637f36e8708b2ed2`).
Complete published backend/runtime/schedule records and source/artifact binding:
`production/arcade-cutoff-deployment-20261118.json`.
Browser evidence: `production/arcade-cutoff-candidate-review-20261118.json`,
`production/arcade-cutoff-canonical-review-20261118.json`, and
`docs/arcade-games-live-20261118.jpg`, `docs/arcade-monthly-live-20261118.jpg`,
`docs/arcade-recovery-live-20261118.jpg`.

Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/223
Publication: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44386363937
Rules and limitation of an already-open wallet approval:
`docs/arcade-month-end-cutoff.md`. Release procedure:
`docs/arcade-cutoff-release.md`.

This is the newest live preservation baseline. Capture the complete live
inventory afresh before a subsequent release. Historical root snapshots and
ordinary PR previews must not replace current production.

---

# STI wallet loading and recovery — published 2026-11-18

Current locked production is `6afde69b28000c929ce7a0a4`, published at
`2026-11-18T17:57:21.131Z` (11:57 a.m. America/Chicago) from source commit
`0a354794c782d4f6c83e17b49e13b7e2577df929`, PR220. Final read-only verification
passed at `2026-11-18T18:05:39.622Z` (12:05 p.m. America/Chicago).

The STI panel now shows a loading state, waits for the shared wallet manager
when Connect wallet is clicked, and offers Retry wallet connection and Reload
wallet tools when loading fails. A deliberate reload can retain the entered
amount; a fresh quote and any required impact acceptance are still necessary.
Recovery cannot reload during purchase processing or pending confirmation and
never retries a purchase.

The release replaced `/dapp/index.html` and `/dapp/sti-widget.js`, added
`/dapp/sti-wallet-recovery.js`, and preserved all **613 other existing paths**.
The inventory contains **616 static paths**, **49 complete backend records**
and **five schedules**. Authoritative frontend sources remain in
`production/sti-purchase-static/`; shared wallet, purchase-core and stylesheet
bytes were preserved. All provider/runtime records and protected configuration
matched the freshly captured baseline.

All **82 focused tests** and all **12 candidate and canonical browser scenarios**
passed at 320, 390, 768 and 1363 CSS pixels. Four additional tests verified the
read-only audit guards. A manual canonical check opened the wallet picker
through normal navigation. No wallet was selected or connected and no
transaction was initiated. Evidence: `docs/sti-wallet-recovery-live-20261118.jpg`.

Publication workflow `44363664888` timed out during canonical delivery checks
after publication; it did not pass end-to-end. The unchanged local
`verifyDelivery` subsequently passed at `2026-11-18T18:00:16.959Z`. Read-only
audit workflow `44365536121` (PR221) then passed the complete published inventory,
configuration, canonical delivery and browser checks, with zero remote mutations.

Final report: `production/sti-wallet-recovery-release-20261118.json`.
Report SHA-256: `c5317ebcf3d418b39578c5ad9e4c9037cfff517ab51676e9c396363653d142d0`.
Audit artifact 14454819494 SHA-256:
`0818407c455d1b03dfe67197352592c4ce2cc3bd0aba4d5652771cb2cfac1cff`.
Verification: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44365536121
Implementation: https://github.com/TheCryptoArborist/tree-token.xyz/pull/220

The original browser-session cause remains unproven. The repair addresses the
reproduced loading and recovery gaps. Diagnosis, verification boundaries and
current Mysten guidance are recorded in `docs/sti-wallet-recovery.md`.
This is the newest live preservation baseline. Capture the complete current
inventory afresh before any subsequent release; historical root snapshots must
not replace it.

---

# STI purchase quote review — published 2026-11-18

Current locked production is `6afddc74d6c8647c67efdbad`, published at
2026-11-18T17:12:59.413Z (11:12 a.m. America/Chicago) from source commit
`9e68a5034c72d4d564e0a374a5cb0ef44c3fbc33`. Final verification completed at
`2026-11-18T17:13:11.813Z`. Read `production/sti-purchase-release-20261118.json`
for the complete **615-path** inventory and bound candidate/canonical evidence.
This is the newest live preservation baseline; capture it afresh before any
subsequent release.

The STI panel now displays quotes above 3% through 5% with explicit acceptance
for the exact quote. Quotes above 5% remain blocked. The 1% slippage limit,
minimum output, 30-second expiry, gas reserve, simulation checks and separate
final wallet gesture remain in place. Acceptance resets on quote, amount,
wallet, expiry or panel changes; revocation invalidates a prepared purchase.

Authoritative frontend overlays for this release:

- `production/sti-purchase-static/index.html` → `/dapp/index.html`
- `production/sti-purchase-static/sti-widget.js` → `/dapp/sti-widget.js`
- `production/sti-purchase-static/sti-purchase-core.js` → `/dapp/sti-purchase-core.js`
- `production/sti-purchase-static/sti-purchase.css` → `/dapp/sti-purchase.css`

The release replaced exactly three existing paths and added one stylesheet.
All **611 other existing paths**, **49 complete backend package records**,
**five schedules**, runtime settings and protected configuration were preserved.
Historical manifest-pinned sources remain archival build material.

69 focused unit/approval/preservation tests passed. Candidate and canonical
browser checks passed all seven scenarios at 320, 390, 768 and 1363 pixels.
A separate manual canonical check at approximately 11:13 a.m. America/Chicago
returned a live 2 SUI quote with 3.50% impact, 322321.683251131 estimated STI
and 319098.466418619 minimum STI, plus the acceptance warning and 1% slippage.
No wallet was connected and no transaction was signed or submitted.

Release procedure and dated diagnosis: `docs/sti-purchase-repair.md`.
Live UI evidence: `docs/sti-purchase-live-20261118.jpg`.
Verification workflow: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44355770097
Implementation PR: https://github.com/TheCryptoArborist/tree-token.xyz/pull/217
CI setup repair PR: https://github.com/TheCryptoArborist/tree-token.xyz/pull/218

Release report SHA-256: `f902ae5b58508ce5e85b30fd0bf62d3f0f4dcb3c8667df4133971934b7b6750a`.
Artifact 14452971172 SHA-256: `aeb3f2e0b96d733373e64f0f7aa32526a0372cc9d5c1f9fefc5b7f1e60a2e8eb`.

---

# Stats market chart and holder source — published 2026-11-18

Current locked production is `6afd423531560084e7dd48e8`, published from source
commit `e54531dfcb85cb712798f7e5890fb04017582d51`. Read
`production/stats-market-release-20261118.json` for the complete **614-path**
static inventory and preservation fingerprints covering **49 complete backend
package records**, five schedules, and candidate/canonical verification. This is the newest live
preservation baseline; capture it afresh before any subsequent release.

Stats at `/dapp/#stats` now embeds the same Noodles TREE/USD chart as Market
Insights and uses the homepage's Noodles-backed market holder count. The separate
coin-object-owner count remains in Canopy accounting and cannot overwrite the
market holder card. Holder verification times remain visibly dated during
provider and browser-cache fallbacks.

Authoritative frontend overlays for this release:

- `production/stats-market-static/index.html` → `/dapp/index.html`
- `production/stats-market-static/app.js` → `/dapp/app.js`
- `production/stats-market-static/stats-market.css` → `/dapp/stats-market.css`

These sources start from the exact prior production bytes, including Profile
Studio navigation and the stored site snippet. Historical manifest-pinned root
files remain archival build material. Preserve all current live paths and all
backend/provider/runtime/schedule/environment configuration on future releases.

The release changed only two existing static paths, added one scoped stylesheet,
and preserved **611 existing paths** unchanged. All candidate and canonical
layout checks passed at 320, 390, 768 and 1363 pixels. The production-snapshot,
holder-source and STI/wallet regression checks passed. A manual canonical browser
check confirmed actual Noodles candles and the seven-day range control; the
homepage and Stats both displayed 606 holders during that check. No wallet was
connected and no transaction was signed or submitted.

Release procedure and metric definitions: `docs/stats-market-release.md`.
Verification workflow: https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/44249180370

---

# Current production — Market Insights, 2026-11-17 (America/Chicago)

Locked ready deployment `6afd38b699fcd142a80207f5`, published at
2026-11-18T05:34:19.756Z (UTC), source
`81c802f3f2e0aba6959c490514396a0e2f201263`, release PR213,
workflow `44244603229`. Canonical page: `/market-insights/`.
The homepage now links to **Resources → Market Insights**.

The release adds the three Market Insights application files and replaces only
`/scripts/homepage-refresh.js` to add that navigation link. All **609 other
existing paths remain byte-identical** to the freshly captured locked baseline
`6afd22ad90e2e583fed38ea7`. The full current inventory is **613 static
paths, 49 complete backend packages and five schedules**. Complete package,
provider, runtime, schedule and protected configuration comparisons passed.
The final published inventory and lock were checked again after canonical
delivery and browser verification.

All seven approved research views are available: Fear & Greed, Price Charts,
Rainbow, Market Caps, CBBI, On-Chain and Cycle Tools. Both application scripts
retain the approved preview bytes. Production HTML adds canonical metadata and
navigation, removes preview indexing restrictions, and wraps long calculator
result text on narrow phones.

All 41 release/preservation tests passed. Candidate and canonical page checks
passed at 320, 390, 768 and 1363 CSS pixels, covering the seven panels, keyboard
navigation, mobile menu, chart labels and the maximum 2009 calculator case.
Automated browser checks use labeled synthetic data and block third-party
content. Separate desktop review of the live production page verified the
Resources navigation, all seven tabs, all five live sentiment cards, 90-day
history, BTC TradingView and TREE/Noodles charts, the Rainbow and Realized Price
embeds, TOTAL3, all nine CBBI components and the current-price calculator.
No wallet or transaction actions were performed.

The complete publisher report, including all 613 file hashes and bound candidate
and canonical browser evidence, is `docs/market-insights-release.json`.
Its SHA-256 is `cfa0051e73c8544dadb46c1a01a5cd50a24416855edefc6562fb3f7299a6c001`.
Release artifact `14401227320` has SHA-256
`88fb4d2d38c198a4b47057083f862d7af4e906fd382fd53cea1325222ffd28b2`.
Capture this full current baseline before any future publication; the historical
root snapshot remains unsuitable for replacing current production.

---

# Current production — original NFTree deposit page, 2026-11-17

Locked ready deploy `6afce679fb554257af0b2c57`, verified at 23:43:26 UTC, source
`b629eefa6b9d11f14ba71523c58b7da360a995d2`, workflow `44201601429`.
Canonical isolated page: `/play/multichaintest/original/fund/`.

Exactly three files were added. All 604 previous paths remain byte-identical;
total inventory is 607 static paths, 49 complete backend packages and five
schedules. Full package/provider/runtime records, protected configuration and
environment fingerprints, canonical delivery and production lock were verified.
Release proof: `docs/multichain/original-sui-deposit-page-release.json`.

The actual Sui peer-binding receipt is verified. Fresh mainnet preflight checks
all signed source and BNB configuration/binding receipts, both fee routes and
the exact unsigned NFT deposit. One generic vault::fund command wraps original
NFTree #2720, borrowing the matching dev-held Vault AdminCap. The approval has
no publish, upgrade, packet send, stablecoin payment, pass mint or activation.
No actual deposit or blockchain transaction was submitted by the assistant.
Until Peter approves, #2720 remains dev-owned and the BNB pass paused/unminted.

Custody terms are explicit before consent: no direct admin withdrawal or reset;
return requires BNB-pass redemption and LayerZero delivery. Full simulated vault
BCS preserves the original NFT metadata. Receipt recovery checks actual wrapping
and full funded/unannounced vault state, authorities, protocol and unused channel.
Estimated gross gas is 7,502,400 MIST, with a storage rebate yielding net credit
947,955 MIST. Gross usage and selected budget above 0.1 SUI are blocked.

377 focused tests including 25 deposit tests and the preview/preserved build
passed. All repository checks passed; automated review of `c9cde595b22ebb6336e59e7a0a9a122029f2467f`
completed with no findings. The exact browser bundle was reproduced and compared.
The canonical page renders, displays correct bindings/custody terms, exposes
connect and adjacent receipt recovery, reports missing Slush, and keeps signing
disabled without a wallet and fresh simulation even if consent is checked.
The test consent was cleared. No wallet signature was requested. Slush reputation
clearance was not asserted. See `docs/multichain/original-sui-deposit-flow.md`
for scope, quote limitations and current Mysten guidance used.

---

# Current production — original NFTree Sui peer binding, 2026-11-17

Locked deploy `6afcde0a032ffec83290f366`, verified at 23:07:27 UTC, source
`3404dd237d20f976cf6681a327b05bbffaa65e35`, workflow `44196234748`.
Canonical isolated page: `/play/multichaintest/original/bind/`.

Exactly three files were added. All 601 existing paths remain byte-identical;
total inventory is 604 paths, 49 complete backend packages and five schedules.
Full package/provider/runtime records, protected configuration/environment
fingerprints, canonical delivery and production lock were verified.

The four actual BNB settings receipts are verified and recorded. The new page
prepares one Sui approval with exactly two commands: construct the verified BNB
peer Bytes32 and invoke the original generic vault::bind. This initializes an
unused path, sets the peer and enforces reserve/acknowledgment delivery options.
The approval has no NFT input, deposit, packet send, stablecoin payment, mint,
upgrade or purchase activation. Both AdminCaps stay dev-owned. NFTree #2720
stays directly dev-owned, Vault remains empty and BNB pass stays paused/unminted.

Preflight rechecks the signed Sui publication/slot/registration/configuration,
fresh source authority, exact live state, paused BNB pass/binding and all four
actual BNB receipts. Exact command/input/pure-byte/event/effect/balance checks
protect NFT, original Registry, UpgradeCap and protocol objects. Expected effects
are five application/capability writes plus four deterministic dynamic fields.
Web Locks, durable pending state, wallet account/network/epoch and fresh matching
gas guard handoff. Recovery verifies the actual bound state and unused nonces.

352 focused regressions, 25 new peer tests, preview build and 14 EVM tests passed.
Pinned artifacts and exact bundle checks passed. Full read-only mainnet preflight
and unsigned simulation passed with net gas 9,266,741 MIST (0.009266741 SUI).
Execution-attached output objects independently pass the bound-state validator.
No actual peer-binding transaction was submitted by the assistant. Review of
`4f61887adb5bd7abd1680f30990c99c519057b05` completed without findings; all
source CI passed. Existing SDK and wallet vendor remain unchanged.

Canonical title, actual bindings and enforced delivery policy, visible connection
and adjacent receipt recovery, missing-Slush feedback and disabled signing even
with consent checked while disconnected were verified. Cloud browser had no
Slush extension and requested no signature. The approval is completed in Peter's
Brave/Slush dev wallet ending 45c4. Full route verification precedes NFT deposit
or sale enablement.

Release record: `docs/multichain/original-sui-peer-page-release.json`.
Flow and current guidance: `docs/multichain/original-sui-peer-flow.md`.
Latest stage bindings: `docs/multichain/original-trial/bnb-route-bindings.json`.
Capture this current full inventory before future publication. Freeze the new
peer baseline, signing snapshot and public bundle with all older pages.

---

# Current production — original NFTree BNB route settings, 2026-11-17

Locked deploy `6afcd3e553bde30fccc917df`, verified at 22:24:10 UTC, source
`dce29e9ab89c86492f930270c8b7093db043a5c1`, workflow `44189472900`.
Canonical isolated page: `/play/multichaintest/original/bnb/configure/`.

Exactly three files were added. All 598 existing paths remain byte-identical;
total inventory is 601 paths, 49 complete backend packages and five schedules.
Full package/provider/runtime records, protected configuration/environment
fingerprints, canonical delivery and production lock were verified.

The page prepares four BNB approvals: explicit send and receive ULN302 libraries,
send executor/security and receive security. All three classic DVNs must verify
(Horizen, Twinstake, LayerZero Labs), with 20 BNB / 5 Sui confirmations and no
optional verifiers. Each approval rechecks the signed Sui configuration, source
NFT/empty Vault, confirmed BNB binding, paused/unminted pass, exact protocol
code/settings, selected wallet account/network, fresh nonce and gas.
Durable pending records block duplicate requests; exact receipt recovery accepts
Speed Up replacement hashes only with the recorded nonce/stage/target/calldata.

327 focused tests (19 new), 14 EVM tests, pinned artifact and exact bundle checks
passed. All four unsigned mainnet calls simulated successfully. The complete
sequence passed on an ephemeral local BNB fork with exact events and all five
route states. No mainnet configuration transaction was submitted by the assistant.
Automated review of `2c3ed9245fce128ec2b71979cd8bcdf1fe15c40f` completed
without findings; all source CI passed. The earlier Speed Up recovery finding
was fixed and regression-tested before publication.

Canonical title, expanded actual bindings/three verifier rules, visible connection
and adjacent receipt recovery controls, missing-extension feedback and disabled
signing without a wallet/simulation were checked in the cloud browser. No wallet
extension was available and no signature was requested. Actual four-step BNB
configuration remains Peter's next approvals in Brave with account ending 83ae.
Original #2720 is not deposited; Sui peer binding and full route verification
remain later steps. Purchases remain paused and no pass token is minted.

Release record: `docs/multichain/original-bnb-route-page-release.json`.
Flow: `docs/multichain/original-bnb-route-flow.md`.
Capture this current full inventory before future publication. Freeze the new
unsigned configuration snapshot and signing bundles alongside all older pages.

---

# Current production — original NFTree Sui route settings, 2026-11-17

Locked deploy `6afcccb3950cd53f974fe3bf`, verified at 21:53:22 UTC, source
`9ec421796921666d2501fae70940484648f681aa`, workflow `44184227223`.
Canonical isolated page: `/play/multichaintest/original/configure/`.

Exactly three files were added. All 595 existing paths remain byte-identical;
total inventory is 598 paths, 49 complete backend packages and five schedules.
Full package/provider/runtime records, protected configuration/environment
fingerprints, canonical delivery and production lock were verified.

The page prepares one Sui approval containing nine exact application settings
calls: ULN302 send/receive libraries, the approved three required DVNs, no
optional verifiers, 5 Sui / 20 BNB confirmations, executor and original-vault
receive metadata. Only OApp AdminCap, endpoint, ULN, application registry field
and four derived application configuration entries may change. Original NFTree
#2720, empty/unbound Vault, VaultAdmin, original Registry, OApp, UpgradeCap and
actual messaging channel remain protected. BNB pass stays paused and unminted.
No NFT deposit, stablecoin charge, message, mint, peer bind or sale occurs here.

The new 278-byte receive metadata targets original vault::lz_receive with the
original collection NFT generic; the retired nongeneric pilot callback is not
reused. Deployed Move metadata encoder and endpoint call-ID simulations matched
independently. Current official metadata confirms the three selected classic
DVN identities on Sui and BNB. Preflight rechecks source/publication/slot,
actual signed registration, empty application settings and a verified BNB
binding result. Full command/argument/pure-byte/effect/event checks, fresh quote,
wallet identity/network/epoch and durable Web Locks guard wallet handoff.
Exact receipt recovery also checks actual live configured values.

290 focused tests, 14 EVM tests, pinned artifact and exact bundle checks passed.
Unsigned checked mainnet simulation passed with net gas 14,951,541 MIST
(0.014951541 SUI). Slush selects final gas. Automated review of
`2dff1e7ddff344fcc65aa6f59a361291f483ca1d` completed without findings;
all source CI passed.

Canonical title, expanded original bindings/three verifier rules, visible Slush
connection/receipt controls, missing-extension feedback and disconnected signing
guards were checked. Cloud browser has no Slush extension and requested no
signature. Actual on-chain configuration remains Peter's next approval in Brave.
The assistant submitted no transaction.

Release record: `docs/multichain/original-sui-route-page-release.json`.
Flow: `docs/multichain/original-sui-route-flow.md`.
Capture this current full inventory afresh before future publication. Freeze
all current signing snapshots and bundles. After verifying the actual Sui
settings receipt, prepare matching BNB configuration and Sui peer binding.
Complete route verification must precede original NFT deposit or sale.

---

# Current production — original NFTree LayerZero registration, 2026-11-17

Locked deploy `6afcc6048594a4fe92aee28d`, verified at 21:24:55 UTC, source
`b0fc793e2d209daea4269dbc8e65f388760ed24e`, workflow `44179255810`.
Canonical isolated page: `/play/multichaintest/original/register/`.

Exactly three files were added. All 592 existing paths remain byte-identical;
total inventory is 595 paths, 49 complete backend packages and five schedules.
Full provider/package/runtime records, protected configuration/environment
fingerprints, canonical delivery and production lock were verified.

The page calls original vault::register with its actual Vault read-only, dev
AdminCap, LayerZero endpoint and empty metadata. It creates a new messaging
channel and typed registry entry for the package CallCap identity. Original
NFTree #2720 stays dev-owned, the Vault remains empty/unbound and the BNB pass
stays paused and unminted. No deposit, payment, cross-chain message or sale occurs.
The assistant submitted no on-chain transaction; Peter's Slush approval is next.

Fresh source/publication/slot/endpoint/absence/BNB binding checks, exact effects,
two-minute review and durable Web Locks guard handoff. Receipt recovery verifies
the actual channel and registration entry rather than a simulated ID. Public
BNB receipt lookup must return verified status; a missing/pending receipt blocks.
Review identified that missing-status guard; it was corrected and regression
tested before release. Re-review of `6699eb6831c27d5afbf2a289a759e7fe6a994bbe`
completed with no remaining findings. All source CI passed.

274 focused tests, 14 EVM tests, pinned artifacts and exact bundle checks passed.
A fresh unsigned checked mainnet simulation at 21:23:06 UTC confirmed net gas
4,668,124 MIST (0.004668124 SUI). Slush selects final gas. Simulation channel IDs
are provisional and must never become actual route configuration.

Canonical title, expanded actual source/BNB/NFT bindings, visible connection and
receipt controls, missing-extension feedback and disconnected signing guards
were checked. The cloud browser has no Slush extension and requested no signature.

Release record: `docs/multichain/original-registration-page-release.json`.
Flow: `docs/multichain/original-registration-flow.md`.
Capture this current full inventory afresh before future releases. After the
user-signed registration, verify its actual receipt/channel, then configure and
verify execution metadata, peers, libraries, DVNs and executor before funding
or enabling a sale. Prior wallet bundles and signing snapshots remain frozen.

---

# Current production — original NFTree pass binding page, 2026-11-17

Locked deploy `6afcbf06032b351187d30179`, verified at 20:55:04 UTC, source
`79d5e5ae58453012ae8e809d712d49db5cf3f6c0`, workflow `44174076629`.
Canonical isolated page: `/play/multichaintest/original/bnb/bind/`.

Exactly three files were added. All 589 existing paths remain byte-identical;
total inventory is 592 paths, 49 complete backend packages and five schedules.
Full package/provider/runtime records, protected environment/runtime fingerprints,
canonical delivery and production lock were verified. No backend rebuild occurred.

The fixed bindPass call links confirmed pass
`0x1d3da001E586a7DEFD397B77FADB29eD6F039c13` to adapter
`0x90b5292a5074CfDD665C726b433cc0A97e0dA6ab` from BNB wallet ending 83ae.
Fresh source, deployed-code, immutable, state, identity, nonce and gas checks guard
approval. The exact receipt/event and bound pointer must be verified afterward.
Purchases remain paused; no token is minted, USDT charged or original NFT moved.
Actual wallet approval remains Peter's next step in Brave. The assistant has
submitted no on-chain transaction.

260 focused tests, 14 EVM contract tests, pinned artifact/semantic checks and exact
bundle reproduction passed. All source CI passed; automated review of
`f20646d6b3002a44eee6f9f017c7e716ed1a0907` completed without findings.
Canonical rendering, expanded contract/price/treasury/source bindings, connection
controls, explicit missing-extension feedback and disconnected signing guards
were checked in the cloud browser, which has no BNB wallet extension.

Release record: `docs/multichain/original-bnb-binding-page-release.json`.
Flow: `docs/multichain/original-bnb-binding-flow.md`.
Capture this current full inventory afresh before future releases. LayerZero
registration/configuration verification still precedes any original NFT deposit
or sale enablement. Freeze all prior signing snapshots and bundles.

---

# Current production — original NFTree suite-pass page, 2026-11-17

Locked deploy `6afcb8faa4752b6b52595145`, published at 20:29:16 UTC, source
`72fb54181eeeab41a012e6b1405e6cd61f304ee2`, workflow `44169558421`.
Canonical isolated page: `/play/multichaintest/original/bnb/pass/`.

Exactly three files were added. All 586 existing paths remain byte-identical;
total inventory is 589 paths, 49 complete backend packages and five schedules.
Full package/provider/runtime identities, routes, region overrides, protected
environment fingerprints and production lock were verified. No backend upload,
migration or assistant-submitted on-chain transaction occurred.

This page creates the reviewed suite-pass contract against confirmed adapter
`0x90b5292a5074CfDD665C726b433cc0A97e0dA6ab` from BNB wallet ending 83ae.
The constructor fixes the adapter, initial buyer/controller and actual Vault
route; price is 25 USDT to the designated treasury and purchases start paused.
Creation mints no pass token, takes no USDT and deposits no NFT. Fresh source/
adapter/currency/endpoint/identity/nonce/runtime/gas checks and durable Web Locks/
receipt recovery guard wallet approval. The original published signing pages,
wallet helpers, contract source and dependency locks are unchanged.

244 focused checks and 14 EVM contract tests passed. Exact bundle reproduction,
pinned artifact/immutable-semantic checks and all source CI passed. Automated
review of `c6e3811` completed without findings. Actual canonical rendering,
expanded adapter/price/treasury bindings, visible connection controls, no-extension
feedback and disconnected signing guards were checked. The cloud browser had no
BNB wallet extension; actual user signature remains the next action in Brave.
No wallet signature or transaction request was submitted by the assistant.

Release record: `docs/multichain/original-bnb-pass-page-release.json`.
Flow, fixed settings and remaining approvals: `docs/multichain/original-bnb-pass-flow.md`.
Future releases must capture this actual current inventory afresh.

---

# Current production — original NFTree BNB adapter page, 2026-11-17

Locked deploy `6afcb1e59274eb1f9d9a58c7`, published at 19:59:00 UTC, source
`18d664df4104f99cfb98dfc4b2f87b8f2e931855`, workflow `44164114042`.
Canonical isolated page: `/play/multichaintest/original/bnb/`.

Exactly three files were added. All 583 existing paths remain byte-identical;
total inventory is 586 paths, 49 complete backend packages and five schedules.
Full backend package/provider/runtime identities, routes, region overrides,
protected environment/runtime fingerprints and the production lock were verified.
No backend upload, migration or assistant-submitted on-chain transaction occurred.

The page offers one BNB adapter creation from wallet ending 83ae, fixing the actual
original Sui package peer and confirmed empty Vault route. Fresh preflight checks
actual Sui receipts/state, wallet identity, nonce, endpoint code/EID, exact runtime
and immutables, and deployment gas. It reuses existing RPC fallback/parser helpers
without modifying them. Web Locks and durable pending/receipt recovery guard the
wallet handoff. Pass deployment, NFT deposit and sales remain subsequent steps.

229 focused checks and 14 EVM contract tests passed. All source CI and exact bundle
reproduction passed. Automated review of `2988c58` completed without findings.
The canonical page rendered, exposed connection controls and extension help, and
kept signing disabled without a wallet/simulation. Missing-extension feedback was
checked. The cloud browser had no BNB extension; actual signature approval remains
the user's action in their own Brave browser. No wallet request was submitted.

Release record: `docs/multichain/original-bnb-page-release.json`.
Flow and limits: `docs/multichain/original-bnb-deploy-flow.md`.
Future website releases must capture this actual current inventory afresh.

---

# Current production — original NFTree empty-slot page, 2026-11-17

Locked deploy `6afca1e2756277d1cf2ed161`, published at 18:50:45 UTC, source
`38db1f6f311c4acc8bf444c45fbd3b4dc2297014`, workflow `44151963288`.
Canonical isolated page: `/play/multichaintest/original/slot/`.

Exactly three files were added. All 580 existing paths remain byte-identical;
total inventory is 583 paths, 49 complete backend packages and five schedules.
Existing provider/runtime records, package digests, routes, region overrides,
protected environment fingerprints and production lock were verified unchanged.
No backend upload, database migration or on-chain submission occurred.

The page offers one `create_slot` call to the already confirmed original-NFT
package from dev wallet ending 45c4. NFTree #2720 remains in that wallet. NFT
deposit, BNB deployment and purchases are unavailable. A real unsigned mainnet
preflight passed at 0.003832051 SUI estimated net gas. The wallet selects gas and
shows its final budget. Actual creation requires the user's Slush signature.

All source CI passed; automated review of `5bacec6` completed without findings.
215 focused checks passed. The canonical page, disconnected signing guards and
invalid receipt feedback were checked in the browser. The cloud browser had no
user Slush extension; no wallet signature was requested.

Release record: `docs/multichain/original-slot-page-release.json`.
Flow, current bindings and next-stage constraints: `docs/multichain/original-slot-flow.md`.
Future releases must capture this actual current inventory afresh.

---

# Current production — original NFTree trial publication page, 2026-11-17

Locked deploy `6afc9ba2a979535dc510438e`, published at 18:23:53 UTC, source
`c27ec94f33452979a7ce2ba46e8016700263a0aa`, workflow `44147183482`.
Canonical isolated page: `/play/multichaintest/original/`.

The release adds exactly three static files. All 577 existing static paths remain
byte-identical; total inventory is 580 paths, 49 complete backend packages and
five schedules. Existing provider/runtime records, package digests, routes,
explicit region overrides, protected environment fingerprints and production lock
were verified unchanged. No function upload or database migration occurred.

This page offers only publication of the reviewed empty Sui package from the dev
wallet ending 45c4; NFTree #2720 and the original collection are not inputs.
It discloses retained compatible upgrade authority and requires fresh mainnet
simulation, identity checks, explicit review and a user Slush signature. BNB
deployment, deposit, reserve and sales remain unavailable pending actual IDs and
fresh LayerZero configuration verification. The assistant has signed/submitted no
on-chain transaction and has moved no NFT. Test publication gas was 0.06375 SUI;
the wallet displays the final cost before user approval.

All six source CI workflows passed, including exact browser bundle reproduction;
fresh automated review completed without findings. 201 focused checks passed.
The actual canonical page, disconnected button guards and receipt input feedback
were checked. This browser had no user Slush extension; actual wallet approval
remains the user's next step on their own Brave browser.

Release record: `docs/multichain/original-publication-page-release.json`.
Wallet and remaining route setup: `docs/multichain/original-publish-flow.md`.
Future website releases must capture this actual current inventory afresh.

---

# Current production — Canopy Crown USDC proposal published, 2026-11-11

Locked deploy `6af4ef567e67ea8af9abe8ed`, published at 22:42:49 UTC, source
`ae882dc0feb9a71e277611fbfa8c8589dbc80bc1`, workflow `43113929057`.
Canonical workshop: `/play/events/preview/`; mobile review:
`/play/events/mobile-review/`. This approved policy supersedes the historical
SUI proposal described below.

Entry is **5 native USDC on Sui**, with 80% of fees funding prizes and a 20%
organizer allocation before costs. First place receives at least 25 USDC when
there is an entrant; the organizer funds any shortfall. At registration close,
confirmed paid eligible NFTree holders set the ladder: 1–24 entrants pay first
place 100%, 25–49 pay 75%/25%, and 50+ pay 60%/25%/15%. Zero entrants means no
payout or subsidy. Payouts follow event completion and verified results. The
page discloses that individual prizes can fall when another place unlocks.

The page, calculator, local/downloaded drafts and isolated server draft handler
now use terms version 2, six-decimal USDC units and the same approved policy.
The additive production migration `20261111222359_arcade_event_usdc_terms`
preserves legacy records and private service-only access. No organizer, draft,
payment, score or award was created by this release.

All 29 focused tests passed. Canonical desktop and mobile checks verified the
prize ladder, calculator at 0/1/6/25/50/100 entrants, local save/reload and actual
JSON download. Document client/scroll widths match at 1348px desktop and 375px
mobile. Public API reports the exact policy with payment/scoring/awards false;
unauthenticated private actions reject with 401 and unsupported entry/run-start
actions reject with 404.

Inventory remains **513 static paths, 49 functions and five schedules**. Exactly
five workshop files and the isolated `arcade-events` package changed; all 508
other static files, all 48 other complete function records, schedules, runtime,
region overrides, build settings and protected environment fingerprints were
preserved. Approved artwork, try-on, wallet and game code are unchanged.

Release and validation records: `docs/canopy-crown-usdc-release-20261111.json`,
`docs/canopy-crown-usdc-validation-20261111.json`,
`docs/canopy-crown-usdc-api-validation-20261111.json` and
`docs/canopy-crown-usdc-database-validation-20261111.json`. Browser screenshots
and the real exported draft are in `docs/validation/canopy-crown-usdc-20261111/`.

The approved event proposal and design are published. Registration remains
closed pending schedule, organizer authorization/recipient, guaranteed funding,
payment receipts, trusted tournament scoring and permanent cosmetic unlock
integration. Saving a draft cannot launch the event. Future releases must
capture a fresh full published inventory.

---

# Historical production — approved Canopy Crown ’89 artwork, 2026-11-11

Locked preview release `6af4e675bad4dee995a99806`, source
`ac34030d613ebdcb7ca49544194425c7fb9d18da`, PR #145, workflow
`43108591709`. Finished try-on: `/play/events/profile-cosmetics/`;
mobile review: `/play/events/profile-cosmetics/mobile-review/`;
event workshop: `/play/events/preview/`.

The approved Contender and Champion artwork now replaces the earlier sample
frames. Contender has no belt; Champion has the championship belt. Both carry
Canopy Crown ’89 and TREE TOKEN · SUI branding. Photo upload stays local, with
zoom/position controls, small profile examples, and 1024px profile/transparent
frame PNG downloads. A cached silhouette mask prevents the photo from leaking
outside the illustrated frame. Original artwork bytes are preserved.

Actual canonical-page browser checks passed: synthetic photo selection,
maximum zoom/position, reset and both PNG export formats. Desktop viewport
1363px has 1348px client/scroll width; mobile iframe has 375px client/scroll
width and a 307×52px photo control. Both real downloaded PNGs are 1024×1024
RGBA with transparent corners; the frame download also has a transparent center.
Workshop uses the approved title and hides this collection for other planned
games. Six event tests, six renderer cases, independent exterior-pixel checks,
and both required GitHub checks passed. Records:
`docs/canopy-crown-profile-validation-20261111.json` and
`docs/canopy-crown-profile-release-20261111.json`.

Fresh inventory preserved all 49 backend function records, five schedules,
and runtime/provider/build/protected-environment fingerprints. Total 513 static
paths: 503 unchanged, eight workshop presentation/helper paths changed, two
approved PNGs added. Existing game and wallet/payment JavaScript is unchanged.

This completes the approved design and try-on preview. Tournament entry,
payments, ranked scoring and earned unlocks remain closed. The previous 5 SUI
entry and 25 SUI-or-80% winner rule remain unchanged in the closed workshop.
Peter has asked about 5 native USDC on Sui and second/third prizes; these are
under discussion, not approved or implemented. The recommended alternative
is 80% of fees to a shared prize pool, second place at 25 paid entrants and
third at 50. Currency, minimum-prize redenomination and the full payout ladder
must be agreed before checkout rules change. Future releases capture a fresh
published inventory.

---

# Current production — photo-first event cosmetic review, 2026-11-11

Locked deploy `6af4c09480dca6c4a8ad75d7`, source `ea81a2de80eacb00e60aaf384fec2878ea7d370f`, PR #143. Review `/play/events/profile-cosmetics/`, mobile-width review `/play/events/profile-cosmetics/mobile-review/`; workshop concepts updated at `/play/events/preview/`. Cosmetic approval and permanent ownership unlocks are still pending.

Replaces poster medallions and tiny ribbons/lettering with a thin canopy frame, compact lower-right hero-face emblem and gold champion profile kit. Photo remains prominent; decoration stays inside the circular social crop. New try-on uses local-only photo upload/crop controls and actual 48/80/128px examples. No photo data is uploaded or stored on a server. The existing workshop publisher also includes all new renderer dependencies/routes.

Validation: upload/reset tested in browser using a synthetic photo; desktop 1363px has 1348px document width; mobile content/scroll width 375px and photo label 307×52px. All nine small examples have exact 48/80/128 canvas/CSS widths at desktop. Separate raster check using @napi-rs/canvas 0.1.80 reports zero opaque pixels outside the social circle, transparent corners and unchanged center photo pixels for all three compositions: `docs/event-profile-cosmetics-render-validation-20261111.json`. Existing event-rule and required production-snapshot checks pass. Workshop eligibility still prompts signed-out users correctly and entry remains disabled.

Fresh baseline `6af4a8a16b5775b6f672ecb0` preserved all 49 complete backend records, five schedules and runtime/provider/build/protected-environment fingerprints. 511 static paths; 504 unchanged, 2 workshop presentation paths changed, 5 review/renderer paths added. No Profile Studio, game, wallet, payment, eligibility, database or backend package changes. Release: `docs/event-profile-cosmetics-release-20261111.json`; workflow `43086635932`. Future releases capture fresh published inventory.

---

# Current production — NFTree-only tournament foundation, 2026-11-11

Locked deploy `6af4a8a16b5775b6f672ecb0`, source `6994fb2fac05dcea36d694b4e8a70202dd6af701`, PR #141. Review page `/play/events/preview/`; isolated handler `netlify/event-functions/arcade-events.ts` at `/api/arcade-events`.

Adds authenticated, uncached canonical NFTree eligibility checks (direct and wallet-controlled Kiosks), plus authorized organizer server draft save/load. Private organizer allowlist starts empty pending Peter's explicit management wallet. Entry collection, tournament run starts, scoring and cosmetic unlocks remain closed/unintegrated. The shared holder guard is prepared for fresh checks before future payment and each ranked run. Cosmetic concepts still await improvement/review.

Fresh baseline `6af47ccc900af8400ddb46b3` included other Arcade work. Preserved **all 48 existing complete backend records and all five schedules**, adding only `arcade-events` (49 total). Now 506 static paths: 502 unchanged, three workshop paths updated and one server-controls module added. Existing games, wallet code, Profile Studio and community tracking remain unchanged. Runtime/provider/build/protected-environment fingerprints verified. Release: `docs/arcade-event-foundation-release-20261111.json`; workflow `43070383514`. Future releases capture fresh inventory. The first-install release utility refuses to replace any existing event handler.

Validation: 15 focused tests plus existing NFTree ownership regression; required production-snapshot and STI regression workflows passed. Live configuration reports NFTree-only/entry off/scoring off, missing and invalid sessions reject with 401, unsupported entry/run actions return 404. Desktop 1363px and 390px mobile iframe checked; content/scroll width 375px, no overflow; signed-out holder and organizer controls display sign-in guidance; entry stays disabled. Positive authenticated ownership and organizer save tests use controlled fixtures; a real organizer-wallet round trip awaits allowlisting. Migration is installed, browser roles denied, and RLS enabled on all three new private tables. No organizer or paid event was seeded.

---

# Current production — scheduled event workshop preview, 2026-11-11

Locked deploy `6af3f56c6ea78991ef999584`, source `951fd28e0f90747cb80de11c74d7e4a5b5ee7862`, PR #137. Review page `/play/events/preview/`; source `production/arcade-events-static/index.html`, modules `scripts/arcade-events/{core,preview}.mjs`, stylesheet `styles/arcade-events-preview-v1.css`.

Adds a separate event-planning and cosmetic-concept review only. Entry remains disabled. No wallet, fee collection, server scheduling, score submission or permanent entitlement grant is connected. Existing Arcade event card and gameplay remain unchanged. Scope and remaining integration: `docs/arcade-events-design-20261111.md`.

Fresh inventory: 492 static paths, **all 487 prior static paths unchanged**, all 47 complete backend records, five schedules, runtime/provider/build configuration and protected environment fingerprints preserved. Release report: `docs/arcade-events-release-20261111.json`; workflow run `42962404360`. Future releases must capture fresh published inventory. `scripts/arcade-events/release.mjs` and its manual workflow permit preview routes only.

Validation: five event-rule suites plus required production-snapshot and STI regression workflows passed. Desktop (1363px) and mobile iframe (375px content, 375px scroll width) checked; original art loads, draft save/reload works, invalid ending dates reject, entrant estimator handles zero/100 entrants, game planning choices update, and entry remains disabled. Validation record: `docs/arcade-events-validation-20261111.json`.

---

# Current production — all illustrated borders fit their photo edges, 2026-11-10

Locked deploy `6af3bb0fbd70015aaa06efb8`, source `f0e0a36c0d9d9635a3314d02efa2f25e7cf8b550`, PR #136. Active page `production/profile-border-fit-static/index.html`; script `scripts/tree-profile-studio-v16.js`; frame silhouette helper `scripts/profile-border-fit.js`; game art helper `scripts/profile-game-art.js`; existing stylesheet v9 unchanged.

Leafy Canopy, Christmas Lights and Autumn Glow now use their actual illustrated outer contour to clip the photo underneath their rim. Original bulbs/leaves are retained. Downloaded 1024px PNGs using one high-contrast diagnostic photo show zero photo pixels outside all three frames and transparent corners. Classic Gold and Canopy Mint exports are pixel-identical to baseline. Validation: `docs/profile-border-validation-20261110.json`.

The original Canopy Breaker arcade artwork and Root Rage boss action are live, all nine ecosystem choices including approved Deadfall Run are present, and owned NFTs precede TREE Ecosystem. Existing wallet/session/ownership/payment behavior is unchanged.

Fresh inventory preserved: 487 static paths (486 unchanged at production promotion), all 47 complete backend records, five schedules and runtime/provider/build/protected-environment fingerprints. Release: `docs/profile-border-fit-release-20261110.json`. Future releases capture fresh published inventory using `scripts/profile-border-fit/release.mjs`.

---

# Current production — approved ninth Deadfall Run badge, 2026-11-10

Locked deploy `6af3b401d0193c86219abb02`, source `1be865bd768123d2e5cc1fcc02e95c9e96884f00`, PR #135. Active page `production/profile-deadfall-static/index.html`, script `scripts/tree-profile-studio-v13.js`, helper `scripts/profile-deadfall-art.js`; existing stylesheet v9 unchanged.

Adds the approved bright purple truck with lowered title as ninth ecosystem badge. The other eight live badges are unchanged. Pending original Canopy Breaker and Root Rage boss artwork remain in the separate v12 game-art preview. Live badge selection, exact nine-choice count and frame PNG export verified.

Fresh release preserves 479 static paths (476 unchanged), all 47 complete backend records, five schedules and runtime/provider/build/protected-environment fingerprints. Source and release record: `docs/profile-deadfall-release-20261110.json`. Future releases use fresh published inventory; utility `scripts/profile-deadfall/release.mjs`.

---

# Current production — clear game badges and mobile photo upload, 2026-11-10

Locked deploy `6af3ab2cd3c66da0f6847165`, source `6258bbaeeef5295294ed8bf34714bf6d268900be`, PR #132. Active page: `production/profile-ecosystem-static/index.html`; script `scripts/tree-profile-studio-v11.js`; stylesheet `styles/tree-profile-studio-v9.css`.

Photo picker is full-width gold, 60px tall on mobile. At 390px viewport the document is 375px wide with no horizontal overflow. Native file chooser opens. Canopy Breaker and Root Rage use distinct named SVG medallions readable in the compact picker; frame export reports success. TREE Token renamed; generic NFTree, duplicate Thickquidity and Sui emblem choices removed. Owned NFTrees remain above Partners. Ancient Oak retains its 48px lift.

Fresh inventory preserved: 473 static paths, 472 unchanged at production promotion; all 47 complete backend records, five schedules and runtime/provider/build/protected environment fingerprints unchanged. Release record: `docs/profile-ecosystem-upload-release-20261110.json`. Future releases capture a fresh published baseline using `scripts/profile-ecosystem/release.mjs`.

---

# Current production — NFTrees before Partners, 2026-11-10

Locked deploy `6af39467220a8ff936b957ea`, source
`4e002623565a0bcf197e272e3785ee7ee94b6e84`, PR #130.
Active Studio: `production/profile-nftree-order-static/index.html`,
`scripts/tree-profile-studio-v9.js`; existing styles-v8, partner-medallion and
access-v4 are unchanged.

The existing owned-NFTree bottom-badge panel now sits immediately after TREE
Ecosystem and before Partners. Order is None, TREE Ecosystem, NFTs, Partners,
November, December. Desktop preview and340-CSSpx layout verified this exact DOM
order;337px document width. No badge selection, photo, ownership, session, wallet,
payment, border or artwork behavior changes. Syntax and required production
snapshot checks pass. No new tests added for this small presentation reorder.

Fresh baseline `6af3942619ebbfb53d7765fd`;463 static paths,462 unchanged at promotion.
All47 complete backend records, five schedules and runtime/provider/build and
protected environment hashes preserved. Release/validation record:
`docs/profile-nftree-order-release-20261110.json`. Future releases must capture
fresh published inventory; utility `scripts/profile-nftree-order/release.mjs`.

---

# Current production — official partner badges, 2026-11-10

Locked deploy `6af39210476c85cf56dbd130`, source
`d866f59aa3cc8f85d1db4272cbe04c9fa7756633`, PR #129.
Active Studio source: `production/profile-partners-static/index.html`,
`scripts/tree-profile-studio-v8.js`, `scripts/profile-partner-medallion.js`,
`styles/tree-profile-studio-v8.css`. Existing access-v4 and all wallet/payment
code are unchanged. The compact wallet controls and bottom NFTs panel remain.

Partners adds one official SuiDex handshake (1080px transparent Media Pack PNG)
and one official Kelpie on-dark emblem. Original assets are stored unchanged;
extra renderer/thumbnail padding preserves the full marks inside round gold rims.
Both select as bottom medallions, retaining the uploaded profile photo. Other
medallion rendering uses the original default and all other artwork stays intact.

Seventeen existing regressions passed. Desktop and340-CSSpx preview verified;
actual1024x1024 RGBA exports for both have transparent centers/corners and opaque
badge regions. No actual wallet signing/payment or user photo upload. Asset source
and validation details: `docs/profile-partner-logos-design-20261110.md`,
`docs/profile-partner-logos-release-20261110.json`,
`docs/profile-partner-logos-validation-20261110.json`.

Fresh baseline `6af391a15fc90f558550dfe6`;461 static paths,460 unchanged at promotion.
All47 complete backend records and five schedules plus runtime/provider/build and
protected environment fingerprints preserved. Use fresh published inventories;
release utility `scripts/profile-partners/release.mjs`.

---

# Current production — NFT artwork as bottom badges, 2026-11-10

Locked deploy `6af38cfd5ab474aae2a0cddf`, source
`24edebbae97333e854fa8536e28337b11d3021b9`, PR #128.
Active Studio: `production/profile-nft-badge-static/index.html`,
`scripts/tree-profile-studio-v7.js`, `scripts/profile-studio-access-v4.js`,
`styles/tree-profile-studio-v7.css`.

NFTs is back below the other badge collections. Actual owned NFTree thumbnails
are selectable round bottom medallions; uploading the profile photo remains a
separate control and selecting an NFT never replaces that photo. The oversized
wallet instructions/navigation buttons are replaced by compact connection and
local sign-in controls. Existing Arborist Trials lift and other artwork remain.

Reproduced and fixed the screenshot wallet's Kiosk ownership error: NFTs are
reached through owned Kiosk Item dynamic-object-field values, with canonical type
and matching Item/object/metadata IDs, rather than expecting direct Kiosk ownership.
Bounded workers progressively show verified items; failed Kiosks cannot hide
separately verified artwork, and exports still await/recheck current holdings.
Existing session/expiry/sign-in guards remain. Read-only live lookup found three
canonical NFTrees (two direct, one Kiosk), no partial errors; sample image200/CORS*.

Seventeen focused tests passed, including uploaded-photo preservation and bottom
medallion placement. Desktop preview showed the compact wallet and bottom NFTs
panel;340 CSSpx mobile document337px, wallet section174px. No real-wallet signing,
payment or user-photo upload. Details: `docs/profile-nft-bottom-badge-design-20261110.md`,
`docs/profile-nft-bottom-badge-release-20261110.json`,
`docs/profile-nft-bottom-badge-validation-20261110.json`.

Fresh baseline `6af38c4ae461c7fd2c8e5ebd`;455 paths,454 unchanged at promotion.
All47 complete backend records, five schedules and runtime/provider/build and
protected environment hashes preserved. Always capture fresh baselines; release
utility `scripts/profile-nft-badge/release.mjs`.

---

# Current production — in-place Profile Studio sign-in, 2026-11-10

Locked deploy `6af388bc2cee7668d2bdf882`, source
`a7633354886828a8474915fb26705c450e6bcd2d`, PR #127.
Active Studio: `production/profile-signin-static/index.html`,
`scripts/tree-profile-studio-v6.js`, `scripts/profile-studio-access-v3.js`,
existing `styles/tree-profile-studio-v5.css`.

Sign in here replaces the redirect to Arcade. Existing valid shared Arcade sessions
restore silently without another signature. Local sign-in uses the same wallet
adapter and challenge/session/status endpoints, persists the exact server expiry
under the same shared storage key, and is reusable by Arcade. Expired sessions or
a remembered Studio wallet can restore wallet identity only; earned badges still
require current authentication. No check-in, payment, wallet SDK or TTL change.

Fourteen focused tests passed for shared-session reuse, local sign-in, expired
identity restore, rejection, account changes, duplicate clicks including pending
refresh, ownership/Kiosks/transfer/outage and non-destructive focus. Desktop and
340-CSSpx signed-out UI checked. Real-wallet signing was not performed. Detailed
design: `docs/profile-studio-signin-design-20261110.md`.

Fresh baseline `6af3876a3c2cbc34e58e5f83`;451 paths,449 unchanged at promotion,
all47 complete backend records and five schedules plus runtime/provider/build
and protected environment fingerprints preserved. Records:
`docs/profile-studio-signin-release-20261110.json` and
`docs/profile-studio-signin-validation-20261110.json`.
Use fresh complete baselines; utility `scripts/profile-signin/release.mjs`.

---

# Current production — visible NFTree picker and Trials artwork, 2026-11-10

Locked release `6af385eb6da682188cf300e3`, source
`0b6bdb854dce8e993945660223f78934de799781`, PR #126.
Active Studio source: `production/profile-discovery-static/index.html`,
`scripts/tree-profile-studio-v5.js`, `styles/tree-profile-studio-v5.css`.
The existing `scripts/profile-studio-access-v2.js` is unchanged.

Your NFTrees is now a static, highlighted selector before all other artwork,
initialized before wallet discovery finishes, with connect/refresh controls and
a prominent shortcut beside wallet status. This supersedes the earlier selector
that appeared below every seasonal badge. Arborist Trials alone moves up 72px
within the 1024px composition to clear the border. All other artwork placements
and actual NFTree ownership/monthly badge requirements remain unchanged.

Desktop preview verified shortcut navigation, signed-out picker, and clear Trials
logo separation. Mobile 340 CSSpx: document337px and picker267px, no overflow.
Existing ten focused checks passed; required production-snapshot passed. No live
wallet connection, signature or payment. Full preservation records and final live
visual validation: `docs/profile-studio-discovery-release-20261110.json` and
`docs/profile-studio-discovery-validation-20261110.json`.

Fresh promotion baseline `6af3858856d2b81eba715c06` had448 static paths; only main
Studio HTML changes,447 paths preserved. All47 complete backend records and five
schedules, provider/runtime/build configuration and environment hashes remain
exact. Continue using fresh baselines; utility `scripts/profile-discovery/release.mjs`.

---

# Current production — owned NFTrees in Profile Studio, 2026-11-10

Locked deploy `6af3843998541eb5599dee67`, source
`89f5b30e64a4c5a40cf62f93dadd7559b2c93fa4`, PR #125.
Active Studio source is now `production/profile-feedback-static/index.html`,
`scripts/tree-profile-studio-v4.js`, `scripts/profile-studio-access-v2.js`,
`styles/tree-profile-studio-v4.css`. Header and all three navigation entries from
PR #124 remain unchanged. All 47 backend function records and five schedules,
runtime/provider/build settings and protected environment hashes preserved.

Sui emblem and Tree Hero are in TREE Ecosystem. Free artwork no longer repeats
category labels. Locked monthly artwork remains fully visible with an explicit
lock explanation. Wallet identity, Connect/change wallet, Refresh collections and
Arcade sign-in controls are now above the editor. Shared Arcade session parsing
accepts its existing opaque token format and supports legacy sessionStorage;
server authentication and existing one-hour expiry still control earned badges.

The earlier six synthetic rarity-holder emblems are superseded by Your NFTrees:
actual canonical NFT artwork, name and rarity from the connected wallet's direct
and supported Kiosk holdings. Public ownership requires wallet connection; monthly
awards additionally require the authenticated Arcade session. Ownership refreshes
before every NFT export. Account change, transfer or verification failure revokes
access. Same-wallet focus refresh preserves the selected artwork. Remote images
load anonymously with CORS to preserve canvas export; the sample Pinata gateway
returned Access-Control-Allow-Origin: *.

Validation: focused direct/Kiosk metadata and artwork, opaque session restoration,
monthly authorization, transfer/outage revocation, in-flight account change and
same-wallet focus regression checks. Desktop browser verified the visible wallet
panel, clean categories, eight locked monthly choices, no synthetic holder buttons
and the signed-out Your NFTrees explanation. A 340 CSS-pixel layout check passed.
No real-wallet connection/signature/payment was performed; authenticated behavior
uses controlled tests. Release records and limits are in
`docs/profile-owned-nftrees-release-20261110.json` and
`docs/profile-owned-nftrees-validation-20261110.json`.

Use a fresh current published baseline for every future release. Never publish
the historical root snapshot. Utility: `scripts/profile-feedback/release.mjs`.

---

# Current production — Profile Studio access and navigation, 2026-11-10

Locked deploy `6af3818fdc888d00cdad3d5f`, source
`9667681f8f22ac54032be304fb40aa836a4ae97e`, PR #124.
441 static paths, all 47 complete backend function records and five schedules.
Fresh baseline `6af38002595dc15f8d7529aa`; 434 static paths preserved byte-exact.
Only four main HTML pages and three new Studio asset versions changed on promotion.
Full runtime/provider/config/build and protected environment fingerprints preserved.

Active Studio source: `production/profile-medallions-static/index.html`,
`scripts/tree-profile-studio-v3.js`, `styles/tree-profile-studio-v3.css`,
`scripts/profile-medallion.js`, `scripts/profile-studio-access.js`.
Navigation sources: `scripts/profile-site-nav.js`,
`scripts/profile-studio-entrypoints.js`, `styles/profile-site-navigation.css`,
`production/profile-entrypoints-static/{home,command,arcade}.html`.
Existing guided Arcade scripts from PR #123 remain active and unchanged.

Square ecosystem/partner art becomes circular gold-rimmed medallions in picker
and exported PNG. Sovereign City is now included from the user-supplied original;
the earlier pending-artwork note below is superseded. Monthly designs are locked
previews until earned for the authenticated wallet. A separate six-rarity holder
collection requires exact current canonical NFTree ownership (direct and supported
Kiosks), and revokes on transfer/expiry/account changes. Restricted exports refresh
verification. Existing one-hour Arcade session and payment approvals remain intact.

Studio now has the homepage header; homepage has a prominent feature and menu link;
Arcade has a Studio destination immediately after Badge Collection; Command Center
has a Studio navigation link. All original scripts on these three pages are exact.

Ten focused tests passed, actual transparent round-artwork PNG inspected, desktop
published navigation/artwork verified, and 340 CSS-pixel mobile menu tested.
Authenticated access/transfer/race cases use controlled mocks, plus real read-only
GraphQL schema/type/rarity checks. No live-wallet signing or payments performed.
Records: `docs/profile-studio-medallions-live-release-20261110.json`,
`docs/profile-studio-medallions-validation-20261110.json`,
`docs/profile-studio-access-design-20261110.md`.
Use a fresh complete published baseline for future releases; never replace it with
the historical root snapshot. Release utility: `scripts/profile-medallions/release.mjs`.

---

# Current production — guided Arcade and Profile Studio, 2026-11-10

Locked deployment `6af37ace6ec0f06da74b724f` publishes the coordinated guided
Arcade and Profile Studio update from source commit
`0f773ec5356164f46a69e4aca8ccfaf6d0dcd3d9`, PR #123.

Active sources:
- Arcade: `production/arcade-guided-static/index.html`
- Core integration: `scripts/arcade-daily-growth-guided.js`, campaign/social
  `*-guided.js` siblings, `scripts/arcade-guided-v2.js`, `scripts/arcade-share-builder.js`
- Studio: `production/profile-studio-v2-static/index.html`,
  `scripts/tree-profile-studio-v2.js`, `styles/tree-profile-studio-v2.css`
- New transparent overlay assets: `assets/profile-studio/`

One compact daily/monthly summary stays above the navigation. Monthly Progress
replaces This Month. The main starter guide separates free attendance,
optional follow, game choice and coordinated three-style sharing from the
optional existing First Round bonus badge and quiz. Legacy badge requirements
and previously earned progress remain unchanged. Telegram is a working
community link rather than a pending verification task. Voting choices are
browseable while signed out; submission remains authenticated and limited.

Share graphics use original game artwork, with PNG/native-share and prefilled
X composer options. No automatic publishing or invented score/result. Current
saved Garden result stamps and Tree Force participation have distinct labels.
The API does not expose consistent score receipts, so cards do not assert scores.

Profile Studio adds TREE logo/Thickquidity/NFTree artwork, original VICTORY and
BOOM power-up art, and a separate Sui emblem. Autumn Glow and Christmas Lights
use real illustrated overlays. Leafy Canopy and Sui emblem are independent.
Classic Gold, Canopy Mint and the badge collection design are unchanged.
Sovereign City artwork was not present in current Tree Force assets/bundles
or accessible source searches; that item remains pending the original asset.

Session regression repeatedly navigated all seven tabs without signing or
check-in calls, preserving the same valid stored session. Transient restore
hides actionable sign-in UI; one-hour expiry remains and explicitly states
saved attendance stays saved. The user's original real-wallet prompt was not
reproduced in a live signed-in browser; no expiry/security weakening is claimed.

Validation: five focused tests, desktop and 340-CSS-pixel zoom-based layout
checks, actual three-style game share PNG export, local-image profile loading,
1024px transparent frame and composed-photo downloads inspected. No real-wallet
sign-in/payment or social publishing performed. Details and full inventory:
`docs/arcade-guided-validation-20261110.json`, preview and live release records.

Fresh promotion baseline `6af37a24db5b4154a0999951` had 429 static paths.
Promotion changes only `/play/index.html` and `/play/profile-studio/index.html`;
427 other static paths, all 47 complete function records, five schedules,
provider/runtime/build settings and protected environment fingerprints remain
exact. Initial review added14 paths to the prior415 without altering those paths.
Capture a fresh complete live baseline before future work; never publish the
historical root snapshot over current production.

---

# Current production — Know Your TREE dropdown fix, 2026-11-10

Locked deploy `6af370678cf2aa50165d807a` fixes quiz answer browsing on `/play/`.
Source commit `6479a1236531e6a8286be32357a01662f4ca344a`, PR #122.
Only `/scripts/arcade-quest-campaigns.js` changes, from repository source
`scripts/arcade-refresh/arcade-quest-campaigns.js`. Answer selects remain
usable while signed out, before saved progress loads, and after this week's
stamp. Submission still requires the existing verified session/progress and
weekly eligibility. Accessible text beside the form explains each state.

Three focused tests passed. All three selections were changed successfully
in both isolated `/play/quiz-preview/` and live `/play/#campaigns`; signed-out
submission remains disabled. No real-wallet scoring/credit submission was
performed. Session, API, payment, scoring and reward logic are unchanged.

Fresh main baseline `6af3701ad1b172340c881dcc` had 415 static paths;
414 remain exact, all 47 full function records and five schedules are
preserved, with runtime/build/environment fingerprints intact. Preview added
three isolated review paths without changing the prior 412 paths. Records:
`docs/arcade-quiz-release-20261110.json`, preview release and validation JSON.

The active Arcade page and Profile Studio remain the seasonal sources below.
Capture a fresh complete inventory before every deployment; never publish
the historical root snapshot over current production.

---

# Current production — seasonal Arcade and Profile Studio, 2026-11-10

Locked deploy `6af36decd5317e3867e86e8f` publishes the seasonal Arcade UI on
`/play/` and the local photo tool at `/play/profile-studio/`. Frontend source
commit `a93907cfaa55b2517966deb2dda58428369def2c` is in PR #121.

The active Arcade page source is `production/arcade-autumn-static/index.html`.
Its presentation modules are `scripts/arcade-seasonal-data.js` and
`scripts/arcade-seasonal-v1.js`, layered on the unchanged navigation module.
Profile Studio source is `production/profile-studio-static/index.html`,
`scripts/tree-profile-studio.js`, and `styles/tree-profile-studio.css`.

November/December retain four existing attendance goals (3/7/14/21 days),
with Autumn Hero/Christmas Hero at 21. December is an upcoming collection
until December 1 UTC. Campaigns and Community use open scrolling sections;
attendance has a persistent visible callout; Month badges precede the calendar.
Profile Studio offers local photo crop, four borders, nine badge decorations,
three ecosystem artwork choices and 1024px PNG/profile-frame downloads.
Selecting artwork never awards an achievement.

Fresh promotion baseline `6af36ba4757ed7f4d9bd47c5` had 412 static paths.
Promotion changes only `/play/index.html` and the seasonal stylesheet;
410 other paths, all 47 complete backend records, five schedules, runtime,
build settings and protected environment fingerprints remain intact.
The staged preview added 16 paths while preserving all prior 396 paths.
See `docs/arcade-autumn-release-20261110.json`, the preview release record,
and `docs/arcade-autumn-validation-20261110.json` for inventory and evidence.

Desktop and 340-CSS-pixel narrow layout checks passed. Actual local-photo
loading and PNG downloads passed; exported alpha and 1024px dimensions were
inspected. Three focused Node tests passed. Original wallet/payment/game/
quest scripts remain byte-exact; signed-in actions and payments were not
exercised. The 25 SUI Tree Force event remains coming soon, entries closed.
Capture a fresh full current baseline before every release. Never publish
the historical root build as current production.

---

# Current production — Arcade history restoration, 2026-11-10

Locked deployment `6af3618b197365bd03c62936` corrects Back/Forward restoration
for the visible Arcade navigation. Source `0fd80495eff1a93d5c2dfff1e73f32e780da761d`
is in PR #120. The fresh baseline is `6af35ef0c1679f00c601ca0e`.

Only `/scripts/arcade-navigation-v1.js` changes. All 395 other static paths,
47 complete backend records, five schedules, runtime/build settings and
protected environment fingerprints are preserved (396 total static paths).
The full current inventory is
`docs/arcade-navigation-history-fix-release-20261110.json`.

The main page remains `production/arcade-navigation-static/index.html`.
Fresh /play/ defaults to Games; Daily → Back restores empty-hash Games;
Forward restores Daily without adding a new history entry. The live browser
regression evidence is in `docs/arcade-navigation-history-regression-20261110.json`.
Capture a fresh complete baseline before every future release.

---

# Current production — visible Arcade sections, 2026-11-10

Locked deployment `6af35ef0c1679f00c601ca0e` publishes the visible section menu
and upcoming 25 SUI Tree Force challenge on `/play/`. Source commit is
`75147f406d96d0623514e6b091f9047765d44267`, PR #120. The active page source is
`production/arcade-navigation-static/index.html`, with presentation assets
`scripts/arcade-navigation-v1.js` and `styles/arcade-navigation-v1.css`.

Fresh promotion baseline `6af35dfcb412ba20353c478c` contains 396 static paths,
47 backend functions and five schedules. Only `/play/index.html` changes;
all 395 other paths and exact function/package/runtime/provider records,
schedules, build settings and protected environment fingerprints are preserved.
See `docs/arcade-navigation-release-20261110.json` for the full current inventory.
The earlier review added `/play/navigation-preview/` and the two new assets
without changing any existing paths.

Games is the default. Daily, Campaigns, Community, Events, This Month and
Badge Collection are available without opening an outer disclosure. Full
calendar/monthly progress is under This Month. Original wallet, payment,
quest and game JavaScript stays unchanged. Event entries remain closed and
dates unset. Functional, keyboard/history and 340-CSS-pixel narrow-layout
checks are recorded in `docs/arcade-navigation-validation-20261110.json`.

Before every future release capture a fresh complete live inventory. The
historical root snapshot build must not replace current production.

---

# Current production — homepage ecosystem refresh, 2026-11-07

Deployment `6aef8152b93ffa0224e1f0cd` refreshes the homepage with live TREE Force ’89,
Canopy Defense and Canopy Breaker previews, full App/Arcade/NFTree/Rewards
entry cards, clearer access and purchase wording, and grouped Resources navigation.
The hero video, contribution dialog and five existing market nodes and requests
are preserved. All five figures loaded in browser checks; desktop and narrow
454/340 CSS-pixel layouts were checked without horizontal overflow.

Source `223004ee3ac7f8300df6a0e418c3113240dbc6e2` uses the newly captured current
347-path baseline `6aef7c5589af8c6d5a21ce78`. Only `/index.html` is replaced;
`/scripts/homepage-refresh.js` and `/styles/homepage-refresh.css` are added,
bringing the complete inventory to **349 static paths**. All 43 complete backend
records, five schedules, runtime settings and protected environment fingerprints
match. See `homepage-refresh-release-20261107.json` for the complete inventory.
Capture this release before future publication. The root historical snapshot
and manifest remain intact; the active homepage source overlay is in
`homepage-refresh-static/index.html`. Never replace production with the old root
snapshot build. No transaction or wallet module was changed.

The market resilience and preservation checks pass, as do both required GitHub
workflows. The optional legacy `homepage-simple-source` test still asserts old
Vite asset-import syntax in unchanged `scripts/home-v2.js`; this pre-existing
source assertion is recorded separately from current browser behavior.

---

# Current production — supplied rewards artwork, 2026-11-07

Locked deployment `6aef79ac2b3345f579dd4e3e` replaces the rewards card image with Peter's supplied `5115.jpg`, stored byte-for-byte as `/rewards/nftree-rewards-hero.jpg`. Source `755a77bb3dc8b4642f89b7c31fbf57ea34f9fb29` is merged in PR #91. TypeScript/build passes and preview framing was visually checked. All 330 prior paths remain, with only `/rewards/index.html` replaced and eight assets added (338 total). All 43 backend records, five schedules and protected environment fingerprints match. See `nftree-rewards-release-20261107.json` for the complete current inventory. Capture this deployment before future releases.

---

# Current production — rewards character framing, 2026-11-07

Locked deployment `6aef77ffb97eb2200655b411` anchors the rewards illustration to its top edge, keeping the character's head and raised hand visible. Source `664f152938428d811aea699d5cf85cb46ac12b5a` is merged in PR #89. Build passes and the preview was visually checked. All 322 previous paths remain, with only `/rewards/index.html` replaced and eight new hashed assets (330 total). All 43 backend records, five schedules and protected environment fingerprints match. The complete current inventory is in `nftree-rewards-release-20261107.json`; capture this deployment before future releases.

---

# Current production — rewards background video, 2026-11-07

Locked deployment `6aef763bf1c54c76ba751d1c` restores the original TreeDrop video at `/rewards/`, with pause/resume, reduced-motion support and a dark overlay. Source `9e487c34a49798a9910b3996eb74b0959696490f` is merged in PR #87. All 314 prior static paths, 43 complete backend records, five schedules and protected environment fingerprints were verified unchanged, except the rewards HTML entry. Eight hashed assets bring the total to 322 paths. TypeScript/build and all 40 application checks pass; preview playback and pause/resume were checked in a browser. The current inventory is in `nftree-rewards-release-20261107.json`. Capture this current deployment before future releases.

---

# Current production — native NFTree Rewards, 2026-11-07

Locked deployment `6aef6c32cb53f14a782ffc71` serves the native NFTree Rewards
page at `https://tree-token.xyz/rewards/`. Reviewed source is
`4e28e7bafd32ba08aeeacded2f1784fdf86dc28a`, merged in PR #84 as
`7468d9557d34b63e9da5436cf0987df6f61997cf`.

The release preserves **all 43 complete backend package/provider/runtime/route
records, five scheduled jobs, protected environment fingerprints, and every
previous static path**. There are 314 static files: only the two existing
homepage and Arcade HTML files changed, with native reward bundles and a small
homepage entry script added. No existing backend was rebuilt and no reward
transaction was signed or executed. See `nftree-rewards-release-20261107.json`
for the complete current inventory and validation. Earlier manifests and build
snapshots below remain historical recovery material; they do not contain the
complete current 314-file/43-function deployment.

`rewards-app/` contains the pinned source for holder claims, verified ownership
snapshots and the direct-distribution manager. Build its own package with
`npm ci --ignore-scripts` and `npm run build`, then use a newly captured current
preservation baseline for any future publication. Never deploy an old root build
as a replacement for the current site or rebuild unrelated functions.

TreeDrop's root now forwards visitors to the native page through a fixed,
serve-time head snippet (`Native NFTree Rewards entry`, ID `0`). Its original
published deployment `6a89d2b2ceda1c578f9baa02`, seven static files and two backend
packages remain intact and locked. An attempted server-redirect candidate was
stopped when Netlify requested unavailable older function archives; it was never
published. The forwarding source is `scripts/treedrop-native-entry.html` and four
focused checks cover its fixed destination, query/hash preservation, API exclusion
and JavaScript-disabled fallback. The private TreeDrop repository also retains
root/index server redirect rules for future builds. Current forwarding is not an
HTTP 301 response; the browser follows the fixed native destination immediately.

Validation passed: 40 application checks, 15 preservation/redirect checks, four
entry forwarding checks, TypeScript, production app build, desktop and narrow
340-CSS-pixel browser layout, homepage/Arcade links, wallet picker, sponsor form,
manager gate and canonical redirects. Read-only Mainnet tests validated existing
receipts, every registered token's decimals, a complete 1,420-NFT snapshot with
zero unresolved owners, original-package SUI claims and a four-token community
claim batch. SUI/community package families require separate wallet approvals.
Operator payout records are browser-local with export/import; gas sponsorship is
not enabled.

---

# Current preservation baseline — validation only, 2026-11-02 UTC

Authenticated read-only capture and verification protect published, locked deployment `6ae8112dce29c5db8b725ff0`: **288 static paths, 41 complete function records, five schedules, and 50 site Functions environment entries**. The captured records, canonical SHA256 sidecar, and validation report remain in the local ignored `.netlify/` directory. See `../docs/preserved-release-validation.md` for usage and API visibility limits. This records the current live state; it does not publish or synchronize the historical source/build manifest with all later feature releases.

`node scripts/release-preserved-production.mjs verify` fails if the publication, any complete backend record, schedule, runtime setting, static path/digest, or protected API-visible environment fingerprint changes. Capture requires an explicit expected deployment ID and refuses to overwrite a baseline. The script no longer permits the historical metric-package replacements or any publish/restore mode. No production changes were made by this maintenance work. Earlier sections below are historical records.

The version 2 local baseline is `.netlify/preservation-baseline-v2.json`. It excludes only the build-settings audit field `updated_at` from configuration equality, preserving that timestamp separately as an observation. All other settings retain aggregate and per-field hashes. Version 1 evidence is retained locally; its aggregate-only settings hash cannot reconstruct historical field-level differences. See the validation guide for the explicit version migration review.

---

# Historical production — validated VICTORY reward display, 2026-10-06

Deployment `6ac58a83cdbea77d7a4a7336` is published and locked. Source commit `359e39ec17b0b437606abe3275b42df2bbc01a79` (PR #53). This frontend-only follow-up removes fallback to legacy reward analytics: reward APR remains unavailable whenever the on-chain incentive validation fails. The regression fixture includes a legacy analytics object marked verified alongside unavailable incentives.

Only `/dapp/v3-workspace.js` changed from `6ac572a85dc967783eb08fb0`. All 38 exact function packages, 194-file inventory, runtime configurations and five schedules are preserved.

---

# Current production — V3 metrics and VICTORY rewards, 2026-10-06

Deployment `6ac572a85dc967783eb08fb0` is published in production context and locked after explicit approval. Reviewed source commit `a9d7486b250f46b537939798b4f13b8c1c3335fa` (PR #53).

Only `/dapp/v3-workspace.js` and the read-only `tree-v3-overview` handler changed. TVL and complete on-chain volume are independent of enriched APR validation. Trading fees and VICTORY emissions are shown separately, with their different denominators stated. Emission rates and reward end dates must match on-chain accounting; token prices and active TVL remain venue-provided estimates.

All 194 static digests, 38 function configurations and five schedules were verified. The other 37 function packages remain exact. The published V3 handler is archived in `production/functions`; the previous handler remains in `production/previous-functions` for rollback. All three candidate GitHub workflows, focused fixtures, live API checks and browser review passed. CI has returned to the production source-parity gate.

---

# Source parity verified — 2026-10-06

`npm run verify:backend-source` rebuilds all 38 handlers with the pinned Netlify packager and compares their executable files and bundled dependencies against the published archives. It also checks public route inventory and all five schedules. The check passed for deployment `6ac55dae44d5c8fe2f469850`; 34 focused recovery tests and the existing 24 production CI tests passed.

The source now restores the rotating three-question / 90-second Challenge, its test relays and rotation jobs, and the leaderboard refresh authorization response. The claim handler uses an isolated historical database adapter to preserve its production database preference and RPC behavior while the other Challenge handlers retain the newer adapter. Its compiled code matches after normalizing that adapter's source-label comment.

The comparison excludes Netlify-generated bootstrap, telemetry, and package metadata. It does not claim byte-identical ZIPs or authorize changing production runtimes, credentials, or publication. Keep the archived ZIPs as the release and rollback baseline. No production deployment or database mutation was made for this source restoration. Python 3 is required by the payload comparison, including CI.

---

# Current production — complete backend recovery, 2026-10-06

Deployment `6ac55dae44d5c8fe2f469850` is published in production context and locked. Source commit: `12d07ac0db1f50521043cd71bdb5032f93306336`. All 194 static files, 38 function packages, function configurations, and five schedules were verified against the approved release request.

Four original production packages are unchanged; the remaining 34 were reconstructed and validated on review deployment `6ac55ae1fefa47b10af44df6`. Direct leaderboard, full exposure, and behavioral badges completed successfully in review; all ten tabs opened, buy/sell quotes and wallet chooser worked, and Challenge retained three questions / 90 seconds. V3 metrics remain unverified and no wallet transaction was signed.

All 38 exact published ZIPs are now archived in `production/functions/` with SHA256 identities in `manifest.json`. Preserve these packages in future releases. The current source checkout alone is not a complete reproducible backend: recovered Challenge behavior and four restored function bundles must not be omitted by a rebuild. Production refresh credentials remain private in Netlify and are excluded from artifacts.

---

# Current production — Challenge claim correction, 2026-09-26

Deploy `6ab83984d79aa57ee13aadd3` is published and locked after PR #43,
merged commit `a185d1ecc40f40a844014cfd20f46b57a7d041bf`.

The September 22 Challenge award was immutably registered for 1,000 TREE, but
the browser had hard-coded the claim button, review, and success copy to say
50,000 TREE. `dapp/index.html` and `scripts/tree-knowledge-trial.js` now render
each award's recorded `amountRaw` and fail closed if that amount is malformed.
The claim path also passes the `Transaction` instance through simulation and
wallet approval without pre-building transaction bytes.

The `tree-knowledge-trial-claim` function now accepts the base64 `vector<u8>`
event representation returned by live Sui GraphQL, in addition to typed byte
arrays. This repaired post-claim reconciliation for transaction
`Ej9Wyaf8fWyLUf9sBAwu65wn2QWaVZYWkeY5DtfqyRvA`; the September 22 award is now
recorded as claimed. This release did not create or submit a Sui transaction.

All 194 static files were verified. The other 36 function packages and all five
schedules were preserved, while the exact updated claim-function ZIP is now
archived locally. Twenty focused tests, required CI, the protected candidate
inventory, live GraphQL verification, and production HTTP checks passed.

---

# Current production — Challenge funding panel, 2026-09-26

Deploy `6ab81d9ca3cdab704f81a86b` is published and locked after PR #41,
merged commit `ebeeb05732eef41432566c51ea2cf7fabea16bf2`.

Four public paths changed: `dapp/index.html`, `dapp/panel-router.css`,
`scripts/tree-knowledge-trial.js`, and the new
`dapp/challenge-funding-core.js`. The Challenge tab now exposes a funding panel
only to the designated funding wallet. The panel reads the live pool state,
warns when older scored awards may consume funding first, simulates the
deposit-only transaction twice, hands the `Transaction` instance to the wallet,
and waits for finalized effects.

All 194 static files were verified. All 37 function package/provider identities,
routes, runtime/invocation modes and five schedules were preserved. No backend
was rebuilt. Automatic publication remains locked. Fifteen focused checks,
production verification, the preview build, required CI, and a live browser
check passed. No Sui or TREE transaction was signed or submitted by the
assistant.

---

# Current production — STI wallet approval fix, 2026-09-24

Deploy `6ab52b651469a000c65232e3` is published and locked after PR #35,
merged commit `cb937a40855650d25ec1f30f45b75c5789396708`, reviewed source
`8ac47c26e96596307d4b8b77764a4bdb19ac7214`.

Only three public paths changed: `dapp/index.html`, `dapp/sti-widget.js`,
and `scripts/wallet.js`. STI now exposes explicit connect/manage controls,
requires an actual signer session, and separates asynchronous purchase review
from the final wallet approval gesture. Generic `sui` account metadata remains
compatible with the existing connection validation.

All 193 static files were verified. All 37 function package/provider identities,
routes, runtime/invocation modes and five schedules were preserved. Netlify now
serializes the documented 1024 MB and Ohio defaults explicitly in some function
records; both deployments report `cmh` and effective settings match. No backend
was rebuilt. Automatic publication remains locked.

53 focused checks passed, along with desktop/390px/320px approval browser tests
and required CI. The user reported a successful preview transaction; no
transaction was signed or submitted by the assistant. See
`sti-wallet-release-candidate.json`, `sti-wallet-release-report.json`, and
`current-release.json`. The previous STI bytes remain archived under
`sti-release-static/`. Historical STI inventory tests verify those archived
bytes, while current production verification uses the new manifest.

---

# Historical production — STI release, 2026-09-23

Deploy `6ab345e1b9c190b8487f1d7b` is published and locked after PR #32, merged commit `1fc415b63b2eeab0afc5a1ab8372085517a004b7` (candidate source `804d5d24c1007e9540c95d877a57c14d2d8ee8c9`). Native STI Stats includes the restored local index icon, basket segments, live Cetus STI/SUI price and index backing per STI. The reviewed native purchase route and safeguards remain intact; no third-party embed executes. Late Slush session restoration and preview Canopy reads were corrected before release.

All 193 static files are recorded in `manifest.json` and `current-release.json`. Both production and feature-preview builds now contain 193 unique files. All 37 existing production function packages, routes/configuration and five schedules were retained without rebuilding; only two exact function packages are available locally. Keep automatic production publishing locked and preserve running backend packages for frontend-only releases.

Validation: 56 focused tests, STI browser/visual QA at 1440/390/320 widths, six wallet-restoration scenarios, desktop/mobile nonblocking wallet picker checks, three bootstrap failure cases, required CI checks, production snapshot verification/build, exact hosted file inventory and eight changed public file hashes. Live V3, volume, liquidity and Knowledge Trial status APIs returned HTTP 200/ok. No transaction was signed or submitted. See `sti-verification-20260923.json` and the review evidence under `docs/sti-review/`.

The Canopy exposure/badge snapshots still return their pre-existing not-ready state. The unrelated legacy Arcade diagnostic remains non-blocking. The historical notes below describe earlier deployments and are not current release instructions.

---

# STI integration review — 2026-09-23

The STI branch includes current main through PRs #30/#31. Published file digests, release metadata, backend identities and schedules remain unchanged. Four original published files (`dapp/index.html`, `dapp/styles.css`, `dapp/interaction-bootstrap.js`, `scripts/wallet.js`) are archived under `production/live-static/`; the manifest now reads those copies to retain a reproducible production snapshot while the editable files contain the reviewed native STI integration.

`npm run verify:production` and `npm run build` verify/build the 189-file published baseline in `dist/`. `npm run build:preview` builds a separate 193-file candidate in `dist-preview/`, using public manifest paths (including supplementary assets), four explicit frontend overlays, and three explicit STI modules plus the local STI icon. `tests/sti-preview-build.test.mjs` checks every output digest and the complete candidate inventory.

Netlify Deploy Previews use only the separate public read proxy in `netlify/preview-functions/`. It accepts GET requests on explicit public endpoints, including Knowledge Trial status and the Canopy exposure/badge snapshots, and does not forward credentials or non-status actions. Existing production functions, schedules and state-changing APIs are not rebuilt. Knowledge Trial submissions and backend writes are deliberately unavailable in this review environment. STI quotes and unsigned simulations use the reviewed Mainnet path. Do not promote this review deployment or unlock automatic publication; an eventual production release must preserve all current backend packages and use a separately verified release inventory.

# Current production — 2026-09-23

Deploy `6ab31e7878c67aff72b0dc54` is published and locked from merged PR #30, source commit `dae05c8e9fdd675fb77caeac7e5507616b38cf98`. The V3 headline displays the verified SuiDex + Cetus + Turbos sum and fails closed. The only public-file change from the previous live release is `dapp/v3-workspace.js`. Knowledge Trial is preserved byte-for-byte; only the two read-only metrics functions were updated. All other 35 functions and five schedules are preserved. The STI Stats branch remains separate.

Validation: 24 focused tests, both GitHub workflows, production verification/build, live API and file-hash checks, and browser navigation checks passed. At verification, $16.46 + $59.692141830144 + $5.449790692352001 = $81.601932522496, displayed as $81.60. Stats navigation worked with its existing last-verified market snapshot fallback during a provider outage. See `current-release.json` and `verification-20260923.json`.

---

# Corrective release candidate — 2026-09-23

The release snapshot now reconciles all 189 files from locked production deploy `6ab219d0f2e18c9096895bf6`. The only intended public-file change relative to that deployment is `dapp/v3-workspace.js`: combine verified SuiDex, Cetus and Turbos 24-hour volume, reject missing/invalid values, and clear the headline while loading or on failure. Zero remains valid.

Knowledge Trial purchase verification, the live homepage/assets and litepaper are recovered byte-for-byte. 35 current backend packages and all five schedules must be reused, not rebuilt. Only tree-volume and tree-liquidity are updated: per-pool Cetus/Turbos coverage, bounded event pagination, and fail-closed incomplete coverage. Their reviewed source and exact packages are tracked under production/metrics-functions. None of the historical local ZIP archives are verified matches for the current packages. `release-baseline-20260923.json` records the live baseline; `manifest.json` describes candidate static bytes and required backend identities.

Use the authenticated preserved-package release script for preview and promotion. Do not deploy the root functions directory through an ordinary full-build deploy. Keep automatic publication locked. The STI Stats branch is excluded.

The production verification/build checks snapshot byte integrity; it does not assert backend source parity. Newly recovered supplementary deployed files are stored under `production/live-static` and built at their recorded public paths.

---

# Current production — 2026-09-18

VICTORY funding and MAX fixes are published and locked as deploy `6aad931f45a27f392303e229`, from GitHub commit `06211bf3f558b775ced7eb5dba2c90461f2487da` (PR #26). See [current-release.json](current-release.json) for the complete live static-file inventory, backend digests/configurations, five schedules, and previous deployment.

Only three public files changed: `dapp/earn-transactions-core.js`, `dapp/victory-center.js`, and `dapp/victory-transaction-core.js`. All 35 backend functions and the live generated Netlify configuration were preserved. The release reused the existing `kelpie-v3-release-safe` deployment context before promotion; this is a hosting context label, not the source branch. Kelpie remains V3-only.

The source snapshot manifest verifies repository file bytes. Its original deployment metadata and archived generated `deployed-netlify.toml` are historical; the current live configuration differs from that archive. Use `current-release.json` as the live deployment inventory, and preserve configuration directly from the published deployment for frontend-only releases.

Validation: nine focused suites, SDK funding checks, two unsigned seven-day-lock mainnet simulations, desktop/mobile browser checks, and user wallet preview confirmation passed. Unrelated legacy Arcade diagnostics remain non-blocking and visibly failing.

---

# Production baseline — 2026-09-15

This directory records the live TREE deployment `6aa70deff0b74e2bfe8b7725`, published September 13, 2026. Synchronizing this baseline does not publish a new deployment.

## Verified recovery

- All 166 deployed files have been recovered and verified against Netlify's SHA-1 inventory, including the protected deployed configuration.
- Public HTML, JavaScript, CSS, and assets are restored at their normal repository paths. The homepage includes its exact deployed compiled bundle; the prior editable source remains in Git history.
- `manifest.json` maps every deployed path to its repository source and records all 35 function identities/configurations and five schedules.
- `functions/` contains 30 exact deployed ZIP packages verified against Netlify's SHA-256 digests. These are recovery artifacts, not a directory to publish as public site files.
- `deployed-netlify.toml` preserves the historical generated configuration, including its old absolute build paths. The root configuration remains portable.

## Remaining source verification gap

Five locally cached function ZIPs differ from production: `tree-knowledge-trial`, `tree-knowledge-trial-admin`, `tree-knowledge-trial-resolver`, `tree-knowledge-trial-rotation-on-deploy`, and `tree-knowledge-trial-rotation-scheduled`.

Their exact deployed identities are retained in the manifest and their running packages remain on Netlify. Local source candidates were found and preserved under `recovery/source-candidates/`; they must not be represented as verified production source. The other existing `netlify/` sources also require a reproducible package comparison before a full backend rebuild. Do not replace these running packages merely to make a build pass.

## Verify and build

Run `npm run verify:production` to verify the recovered bytes and function archives. Run `npm run build` to create the exact 166-file static snapshot in `dist`. A different old build must first be preserved or removed. The build never copies function ZIPs, recovery candidates, or private server source into `dist`.

This is a production recovery baseline, not a new feature release. The VICTORY fix remains separately reviewable in PR #22; the Kelpie changes remain in PR #21. Neither is part of the captured live site.

## Keeping the repository synchronized

1. Begin future work from the synchronized `main` branch and commit changes on a feature branch.
2. Test a preview before publishing. Record the exact commit, static-file digests, function package digests, schedules, and resulting deployment ID.
3. For a frontend-only release while backend recovery is incomplete, retain the current verified backend package identities rather than rebuilding unrelated functions.
4. Update this baseline and manifest after an authorized production release, then fast-forward the computer's checkout.
5. Do not unlock automatic production publishing until the five missing exact function packages or equivalent source parity have been resolved and verified. The currently published deployment is locked during this synchronization to avoid an incidental full rebuild replacing it.

The separately dirty `tree-token-v3-repair` workspace was inspected read-only and remains untouched.
