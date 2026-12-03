# Authenticated read-only checkpoint sequence bootstrap

December 3, 2026. Source-only; disabled in the host and preserved candidate.
No live route, database migration, wallet request or production flag changed.

`native-checkpoint-context.mjs` reads the native counter in a read-only database
transaction using the bearer-derived session hash. Runtime identity is verified
through the host's existing independently configured verifier. The query requires
an unexpired, non-cleared session with no pending native payment, and validates
wallet/run formats and counter bounds. It returns only wallet, native run, next
sequence, session expiry and network. It creates no mapping, checkpoint, payment,
reservation or game grant. It does not claim current NFT entitlement; checkpoint
saving and checkout retain their existing ownership checks.

The new source-dispatch action is `shared-continue-checkpoint-context` under
`/play/treeforce89/api/`. It accepts an empty JSON object only. Body identity or
counter overrides fail validation. Both lookup and save require the default-off
`checkpointEnabled` host option and existing shared-mode cutover gates. Response
projection forces payment, continue, restoration and gameplay permissions false.
Ordinary native routes remain handled by their original implementation.

The browser transport verifies exact native run and expiry, network, bounded
sequence, wallet format and inert flags. `connected-checkpoint-review.mjs` also
checks the selected Sui wallet and captures the exact session/snapshot before
lookup. Session/wallet changes or teardown discard delayed results and detach
listeners. Only a successful observation mounts Save/Retry/Cancel controls. A
failed lookup shows a fixed unavailable message and requires close/reopen to
retry; there is no automatic retry or save.

The preserved candidate no longer accepts `checkpointSequence` as a prop. It
uses this connected mount with its actual session and snapshot getters. The
counter is an observation, not an authorization: if another action advances it
before saving, the writer's locked session check rejects the stale sequence.
The browser cannot grant a continue by changing a counter.

## Validation

- 111 focused HTTP/transport/controller/gateway/preservation tests passed.
- 65 Netlify-role and 63 restricted-role disposable PostgreSQL checks passed.
  Added checks observe native counter 4 as next sequence 5, preserve every native
  row field and avoid mapping insertion, reject body identity overrides and
  unknown/expired/cleared/pending sessions, and reject saving after the counter
  advances. Existing payment, consumption, locking and recovery tests still run.
- 24 Chromium controls checks passed, including delayed bootstrap teardown and
  synchronous account-change cancellation at 390px and 1000px.
- Nine preserved-candidate checks passed (inventory plus eight lifecycle cases).
  The synthetic API reports sequence 3, and the actual mounted flow sends
  `continuesUsed: 2`; no synthetic sequence prop is inserted. Missing bootstrap
  response blocks Save. Only checkpoint-context/checkpoint/BNB-context requests
  occur, with no native offer or transaction.

All browser service data remains synthetic, with requests locally intercepted.
No real extension, live counter, NFT ownership, production runtime proof or paid
restoration was verified. New evidence is `bootstrap-*.json` and
`bootstrap-unit.txt`. CI includes the unit/database/control cases; preserved
candidate runs need the separately retained pinned capture and were local.

Reproduce with the commands from [host-transport.md](host-transport.md),
[interrupted-controller.md](interrupted-controller.md), and
[candidate-mount.md](candidate-mount.md). The new candidate was generated in a
fresh `/tmp/bnb-checkpoint-bootstrap-candidate` directory with the same pinned
filesystem capture. Run `check-preserved-checkpoint-browser.mjs` against that
new directory; do not reuse a previously generated candidate's old modules.
No SDK or Sui API changed in this milestone.

## Next

Implement the production-facing fresh-ownership adapter contract using the
verified native reader, preserving its direct-ownership semantics and original
observation time. Test failure, staleness and cache behavior before wiring any
production provider. Runtime/release/drain proofs, restricted recovery login,
hosted schema rehearsal and a fresh full production-preservation review remain
activation gates. No historical candidate may replace the live site.
