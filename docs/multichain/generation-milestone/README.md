## Current launch plan

[Public backed passes and BNB-paid continues: separate critical paths](launch-critical-paths.md).
This supersedes historical next-step sequencing below; neither track is publicly activated.

---

## Latest: production evidence refresh (December 3, 2026)

Read-only production evidence refresh passed: published native archive/runtime
identity unchanged, native database catalog compatible, and native status ready.
Hosted audit read zero application rows. Seven audited shared-payment tables are
absent; no shared activation or migration occurred. Passed 46 guard tests.
Next: consolidate and rehearse the complete shared migration/permission inventory.
Details: docs/multichain/generation-milestone/production-evidence/README.md.

---

## Latest: fresh native ownership adapter (December 3, 2026)

Added an uncached-call ownership adapter around the pinned native NFTree reader,
with start-time freshness, bounded timeout and fail-closed errors. Passed 123
focused tests and 68/66 database checks with native bundle integration. No live
provider wiring, NFT query, wallet action or activation occurred.
Next: independently sourced runtime/database/release proof inputs.
Details: docs/multichain/generation-milestone/fresh-ownership/README.md.

---

## Latest: checkpoint sequence bootstrap (December 3, 2026)

Added a read-only authenticated counter lookup and connected it to the disabled
candidate. Removed the browser sequence prop; stale observations are rejected
at save. Passed 111 focused tests, 65/63 database checks, 24 controls checks and
nine preserved-candidate checks. No live changes or activation.
Next: fresh-ownership adapter contract and failure/staleness tests.
Details: docs/multichain/generation-milestone/native-checkpoints/sequence-bootstrap.md.

---

## Latest: disabled checkpoint candidate mount (December 3, 2026)

Mounted the checkpoint controls behind a separate default-off candidate flag,
with pending native payments retaining native checkout. Passed 32 unit checks
and offline preserved-runtime browser checks. The native snapshot lacks the
server continuation counter, so missing sequence data blocks saving explicitly.
Next: authenticated read-only session/run sequence bootstrap; no zero assumption.
No live publication, database change, payment or gameplay activation.
Details: docs/multichain/generation-milestone/native-checkpoints/candidate-mount.md.

---

## Latest: interrupted-run review controls (December 3, 2026)

Added default-off save/retry/cancel controls around the interrupted-run controller.
Passed 20 Chromium checks at mobile/desktop widths and 108 unit/preservation tests.
Lost responses require explicit retry; account changes and teardown reject late
results. No live publication, database operation, wallet signature or payment.
Next: disabled mounting at the preserved candidate interruption boundary.
Details: docs/multichain/generation-milestone/native-checkpoints/review-controls.md.

---

## Latest: disabled interrupted-run controller (December 3, 2026)

Added a default-off interrupted-run controller that saves a checkpoint before
reading BNB context. Explicit retries preserve the original snapshot; account,
session and run changes cancel pending results. Passed 108 focused tests and
62/60 disposable PostgreSQL checks. No live changes or payment/gameplay grants.
Next: disabled save/retry/cancel review controls and Chromium lifecycle tests.
Details: docs/multichain/generation-milestone/native-checkpoints/interrupted-controller.md.

---

## Latest: disabled checkpoint host and transport (December 3, 2026)

Connected checkpoint saving to the source-only host, HTTP dispatcher and browser
transport behind an explicit default-off option. Lost responses remain safe to
retry explicitly; responses cannot grant payment or gameplay. Passed 91 focused
tests and 61/59 disposable database checks. No live or hosted schema change.
Next: disabled interrupted-run client controller before BNB checkout context.
Details: docs/multichain/generation-milestone/native-checkpoints/host-transport.md.

---

## Latest: payment-independent checkpoint adapter (December 3, 2026)

Implemented an isolated payment-independent checkpoint writer/reader with immutable
run/sequence binding and shared reservation locking. BNB context now works in
local tests without a Sui offer. Passed 60 Netlify-role and 58 restricted-role
PostgreSQL checks plus 55 trust-boundary tests. No live/schema/route activation.
Next: compose a separately disabled checkpoint-save operation into host and
transport, preserving credential and retry behavior.
Details: docs/multichain/generation-milestone/native-checkpoints/README.md.

---

## Latest: production trust-adapter assessment

