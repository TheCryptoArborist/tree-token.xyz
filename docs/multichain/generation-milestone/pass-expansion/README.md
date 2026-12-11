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

# Sui worker state evidence milestone — December 4, 2026

Resolved four shared workers and observed BNB destination settings, pause state
and verifier quorums. The three selected verifiers share an active admin address;
independence and governance require explicit review. Five identity tests and the
live read passed. No live changes or policy approval. [Evidence and next gates](security-reference/SUI-WORKERS.md).

---

# Worker identity evidence milestone — December 4, 2026

Fresh metadata maps six selected addresses to matching Horizen, Twinstake and
LayerZero Labs operators across both chains; all eight protocol deployment
identities match. BNB destination reads and Sui package-presence checks passed.
Sui remote settings, worker governance and liveness remain unverified. No live
changes or expansion policy approval. [Evidence and remaining checks](security-reference/WORKERS.md).

---

# Read-only security reference milestone — December 4, 2026

Captured fresh completed-pilot Sui and BNB configuration. Directional confirmation
settings agree and seven BNB code hashes match the pinned record. This is reference
evidence, not expansion policy approval or worker-liveness verification. No live
changes. Collector syntax check and both chain reads passed.
Details: [evidence and remaining checks](security-reference/README.md).

---

# Typed security configuration and pinned-parser parity — December 4, 2026

Added an offline policy-bound configuration encoder with strict identities,
required-verifier membership, per-direction confirmations and v4 message-size
checks. It emits the same digest as Move bootstrap and never creates a
transaction or claims live verification. No retired route constants are imported.

Passed 22 JavaScript tests and four tests using unchanged pinned ULN Move parser
modules in an isolated non-deployable package; build passed. CI checks fixtures
and upstream checksums. [Details and remaining verification](security-encoding.md).
Actual verifier/executor identities and live support still require a reviewed
policy and read-only verification. No live changes or signing occurred.

---

# One-time security configuration and setup handoff — December 4, 2026

Added an empty/paused-registry configuration step between registration and peer
binding. It selects explicit send/receive libraries and returns the executor,
send-ULN and receive-ULN configuration calls, all of which must be consumed by
the target library in the same transaction. Stores/emits an unambiguous BCS-input
SHA-256 commitment. Repeat configuration and binding before configuration fail.

Added voluntary pre-inventory SetupCap handoff preserving its embedded admin and
configuration state. This is not lost-key recovery; no guardian or withdrawal
backdoor was introduced. Capability/upgrade recovery remains a launch decision.
See [security setup and policy](../../../../contracts/nftree-expansion/SECURITY-SETUP.md).

Passed 92 expansion Move tests and the non-test build. Results: `security-tests.txt`.
Tests use the pinned endpoint and synthetic library consumption; actual ULN
configuration semantics and deployment-selected DVN/executor values still need
reviewed encoding/preflight and composition tests. No dependency upgrades or live
changes. Existing original deployed/vendor sources remain unchanged.

Refreshed Mysten README and security/access-control/unit-testing guidance;
current upstream is `bf9324ac039847cfe8e178e283d1fe6a74c479a0`. Security/access-control
references were unchanged; testing guidance clarified scoped aborts and explicit
init invocation, consistent with the tested code. Next: typed config/preflight,
actual library composition and cross-chain recovery verification.

---

# Empty singleton initializer and BNB binding — December 3, 2026

Added the package initializer for the approved original collection and dev wallet.
It creates one paused/empty registry, Bridge and OApp, with custody/setup
capabilities owned by the dev wallet. SetupCap wraps the OApp admin and permits
one endpoint registration and one canonical BNB peer binding, without exposing
an admin extraction or peer replacement path. No inventory is admitted.

Passed 86 expansion Move tests (including eight setup scenarios); non-test build
passed. Results: `bootstrap-tests.txt`. Existing deployed package/vendor source
and dependency locks are unchanged. Canonical type bytes replace TypeName only
inside the undeployed registry so init can pin the exact external collection.
Actual funding/release still enforce exact original type identity.

See [setup limits and release prerequisites](../../../../contracts/nftree-expansion/BOOTSTRAP.md).
Next: reviewed library/DVN/executor configuration and capability governance, then
composed cross-chain recovery tests and authorized purchase integration. This
milestone does not authorize or perform deployment, deposit, sales or gameplay.
Mysten README was refreshed; security and access-control guidance was reviewed
against the pinned dependencies, upstream skills unchanged at
`17a4abff01c9c5149662ce5521a711ea815d2ed6`.

---

# Sui endpoint transport and atomic deposit/send — December 3, 2026

