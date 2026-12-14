# Canopy Crown ’89 — remaining task list

Updated December 10, 2026. This is the working checklist; update
statuses and attach verification evidence as tasks finish. An unchecked task is
not complete even when supporting code or fixture tests exist.

**Current direction (December 7):** keep the tournament on the existing Netlify
website/database, with organizer-requested checks of prospective winning scores.
No new hosting services. The separate-host/container qualification track below is
historical and is paused; it is not a required purchase or launch architecture.
See [NETLIFY-WINNER-CHECK.md](NETLIFY-WINNER-CHECK.md).

Netlify feasibility passed: the complete saved winning run verified in 3.9–4.2
seconds on the existing site. No new hosting service is needed for that workload.

- [x] Local organizer-only Verify score action loads saved attempt evidence, persists the result, and supports retries for unavailable verification.
- [x] Browser rehearsal against persistent SQL: matched 11,945 points, survived reload, approval remained disabled.
- [x] Rehearse fresh browser control recording, compression, server-issued attempts, submission and organizer verification locally (two fresh runs matched).
- [x] Connect recording to the normal candidate game launch/submission UI with persistent local SQL and retrying the same saved evidence.
- [x] Browser-emulated mobile and controller flows: controls recorded, save retry, persisted verification and reload; fix initial mobile Auto Fire state.
- [ ] Perform final physical-device/controller and gameplay acceptance.
- [x] Rehearse stored-attempt receipt, verification and retrieval on an unpublished Netlify deploy with the existing preview database (11,945 points matched).
- [x] Implement shared Arcade wallet-session and server organizer checks in review source; mocked-wallet browser checks and package build pass.
- [x] Host an isolated, read-only wallet review on existing Netlify; signed-out status and blocked writes verified. No new hosting or database migration.
- [x] Publish the approved read-only review at https://tree-token.xyz/canopy-wallet-review/ with full site preservation; desktop/mobile and invalid-session checks pass.
- [x] Peter confirmed real Arcade sign-in and refresh persistence: the same wallet and “Arcade sign-in verified” remain after reload. User-reported acceptance; no payment performed.
- [x] Connect the owner-approved organizer allowlist to the canonical read-only panel. Server-only RPC and strict session checks are deployed; actions remain disabled.
- [x] Replace the tournament-to-Arcade sign-in redirect with an on-page wallet/account dialog using the existing adapter and shared session API; cancellation, wallet changes and reload covered by automated tests.
- [x] Move wallet access into the desktop/mobile header, brighten panels, add seasonal accents and USDC marks, and replace stale scheduled/date defaults with safe read-only/retry states.
- [x] Add explicit Sign out to the header wallet dialog, clear shared login and organizer access, and verify signed-out reload on desktop/mobile. Published December 10; eleven targeted tests passed.
- [x] Peter confirmed real-wallet organizer access in the supplied screenshot (December 10).
- [x] Connect organizer-only read access to the existing staging ledger, with explicit empty/loaded/error states; hosted SQL and mocked-session browser checks passed. See [staging record review](STAGING-RECORD-REVIEW-20261210.md).
- [x] Resolve the reader deployment without support: use the existing Arcade database connection and an isolated read-only tournament table. Published with all 64 other functions, five schedules and 950 unrelated paths preserved. [Release evidence](site-connection-release-20261210.json).
- [x] Peter confirmed “Tournament database connected” and the empty tournament ledger in the canonical Organizer panel (December 10 screenshot).
- [x] Integrate the actual session/organizer SQL with saved evidence and persistent verification locally; 11,945 points matched after database reopen. Fix session revocation during replay before saving. Synthetic sessions only; [14 passing tests](SESSION-LEDGER-REHEARSAL-20261210.md).
- [x] Build the isolated organizer score-test page and adapter, add separate server-only test storage, and pass local browser/SQL verification; real-wallet gameplay acceptance remains pending. See [rehearsal preparation](ORGANIZER-SCORE-TEST-20261210.md).
- [x] Publish the isolated [organizer score test](https://tree-token.xyz/canopy-score-test/) with full-site preservation; closes December 11, 11:33 AM Central.
- [x] Diagnose and fix the real-wallet Auto Fire replay rejection; two fresh automated Auto Fire attempts matched. See [recorder fix](AUTO-FIRE-RECORDER-FIX-20261210.md).
- [x] Real organizer gameplay acceptance: fresh 43,099-point attempt saved and independently matched in the hosted test ledger. See [saved results](RESULTS-CLARITY-20261210.md).
- [x] Implement isolated test approval/rejection with reasons and history; 21 targeted tests and desktop/mobile UI checks passed. See [test review](TEST-REVIEW-20261210.md).
- [x] Peter approved the matched test attempt and rejected the earlier mismatch; confirmed both decisions persisted after refresh (December 10, user-reported acceptance).
- [x] Local persistent-SQL results rehearsal: test approval cannot become official validation; tie ordering, disqualification, unfinished-review blocking and immutable finalization passed. See [results lifecycle](RESULTS-LIFECYCLE-20261210.md).
- [x] Local persistent-SQL payout/refund record rehearsal passed: wrong transfer facts, reused transactions, retry safety, audit persistence and access changes during lookup. Source fix pending future release; [evidence](SETTLEMENT-RECORDS-20261210.md).
- [x] Local reward persistence and retry rehearsal: SQL-restored ownership, partial delivery, retry without duplicate grants, wallet isolation, and fresh-device reward choices passed. Profile Studio delivery remains open; [evidence](REWARD-PERSISTENCE-20261210.md).
- [x] Build isolated Profile Studio integration preview from current v16: earned badge/frame choices, export revalidation and failure/sign-out clearing; 19 tests and desktop/mobile browser fixtures passed. [Preview evidence](PROFILE-INTEGRATION-20261210.md).
- [x] Build and package an authenticated, read-only official reward endpoint; nine access checks and desktop/mobile fixtures passed. Hosted inspection confirms the main database has no official ledger yet. [Reader evidence](PROFILE-READER-20261210.md).
- [x] Add the empty official ledger to the existing main database and publish the isolated GET reward reader/Profile Studio preview with full preservation. See [release](profile-review-release-20261210.json).
- [x] Peter confirmed “No Canopy Crown rewards earned yet” on the hosted Profile Studio review (December 10). Test approvals did not appear as official rewards. User-reported empty-state acceptance.
- [x] Peter approved the final Contender/Champion designs and authorized Profile Studio integration. Automated frame/photo downloads passed; no real rewards issued.
- [x] Publish approved cosmetics into main Profile Studio with authenticated earned-only choices; desktop/mobile fixtures and live signed-out checks passed. See [integration evidence](PROFILE-LIVE-20261210.md).
- [x] Automated local organizer/payout UI rehearsal on desktop and mobile: approve valid synthetic evidence, reject invalid evidence, block incomplete finalization, lock results, record simulated 25 USDC payout and retain it after reload. 23 service/SQL tests passed; no real funds or hosted writes. See [rehearsal](ORGANIZER-SETTLEMENT-REHEARSAL-20261210.md).
- [x] Published isolated browser-only organizer practice; live desktop/mobile review, finalization and synthetic payout checks passed, including refresh persistence. [Practice page](https://tree-token.xyz/canopy-organizer-rehearsal/). Peter confirmed refresh persistence; full O1/O2 acceptance remains open.
- [x] Peter confirmed both practice payouts survived refresh. Hosted rollback-only PostgreSQL rehearsal passed 3 reviews, finalization, two simulated payouts and SQL conflict/authorization/duplicate guards. Official ledger remained empty. [Evidence and limits](HOSTED-SETTLEMENT-REHEARSAL-20261210.md); durable hosted UI/chain acceptance remains open.
- [x] Added organizer-only durable test tables and server adapter, with existing wallet menu, no chain access or grants. Service/SQL and desktop/mobile UI checks passed. [Acceptance steps](SETTLEMENT-TEST-20261211.md). Peter subsequently completed the hosted review and payout rehearsal.
- [x] Peter confirmed both database-backed simulated payouts survived refresh. Read-only mainnet verification passed 12 checks using actual historical transactions, including mismatches and disposable SQL duplicate rollback. [Evidence and endpoint history limitation](LIVE-SETTLEMENT-CHECKS-20261211.md). No funds, hosted writes or deployment.
- [x] Historical settlement fallback implemented in the source candidate using existing public Sui GraphQL. Live fullnode/history agreement and actual September retrieval passed; malformed/incomplete responses fail closed. [Evidence](SETTLEMENT-HISTORY-20261211.md). Candidate deployment/Netlify acceptance remains before activation.
- [x] Isolated read-only verifier deployed on Netlify; recent and actual historical fallback cases passed on candidate and canonical hosts, including mismatch rejection. All prior site assets/functions/schedules preserved; payments remain closed. [Evidence](NETLIFY-SETTLEMENT-VERIFIER-20261211.md).
- [x] Cancellation/no-score persisted refund lifecycle passed, including duplicate/reload/locked-event checks. Fixed source cancellation guard for unresolved entry payments; 18 targeted tests pass. [Evidence and remaining policy/reconciliation decisions](REFUND-LIFECYCLE-20261211.md). No live deployment or funds.
- [ ] Complete hosted/manual organizer action acceptance; official result approval, payouts and rewards are still closed.
- [ ] Complete accepted-gameplay checks, then qualify approval, manual payouts and permanent rewards.

Official scoring remains disabled. The completed local review is a diagnostic;
it does not yet authorize real player results. No additional hosting is needed.

Review: https://canopy-crown-89-review.arborist63.chatgpt.site/
Source review: https://github.com/TheCryptoArborist/tree-token.xyz/pull/356
Implementation notes and verification history: [README.md](README.md).

**Historical engineering evidence:** S1 — source consolidation and simulation separation.
Peter approved the rebalanced review layout. Mobile/browser verification remains
part of U3. The recovered r25 baseline and shared rules module pass source-parity
checks; clock, tween and physics references now have tested simulation boundaries.
Integrated scene-phase checks now pass with the released update dispatcher and
object queue. Source-backed texture metadata, hero layouts and player/group setup
now run together. Seeded spawn/entry/projectile integration now passes for all ten isolated waves.
Formation combat, firing and collision scoring now pass integrated seeded checks.
Real pickups, shields, capture/rescue and bonus transitions are now integrated.
Diagnostic terminal results and complete game-over attempts now pass. Original input/pause methods pass diagnostic device-event tests. Recorded-frame
analysis reproduces both saved browser runs when scene time, delta and tween wall
time are supplied separately. The fixed-step mismatch is still unresolved for an
authoritative protocol; accepting arbitrary client clocks is not safe. See
[recorded-clock-analysis-20261206.json](recorded-clock-analysis-20261206.json).
A third native browser capture now reproduces held-fire pause/resume, including
frozen tweens and the changing lag-smoothed origin; see
[pause-clock-analysis-20261206.json](pause-clock-analysis-20261206.json).
The shared scheduler prototype now passes synthetic 30/60/120/144 Hz, pause and
replay comparisons through complete diagnostic losses. An isolated Chromium binding now matches 1,442 preterminal ticks and the terminal
result for prescribed held fire; see [fixed-browser-analysis-20261206.json](fixed-browser-analysis-20261206.json).
Live keyboard firing, Escape pause and a clicked Resume button now match replay
from applied input records; see [keyboard-browser-analysis-20261206.json](keyboard-browser-analysis-20261206.json).
Movement, unavailable-shield input and injected browser blur now match replay;
charged-shield combinations and hidden-document behavior have fixture coverage.
See [focus-browser-analysis-20261206.json](focus-browser-analysis-20261206.json).
Native Chromium window minimize/restore now passes trusted visibility-event,
frozen-tick and replay checks using Canvas; see
[background-browser-analysis-20261206.json](background-browser-analysis-20261206.json).
Canvas touch dragging/cancellation with the existing touch Auto Fire default now
matches replay; see [touch-browser-analysis-20261206.json](touch-browser-analysis-20261206.json).
DOM Fire/Shield/Auto Fire actions now match replay with an explicit charged-shield
test setup; see [touchbar-browser-analysis-20261206.json](touchbar-browser-analysis-20261206.json).
Simulated controller movement/fire, pause/resume and disconnect/reconnect now
match replay; see [controller-browser-analysis-20261206.json](controller-browser-analysis-20261206.json).
Mixed-device recorded application order now matches replay; see
[mixed-browser-analysis-20261206.json](mixed-browser-analysis-20261206.json).
First-time touch guide/startup now stays at tick zero until Start Mission and
then matches replay; see [guide-browser-analysis-20261206.json](guide-browser-analysis-20261206.json).
Controlled wave 2 and wave 10 loss captures now match browser/replay, including
hostile projectiles and the boss encounter; see
[later-wave-browser-analysis-20261206.json](later-wave-browser-analysis-20261206.json).
Controlled ordinary-clear, full Challenge/Windfall transitions and final-clear
victory reporting now match browser/replay; see
[transition-browser-analysis-20261206.json](transition-browser-analysis-20261206.json).
A fresh input-only attempt now earns two clears, completes Challenge and loses in
wave three with browser/replay parity; see
[earned-browser-analysis-20261206.json](earned-browser-analysis-20261206.json).
A saved input-only test pilot now completes all ten earned waves, Challenge,
Windfall and the boss through victory with browser/replay parity; see
[campaign-browser-analysis-20261206.json](campaign-browser-analysis-20261206.json).
Full-run replay cost is now measured in three cold processes; candidate limits
are documented in [REPLAY-RESOURCE-LIMITS.md](REPLAY-RESOURCE-LIMITS.md).
The bounded candidate input-envelope validator now preserves campaign inputs and
rejects malformed/oversized transport, schema, binding and work budgets.
Candidate sequence checks now preserve all ten saved input-bearing browser runs
and reject duplicate presses, orphan pointer movement and invalid pause ordering.
A separate restricted Node worker now derives loss/victory and enforces the
first terminal tick. Full Linux sandbox setup is blocked by this host
(`bwrap`: read-only UID-map setup). Next: staging image pinning and enforced
OS network/CPU/total-memory isolation on a suitable staging host. Verified private
worker snapshots now replace mutable workspace reads; see
[WORKER-STAGING.md](WORKER-STAGING.md) for remaining staging acceptance checks.
A digest-pinned worker image now builds locally. Container probes confirm network/
read-only/user restrictions but reject this Docker host because its cgroup driver
is `none`; requested memory/CPU-quota/process limits are not enforced. Next: run
qualification and replay/exhaustion tests on a cgroup-enabled staging host.
Original-r25 feel acceptance, broader seeds/paths, physical controller validation,
multi-touch, physical mobile suspension, prolonged backgrounding and WebGL context
recovery remain open under the acceptance gates in
[TIMING-MODEL.md](TIMING-MODEL.md). These diagnostic captures do not validate scores.

**Current state:** private fixture review, not a launch-ready paid tournament.
Actual r25 gameplay and downloadable diagnostic input journals are available.
203 automated tests pass. Trusted score replay, real-wallet staging,
full browser gameplay verification, and production launch remain incomplete.

## 1. Trustworthy scoring — next engineering priority

Owner: Codex. Required before official scoring can open.

- [ ] **S1 — Preserve and consolidate the r25 simulation.** Separate gameplay
  scheduling from rendering while preserving approved combat, scoring, art,
  sound, mobile controls and renderer-independent firing origins.
  Progress: recovered the complete game module apart from Phaser; extracted 24
  rule bindings into an independently importable module. Original declarations,
  random sequences and key rule outcomes match the verified release. Remaining:
  physics/tween scheduling, presentation separation and full-run parity.
  Clock progress: extracted the exact released Phaser Clock/TimerEvent dependency
  closure; redirected 46 scene clock references in an isolated candidate. Timer
  ordering and real capture/raid callbacks pass comparison checks. No full replay
  executor or hosted-game clock binding exists yet.
  Motion progress: recovered the exact tween/curve modules and redirected 33
  scene tween accesses. Entry/dive/return trajectories and key callbacks match
  the baseline in isolated tests. Full physics and integrated bonus/capture/boss
  behavior are not yet verified.
  Physics progress: recovered 69 exact Arcade World/Body dependency modules and
  redirected 20 scene physics accesses. Actual collision, hit and damage methods
  pass isolated ordering/scoring tests. Game-object creation and the full scene
  lifecycle must still be integrated; these tests use minimal transform objects.
  Object progress: recovered 397 exact Sprite/Group/Frame dependency modules.
  An explicit headless object factory now plugs into the physics driver. Six tests
  cover provenance, body geometry, group capacity/reuse/destruction, scaled-edge
  overlaps, missing-texture rejection and the original growth method at all five
  stages. The texture registry is metadata-only; presentation helpers, complete
  scene creation and integrated update ordering remain unfinished.
  Scene-phase progress: added a 60 Hz driver using the exact released Systems.step
  method and UpdateList queue (402 object-runtime dependency modules total). Timers,
  tweens, physics, gameplay update and post-update now run together in release order.
  Six integrated tests include the original update/fire methods for all weapons,
  deferred movement, timer-created collisions, removal and pause behavior. Device
  event timing is provisional; complete scene setup and full runs remain open.
  Geometry bootstrap progress: observed released preload/art helpers to recover
  99 texture definitions and all five hero layouts; real player and six group
  initialization now use extracted source expressions/methods. Approved tournament
  mounts match the recovered layouts and stay renderer-independent. Six tests
  cover lineage, group capacity, all stage/weapon origins, all 60 wing variants,
  every texture and growth body sizes. Wave/callback/HUD integration and full runs
  remain unfinished; this is a partial bootstrap, not a complete game scene.
  Wave progress: recovered ten exact wave/spawn/projectile methods, the released
  aim-angle function and world-bound cleanup callback. The diagnostic driver runs
  all ten spawn schedules, entry tweens and delayed enemy shots with seeded RNG.
  Six tests cover same-seed traces, guardian/boss setup, callback cancellation,
  projectile caps/cleanup and explicit clear transitions. No formation AI, player
  combat, bonus progression or complete campaign is connected in this probe yet.
  Combat progress: fourteen exact methods now attach the original game update,
  formation attacks, firing, collisions, scoring and damage to a fresh wave probe.
  Seven tests include repeated 25-second seeded combat, dives, mutations, piercing
  and row bonuses, invulnerability and missing-callback failure. Pickup/drop,
  capture, shield and bonus callbacks are still explicit dependencies; tests use
  declared fixture callbacks for some of these, not complete-game implementations.
  Pickup/shield progress: seventeen additional original methods now handle drops,
  collection, growth, weapon cores, turbo, BOOM, shield deployment/scoring/expiry
  and pickup decoration cleanup (31 recovered combat methods total). Seeded combat
  fixtures now use real drop RNG instead of no-op drop callbacks. Seven additional
  tests verify collection, pity/caps, repeatable drops, BOOM and shield timing.
  Existing live-array shield removal behavior is retained; capture/bonus/terminal
  integration and complete-game parity remain open.
  Transition progress: seventeen additional exact capture/rescue, bonus and round
  methods are connected (48 combat methods total), with the captured presentation
  timing helper. Nine tests cover reserve deployment, rescue/dual fire, corruption,
  final-life delay, challenge outcomes, windfall scoring and round destinations.
  Terminal results still use an explicit fixture callback; full browser/run parity,
  device input and production-grade scene/presentation services remain unfinished.
  Terminal progress: the diagnostic driver now uses the shared tournament review
  result handler, binds a fresh matching ticket and freezes the first terminal
  snapshot. Complete no-input/held-fire game-over attempts repeat; a controlled
  ten-wave campaign traverses both bonuses to victory. Five tests cover ticket/
  state/counter guards, delayed capture endings and post-terminal suspension.
  Forced campaign kills are lifecycle coverage, not a valid gameplay replay.
  Subsequent saved Chromium captures now cover transitions and diagnostic inputs;
  see the current evidence summary above. Official input rules remain unfinished.
- [ ] **S2 — Complete the replay input format and recorder.** Preserve keyboard,
  controller, touch drag, mouse firing cadence, shield, auto-fire and pause/resume.
  Extend/version the draft format; the diagnostic journal is not score proof.
  Progress: recovered bindInput, pause/auto-pause and auto-fire methods (53 combat
  methods total). A bounded diagnostic event adapter drives original keyboard,
  mouse, touch and controller code before scene PRE_UPDATE. Seven tests cover
  ownership/cadence, pause/resume, controller chords, rejection and complete
  input-driven attempts. This is not an approved replay schema or browser recorder;
  HUD routing, device normalization and subframe timing still need browser evidence.
- [ ] **S3 — Connect winner verification on existing Netlify.** Recompute the
  first terminal state from server-stored attempt identity and controls. Fixed
  campaign/loss/forgery cases now pass on the actual Netlify project. Connect the
  organizer-only action and database retrieval, retain byte/tick/runtime budgets,
  and test errors/retries. The separate Docker/server track is paused.
- [ ] **S4 — Prove gameplay/replay parity.** The original native-clock browser
  does not match a naive fixed-step replay. The isolated shared-scheduler browser
  prototype now matches saved diagnostic runs; original-r25 game-feel acceptance
  and broader device/path coverage remain open. Historical native-clock findings:
  Two independent Chromium/WebGL captures load with no page/asset errors. Idle
  final results match but movement/death timing differ; held-fire scores differ
  (700 browser / 400 simulation). Follow-up: both saved runs now match
  captured states/results with separate scene/delta/tween clocks; scene timing alone
  still changes held-fire scoring. Four regressions pin the saved traces and clock
  guards. Broader device/pause coverage and a tamper-resistant timing protocol are
  still required. Current nearest-tick mapping is not an acceptable verifier. Match real runs across all five stages,
  bonus modes, pickups, capture/rescue, shields, deaths and campaign completion;
  cover varying frame rates, desktop/mobile and WebGL/Canvas.
- [ ] **S5 — Finish adversarial and resource testing.** Reject altered scores,
  mismatched seeds/builds, reused attempts, continues/debug paths, malformed or
  oversized traces and concurrent conflicts. Measure full-run evidence sizes and
  replay cost before approving limits; do not treat provisional limits as rules.
  Progress: cold-process input-only campaign measurements and draft byte/event/
  runtime/memory ceilings are recorded in REPLAY-RESOURCE-LIMITS.md. Local results
  do not establish Netlify capacity; hostile workloads and OS isolation remain open.
- [ ] **S6 — Connect the authenticated game to scoring.** Pin the approved complete
  package, replace fixture tickets with real service tickets and verify best-run
  selection/tie ordering. Keep scoring disabled until S1–S5 pass.

## 2. Registration, storage and payments — can progress alongside scoring

Owner: Codex; Peter supplies wallet approvals where actual signing is needed.

- [ ] **R1 — Finish staged database acceptance.** Additive schema is now applied to the existing preview project. Hosted access-control, stale-version, duplicate-receipt rollback and unauthorized-organizer checks passed; all synthetic rows rolled back. Multi-client concurrency and chosen-organizer acceptance remain. See [staging evidence](STAGING-STORAGE-20261210.md).
- [ ] **R2 — Connect the existing wallet/session bridge.** Verify NFTree eligibility
  at the required entry/attempt checks, session expiry during play and returning
  wallets. Preserve the working wallet integration and pinned SDK.
- [ ] **R3 — Exercise the exact 5 USDC checkout.** Test cancellation, success,
  duplicate clicks, wrong amount/asset/recipient/memo, delayed indexing and retries.
  One paid entry per eligible wallet permits fresh three-life attempts; no paid
  continues. Real transfers require explicit wallet approval.
- [ ] **R4 — Complete chain reconciliation.** Resolve pending receipts and cutoff
  edge cases, handle duplicate/extra transfers, and freeze prize tiers only after
  relevant receipts are reconciled.

## 3. Results, manual payouts and permanent rewards

Owner: Codex. Depends on real validated runs and staging integration.

- [ ] **O1 — Verify organizer results review.** Exercise review, rejection,
  disqualification, ties, finalization and immutable published results using
  staging data; confirm manual clicks cannot approve untrusted scores.
- [ ] **O2 — Verify manual payout/refund records.** Check destination, amount and
  on-chain transaction; prevent duplicate settlement and retain an audit trail.
  Finalized obligations must match the approved prize pool and refund rules.
- [ ] **O3 — Connect permanent rewards to Profile Studio.** Persist Contender and
  Champion grants; verify earned-only access, frame/badge selection, restoration
  across devices, and retry-safe delivery. Browser-local preferences are not grants.
  Main Studio integration is published and fixture/persistent-SQL checks pass.
  O3 remains open for real earned-wallet/cross-device delivery acceptance; no
  production grant has been issued to simulate winning.

## 4. Player experience and discovery

Owner: Codex; unresolved promotional choices go to Peter as a concrete proposal.

- [ ] **U1 — Complete the tournament entry route.** Confirm the canonical tournament
  URL and dedicated tournament mode; clearly distinguish it from regular Arcade
  play and its payment/continue rules. Test entry, return and navigation links.
- [ ] **U2 — Clarify prize-pool accounting on the panel.** Explain that each 5 USDC
  entry contributes 4 USDC to prizes and 1 USDC to the project, with a minimum
  guaranteed 25 USDC player pool. Verify all milestone payouts and projected vs.
  finalized labels, including milestones above 100 entries.
- [ ] **U3 — Finish full browser/mobile acceptance testing.** Resolve the testing
  relay issue or use an available supported environment; verify loading, controls,
  audio, responsive layout, reload/recovery, journal download and all user flows.
  Previous relay failures mean this is not signed off.
- [ ] **U4 — Prepare sharing capability for review.** Proposed: native device share
  (including messaging where supported), X, Telegram and copy link, with editable
  prewritten copy distinguishing guaranteed and projected prizes. Confirm scope
  and wording before treating this as a launch requirement.
- [ ] **U5 — Prepare the Tree Arcade homepage tournament card.** Use approved
  Arcade/TreeForce branding, accurate status/dates and the canonical tournament URL.
  Preview the card first; publish it when the event destination is ready.

## 5. Hosting capacity and operating readiness

Owner: Codex investigates and models; Peter confirms account/budget choices.

- [ ] **H1 — Confirm Netlify billing headroom.** Record credits remaining, billing
  reset, plan and recharge settings. Current connected-tool reads have not verified
  the remaining credit balance. Do not change billing settings without authorization.
- [ ] **H2 — Estimate and test tournament load.** Include visitors as well as paid
  entrants, first-load assets, repeat play, polling, requests, replay compute and
  database load. Account for other sites sharing the team allowance; model normal
  and surge scenarios and recommend headroom from measured sizes/costs.
- [ ] **H3 — Optimize and rehearse operations.** Review asset caching/compression,
  polling and rate limits; test concurrent registration, scoring and review in
  staging. Establish monitoring, outage handling and recovery procedures.

## 6. Peter’s remaining launch inputs

Collect these together once concrete options/evidence are ready. They need not
interrupt independent engineering work.

- [x] **P1 — Choose and authorize the organizer wallet.** Peter explicitly approved the tested Sui wallet `0x18d72fc2…f48d35d6`. Its existing organizer allowlist entry is enabled and verified in production and preview. End-to-end organizer UI acceptance remains under O1.
- [ ] **P2 — Verify recipient control and the 25 USDC guarantee funding.** Record
  evidence before making the guarantee live.
- [x] **P3 — Approve unresolved policy defaults.** Peter approved the listed rules
  on December 11, 2026. Recorded in rules version 4 and candidate Rules copy.
  See [approved rules and remaining implementation gaps](POLICY-APPROVAL-PROPOSAL-20261211.md).
  Publishing the rules, payment reconciliation and extra-transfer refunds remain
  implementation/release work; this approval does not open payments.
- [ ] **P4 — Confirm dates after readiness.** December 6/7/11/13 remain target
  milestones, not a readiness commitment; publish exact Central Time cutoffs.
- [ ] **P5 — Confirm the hosting budget/recharge choice** after H1–H2 provide a
  concrete forecast.

## 7. Final rehearsal and launch

Owner: Codex prepares; Peter authorizes public production launch and paid opening.

- [ ] **L1 — Run the complete staging rehearsal.** Entry → valid fresh attempts →
  results review → finalization → manual payout record → permanent rewards.
  Also exercise no-score/refund and outage/cancellation cases.
- [ ] **L2 — Produce the release checklist and evidence.** Link tests, gameplay
  comparisons, capacity findings, final rules and remaining known limitations.
  Capture the fresh complete production inventory; preserve existing static
  assets, backend functions, schedules and runtime configuration. Wait for queued
  Git builds to finish; prepare recovery without restoring an older live snapshot.
- [ ] **L3 — Obtain final launch authorization.** Present the finished candidate,
  dates, rules, funding evidence and operating budget for review.
- [ ] **L4 — Publish and verify.** Release the approved tournament destination and
  homepage card, enable only approved capabilities, verify live deployment identity
  and inventory, smoke-test the public flow and monitor launch traffic.

## Already completed groundwork

- [x] Approved badge artwork and Arcade/TreeForce branding in the review.
- [x] Prize-growth meter and milestone payout breakdowns in the review.
- [x] Registration/results/settlement/reward lifecycle implementation with fixtures.
- [x] Isolated r25 gameplay review with fresh three-life attempts and no paid continues.
- [x] Fail-closed validation boundary, replay ticket binding and duplicate protection.
- [x] Downloadable actual-game diagnostic input journals.

These completed items do not substitute for the integration and acceptance tasks above.


## December 11 — known-receipt reconciliation candidate

- [x] Add organizer-reviewed known-receipt reconciliation, separate per-transfer
  refund obligations and persisted closeout guards. All 25 targeted tests passed,
  including disposable SQL reload and authorization checks.
- [ ] Add organizer controls, hosted isolated acceptance and additive SQL migration.
- [ ] Complete receipt discovery and evidence-based no-payment resolution; handle
  unbound receipts and receipts discovered after event lock before opening entries.

See [implementation and limits](PAYMENT-RECONCILIATION-20261211.md). No deployment,
real funds or hosted tournament data changes occurred in this step.

## December 12 — organizer payment review

- [x] Add private organizer search, receipt verification and saved history. Test the existing-ledger upgrade in disposable SQL. All 28 targeted tests passed. Mobile and desktop rehearsal confirmed persistence and wallet-switch clearing.
- [x] Search Sui mainnet sender history through a fixed checkpoint after checkout expiry. Record the search boundary and potential native USDC receipts. Require memo verification before accepting a transfer. Missing or incomplete history keeps the checkout unresolved. The live read-only check returned zero matching receipts before checkpoint 355022335. Positive matches in the organizer rehearsal were simulated.
- [ ] Before live use, apply and verify payment-review-upgrade.sql on the intended ledger, test the hosted organizer workflow and qualify discovery with a known incoming tournament transfer. Production reconciliation stays disabled. Searches cover up to 100 sender transactions and fail closed beyond that limit. Transfers after the saved checkpoint require a new search. Unbound transfers and receipts discovered after event lock still need review.

## December 13 Central — hosted database rehearsal

- [x] Organizer preview visually accepted. Applied the version-checked organizer guard in payment-review-upgrade.sql to the existing hosted Crown commit function. Anonymous and player roles cannot execute it. The service role retains access.
- [x] Ran the rollback-only SQL generated by scripts/canopy-crown/payment-ledger-rehearsal.mjs against the empty hosted ledger. All 11 snapshots matched on readback. Five unauthorized operations and a reused receipt failed as expected. The application admitted one delayed 5 USDC entry, ignored an exact retry, blocked early cancellation and recorded a second 5 USDC transfer and a late 7 USDC transfer for refund. Cancellation added the original 5 USDC refund. All three simulated refund records read back as paid. A separate query confirmed zero state, receipt and audit rows after rollback.
- [ ] Hosted Netlify and wallet acceptance with a known tournament receipt remains separate. The rehearsal used simulated chain evidence and direct database calls. No real payment, refund, reward delivery or Netlify release occurred.