Completed the source-backed trust-adapter assessment. Identified the missing
payment-independent checkpoint writer/reader and the expired-session recovery
login boundary. Existing native game/database evidence remains valid within its
recorded scope; no fresh production authorization is claimed. Passed 55 existing
trust-boundary tests. No live, database, wallet or application-source change.
Next: implement and test the isolated checkpoint adapter with flags disabled.
Details: docs/multichain/generation-milestone/netlify-gateway/trust-adapter-assessment.md.

---

## Latest: recovery launch-gate review (December 1, 2026)

Consolidated completed local recovery milestones and the remaining production
gates. Fixed a reproduced synchronous wallet-subscription cleanup race; failure
paths now detach once and keep status visible. Passed 105 unit/preservation tests
and 18 browser UI checks. No live or database change. Next: source-backed trust
adapter and native-session issuance assessment before current-baseline preparation.
Review: docs/multichain/generation-milestone/netlify-gateway/integration-milestones.md.

---

## Latest: independent candidate recovery entry (December 1, 2026)

Added a separately disabled Recover BNB payment entry on the signed-in candidate
surface. It opens without checkout, closes on account/session changes and is
disabled during checkout. Original bundle bytes remain recoverable exactly.
Passed 30 unit/preservation tests and 64/62 database/browser checks. No live change.
Next: consolidated recovery/launch-gate review before current-baseline preparation.
Details: docs/multichain/generation-milestone/netlify-gateway/independent-recovery-entry.md.

---

## Latest: separate authenticated recovery context (December 1, 2026)

Recovery now obtains session identity without ownership/game-over/checkpoint
requirements. It persists only the existing idempotent mapping and grants no
payment or gameplay permission. Offer guards remain unchanged. Passed 103 unit
and preservation tests, 14 UI checks, and 53/60 database/browser checks. No live
change. Next: an independent signed-in candidate recovery entry outside checkout.
Details: docs/multichain/generation-milestone/netlify-gateway/recovery-context.md.

---

## Latest: preserved candidate recovery mount (December 1, 2026)

Mounted receipt recovery behind a separate disabled flag in the preserved r19
candidate. Server context supplies the account/run mapping; close and Sui-session
changes tear down controls. Passed 28 unit tests, 14 UI checks and 61/59
database/browser checks. Candidate only; no live change. Current context still
requires a zero-life checkpoint. Next: a separate authenticated recovery context
without relaxing offer or gameplay gates.
Details: docs/multichain/generation-milestone/netlify-gateway/preserved-recovery-mount.md.

---

## Latest: candidate BNB recovery controls (December 1, 2026)

Added explicit receipt search/retry, saved-receipt lookup, paid-run recovery and
completion controls. Conflicting records stay intact; pending requests disable
actions and teardown ignores late UI results. Passed 114 unit tests, 12 Chromium
control checks and 52/50 database/browser checks. Source-only mount adapter; not
installed on the live game. No payment or activation. Next: preserved candidate
authenticated-surface integration and session/navigation checks.
Details: docs/multichain/generation-milestone/netlify-gateway/bnb-recovery-controls.md.

---

## Latest: authenticated browser receipt discovery (December 1, 2026)

Connected pending BNB discovery to the strict authenticated host and browser
journal. Missing receipts can be reconstructed; uncertainty stays blocked and
conflicting journals are never overwritten. Passed 90 focused unit tests and
52/50 database/browser checks. No public UI control, deployment or live change.
Next: candidate recovery controls and conflict/retry UX tests.
Details: docs/multichain/generation-milestone/netlify-gateway/operational-payment-recovery.md.

---

## Latest: pending-payment identifier discovery (December 1, 2026)

Added a source-only authenticated read-only lookup for lost BNB identifiers.
It returns only one verified imported payment matching an unresolved reservation;
unknown evidence never permits reset or repayment. Operational recovery rules
are documented. Passed 58 unit tests, 48 Netlify-role and 50 restricted-role
checks (including browser recovery). Not wired to HTTP or browser; no live change.
Next: strict authenticated discovery endpoint and conflict-safe journal recovery.
Setup/evidence: docs/multichain/generation-milestone/netlify-gateway/operational-payment-recovery.md.

---

## Latest: browser consumed-payment recovery (November 30, 2026)