Added an isolated Bridge binding one registry/OApp/call capability. Incoming
messages now pass the pinned OApp endpoint/callee/peer checks before nonce/GUID,
conflicting-payload and custody-domain/lifecycle validation. Identical GUID retries
do not bypass generation checks.

Deposit and reserve sending return a non-droppable Pending proof tied to the
exact endpoint Call, bridge, original, generation and fee budget. Only checked
endpoint completion consumes it and marks the send successful; an incomplete
send cannot commit the deposit. State-derived quote/send and acknowledgment
retry use fixed executor options. No arbitrary recipient/payload is accepted.

Passed 78 expansion Move tests, 52 original Move regressions and a non-test
build. Full output: `transport-tests.txt`. The new transport scenarios
exercise the actual vendored endpoint/channel/Call completion chain with a
synthetic fee library, plus forged caller/peer, zero GUID/nonce, conflicting GUID,
zero budget and incomplete-call failures. Tests do not constitute DVN/live-chain
verification. Details: [transport scope](../../../../contracts/nftree-expansion/TRANSPORT.md).

Remaining: reviewed singleton initialization, approved collection binding,
registration/configuration and capability governance, then cross-chain composed
failure/recovery tests and purchase/activation authorization. Bridge creation
remains package-only with no public initializer. No deployment, deposit or
public activation occurred; the original deployed package and vendor source
remain byte-for-byte unchanged.

Refreshed Mysten skills README and reviewed applicable security/testing/access
control guidance before Move decisions. Upstream remained
`17a4abff01c9c5149662ce5521a711ea815d2ed6`. New dependencies reuse the existing
vendored LayerZero and pinned framework, without upgrading them.

---

# Sui v4 custody boundary and BNB sending — December 3, 2026

Sui admission now permanently records a nonzero image-URI commitment alongside
the artwork commitment. State-derived reserve/ack payloads include registry and
canonical collection-type SHA-256. Package-only receive validates the entire v4
identity domain plus transport-supplied source/peer before release/completion.
No public raw-byte authorization shortcut is introduced.

BNB return/completion sending now uses the locked/retired pass payload, quotes
the endpoint, requires exact nonzero native fees, rejects LZ-token fees and
validates receipts. Endpoint failure or invalid receipts roll back; callers can
retry without changing the NFT or recipient. No purchase/activation added.

Validation: 70 expanded Move tests and 68 EVM checks passed, including original
EVM pass regressions. Non-test Move build passed. Results: `custody-send-tests.txt`.
CI already includes these suites. Pinned compiler/dependencies unchanged.
Mysten README was refreshed; upstream remained
`17a4abff01c9c5149662ce5521a711ea815d2ed6`; reviewed applicable security, testing
and access-control references before Move changes.

Remaining: connect the Sui endpoint-authenticated wrapper (including GUID checks),
singleton initialization and atomic deposit/reserve and acknowledgment sends.
The package-only receive tests supply authenticated-origin inputs directly; they
do not establish real endpoint delivery. BNB sender tests use a local endpoint
fixture. End-to-end security/configuration review, purchase authorization and
controlled launch are still required. Existing live contracts/routes, payments,
games, scoring and tournaments remain unchanged. No deployment or NFT deposit.

---

# Expanded BNB authenticated receiver — December 3, 2026

Added an isolated LayerZero receiver connecting v4 reserve/ack messages to the
individual pass. It validates endpoint/source identity, registry, original,
collection type, route, destination and both artwork commitments before mutation.
Identical GUID retries recheck lifecycle; conflicting payloads fail. Outbound
return/completion payloads are derived from locked/retired state.

The original collection package stays separate from the canonical type hash.
No existing wallet metadata semantics are changed. One-time pass binding checks
adapter/controller/package identity. All new code is excluded from the deployed
v3 build and no live configuration changes occur.

Validation: 67 EVM checks passed, including six new adapter scenarios and the
existing pass regressions. Raw output: `adapter-tests.txt`. Existing CI wildcard
includes the adapter tests; dependency locks are unchanged.

See [receiver scope and limits](../../../../contracts/bnb-generation/expansion/ADAPTER.md).
Next: Sui authenticated v4 integration and image-URI admission commitment, then
atomic sends, payment/activation authorization and complete cross-chain testing.
The production adapter intentionally has no sale, activation or send function.
Local fixtures are not production endpoint verification and must never deploy.

---

# Expanded cross-chain message codec — December 3, 2026

Added matching isolated Move/Solidity v4 codecs. Each message binds registry,
collection type, exact original, destination/peer/route, artwork bytes and image
URI commitments, generation and return details. The deployed v3 route is unchanged.

Passed 54 Move tests (37 wire cases plus 17 custody cases) and 61 EVM wire/pass
checks including original pass regressions. Non-test Move build passed. Shared
fixtures cover all four kinds, mixed-byte and maximum generations, and 25 invalid
messages. CI verifies fixture freshness and runs both contract implementations.
See [format, trust boundary and remaining integration](wire-v4.md); raw results
are in `wire-tests.txt`.