The browser journal now has offline host/database coverage for lost completion
responses, reloads, fresh same-wallet login and concurrent archival. One consumed
continue and one reservation resolution survive every retry. Passed 58 unit tests
and combined database/browser checks (53 Netlify-role, 50 restricted-role),
including native bundle and Phaser checks. No live change.
Next: define evidence-based operational recovery for unresolved/missing-ID cases.
Setup/results: docs/multichain/generation-milestone/netlify-gateway/browser-journal-completion.md.

---

## Latest: browser reservation recovery (November 30, 2026)

The preserved phone/desktop browser now tests a lost committed-open response,
browser-state removal, reload and fresh same-wallet login through the actual
host and disposable database. Retry stays blocked by the original reservation.
See [evidence and setup](netlify-gateway/assembled-browser-database.md).
Next: paid-journal consumption and lost completion-response recovery in browser.
No live publication, hosted migration or payment occurred.

## Latest: host reservation integration (November 30, 2026)

Both native Sui offers and BNB checkout opens now require durable reservation in
the undeployed host. Authenticated completion resolves matching server records.
Host races and interrupted writes are tested; assembled browser recovery is next.
See [setup and evidence](payment-reservations/README.md).
No live publication, hosted migration, payment or game activation occurred.

## Latest: consumed reservation resolution (November 30, 2026)

The undeployed reservation proposal now supports append-only resolution from
verified consumption on either chain, with exact claim/checkpoint binding and
fresh same-wallet login recovery. Uncertain payments remain blocked. Next is
joint integration of both offer paths and completion resolution into the host.
See [reservation evidence and setup](payment-reservations/README.md).
No publication, hosted migration, payment or game activation occurred.

# Current status: generation 1 closed; negative wallet review accepted

- [Individual inventory, source pools and unique artwork requirements](./individual-inventory-requirements.md)
The full private lifecycle completed and independently verified on both chains.
NFTree #2720 is back in dev wallet 45c4; the empty Sui vault is phase 3/generation
1; the BNB pass is Retired, purchases paused and nonplayable. Do not repeat any
historical registration, deployment, binding, deposit or message described below.

- [Delivery compatibility evidence and revised integration sequence](./delivery-compatibility/README.md)
- [Durable mixed-chain checkout and receipt store](./mixed-chain-store/README.md)
- [Launch requirement: Sui holders pay BNB USDT continues](./mixed-chain-continues/README.md)
- [Source-only shadow run lifecycle and score boundary](./run-lifecycle/README.md)
- [Original artwork requirement and current metadata gap](./run-lifecycle/artwork.md)
- [Real-wallet negative acceptance and next source milestone](./review-acceptance/README.md)
- [Published canonical review page and 404 repair](./review-page/README.md)
- [Published fixed-generation review endpoint](./fixed-review-candidate/README.md)
- [Applied review database migration](./database-applied/README.md)
- [Final completion evidence and 59 focused checks](./completion-completed/README.md)
- [Generation backing reader implementation](./access-reader/README.md)
- [Session/run review coordinator implementation](./run-authorization/README.md)
- [Durable storage and HTTP implementation](./run-storage/README.md)
- [Remaining server access-integration review](./access-integration-review.md)
- Review PR: https://github.com/TheCryptoArborist/tree-token.xyz/pull/280

The sections below are historical records, not pending instructions. No further
transaction is needed to close generation 1. Public sales, larger inventory,
new deposits, payments and gameplay activation remain separate reviews.

---

# Completed BNB deployment — November 22, 2026 (America/Chicago)

The user completed all three approved MetaMask/Ledger transactions. Independent
BNB verification at block **135197952** confirms exact transaction bytes and
nonces, both contract runtimes and immutable settings, the selected admin and
unchanged treasury, reciprocal adapter/pass binding and Endpoint delegate.
Total fees: **0.0001740542 BNB**, below the **0.001 BNB** approved ceiling.

- Adapter: `0x74c20dEB476Dca58459956b1AcD65771197900C9`
- Pass: `0x418cC337FC19D8cf3b41a9C6E3138a60E34Eb9b5`
- Purchases paused; state Unconfirmed; generation 0; canPlay false.
- A fresh Sui receipt read confirms the custody slot remains empty and unbound.

Complete evidence and reproducible read-only verification:
[`bnb-deployed/README.md`](./bnb-deployed/README.md). This supersedes earlier
pending-deployment and pending-wallet-retry notes. Do not redeploy either contract
or repeat binding. No website deployment was required to record these receipts.

Next reviewed milestone: review and prepare the LayerZero message-path security
configuration and Sui peer binding using these actual addresses. No such write,
NFT deposit, sale or gameplay activation is authorized by this receipt update.
Refresh the original NFT's identity and ownership before any later deposit.

---

# Generation custody milestone

Cloud worktree: `/workspace/tree-bnb-generation`, branch
`feat/bnb-generation-custody`. GitHub is the durable source of truth. Baseline
main: `462ff86a7b120f3c89bc9a24eccc46fbac8a491f`. The clone and isolated worktree
started clean; the remote is `TheCryptoArborist/tree-token.xyz`, and all five
requested guidance files are tracked and were read. No reset or local-file
replacement was used. The Windows checkout has not been accessed.

## Current status

The subsequently approved empty Sui publication is complete and independently
verified. See [publication receipt and verification](published/README.md).
The approved empty slot has also been created and independently verified; see
[actual slot receipt](slot-created/README.md). The registry now points to the real
Vault ending `916eb`, which is empty, unbound and at generation 0. NFTree #2720
and all three capabilities remain in the dev wallet at the recorded checkpoints.
Do not republish the package or create another slot. The successful receipt
supersedes prior pending-signature and account-connection troubleshooting notes.

The [BNB deployment review](bnb-deployment-review/README.md) now includes two
successful mainnet-fork runs using the real Sui route, exact unsigned transactions,
fee limits and MetaMask/Ledger selection. Deployment is not yet authorized.
BNB deployment, route configuration, NFT deposit, sales and gameplay activation
remain subsequent reviewed milestones. Historical preparation and website release
records remain available under [slot-review](slot-review/README.md).

## Original source milestone scope and preservation

New packages: `contracts/nftree-generation` and `contracts/bnb-generation`.
The completed one-slot trial contracts, peers and route are unchanged. Published
BNB authentication and read-only backing diagnostics still deny gameplay.
No site build, deployment, deposit, public sale or gameplay activation is part
of this milestone. Existing Sui authentication, TREE payments, games, scoring,
tournaments, frontend and backend packages are unchanged. The historical root
build must never replace production. Any future website release requires a fresh
complete live inventory under the newest production/README.md instructions.

## Custody and admission