This delivers message-format parity, not authenticated bridge integration. Next:
add the image URI commitment to custody, reconcile collection identity metadata,
and connect authenticated receivers plus atomic sends. All existing live code,
wallets, games and payments remain unchanged. No deployment or activation.

---

# Multi-original Sui custody kernel — December 3, 2026

Added `contracts/nftree-expansion/` as a separate undeployed package. A table
permanently admits exact original IDs with immutable route/destination/peer/media
commitments, while dynamic object fields hold the typed originals. Independent
generations and released-but-still-allocated state prevent redeposit before burn
completion. Capability checks bind administration to the registry.

Validation: 17 new Move tests and 52 original Move regressions passed; the new
non-test package builds. Compiler: checksum-pinned Sui mainnet 1.83.1; framework
revision remains `05ad86a3e86c522deea116f80dc2bf2309a53363`. Output is recorded in
`sui-tests.txt`. CI now includes this isolated package. No deployed source changed.

This is a custody kernel, not the authenticated bridge. It deliberately has no
initializer/public constructor or public deposit. Package-only transitions have
no production caller; tests invoke them directly. Global uniqueness holds within
one registry; the future singleton initializer and destination identity pinning
are still required to enforce it across the deployed system. The stored media
hash is an administrator commitment, not evidence of actual artwork bytes.
See the [limits and reproduction instructions](../../../../contracts/nftree-expansion/README.md).

Next: implement and test authenticated expanded transport with a versioned
identity/artwork/generation commitment, atomic sends and destination composition.
Keep the existing retired route untouched. Public purchases, game access and
live inventory selection remain later reviewed work. The independent BNB-paid
continues track and hosted-backup evidence blocker remain open.

The current Mysten README was fetched again before this work; upstream remained
`17a4abff01c9c5149662ce5521a711ea815d2ed6`. Applicable guidance and references
are recorded below. Compiler APIs were verified against the pinned framework.
No deployment, deposit, sale or game activation occurred.

---

# First multi-original implementation component — December 3, 2026

Implemented an isolated BNB allocation and artwork component under
`contracts/bnb-generation/expansion/`. Existing deployed generation contracts,
policy, compile artifacts and wallet/publication routes remain unchanged.

Local EVM tests exercise two originals with distinct artwork, metadata decoding,
transfers, unauthorized calls, malformed JSON-media input, reserve/mint duplicates,
competing activation transactions, mint rejection rollback, pause/exit behavior,
wrong return acknowledgements, generation isolation and retirement. The old pass
suite is rerun alongside it. Test output is recorded in `tests.txt`.

This completes a destination-side prototype, not the entire A1/A2 milestone.
The [component limits](../../../../contracts/bnb-generation/expansion/README.md)
are material: there is no expanded Sui custody registry, authenticated adapter,
financial checkout or real-media/wallet display proof. Global uniqueness remains
a Sui-side requirement. A test harness is not a production verifier.

## Architecture reasoning and remaining decision

A fresh mapping per original avoids treating 250 originals as a fungible pool or
sharing one generation counter across them. On-chain JSON keeps provenance and
image-reference association deterministic per token without an editable metadata
endpoint. Media bytes still need durable hosting/content verification. Exact Sui
object/type and metadata admission must be reviewed at the custody boundary.

Next: implement/test the authoritative multi-original Sui admission/custody registry
and define its authenticated metadata/generation commitment to the destination.
Compare one registry with per-original entries against independent vault instances;
ensure global uniqueness is actually enforced, not just asserted by this BNB map.
Then connect an expanded authenticated adapter and payment flow. Do not use the
retired #2720 route or deploy this harness to bypass those dependencies.

## Current Mysten guidance reviewed

Fetched MystenLabs/skills README and read object-model, move-security and
move-unit-testing SKILL.md files; supporting references were
object-model/dynamic-fields-and-collections.md and move-security/access-control.md.
Observed upstream main: `17a4abff01c9c5149662ce5521a711ea815d2ed6`.
Sources: https://github.com/MystenLabs/skills/tree/17a4abff01c9c5149662ce5521a711ea815d2ed6

Relevant constraints: shared access is not authorization, capabilities must bind
their governed object, and large individual inventory should not be assumed to
fit an inline vector. No Move package, SDK version or dependency changed in this
component. A future Move implementation must verify APIs with the actual compiler
and pinned framework; external examples are advisory, per AGENTS.md.

No deployment, wallet transaction, NFT deposit, public sale or gameplay activation
occurred. Existing Sui authentication/payments/games/scores/tournaments stay intact.