`Registry` is created once in package initialization and may create exactly one
`Vault<T>` record. It pins the canonical original collection type and exact ID:
`0x046da2a9e15bd822ba0491d978947cc1bfb1fd30e6f813a5fb10b9b2b1d6a6ba` (#2720).
Native `type_name::with_original_ids<T>()` rejects substitutes; the deposit checks
the exact object ID. A serial/artwork match cannot authorize a different NFT.
There is no admission setter, extra slot, alternate-chain allocation entry,
collection mint operation, arbitrary withdrawal, mutable UID exposure or reset.
The 18-serial inventory gap remains unresolved and prevents expansion.

The Registry-to-Vault link identifies the canonical allocation record. Its
`(backing, generation, destination=30102, peer, tokenId=generation)` binding is
stored in typed custody, not in a hypothetical EVM registry. The single shared
Vault serializes every allocation; another chain cannot allocate independently.
The BNB peer and route are fixed after binding. Future chain expansion needs a
separate reviewed design using the same global backing inventory.

An owner deposits the approved NFT **by value**, without a collection capability
or administrator signature. Sui object ownership authorizes that input; neither
an administrator nor another wallet can pull it from its owner. Deposit and
monotonic `u64` generation increment are one atomic operation. Checked overflow
aborts rather than wrapping. Only Empty or Completed permits deposit. Initial
publication remains restricted to the designated dev wallet, consistent with the
one-ID trial scope; publication required the separate approval now recorded in `publication-approval.json`.

## Protocol v3

Messages are exactly **138 bytes**, fixed-width, network byte order:

| Offset | Bytes | Field |
| --- | --- | --- |
| 0 | 1 | Version 3 (v1/v2 rejected) |
| 1 | 1 | Kind 1 reserve, 2 redeem, 3 released, 4 retired |
| 2 | 32 | New Sui Vault object ID / route |
| 34 | 32 | Exact original NFT ID |
| 66 | 8 | Generation; also the ERC721 token ID |
| 74 | 32 | Redemption request; zero only on reserve |
| 106 | 32 | Fixed Sui recipient; zero only on reserve |

Golden vectors are in `contracts/bnb-generation/fixtures/wire-v3.json`; Move and
EVM tests compare the same bytes, including a multibyte generation.

1. Sui holds the approved NFT and allocates generation `g`, then sends reserve.
2. Endpoint/peer-authenticated reserve makes BNB generation `g` Ready. It must be
   exactly the next generation, after no prior pass or a Retired pass. Matching
   retries are no-ops in Ready, Active, Locked and Retired; they never reactivate.
3. Every generation starts purchases paused. The controller can permit only the
   initial designated buyer to pay **25 USDT** to
   `0xC440F06BBC7e58b0d055815f915447e4ae0E3720`. Currency is fixed at
   `0x55d398326f99059fF775485246999027B3197955`, 18 decimals. Deployment and each
   purchase verify decimals; purchase also checks the captured runtime hash and
   exact treasury balance delta. Short/false transfers and receiver rejection
   revert the entire mint/payment. No public checkout exists.
4. The current ERC721 owner can transfer the Active pass or request redemption.
   Approved operators cannot redeem. Redemption atomically fixes the Sui recipient
   and request and locks the pass. Locked passes cannot play, transfer or unlock.
5. Anyone can sponsor authenticated kind-2 delivery, with the fixed request and
   recipient. Sui releases the exact NFT once, but **keeps the generation allocated**.
6. Sui sends kind 3; BNB verifies the locked generation/request/recipient and burns
   the pass. Duplicate acknowledgements are idempotent.
7. BNB sends kind 4 **only after retirement**. Sui checks its authenticated origin
   and exact released record, then marks Completed. Only now can the current
   original owner deposit again, creating `g+1`. Sending kind 3 alone never permits
   reuse. Old generation messages fail even when their GUID was previously seen.

There are no timeouts, refunds, cancellation or admin retirement shortcuts.
Delayed/lost messages leave the pass Locked or the source allocation pending,
never playable or reusable. Fixed-payload sends are retryable. Pauses stop deposits,
reserve sends and purchases; they cannot stop release, acknowledgement or
retirement confirmation. Receive gas may be raised for recovery. Source options
are validated for sufficient gas, supported format and zero native receive value.

`canPlay` is a contract lifecycle predicate used in tests. It does **not** activate
Arcade access. Later server integration must revalidate current owner, both
reviewed deployments, source custody/allocation and authenticated session at each
protected action. No prior-owner session or cached eligibility can authorize it.

## Security assumptions and limits

These are tests of the application contracts, not an independent audit or proof
of LayerZero DVNs. Production authorization uses the existing vendored OApp/CallCap
boundary on Sui and the fixed endpoint + EID + peer on BNB. Retry ordering is handled
by generation/state transitions, not hardcoded transport nonces. EVM GUID collisions
with changed payloads fail. A route-security or upgrade-authority compromise is
outside that assumption and must be addressed before funding.

Move unit tests create local NFT values and test-only registries to exercise real
resource custody and transfer. The production constructor separately rejects the
fixture type. They do not fabricate an original-collection mint or claim execution
with a real mainnet NFT. The current original type/owner is independently observed
on mainnet; exact-type unpublished-package/deposit simulation remains a later gate.
The send/retry tests execute endpoint/channel/Call confirmation with a synthetic
fee library. Inbound endpoint capabilities and EVM endpoint/currency contracts are
fixtures; real ULN/DVN/executor delivery and fees remain untested here.

The Sui UpgradeCap and OApp administrative controls remain privileged. No immutable
upgrade governance, cap recovery/rotation, refunds or public-sale readiness is
claimed. BNB contracts have no upgrade or emergency withdrawal entry, but endpoint
configuration/delegate authority still matters. Currency codehash checks cannot
guarantee immutable behavior behind a proxy; independently verify the actual USDT
implementation and chain configuration before deployment.

## Reproduce in Codex Cloud

Use a fresh clone/worktree; preserve any existing checkout before switching.
Node 24, Python 3, Git, curl and tar are sufficient. Commands from repository root:

```sh
npm ci --ignore-scripts --prefix contracts/bnb-generation --cache /workspace/npm-cache
npm test --prefix contracts/bnb-generation
npm run compile --prefix contracts/bnb-generation

mkdir -p /workspace/generation-tools
curl -fL --retry 2 -o /workspace/generation-tools/sui.tgz https://github.com/MystenLabs/sui/releases/download/mainnet-v1.83.1/sui-mainnet-v1.83.1-ubuntu-x86_64.tgz
echo 'a54b24da3c8fd4b88522f01c8718826ae5637512ee0953469a5759408e1f701b  /workspace/generation-tools/sui.tgz' | sha256sum --check
tar -xzf /workspace/generation-tools/sui.tgz -C /workspace/generation-tools ./sui
python contracts/nftree-generation/scripts/build-config.py /workspace/generation-tools/config
export SUI_CONFIG_DIR=/workspace/generation-tools/config
export MOVE_HOME=/workspace/generation-tools/move-cache
/workspace/generation-tools/sui move test --path contracts/nftree-generation --build-env mainnet
/workspace/generation-tools/sui move build --path contracts/nftree-generation --build-env mainnet --dump-bytecode-as-base64 --no-tree-shaking > /workspace/generation-tools/bytecode.json
```

The config helper refuses a nonempty directory and creates empty keystores. Reuse
its directory on subsequent runs; do not rerun creation or point the compiler at a
user wallet. No signer is needed. Move.lock pins Sui/MoveStdlib; vendored LayerZero
sources and existing dependency locks remain unchanged. The isolated workflow
`verify-generation-custody.yml` repeats the contract tests and release builds.
Ganache's Node 24 native µWS warning falls back to its JavaScript transport.

Read-only candidate refresh (uses current GraphQL, not deprecated Sui JSON-RPC):

```sh
python docs/multichain/generation-milestone/check-candidate.py
```

It checks mainnet identity, fresh checkpoints, exact ID/type/serial, direct dev
ownership and stability across two reads. `candidate-observation.json` is evidence
only, never deposit authorization. Refresh immediately before a later simulation
and wallet signing, including package resolution/bytecode and object reference.

## Validation and next steps

See `validation.md`, `invariants.md` and saved test output for the completed checks.
Review PR: https://github.com/TheCryptoArborist/tree-token.xyz/pull/280.
Implementation commit: `2a29a4c799d7866160fe159afc9c07a301c751ab`.

Remaining reviewed milestones:

- Review source and tests, including upgrade/cap/delegate governance and recovery.
- Refresh canonical collection package/type, original ownership/reference, USDT
  identity and route security. Simulate the exact new publication and deposit;
  show all objects, capability effects and fees before wallet approval.
- Publish new contracts/route only after review; independently verify bytecode,
  endpoint libraries, DVNs, executor settings and mutual peer/pass bindings.
- At most one user-approved deposit and controlled purchase/transfer/redemption
  acceptance on the new route. No old vault/pass/route reuse.
- Separately review public sales, larger inventory, refunds/cancellation and
  gameplay integration. The published inspector remains deny-only until then.
- When moving the branch to Windows later, first inspect and preserve its local
  changes; fetch and create an isolated worktree rather than resetting anything.

## Guidance provenance

Before technical decisions, fetched MystenLabs/skills README at
`a384d9a158c4639f075ad3f6644d925108ddfc78`. Read sui-move (move.md,
events-coins.md), sui-move-project, object-model (ownership.md, transfers.md,
patterns.md), move-security (access-control.md, best-practices.md),
move-unit-testing, sui-build-test, sui-install and accessing-data (graphql.md).
Advice was checked against the pinned compiler/dependency source. Repository and
user instructions govern scope: pause never strands redemption, and there is no
wallet/SDK migration or production release in this milestone.

## Next-step readiness work

The [unsigned readiness review](readiness/README.md) records successful mainnet
publication/type simulations, exact capability effects, governance decisions and
new-route sequencing. This does not authorize or prepare a live deposit. Its
simulation-only tooling has 17 guard tests and no signing/submission path.


BNB wallet selection is recorded in `selected-wallets.json`: administration is
`0xF2Ab1eEBbEcb4E315FE95D8b532D1aB00F1A8789`; the existing treasury remains
`0xC440F06BBC7e58b0d055815f915447e4ae0E3720`. This is a deployment-preparation
input, not a deployment authorization. See the readiness review for role mapping.

## Unsigned publication handoff

[Review packet and reproduction](publication-review/README.md) records the proposed
empty publication, fixed gas budget and retained-capability policy. The saved
packet is expired evidence, not authorization. BNB wallet-intent checks enforce
the selected admin and treasury; actual deployment bindings remain pending.
