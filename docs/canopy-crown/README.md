# Canopy Crown ’89 — implementation review, November 28, 2026

Working priorities and remaining launch work: [Task list](TASKS.md).

**Working fixture review, not a completed paid tournament or launch candidate.** The registration/review/settlement/reward lifecycle is implemented and exercised against persistent local Postgres-compatible storage. An isolated r25 gameplay review is now connected to fixture run tickets and unverified report storage; authoritative score validation is not implemented. Do not open paid registration with this candidate.

## Baseline and preservation

Branch: `dev/canopy-crown-89`, based on `c5a4e72829716236a6c3896bb7e41cacaef6ff67` from `dev/treeforce-title-polish`. The prior “Tree Force 89” chat’s latest completed publication agrees with the handoff; its separate filesystem is not mounted in this chat. No unpublished files from that separate workspace were accessible. This checkout starts from its pushed release record.

`node scripts/treeforce-local/prepare-title-release.mjs` reproduced the r25 engine SHA256 `50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a` and entry SHA256 `46906d897fc2c1260bedcfc72a6d4e8a2ff82156f5dc49af46c762f06569a1fc`. A fresh GET of the live engine matched. Version `0.7.3` alone is not used as the identity.

Existing game, wallet, Profile Studio, release tools, dependency manifests and lockfiles are unchanged. Original frame hashes still match the handoff. The illustrated bronze Contender and gold trophy Champion badge designs were approved by Peter on November 28, 2026. There was no Netlify deployment, production migration, wallet transaction, organizer grant, or community message. A complete live Netlify inventory was not captured: there is no release payload to publish yet, and the r25 six-file payload must never replace the whole website.

## Hosted interactive review demo

Owner-private HTTPS demo: https://canopy-crown-89-review.arborist63.chatgpt.site

Published separately through Sites after the Cloud localhost preview was inaccessible to the owner. The hosted demo uses the same domain state machine with simulated wallets/outcomes and browser-local IndexedDB storage. It is not the transactional server preview, does not connect to production, and cannot issue official entries or rewards. Its full entry → review → finalization → simulated settlement → four rewards → reload flow passed before publication; Sites confirmed deployment succeeded.

Source checkout: `/workspace/sites/canopy-crown-review`; Site ID `appgprj_6b0b4e458c208191a9a5acd8a9dc9b62`; deployed source `618b80070b09dc903b199233ba3fc4bb01fdb234`; deployment `appgdep_6b0b4ec292ac8191a783626460eedd9a`.

## Run the server-backed local review

```sh
npm ci --prefix vendor/arcade-events
npm ci --prefix vendor/arcade-monthly
node scripts/canopy-crown/preview-server.mjs
```

The default review runs at port 3000 in this Cloud computer; its tab is kept open in the shared browser. `CROWN_PORT` selects another port. The default matches this environment’s configured HTTP preview port. `CROWN_PUBLIC_ORIGIN` can allow the exact HTTPS portal origin once the platform supplies its URL; localhost and 127.0.0.1 are both supported. `CROWN_DATABASE` selects a separate local PGlite database directory (default `/tmp/canopy-crown-preview-db`). Localhost URLs are not public hosted links. This environment advertises HTTP preview port 3000 but has not returned a hosted URL; no shareable link is claimed.

The fixture server is a development harness and **must never be published**. It accepts named fake identities and lets the reviewer advance time. Production packages cannot import it. Every page carries a fixture notice. It does not hold signing keys or transfer money.

1. Select Alice (direct-owner fixture) or Birch (Kiosk-owner fixture).
2. Prepare entry, then explicitly approve the simulated 5 USDC payment. A server receipt creates one entry and two Contender grant obligations in the same transaction.
3. Start a fresh fixture run, choose a server-defined outcome, and record evidence. An arbitrary browser score is not accepted as proof.
4. Switch to Organizer, review each run with a reason, and advance the fixture clock after closing.
5. Finalize reviewed results. Inspect the preserved standings, manual prize/refund obligations and Champion grants.
6. Verify a simulated manual transfer and retry grant delivery. Return to the winning identity: it has all four rewards, including after reload.
7. The incident controls exercise interval-union extensions and cancellation/refund obligations. Rules identify unapproved policy defaults.

A fresh read-only Supabase check of the connected project `lehswszuekjqottolmsf` found no event drafts, zero enabled organizers, and RLS enabled on all three existing event tables. The proposed December event ID is unused. No database data was changed. The public event API still reports payments/scoring/awards disabled.

## Implemented boundaries

- Independent inclusive registration/play starts and exclusive ends; full final 11:59 p.m. minute. Successful pre-cutoff receipts may reconcile later.
- Integer USDC arithmetic and all tier boundaries. Reserve is not added twice. Final funded count does not shrink when an entry is later disqualified.
- Pinned-SDK transaction builder uses exact native USDC, recipient, amount and checkout-specific on-chain `string::utf8` memo. Separate mainnet gRPC receipt reader verifies effects, checkpoint time, sender, balance deltas and memo. Wallet approval is explicit. Builder packaged, but **not exercised with a real wallet or connected to a production event page**.
- Existing Arcade session and canonical direct/Kiosk ownership guard reused in the production handler. Session-independent run capability is bound to wallet/run/origin, so session expiry does not prompt during play. It authorizes evidence only, not a new run or payment.
- Trusted server adapters supply receipt and validation facts; request schemas reject client `trust`, `validation`, `organizer` and other extra fields. Review cannot approve a run with no valid adapter evidence. Production scoring is hard-closed because the r25 validator is absent.
- Best-run/earliest-completion ranking, stable wallet fallback, and immutable final snapshot. Completion ordering is server receipt time, not the administrator’s review time or browser clock.
- Private transactional aggregate, globally unique receipt index within the new ledger, optimistic version checks, organizer recheck inside admin transactions, append-only audit snapshots, RLS and no browser-role grants. Entries, tickets, evidence, grants and obligations live in the same transactional event state, not localStorage or a file ledger.
- All four edition-specific grants. The additive Profile Studio adapter accepts only authenticated server entitlements and discards stale wallet responses. It has **not been mounted in the current live Studio**. Existing photo/badge/ribbon code remains unchanged; preview exports reuse the original flood-fill frame-mask compositor.
- Manual settlement accepts only verified transfer facts; no paid checkbox or automated transfer. Fixture settlement verifies simulated chain evidence. Live settlement adapter is packaged but untested with real payout digests.

## Verification

See [test-results.txt](test-results.txt), [browser-checks.json](browser-checks.json), [package.json](package.json), and [mount-comparison.json](mount-comparison.json).

48 tests passed, covering existing event suites plus new domain, database, HTTP-boundary and renderer tests. Database tests execute SQL, including receipt-conflict rollback, stale-version rejection, private grants/RLS, preserved legacy drafts and audit cardinality. Existing canonical ownership tests cover direct/Kiosk ownership, wrong collection/network and provider failure.

The browser suite exercised registration → two identities → recorded fixture outcomes → organizer review → finalization → simulated manual settlement → award retry → restoration of four winning-wallet rewards. Desktop 1440px, 390px and 375px checks passed without horizontal overflow or page errors. An actual PNG file was uploaded through the preview and exported at 1024×1024. This does not establish real wallet checkout, physical-phone input or genuine game evidence.

The r25 fallback mount discrepancy is confirmed in inspected executable code: vertical origin deltas are about 38–54 logical pixels after stage scaling. No exploit or score advantage was measured. `prepare-game.mjs` replaces only `branchMount` with renderer-independent approved-HD values. Tests execute the real r25 `weaponPoints` method across five stages, five weapons and both alternating volleys. Collision/scoring code is byte-identical. A complete WebGL/Canvas gameplay and visual playtest is still required; the isolated gameplay candidate now includes this patch in the private review preview.

Reproduce:

```sh
node scripts/treeforce-local/prepare-title-release.mjs
node scripts/canopy-crown/prepare-game.mjs
node --test tests/canopy-crown*.test.mjs tests/arcade-event-*.test.mjs tests/arcade-event-access.test.ts
# With Playwright 1.56.1 available (system Chromium /usr/bin/chromium):
PLAYWRIGHT_MODULE=/absolute/path/to/playwright node tests/canopy-crown-browser.cjs
node scripts/canopy-crown/package.mjs
```

The isolated package uses existing `vendor/arcade-monthly` pinned dependencies. It creates only `canopy-crown` and its checkout bundle under `.netlify/canopy-crown-functions`. No other backend is rebuilt. Runtime is Node 22, streaming invocation, route `/api/canopy-crown`.

## Database candidate and deployment instructions

`schema-candidate.sql` is executable, tested additive SQL, **not applied production migration history**. Attempts to use the Supabase CLI to create a migration failed because it tries to write `/home/agent/.supabase` on a read-only mount; the same failure remained with an additional filesystem grant. No automatic approval rejection occurred. SQL was retained as a candidate rather than inventing an applied migration or modifying existing migrations.

Before applying: compare current private schema/constraints/RPC privileges to the tested fixtures, generate a migration with the supported CLI in a writable environment, run it in a staging branch, and run security advisors. The production RPC caller needs the existing `ARCADE_GROWTH_SUPABASE_URL` and secret-key binding; never expose it to the client. Do not seed the live event from fake preview identities or receipt records. Do not repurpose a paid or legacy draft.

The proposed deployment scope is a separate event-page route, its new assets, one isolated function, additive schema/RPCs and narrowly scoped game/Studio integration once completed. A final release must capture fresh complete static/backend/provider/runtime/schedule inventory; compose an explicit allowlist candidate; wait for all queued Git builds; verify candidate before publication and verify the live ID/lock/inventory afterward. Existing workshop publishers and their closed-entry assertions are untouched.

## Remaining engineering blockers (not requests for Peter to solve)

1. Reconcile the historical TypeScript base and all later r25 layers into a reproducible gameplay/evidence path. Implement and test authoritative replay or an equivalent game-specific validator. The production adapter deliberately returns `valid:false`. Signed start tickets, client run-end events and manual clicks are insufficient.
2. Promote the isolated fixture-ticket gameplay connection to the real authenticated service and frozen tournament package hash; verify that continues/debug/test tools remain excluded. Test five-stage WebGL/Canvas gameplay, rendering and collision consistency on desktop/mobile. Do not substitute the old standalone main.
3. Connect the real entry page to the existing wallet/session bridge and checkout module, exercise wallet cancellation, success, delayed indexing and reconciliation with explicit wallet approval. Resolve any actual SDK/GraphQL/gRPC differences without a blanket dependency migration.
4. Mount the authenticated entitlement adapter in the current Profile Studio and verify cross-browser restoration against staging data. Implement and test pending-payment reconciliation against chain data before finalizing the tier.
5. Apply and validate the additive schema in staging, validate grants/advisors and isolate a review deployment before preparing any production preservation release.

## Remaining owner / launch inputs

- Choose the management wallet explicitly: a fresh read-only database query found zero enabled organizers. The receiving wallet is not automatically an organizer.
- Verify control of the stated recipient and the 25 USDC reserve. No reserve balance or control proof has been established.
- Badge artwork is approved. Batch the unresolved public-policy defaults: no eligible scores; promotion/unfilled places; cancelled cosmetics; withdrawal/disqualification refunds; receipt reconciliation boundary.
- Confirm target dates only after readiness. The stated December 6/7/11/13 dates have not been changed.
- Production publication and paid registration remain separate final steps after the concrete complete candidate is ready.


## Approved rewards cabinet — November 28, 2026

The review now mounts an earned-rewards cabinet using the existing entitlement adapter and a new reusable selection module. Each identity can equip one earned frame and one earned badge independently; the selection restores after reload. Stored preferences contain only grant IDs, scoped by event and wallet. Every restoration revalidates those IDs against current entitlement records, so preferences cannot grant rewards or substitute artwork URLs. Switching identities clears the old display immediately and invalidates pending image loads. Missing, revoked, wrong-wallet and unrecognized-asset grants cannot be equipped.

This is mounted in the isolated server fixture and hosted browser demo, not the live Profile Studio. The demo explicitly labels simulated rewards and browser-local selection preferences. Official grants still require the production integration described above; neither this UI nor downloaded artwork establishes ownership.

Verification: `node --test tests/canopy-crown-selection.test.mjs tests/canopy-crown-wallet.test.mjs` — 5 passed, including mixed frame/badge restoration, identity isolation, removal, forged preferences, revoked grants, asset substitution and unavailable/corrupt storage. Cabinet module syntax and Git whitespace checks passed. Managed browser preview could not open its relay on port 4173; visual and interactive browser checks of this cabinet remain unverified.

Next engineering milestone remains the real r25 gameplay/evidence path and trusted validation, followed by wallet and production Studio integration. No paid registration, production migration or money movement was enabled.

## Arcade branding continuity — November 28, 2026

Matched the currently served `https://tree-token.xyz/play/` and `/styles/tree-arcade-suite.css`: original forest-world background, lime `#c5e64c`, gold `#f1cd65`, muted text `#b8c6ac`, system sans/monospace stacks, gold heading/button treatments, green panels and compact shared navigation. Added the same `/assets/arcade/tree-force-89-poster.webp` used by the live Arcade, showing Tree Hero and the TreeForce ’89 logo. Artwork is copied unchanged into the isolated review package; no new logo was generated. Navigation points to the canonical Home/App/Arcade pages and the local tournament entry. The review label stays visible.

The hero stacks below 1000px and artwork/text stack below 600px. Interactive IDs and image references were checked in all three review HTML entrypoints; approved badges remained byte-identical. The managed preview relay again timed out on port 4173, so desktop/mobile visual verification is incomplete. No live Arcade styles, game code, wallet flow or dependency locks changed.


## Actual r25 gameplay review — November 28, 2026

A second path in the review entry panel now starts the actual r25 Phaser game inside a same-origin iframe. First register the demo identity, then select **Start actual gameplay review**. A fresh fixture service ticket is required for every start/restart; switching identities destroys the previous game. Reports are sent through the run capability but deliberately fail trusted validation, so their client-reported scores cannot enter verified standings or win rewards. The existing explicitly simulated outcome controls remain available for reviewing settlement and grant workflows.

`capture-game-source.mjs` records the hash-verified r25 engine, 26 public helper/media dependencies and the exact bundler interop extracted from the hash-verified r25 entry. It performs no remote writes. The pinned source snapshot is `production/canopy-crown-game-source/`. `prepare-playable.mjs` verifies its recorded hashes and emits `release/canopy-crown-playable/`, with per-file hashes and a package fingerprint recorded in `playable-candidate.json`. This is a review package, not a complete TreeToken deployment.

The editable runtime rejects resume/checkout options and test-wave/debug parameters, binds a ticket-derived seed, starts wave one with three lives, and prevents reusing an initialized scene ticket. Debug actions are removed, seasonal selection is frozen to normal presentation for this review, and the game-over scene offers a fresh attempt without paid continues. Client-side restrictions are usability controls, not anti-cheat proof. The candidate uses the existing reviewed renderer-independent projectile mount helper. Collision, damage and score methods remain byte-identical to r25; approved HD-art/adaptive-render helper route guards are extended only for `/crown/game.html`. Browser input, sound and pause code are preserved. Importing the ordinary wallet entry is avoided by extracting only its bundler interop; no production wallet APIs are called by this game iframe.

Verification: focused tests execute the emitted factory and cover ticket rejection, resume/debug rejection, one-time diagnostic completion, unchanged combat/scoring methods, removed continue/debug UI and isolated bundler imports. Existing service tests still reject forged trust and keep production scoring closed. All captured module imports and literal image dependencies resolve, including the JPEG turbo pickup. All 28 Canopy Crown tests passed (zero failures). The managed preview relay remains unavailable; no full WebGL/Canvas/mobile gameplay or visual pass is claimed. Trusted replay, real wallet integration and full staging/production preservation remain launch blockers.

## Replay validation boundary — November 28, 2026

Implemented server-side `replay-validation.mjs` and service/domain integration. This
is a validation boundary, **not an implemented r25 replay engine**. Production
still has payments/scoring/awards hard-coded off, and its validator has neither
an approved replay profile nor an executor. The hosted review remains unchanged.

A configured server issues the package/engine digests and cryptographically random
32-bit seed with each attempt; clients cannot select those fields. Existing
fixture attempts remain supported separately. Replay-bound attempts require a
matching replay attestation at organizer review; legacy fixture validation cannot
approve them. Evidence admission rejects closed/late attempts and conflicting
retries before expensive validation. Identical retries reuse stored validation.

The candidate input protocol accepts only ordered control changes at fixed ticks
(axis, fire, shield, auto-fire). It rejects client score/position/kill claims and
extra fields. Both the executor identity and its result must match the pinned
package and engine. The validator derives score only from that server executor,
not the submitted transcript. Missing workers, exceptions, incomplete terminals,
continues, debugging, and invalid result shapes fail closed. This does not prove
human play; replay alone cannot distinguish a bot producing legal controls.

The protocol's 60 Hz, 216,000-tick, 8,000-change, and 240 KB limits are provisional
engineering budgets, **not approved tournament limits**. Actual full campaign and
mobile traces must establish suitable budgets before rollout. Do not enable the
protocol for players before that validation.

### Work required to accept a real gameplay score

1. Consolidate the exact r25 simulation and separate presentation effects from
   gameplay timing. The preserved game currently calls fire/prune directly from
   input handlers, moves the player directly in touch handlers, advances Phaser
   physics/timers/tweens, and consumes variable frame deltas. Seed binding alone
   does not make those paths reproducible.
2. Route keyboard, touch and controller controls through one tick-indexed input
   path; preserve their approved behavior. Record those controls in the candidate.
   The currently published diagnostic report is not a replay transcript.
3. Execute the same pinned simulation in an isolated server worker, with enforced
   CPU/memory limits, no network, and deterministic scheduling. Return the first
   genuine terminal state and its computed score. A Promise timeout is not worker
   isolation and must not be substituted for it.
4. Compare real desktop/mobile runs and server replays across all stages, bonus
   modes, pickups, capture/rescue, shields, deaths, pause/resume and campaign end.
   Exercise frame-rate variation and rendering paths; preserve scoring/collisions.
5. Test abuse/cost limits and concurrent submissions in staging, then pin the
   approved complete package. No environment toggle substitutes for these checks.

The replay tests use an explicitly labeled stub executor to test the boundary.
They are **not** game-parity evidence. See `tests/canopy-crown-replay.test.mjs`.

Verification for this change: all 35 Canopy Crown tests passed (zero failures),
including seven new replay-boundary/service tests. No real game replay or browser
parity test has passed yet; no hosted or production deployment was made.

## Actual-game input journal — November 28, 2026

The isolated r25 game now observes keyboard/gamepad state and frame/lifecycle
clocks, direct touch-drag deltas, fire-call mode (including mouse fast fire),
shield, auto-fire, pause and clear-input calls. Existing gameplay methods still
execute unchanged; two hash-guarded engine hooks observe frame sampling and touch
movement. This is an observation journal, **not** the fixed-tick replay protocol
and **not** evidence that can qualify a score. No deterministic simulation or
server replay executor has been completed.

After completing an actual gameplay review attempt, `Download input journal`
appears inside the game panel. The JSON includes the run seed and captured game
package fingerprints. Captures remain in the browser tab, are not uploaded with
scores, and contain no wallet, capability secret, arbitrary typing, or controller
identifier. Only gameplay key states are sampled. Starting a new attempt revokes
the old download URL. Capture limits are 25,000 events / 2,000,000 row characters;
exceeding either explicitly marks the journal incomplete and counts dropped rows.
These are diagnostic-memory limits, not gameplay limits. They do not stop a run.

Source inspection found that the draft fixed-tick protocol cannot represent the
existing direct touch drags or distinct mouse fire cadence. Do not wire that
protocol into gameplay without extending/versioning it and testing behavioral
parity. Journal observation allows these paths and actual timing to be measured
before replacing scheduling. It does not remove Phaser's frame/physics/tween
ordering dependencies.

Verification: the 40-test suite passed, followed by a sixth new journal test for
local-download and parent-message isolation (41 distinct passing tests total).
Tests exercise the emitted touch handler and its clamp behavior; the prior tests
still confirm unchanged collision/damage/scoring methods. The managed browser
relay again failed to open port 4173. Full browser/mobile gameplay, download UX,
and server replay parity remain unverified. The private Sites review is updated;
Netlify production and paid registration remain unchanged.

## Hero layout balance — November 28, 2026

Moved the growing milestone list out of the narrow hero prize card. The title/art
and compact prize summary now share the hero; a full-width progress panel follows.
Its native details control reveals all milestone payouts in four desktop columns,
two tablet/mobile columns, and one below 380px. Entry counts, progress, next target
and pool-growth explanation remain visible when details are closed. Polling only
rebuilds the list, so it does not close an expanded disclosure. Clarified the
4 USDC player / 1 USDC project allocation. Smaller mobile artwork reduces scroll.
Prize calculations and gameplay are unchanged; both prize-meter tests passed.
HTML checks confirm unique IDs and preserved meter hooks across both hosted entry
paths and the local preview. Cloud browser inspection reached the private sign-in
screen; visual desktop/mobile acceptance remains pending.

## S1 source consolidation — November 28, 2026

Peter approved the rebalanced preview and resumed the engineering task list.
`consolidate-source.mjs` now recovers a readable r25 game module separately from
Phaser and extracts 24 rule bindings into `r25-rules.mjs`, usable without a DOM.
Both come from the verified engine digest, not the historical standalone game.
The generated report records source offsets and hashes. Formatting must preserve
the parsed AST; tests compare all recovered declarations and the complete Phaser
initializer to the original. Seed/range/integer output matches over 10,000
iterations for each of six boundary seeds. Further comparisons cover all wave,
stage and weapon data, bonus scoring, weapon upgrades (including rejection),
attack trajectories and controller edges.

This is the first source-consolidation portion of S1, not its completion. Phaser
clocks, timers, physics/tweens, rendering effects and input actions still need
separation. The recovered regular-game baseline also retains regular debug and
continue paths; it must not be deployed as tournament mode. The approved private
preview and production remain unchanged. See the recovered-source README for
reproduction instructions and the next simulation work.

Verification for S1 source recovery: all 46 Canopy Crown tests passed, zero failures.

## S1 simulation clock boundary — November 28, 2026

Recovered the exact released Phaser Clock, TimerEvent and transitive dependency
modules (30 total), with source hashes, rather than approximating timer semantics.
The Node-compatible fixed-step driver runs the released preUpdate/update phases.
An isolated generated candidate redirects 46 scene clock references to a bound
clock; every other gameplay/physics expression is preserved. The default binding
still returns the original scene clock. No hosted or production behavior changed.

Seven targeted tests cover source hashes and exact edit scope, nested dispatch,
pausing, repeats/scaling/cancellation, binding lifecycle, and actual r25 captor raid
and reserve/final-life callbacks. Real callbacks execute against the extracted
clock with stubbed visual objects. This is not full gameplay parity. Physics,
tween motion/callback ordering, frame/update-time inputs and rendering separation
remain unfinished; S1 is still open. See the recovered-source README for commands.

Verification: all 53 Canopy Crown tests passed, zero failures.

## S1 motion boundary — November 28, 2026

Added the released TweenManager/CubicBezier/Vector2 dependency closure with 230
verbatim module bodies and per-module source hashes. Each runtime has a private
Date.now provider; process/browser globals remain untouched. An isolated candidate
redirects 33 scene tween accesses after the existing clock redirection. Defaults
still use the original scene manager; the hosted preview is unchanged.

Seven new tests cover module provenance, exact edit scope, baseline manager
pause/lag semantics, actual r25 entry paths across waves/patterns, dive/return/fire
and captor-raid callback behavior, destroyed enemies, and binding/timestamp checks.
These are step-by-step motion comparisons using minimal sprite objects and the
released flight-facing helper, not a rendered game or full physics simulation.
Physics/collision ordering, integrated boss/capture/bonus behavior, input scheduling
and complete server replay remain unfinished. S1 stays open.

Verification: all 60 Canopy Crown tests passed, zero failures.

## S1 physics boundary — November 30, 2026

Recovered the released Arcade World/Body dependency closure (69 verbatim modules)
and redirected 20 scene physics accesses in an isolated generated candidate.
Dependency discovery now resolves lexical scope so a nested function sharing the
minified loader name is not mistaken for a module import. True dynamic loader
calls fail extraction. No dependencies or live game configuration were upgraded.

Eight new tests verify source hashes/edit scope, loader scoping, actual r25 hit
and damage callbacks through real World overlaps, piercing repeat-hit prevention,
bonus/pickup/hazard order, invulnerability across simultaneous hazards, branch
bullet clearing, movement/pause/world bounds and explicit adapter lifecycle.
Test objects have minimal transform metadata; presentation/drop functions are
stubbed. No whole-game collision or geometry parity is claimed.

The driver does not supply the real sprite/group factory. Such calls fail
explicitly until an adapter is supplied. Timer/tween/physics/scene/input phase
ordering, actual body geometry and full-run replay remain unfinished. S1 remains
open. The approved private preview and production are unchanged.

Verification: all 68 Canopy Crown tests passed, zero failures.


## S1 real sprite/group geometry — November 30, 2026

Recovered 397 verbatim modules for the released Arcade Sprite, Physics Group,
Frame and their dependencies. `prepare-simulation-objects.mjs` records pinned
source/module/output hashes in `simulation-objects.json`. A private lexical
`importScripts` binding selects Phaser's existing worker capability-detection
path; it throws if invoked and does not change process globals. This is a
headless environment, not a claim of browser rendering parity.

`simulation-objects.mjs` supplies explicit scene lists and a metadata-only texture
registry around those real classes, and plugs directly into the existing physics
factory boundary. Unknown textures/frames fail closed. The registry currently
supports untrimmed, equal-sized horizontal frames; it is not a general texture
loader or a completed catalog of the game's presentation-helper assets. Scene
lists do not yet drive the integrated update lifecycle.

Six tests verify byte provenance, default origins/scaled body sizes and offsets,
real group capacity/reuse/destruction, overlap at scaled edges, unknown textures,
and the actual r25 growth method at all five stages. Fixture dimensions are read
from the released texture painter and pinned player preload metadata. Tests
preserve the released velocity reset when a body is re-enabled and the flooring
of fractional body-center half-extents. They use real Sprite/Group/Frame/World/Body
objects; text output and rendering remain inert.

Verification: all 74 Canopy Crown tests passed, zero failures. S1 stays open:
complete asset metadata and scene construction, input/timer/tween/physics update
order, and full-run browser/replay comparison still remain. No hosted factory is
bound, scoring remains disabled, and no preview or production deployment changed.


## S1 integrated scene phases — November 30, 2026

`simulation-scene.mjs` combines the existing clock, motion, object and physics
boundaries in a 60 Hz headless driver. The object extractor now includes the real
UpdateList/ProcessQueue (402 dependency modules total) and the verbatim released
Systems.step function. `simulation-objects.json` pins the dispatcher and the
inspected plugin-registration modules in addition to the module/output hashes.

The release installs CoreScene UpdateList before DefaultScene Clock/TweenManager,
then ArcadePhysics. The driver preserves their relevant phase subscriptions:
PRE_UPDATE activates pending objects and timers; UPDATE runs child preUpdate,
clock callbacks, tweens and physics/collisions; the gameplay update follows;
POST_UPDATE commits physics positions/removals. This distinction matters: velocity
changes and shots created in gameplay update take effect in the next physics step,
whereas a timer-created body can collide in the current frame. The original
UpdateList, rather than the earlier immediate Set, now manages child updates.

Six new tests cover dispatcher/source provenance, deferred movement and position
commit, timer-created collisions and deferred child activation, destroyed children,
tween-before-collision ordering, the actual r25 update/fire methods for all five
weapons, per-system pause/resume and fail-closed handling after a callback error.
The integrated gameplay fixtures use real physics objects but stub HUD/audio and
challenge progression; they are not complete campaigns. All 80 Canopy Crown tests
pass with zero failures (`node --test tests/canopy-crown*.test.mjs`).

Remaining S1 work: complete game scene construction and texture/helper metadata,
then full-run comparisons including bonuses, bosses, capture and terminal states.
The driver starts at simulation time zero; its input hook runs before scene phases
and tween wall time uses floored tick milliseconds. These are explicit provisional
choices requiring S2/device and browser cadence verification. InputPlugin, camera,
loader and renderer behavior are not reproduced. This driver is not a trusted
server replay executor and is not bound to the hosted game. S1 stays open; paid
scoring stays disabled. The approved review preview and production are unchanged.


## S1 source-backed geometry bootstrap — November 30, 2026

`prepare-scene-geometry.mjs` runs the exact released preload, base texture painter,
combat animation texture setup and reviewed hero installer against explicit
metadata observers. It records 99 texture definitions and five hero layouts in
`r25-geometry.json`; the eight captured images supply measured dimensions. All
consumed captured assets/helpers are checked against the release manifest before
use. Build-time image inspection uses Python/Pillow already installed in the
workspace; the runtime has no Python dependency. Raster drawing is inert and no
browser/global renderer is substituted.

The generated `r25-scene-geometry.mjs` retains the original makeGroups, applyStage,
branchMount and weaponPoints method bodies, three initial field values and the
player creation/body-size expressions. `r25-geometry-scene.mjs` composes them with
the integrated driver, creating the original six groups (90-shot capacity) and
player at (240,460). It preserves the existing tournamentMount override in both
reviewed-WebGL and original-Canvas metadata profiles. Observed reviewed layouts
match those approved mounts at all stages; the recovered baseline's Canvas fallback
is intentionally not reinstated as tournament behavior.

Six new tests cover hashes/source lineage, exact setup/capacity, all five stages
and weapons with both volley parities, all 60 wing pose/bank combinations through
the actual animateEnemy helper, all 99 texture definitions, registry isolation and
player growth bodies. Verification: all 86 Canopy Crown tests passed, zero failures.
`scene-geometry.json` records input and generated-output hashes.

This remains a partial bootstrap. Texture Frames preserve logical geometry, not
HD pixel uploads, UVs or rendering. The generated catalog covers the observed
boot/combat/hero helper paths, not an assertion that every optional presentation
path has executed. No complete game create/startWave sequence, full campaign,
input replay or terminal lifecycle is connected yet. Next: integrate seeded wave
creation and gameplay callbacks, then compare complete runs to the browser game.
S1 remains open, paid scoring remains disabled, and neither the approved private
preview nor production changed.


## S1 seeded wave and callback integration — November 30, 2026

`prepare-wave-runtime.mjs` generates `r25-wave-methods.mjs` with ten verbatim
methods: waveData, isCanopyRush, startWave, updateWaves, spawn, spawnCanopyTyrant,
flyEntry, enemyFire, launchHostile and updateHostileBullets. It also recovers the
original aim-angle function, world-bound cleanup callback and per-instance wave
state initializers. `wave-runtime.json` records source and output hashes. The scene
driver now exposes its already-recovered Vector2 and CubicBezier classes for these
methods; the original geometry, clock, tween and physics implementations are reused.

`r25-wave-probe.mjs` is an explicit diagnostic integration, requiring a uint32 seed,
valid wave index, presentation services, flight-facing helper and completion
callback. It runs spawn schedules and hostile bullet updates, including timer-driven
entry fire. It does not invent a round/bonus/terminal implementation. Tests supply
inert text/audio services and the captured flight-facing helper. Both art profiles
retain the tournament firing-origin override from the preceding step.

Six new tests verify exact-source provenance and required dependencies, all ten
spawn schedules at their first eligible 60 Hz tick, completion of entry tweens,
guardian and boss setup/body geometry, identical seeded traces (including mutation
deadlines and projectiles), changed traces for a different seed, destroyed-enemy
callback cancellation, projectile body sizes/cap/world-bound cleanup, and the
spawn/enemy/pickup conditions for an explicit wave-clear callback. Repeated-seed
traces cover 900 ticks of wave six. All 92 Canopy Crown tests pass with zero failures.

These are isolated wave runs, not a completed campaign or browser replay comparison.
The probe does not yet execute formation hovering/dives/fire, mutation activation,
player collision/scoring, root capture, bonuses or terminal results. Next integrate
those gameplay updates and callbacks with this source-backed scene. S1 remains
open; authoritative replay and device-input parity are still outstanding. No
preview/production deployment occurred and paid scoring remains disabled.


## S1 formation and combat integration — November 30, 2026

`prepare-combat-runtime.mjs` extracts fourteen verbatim methods into
`r25-combat-methods.mjs`: the original update, updateEnemies, formation dive
selection/warning/execution/return, formationFire, fire, bindCollisions, hitEnemy,
damagePlayer, addBossDamage, clearTouchState and updateFireHud. It preserves the
controller helper, class field initializers and released Clamp function, and pins
source/output/method hashes in `combat-runtime.json`.

`attachR25Combat` attaches them to a fresh diagnostic wave probe, retaining its
original wave state and approved tournament firing mounts. It requires explicit
presentation/input services and effects. Gameplay callbacks for unintegrated
systems throw by default; missing callbacks poison the driver rather than allow
continuation after a partially executed tick. Duplicate or late attachment is
rejected. This is an internal diagnostic adapter, not a public score verifier.

Seven tests exercise exact source provenance, repeated 1,500-tick (25-second)
wave-one traces with actual firing/physics hits/scoring, different seeds, formation
dive shots and returns, mutation activation and animated textures, piercing-shot
single-hit accounting plus row-clear bonuses, simultaneous hazards/invulnerability
and three separated seedling-life losses, and missing-callback failure. The isolated
return-path test disables the player's collision body so contact cannot destroy
its tracked diver; the seeded combat trace retains real player collisions.

Fixtures explicitly replace pickup/drop, rescue, shield-update and HUD services;
particle/audio output is inert. Drop callbacks do not consume RNG in these tests,
so repeatability here does not establish complete-game RNG or browser parity.
The original input-recorder/device scheduling, pickups, shield, capture, bonuses,
round transitions and final results remain unfinished. Next integrate those real
callbacks before full-run comparisons. All 99 Canopy Crown tests passed, zero
failures. S1 stays open; paid scoring remains disabled. No preview or production
deployment changed.


## S1 real pickup/drop and shield callbacks — November 30, 2026

Extended the source-preserving combat extraction from 14 to 31 methods: growth,
all four drop paths, pickup glow/decoration, pickup movement/expiry and collection,
weapon/core upgrades, turbo, BOOM, growth-stage changes, shield deployment, delayed
shield scoring and shield update/expiry. The original distance function and text
style helper accompany these methods. The diagnostic adapter no longer accepts
substitute callbacks for these systems; their original implementations attach
with combat. Pickup banners and visual objects remain explicit presentation
services. Capture, bonuses and terminal lifecycle still fail when unintegrated.

Moved the shared combat fixture to `tests/helpers/canopy-combat-fixture.mjs` and
removed its no-op drop, pickup and shield callbacks. Existing 25-second seeded
combat comparisons now include real drop probability/pity decisions, RNG draws,
pickup physics, collection and expiry. Presentation objects support explicit
lifecycle events for the original halo/tween destruction callbacks; they do not
render pixels.

Seven new tests cover physical growth collection and max-growth score conversion,
all weapon upgrades and duplicate-collection prevention, guaranteed drop geometry
and single-active-core behavior, repeatable RNG/velocity/pity traces, timed turbo,
expired pickup/halo/tween cleanup, BOOM clearing and diver-only damage, and shield
growth/charge consumption, delayed perfect scoring, invulnerability and expiry.
All 106 Canopy Crown tests pass with zero failures.

Observed baseline behavior retained: prune iterates the live bullet group while
removing entries. Sixteen adjacent in-range bullets yield eight immediate removals,
not sixteen. The test records that exact behavior (400 immediate points, then the
original delayed perfect-shield bonus); remaining overlapping bullets are processed
by normal collision handling during invulnerability. Changing this would be a game
rule/behavior change requiring a matching browser and replay revision, so it is not
silently corrected in source recovery.

S1 remains open. Next connect real capture/rescue and bonus/round transitions,
then terminal results and complete browser/run parity. Device input recording and
authoritative server replay remain incomplete. The approved preview and production
are unchanged, and paid scoring remains disabled.


## S1 capture/rescue and bonus transitions — December 4, 2026

Extended source-preserving extraction to 48 combat methods, adding seven capture
methods (snare setup/update, capture, raid scheduling/execution, corruption and
rescue) and ten round/bonus methods (round card, introduction, challenge, windfall
and completion). `r25-round-presentation.mjs` is a byte-identical copy of the captured
helper, verified against the release manifest. This retains first/repeat intro
behavior and the original round/completion delays. The combat adapter no longer
accepts substitute capture or bonus callbacks; its original roundSequence replaces
the wave probe's diagnostic transition callback.

The scene driver exposes isActive for delayed completion guards, returning false
after closure/failure. The object factory can create a real sprite without a
physics body for the rescued wing. Test presentation objects now support the
original card/text calls, and each fixture has its own presentation registry.
Rendering is still inert; these services are not a replacement for browser parity.

Nine new tests cover captured-source helper hashes; life/weapon loss and 900ms
reserve deployment; the rescue window, 2,500-point rescue award and dual firing;
750ms terminal callback after final-life capture; corruption cooldown and three-hit
conversion; all 40 challenge escape paths and perfect-target scoring; windfall
seed/hazard overlaps, life protection and full row completion; clean-run core/bonus
idempotence and repeat intros; and regular/challenge/windfall/final round routing.
Completion timers return to the next wave without duplicate awards. The perfect
challenge test invokes actual hitEnemy directly for spawned targets; it does not
claim a human-played perfect run. Controlled tests suppress unrelated spawn and
formation updates so each transition can be evaluated independently.

All 115 Canopy Crown tests passed, zero failures. The existing seeded combat tests
now also run with real capture and bonus methods attached. Terminal endRun remains
an explicit fixture callback, and pause/device input, complete scene services and
full browser/run comparisons remain incomplete. Next integrate terminal results
and run complete deterministic attempts before claiming replay parity. S1 stays
open. The private preview and production are unchanged; paid scoring is disabled.


## S1 diagnostic terminal results and complete attempts — December 6, 2026

`r25-terminal.mjs` binds a fresh matching review ticket to a newly attached combat
probe and uses the existing `endTournamentRun` implementation from game-runtime.
It retains the shared result schema (`trusted:false`, `reviewOnly:true`, three
starting lives and zero continues). Binding rejects reused/nonfresh scenes,
mismatched seeds/builds and resumed wave state. Ending checks game-over lives or
completed final-wave state, and rejects nonfinite/invalid counters. This is ticket
shape/state binding for diagnostics, not server authentication or authorization.

The first report stores a frozen score/result snapshot and terminal tick. Scene
transition calls now halt the driver using a private signal, unwinding the current
step and refusing further steps; later timer/collision callbacks cannot alter that
report. Cleanup remains explicit through close(). This immediate diagnostic halt
is not yet proven equivalent to Phaser's queued browser scene switch at the frame
boundary. Browser parity must establish the correct official transition semantics
before a replay executor can trust results.

Five new tests verify complete reproducible game-over attempts with no input and
held fire, immutable first results and cancelled later callbacks, fresh ticket and
counter/ending guards, final-life capture delay, and the ten-wave victory lifecycle.
With seed 123 and the current inert presentation fixture, no input ends at tick
1527 with score 0; held fire ends at tick 1443 with score 900, five kills, 39 shots
and six hits. These attempts start from wave one and use actual combat/drop logic.
There is no diagnostic input journal in these headless runs (`journal:null`).

The victory test deliberately forces invulnerability, kills and pickup collection
while advancing the actual wave/bonus timers and transitions. It covers all ten
waves, both bonus modes and the final card, but it is not a valid player replay or
proof of campaign gameplay parity. Terminal tests passed after the final counter
guard adjustment; the full suite passed 120 tests with zero failures.

Next: connect and verify browser-compatible input/pause and full scene services,
then compare captured browser attempts against the simulation. S1 and authoritative
replay remain incomplete. The approved review preview and production are unchanged;
paid scoring remains disabled. Target launch dates are not readiness commitments.


## S1/S2 diagnostic input and pause integration — December 6, 2026

Recovered five additional methods (53 total): bindInput, togglePause, autoPause,
toggleAutoFire and updateAutoHud. The factory can receive a private input environment
for navigator/gamepads, MouseEvent classification and localStorage. Their released
method bodies remain exact; process/browser globals are not replaced. Without an
injected environment, navigator and MouseEvent retain the prior global lookup.

`r25-input-probe.mjs` supplies scene-local key emitters, pointer state and controller
snapshots. The wave probe forwards batches into the existing pre-PRE_UPDATE input
hook. Supported diagnostic events are key up/down, mouse/touch pointer actions and
controller snapshots/disconnection. Batches validate before mutation, reject debug
keys/unexpected fields/nonfinite values and copy controller data. Bounds (64 events,
three pointer IDs, four axes/16 buttons, coordinate limits) are provisional test
constraints, not approved tournament input rules. This is not Phaser InputPlugin,
a browser event recorder or an authoritative replay transport.

Seven new tests cover original keyboard motion/cadence and repeated-down behavior,
mouse-versus-touch handling and drag ownership/clamping, paused timer elapsed,
tweens and bodies while clock.now advances, resume behavior, controller deadzone,
shield chord and start edges, auto-pause/guide-button resume, input rejection before
mutation, and repeatable event-driven complete attempts with pause/resume. The tests
also verify navigator/MouseEvent globals stay unchanged. All 127 Canopy Crown tests
passed, zero failures.

Remaining: collect independent browser traces and compare actual keyboard, pointer,
controller startup/disconnection, HUD/touchbar event routing, focus and subframe
ordering. Browser-to-simulation time mapping, pause deadlines and first-terminal
suspension must be proven rather than inferred from these probes. Full scene
presentation services and authoritative replay remain unfinished. S1/S2 stay open.
The private preview and production are unchanged, and paid scoring stays disabled.


## Independent browser comparison — December 6, 2026

Added `capture-browser-probe.mjs` and `compare-browser-probe.mjs`. Capture verifies
all local playable payload hashes against playable-candidate.json, serves only
that payload plus a diagnostic page at `/crown/game.html` on an ephemeral loopback
port, and launches installed headless Chromium. It blocks nonlocal requests and
records native poststep scene state, Phaser delta, tween wall clocks and the existing
input journal. It does not rewrite the game engine or publish a preview. Comparison
uses the source-backed simulation and nearest-60Hz timestamp matching; held-fire
onset is provisionally mapped from the journal's previous-scene-clock observation.

The checked evidence is [browser-parity-20261206.json](browser-parity-20261206.json).
Both captures used Chromium 156.0.8078.79, WebGL, a 480×720 viewport and seed 123,
with zero page errors and missing assets. Results:

- Idle: result fields match (score zero), but browser ending is 25,472ms versus
  simulation 25,450ms. Matched enemy positions differ by up to 26.86 pixels under
  nearest-tick alignment. An earlier exploratory idle capture also diverged, with
  a different native frame schedule; only the reproducible-script capture is in
  the checked evidence.
- Held Z: browser score 700 / four kills / 37 shots / five hits versus simulation
  score 400 / two kills / 38 shots / three hits. Ending is 26,254.1ms versus 25,400ms.
  These results invalidate the current provisional mapping as a score verifier.

Native frames have variable deltas, scene time starts above zero after browser
startup, and tweens use a separate wall clock. These observed differences are
plausible contributors, not a proven complete root cause. Held-fire mapping itself
also has subframe uncertainty. The evidence must not be described as exact-input
replay parity, nor as proof that only one clock fix is needed. Next isolate scene,
delta and tween time using the recorded frame schedule and establish input ordering
before changing browser or simulation behavior. Keep S1, S2 and S4 open.

Reproduce after `node scripts/canopy-crown/prepare-playable.mjs`: run
`node scripts/canopy-crown/capture-browser-probe.mjs idle` (or `fire`), then
`node scripts/canopy-crown/compare-browser-probe.mjs idle` (or `fire`). Set
`PLAYWRIGHT_MODULE` to an installed Playwright module if it is not locally resolvable,
and optionally `CHROMIUM_PATH`; this environment used its existing cached Playwright
and `/usr/bin/chromium`, without changing project dependencies. Raw traces stay in
ignored `release/canopy-browser-probe/`; checked evidence includes their hashes.

Both scripted browser scenarios completed. All 127 existing Canopy Crown tests
still pass; those passes do not override the independent browser mismatch. No
production or approved-preview changes occurred. Paid scoring remains disabled.


## Recorded-clock isolation — December 6, 2026

Added a diagnostic `stepRecordedFrame({now,delta,wallTime}, input)` to the scene
driver. It preserves the existing fixed-step entry point, uses the original scene
phase dispatcher, refuses mixed timing modes and validates monotonic scene/tween
clocks before advancing. It does not treat scene timestamp differences as delta:
the captured browser's smoothed delta is a separate input. This API is not exposed
as an official scoring endpoint; client-supplied clocks are untrusted.

`compare-recorded-clocks.mjs` replays each saved browser trace twice: with recorded
scene time/delta only (tween time approximated from scene time), and with the
independently recorded tween wall clock. The held-fire keydown is placed between
the exact captured postupdate/preupdate pair rather than rounded to a 60Hz tick.
Both captures have a single tween start origin; changing origins deliberately fail
this diagnostic until richer capture support is established.

Results in [recorded-clock-analysis-20261206.json](recorded-clock-analysis-20261206.json):
with all three clocks, idle and held-fire results and ending times match exactly,
with zero captured score/life/spawn/object-count mismatches before termination.
Enemy position error is at most about 2.1e-13 pixels; player/projectile positions
also match within floating-point tolerance. Held fire reproduces 700 points,
four kills, 37 shots and five hits. Using scene time/delta without the recorded
tween clock still yields 500 points, three kills and an earlier ending. Thus the
separate tween clock materially explains the mismatch in these samples; this is
not a claim that all possible gameplay discrepancies have been resolved.

Saved the original two browser captures as compressed fixtures under
`tests/fixtures/canopy-browser/`. Their decompressed hashes match the earlier
checked browser evidence. Four new regressions verify captured state and terminal
results, the scene-only control, and invalid/mixed clock rejection. All 131 Canopy
Crown tests pass. Reproduction can use the existing local raw captures or fall back
to these checked fixtures; no new browser run was required for the isolation.

Remaining: independent pause, keyboard/touch/controller, frame-rate and broader
campaign captures; tween lag/origin handling; and a tamper-resistant authoritative
timing design. A submitted trace must not gain control over gameplay speed by
choosing its own timestamps. S1/S2/S4 stay open, the original fixed-60Hz mapping is
not accepted, and paid scoring remains disabled. No preview or production changes.

### December 6 — native browser pause/resume comparison

Added an independent Chromium capture with actual Z/Escape keyboard events,
90 or more paused frames, resume and fresh firing. Saved the immutable compressed
trace and its hashes in `pause-clock-analysis-20261206.json`. Diagnostic replay
uses the original tween epoch throughout resume so the recovered manager applies
its own lag smoothing. All checked preterminal states and the 900-point terminal
result match; maximum enemy position error is about 1.14e-13 pixels. Scene-only
timing has an approximately 11-pixel maximum position error and ends one frame
early despite producing the same score. No browser page or asset errors occurred.

The regression suite now has 133 passing tests. This is one desktop first-wave
pause scenario, not full-game/device parity or authoritative replay acceptance.
`TIMING-MODEL.md` records the proposed shared scheduler, input/pause boundaries,
server limits and acceptance gates. Next work is the isolated scheduler prototype.
The approved review payload and production remain unchanged.

### December 6 — shared fixed scheduler prototype

Added `fixed-scheduler.mjs` with tick-derived clocks shared by rendering and replay
hosts. Integer microsecond accumulation preserves partial ticks; host pause freezes
simulation and avoids wall-time catch-up. Bounded stalls retain all steps, while
excessive backlog, resource limits or callback failure stop execution.

Five new tests compare complete diagnostic held-fire losses at simulated
30/60/120/144 Hz and replay, including a five-second host pause, plus clock,
budget and error handling. All 138 Canopy Crown tests pass. These are synthetic
render schedules in Node, not browser/device acceptance. Next is isolated
real-browser integration, including input/pause UI boundaries and ensuring only
the shared scheduler advances gameplay. See `TIMING-MODEL.md` for prototype
limits and remaining gates. Approved preview and production payloads are unchanged.

### December 6 — isolated real-browser scheduler binding

Added `browser-fixed-probe.mjs` and a separate capture builder under
`release/canopy-crown-fixed-probe`. The builder verifies the approved review
payload in the copied directory, then applies an asserted scene-init patch only to the
isolated copy. Scene Systems.step is routed through the shared scheduler. Native
tween objects retain their original update subscription and use the recovered
getDelta implementation with a private tick clock. Shutdown restores both hooks.

An initial Chromium startup stall exceeded the 250 ms prototype backlog limit
before tick one. The probe now freezes gameplay for 30 rendering frames before
starting its clock; active attempts retain the limit. After that change a native
Chromium WebGL held-fire attempt completed without page/asset errors. Independently
derived replay matched 1,442 preterminal ticks and the terminal result at tick
1,443 (24,050 ms): score 900, five kills, 39 shots and six hits. Maximum position
error was 1.73e-13 pixels. The capture, hashes and limitations are preserved in
`fixed-browser-analysis-20261206.json` and a compressed regression fixture.

All 140 tests pass. Input is prescribed at tick three, not recorded from a player;
this does not establish live input, browser pause UI, mobile/controller, full-wave
or victory parity. Fixed-clock behavior also still needs approval against native
r25 gameplay. Next is input/pause integration in this isolated candidate.
Approved preview, production and paid score acceptance remain unchanged.

### December 6 — live keyboard and original pause UI

Added an isolated keyboard bridge that intercepts recognized DOM keys before
Phaser, suppresses repeats, queues gameplay transitions and records their actual
simulation tick when applied. Escape and the original pause handler freeze/resume
the scheduler and record transitions at the next tick boundary. Shutdown restores
listeners and the pause handler; a queue overflow fails before applying a batch.

The first actual Resume click exposed an integration defect: pause controls remained
in Phaser's pending interactive-object queue while gameplay PRE_UPDATE was frozen.
The bridge now calls the input plugin's preUpdate after constructing pause UI,
without stepping physics, timers or tweens. A subsequent native Chromium test
pressed Z, paused using Escape, asserted no tick advancement during 1.2 seconds,
released Z, clicked the original Resume button and pressed Z again. No page or
asset errors occurred. Replay from the applied input records matched all 1,442
checked preterminal ticks and the tick-1,443 terminal result (900 points).

The immutable capture and hashes are in `keyboard-browser-analysis-20261206.json`
and `fixed-keyboard.json.gz`. All 144 tests pass. This verifies one desktop input
sequence, not all keyboard combinations, focus recovery, pointer gameplay, mobile,
controller or full campaign behavior. Those cases and an accepted replay protocol
remain open. The approved preview and production remain unchanged.

### December 6 — movement and focus-loss recovery

The isolated keyboard bridge now pauses on window blur or hidden-document events,
discards unapplied presses, and queues releases for keys already applied to
gameplay. Becoming visible does not automatically resume. Repeat focus-loss events
are idempotent, and shutdown removes the lifecycle listeners.

A Chromium capture combines Z firing, left/right movement, a Space shield attempt,
an injected window blur, a 1.2-second frozen-tick assertion and a clicked Resume.
After resuming it asserts that fireHeld, Z and right are released before a fresh Z
press. Replay matches all 1,442 checked preterminal ticks and the final result.
Stage, shield charge and shield expiry are now compared alongside prior state.
Capture evidence is in `focus-browser-analysis-20261206.json` and
`fixed-focus.json.gz`; page/asset errors are empty.

All 148 tests pass. The browser shield attempt is unavailable at seedling stage;
a separate controlled fixture verifies charged shielding with movement and fire.
Hidden-document behavior is unit-tested; the injected blur is not evidence for
an OS focus change or real background-tab recovery. Actual background/device
coverage, touch/controller integration and official replay acceptance remain open.
The approved preview and production remain unchanged.

### December 6 — native desktop background recovery

Added a headed Chromium background capture on an isolated Xorg/xfwm4 display.
Playwright's own debugging session forced focus emulation and masked visibility
changes; disabling it via another CDP session was insufficient. The dedicated
runner now changes that single automation call in memory with an exact anchor
check. Installed dependencies and the game implementation are unchanged.

The completed capture observed trusted blur, hidden, visible and focus events
across native window minimize/restore. Gameplay stayed at the same tick while
hidden for 1.5 seconds and remained paused for 300 ms after returning. Clicking
Resume released held firing/movement inputs. Derived replay matches 2,140 checked
preterminal ticks and the terminal result at tick 2,141: 300 points, three kills,
81 shots and four hits. Maximum position error is 1.73e-13 pixels; page/asset error
lists are empty. This headed environment used Canvas (renderer 1), not WebGL.

All 149 tests pass. The immutable trace and evidence are in
`background-browser-analysis-20261206.json` and `fixed-background.json.gz`.
`BROWSER-BACKGROUND-CHECK.md` documents the repeatable setup. This establishes
short desktop background recovery, not mobile OS suspension, long-duration
throttling, WebGL context restoration or full-game parity. Touch/controller
integration remains next. Approved preview, production and score acceptance are
unchanged.

### December 6 — canvas touch scheduling and cancellation

Added an isolated canvas pointer bridge that snapshots gameplay pointer events and
applies them at simulation boundaries. Interactive HUD/pause targets are excluded
from gameplay drags. Releases outside the canvas and cancellation normalize to up
events; pausing drops unapplied movement and queues releases. Invalid positions or
queue overflow fail before partially applying a batch, and shutdown restores the
input emitter. The keyboard bridge exposes a pause callback for pointer cleanup.

A Chromium CDP touch capture drags left and right, then cancels the touch and
asserts that dragging stops. It uses the actual touch-device Auto Fire default and
a previously seen mobile guide. Derived replay starts with that same explicit
configuration and matches 1,702 preterminal ticks and the tick-1,703 terminal result
(2,260 points, five kills, 41 shots, six hits). Maximum position error is 1.73e-13
pixels; no page or asset errors occurred. The capture used Canvas renderer 1.
Evidence and immutable trace are `touch-browser-analysis-20261206.json` and
`fixed-touch.json.gz`. All 154 tests pass.

This covers one emulated touch and automatic firing, not the DOM touchbar's Fire,
Shield or Auto Fire actions, first-time guide, multi-touch, physical mobile hardware
or controller input. Those remain open, as do official replay configuration and
score acceptance. Approved review and production payloads are unchanged.

### December 6 — scheduled mobile action buttons

Added a shared diagnostic action queue for DOM Fire press/release, Auto Fire toggle
and Shield. Exact-anchor patches in the isolated browser copy route the original
mobile touchbar handlers through that queue. The test mounts the existing touchbar
inside its expected shell/viewport DOM. Pause cancels pending actions and releases
firing; invalid/overflowing batches fail before executing partial actions.

Actual touch taps exposed a focus bug in the keyboard bridge: its capture-phase
window blur listener also saw a button losing focus to another button and paused
the game. The handler now ignores descendant blur events, while true window blur
and document hiding retain their pause behavior. Regression coverage includes both.

The successful Chromium Canvas capture taps Auto Fire off, holds/cancels Fire,
taps Shield, then turns Auto Fire on. Replay matches 1,534 preterminal ticks and
the tick-1,535 result: 550 points, three kills, 37 shots and four hits. Stage, charge
and shield expiry agree; no page/asset errors occurred. The shield test explicitly
starts at stage 2 with charge 100, so this is not evidence of earning a charged
shield in a complete run. The guide is marked previously seen.

All 160 tests pass. Evidence and immutable capture are in
`touchbar-browser-analysis-20261206.json` and `fixed-touchbar.json.gz`. Controller
integration is next; physical-device testing, first-time guide, multi-touch and
mixed input ordering remain open. Approved review, production and official score
acceptance remain unchanged.

### December 6 — controller sampling and lifecycle

Added a controller bridge that samples before render scheduling and publishes
changed snapshots at simulation ticks. It preserves the recovered gameplay
controller mapping. Start-button pause edges run outside gameplay updates and
are removed from the gameplay snapshot so they cannot toggle pause twice. Polling
continues while paused, enabling controller resume. Held gameplay controls must
return to neutral after a pause; disconnect publishes neutral input and reconnect
starts a fresh sample. Shutdown clears the bridge.

An isolated Chromium Canvas capture injects Gamepad-shaped snapshots for movement,
firing, a shield chord, Start pause/resume and disconnect/reconnect. It verifies
a frozen tick during a 500 ms pause and cleared controller firing after disconnect.
Replay matches 1,443 preterminal ticks and the tick-1,444 result (700 points, four
kills, 36 shots, five hits). Page/asset errors are empty; maximum position error
is 1.73e-13 pixels. Evidence is `controller-browser-analysis-20261206.json` with
immutable fixture `fixed-controller.json.gz`.

All 165 tests pass. This is a simulated controller source, not physical hardware
or native Gamepad API exposure verification. The shield chord is unavailable at
the initial stage. Next is mixed-device ordering; hardware mappings, charged
controller shields, first-time guide and full campaign remain open. Approved
review, production and official score acceptance remain unchanged.

### December 6 — mixed-control application order

Diagnostic replay previously applied touchbar actions before keyboard/pointer
events regardless of their journal order. Added `ordered-input-probe.mjs` and
routed comparison input through one sequential application path before PRE_UPDATE.
Pause transitions, touchbar actions and keyboard/pointer/controller changes retain
their recorded relative order. Regression tests show that reversing Z-down and
Auto Fire toggle changes fireHeld, as does reversing key-up and touchbar Fire.

The combined browser candidate activates all four input bridges. Its per-tick
flush policy is keyboard, canvas pointer, DOM actions, then controller snapshot;
replay consumes the resulting actual journal order. A capture deliberately queues
keyboard and DOM events within one task, adds CDP touch dragging/cancellation and
simulated controller state, then pauses/resumes. It matches 1,588 preterminal ticks
and the tick-1,589 terminal result (530 points, four kills, 39 shots, five hits).
Maximum position error is 1.73e-13 pixels; no page/asset errors occurred.

All 170 tests pass, including previous saved browser captures through the ordered
path. Evidence is `mixed-browser-analysis-20261206.json` and `fixed-mixed.json.gz`.
The scenario uses Canvas, a previously seen guide and controlled stage/charge.
Application-order parity does not establish wall-time arrival ordering, hardware
behavior or an accepted public input protocol. First-time guide/startup is next,
followed by broader campaign/device acceptance. Approved preview, production and
official score acceptance remain unchanged.

### December 6 — first-time mobile guide startup

The browser scheduler now inherits an already-paused scene when installed after
create(). It registers pending guide input without advancing gameplay. The input
bridge records that initial pause so replay can apply the guide's resume at the
same tick-zero boundary. Previously the scene was paused while the scheduler
continued advancing diagnostic ticks.

A fresh touch context with no guide-completion storage now waits on the original
guide for 1.5 seconds. Tick, scene time, shots and spawned enemies remain unchanged
at zero. A browser touch taps Start Mission, storage becomes `1`, and gameplay
starts with the original touch Auto Fire default. Replay matches 1,635 preterminal
ticks and the tick-1,636 result (1,000 points, five kills, 41 shots, six hits).
The Chromium capture used Canvas and reported no page/asset errors.

All 173 tests pass. Evidence and immutable trace are
`guide-browser-analysis-20261206.json` and `fixed-guide.json.gz`. This covers one
fresh-guide startup and first-wave loss, not complete campaign/browser parity,
physical hardware, storage failure or all help/pause paths. Broader wave/full-run
comparisons are next. Approved preview, production and score acceptance remain
unchanged.

### December 6 — controlled later-wave browser comparisons

The isolated capture builder now supports explicit wave-2 and wave-10 diagnostic
starts before the first simulation tick. Both sides begin fresh at wave zero, bind
the diagnostic attempt, then select the same later wave; this does not enable wave
selection in the approved review or regular tournament flow. Firing is prescribed
at tick three with seed 123 and three lives.

Wave 2 matches 753 preterminal ticks and a tick-754 loss (700 points, five kills,
20 shots, six hits), with up to three hostile projectiles active. Wave 10 matches
499 preterminal ticks and a tick-500 loss (zero points/kills, 14 shots, six hits),
including the boss, enemy health and up to nine hostile projectiles. Both native
Chromium captures used Canvas, reported no page/asset errors and agree in terminal
time and result. Maximum position errors are below 1.2e-13 pixels.

All 175 tests pass. Evidence is `later-wave-browser-analysis-20261206.json`;
immutable fixtures are `fixed-wave-2.json.gz` and `fixed-wave-10.json.gz`. These
are separate controlled starts and losses, not consecutive campaign progress.
Wave-clear cards, bonus transitions, boss defeat and victory remain next browser
acceptance work. Approved preview, production and official score acceptance are
unchanged.

### December 6 — wave-clear, bonus and final-report transitions

Added controlled cleared-wave captures using the original roundSequence method,
without disabling subsequent combat. The explicit setup selects waves 1, 2, 4 or
10, marks scheduled spawns complete with no remaining enemies, and opens the clear
card. This isolates transition behavior; it does not simulate earning those clears.

All four paths match derived replay through their terminal result:

- Ordinary clear enters wave 2 at tick 144, then reaches game-over at tick 765.
- Challenge intro starts at tick 108; active play starts at 354. All 40 targets
  escape with lives preserved, wave 3 starts at 1,829, and loss occurs at 2,454.
- Windfall intro starts at tick 108; active play starts at 354. All 16 rows finish
  with lives preserved; wave 5 starts at 1,579 and loss occurs at 1,903. Score 800
  and moving bonus-object positions/counters agree throughout.
- The prepared final clear produces campaign-complete at tick 217, matching the
  original delayed report. This is not evidence of defeating the boss.

Phase, wave, clear counters, primitive bonus state, moving bonus objects and
existing combat state are compared each preterminal tick. Intro elapsed/phase
state is also compared where captured. All runs use Chromium Canvas, have no
page/asset errors and match terminal time/results; position errors stay below
1.3e-13 pixels. All 179 tests pass. Evidence and immutable captures are documented
in `transition-browser-analysis-20261206.json`.

Next is consecutive play with earned clears and complete-run parity, plus the
remaining device/protocol gates. Approved review, production and official scoring
remain unchanged.

### Earned consecutive browser run — December 6, 2026

Added an `earned-run` capture from a fresh seed-123 three-life start. The test
alternates movement every 90 ticks and releases/represses fire every 30 ticks
through original keyboard callbacks. No gameplay state is prepared or overridden.
The run earns two combat clears, completes the Challenge round, then loses in
wave three at tick 5,043 (84.05 simulated seconds), scoring 11,945 with 36 kills.
Browser and replay agree on all 5,042 preterminal state samples and the terminal
report; maximum position difference is below 1e-9. Chromium Canvas reports no
page errors or missing assets. The saved capture and regression test preserve
both the input schedule and cross-wave evidence.

Reproduce with `capture-fixed-browser-probe.mjs earned-run` (using the installed
Playwright module), then `compare-fixed-browser-probe.mjs earned-run`; use
`--fixture` for the committed capture. See
[earned-browser-analysis-20261206.json](earned-browser-analysis-20261206.json).
All 180 Canopy tests pass. Next: extend earned progression through later waves,
Windfall and the boss, then complete campaign and gameplay acceptance. This is a
prescribed diagnostic run, not official score verification. Approved preview,
production and payment/scoring availability remain unchanged.

### Full earned campaign diagnostic — December 6, 2026

The new test pilot generates an input-only winning path from a fresh seed-123,
three-life start. Mouse firing and rapid touch-drag callbacks earn all ten clears,
play both bonus-round types, defeat the boss and reach the campaign-complete
report. No game-state overrides, prepared clears, forced hits or continues are
used. Full-width moves within one tick are intentionally synthetic; this does not
represent human playability or physical-device acceptance.

`generate-campaign-inputs.mjs` regenerates the saved sequence. The browser capture
consumes it through original input callbacks, while replay independently consumes
the applied-event record. `capture-fixed-browser-probe.mjs campaign` and
`compare-fixed-browser-probe.mjs campaign` reproduce the comparison; `--fixture`
uses the committed capture. The comparison indexes inputs by tick to avoid scanning
the entire sequence for each simulation tick. See
[campaign-browser-analysis-20261206.json](campaign-browser-analysis-20261206.json)
for counts, hashes, transitions and limitations.

Native-clock r25 feel acceptance, additional seeds and gameplay paths, remaining
device checks, the canonical input protocol and bounded server execution remain
open. Approved review and production are unchanged; this evidence does not enable
payments or official scores.

The Chromium Canvas run matched 18,417 preterminal ticks and the victory report
at tick 18,418 (306.97 simulated seconds): 110,696 points, 234 kills, no continues.
Maximum position difference was 6.73e-12; no page errors or missing assets occurred.
All 181 Canopy tests pass. Next is measuring full-run replay cost and drafting
input/resource limits, with timing/game-feel acceptance still required.

### Replay cost baseline — December 6, 2026

Added a cold-process input-only benchmark, separate from the browser trace
comparison. Three independent workers reproduced the full campaign result in
1.08–1.32 seconds elapsed, using 112.7–113.4 MiB peak RSS on this local host.
The 61,394-event fixture is 6.30 MiB decoded and 185.9 KiB gzipped. Each sample
checks the input hash, terminal tick and complete result against captured evidence.
See [replay-cost-analysis-20261206.json](replay-cost-analysis-20261206.json) and
[REPLAY-RESOURCE-LIMITS.md](REPLAY-RESOURCE-LIMITS.md) for proposed ceilings and
measurement limitations. All 182 Canopy tests pass. Next is the bounded input
validator and adversarial cases, followed by OS-isolated execution and host load
testing. These measurements do not verify Netlify credits or launch capacity.
Approved preview and production remain unchanged; official scores remain disabled.

### Bounded candidate input envelope — December 6, 2026

Added a Node-only transport validator for the ordered diagnostic event format.
It bounds compressed/decoded bytes, JSON depth, total events, events per tick and
run ticks; rejects duplicate keys, invalid UTF-8, unknown fields, malformed device
records and mismatched trusted ticket identity; and freezes the ordered result.
The full campaign fixture passes identity and gzip validation without changes.
Five regression tests cover malformed inputs and inclusive budget boundaries.
All 187 Canopy tests pass. See [REPLAY-RESOURCE-LIMITS.md](REPLAY-RESOURCE-LIMITS.md)
for the candidate schema and the checks still required. Next is stateful input
semantics, followed by isolated execution. The live replay boundary and preview
remain unchanged; a valid envelope never makes a score trusted.

### Candidate stateful input checks — December 6, 2026

Added a sequence validator after the bounded envelope checks. It preserves input
order while tracking keys, pointer ownership, touchbar presses and pause state.
Duplicate presses, orphan movement, changed pointer ownership, unnormalized pause
controls and tick advancement during pause fail closed. Cleanup releases remain
valid, and held controls may remain when a game ends. All ten saved input-bearing
browser captures pass unchanged, including the full campaign and mixed controls.
Four new regression tests bring the suite to 191 passing tests.

See [REPLAY-RESOURCE-LIMITS.md](REPLAY-RESOURCE-LIMITS.md) for semantics and limits.
Next is an isolated worker that derives and enforces the first terminal state;
physical-device acceptance and final protocol approval remain open. Preview,
production and official scoring availability are unchanged.

### Restricted replay child and terminal enforcement — December 6, 2026

Added a separate Node replay process behind the bounded envelope/sequence validator,
with content-manifest ticket matching, restricted reads, no filesystem writes,
stripped environment, heap/output budgets, deadline and cancellation. The worker
revalidates inputs, derives gameplay results and rejects recordings that end before
or after the first terminal tick. Three regressions reproduce the captured loss and
full campaign victory and exercise malformed/binding/cancellation cases. All 194
Canopy tests pass.

Full OS sandbox setup could not run here: bwrap UID-map setup is read-only. Network,
CPU and total RSS isolation, immutable packages and queueing remain required before
production use; Node permissions and a heap cap do not provide those guarantees.
See [REPLAY-RESOURCE-LIMITS.md](REPLAY-RESOURCE-LIMITS.md). Next is immutable worker
packaging and a suitable staging sandbox. Preview and official scoring are unchanged.

### Verified worker package snapshots — December 7, 2026

Workers now execute from private copied packages rather than the editable source
workspace. The builder hashes and copies the same in-memory file bytes, verifies
the copied manifest, seals modes and rejects ticket mismatches. The child receives
read access only to its snapshot; the parent removes it after the process closes.
Loss, full campaign and cancellation regressions still pass. Two added tests verify
copied hashes/modes/cleanup and actual denial of workspace reads, writes and child
process creation. All 196 Canopy tests pass.

Snapshots protect against ordinary workspace changes during launch, not hostile
same-UID changes or missing OS isolation. [WORKER-STAGING.md](WORKER-STAGING.md)
records the immutable image, network/resource sandbox and staging evidence still
required. No staging service was deployed; approved preview, production and official
score acceptance remain unchanged.

### Pinned staging image and host qualification — December 7, 2026

Docker is available on the current host. Added a fresh build-context generator,
digest-pinned Node base image, container restriction configuration and diagnostic
host qualification script. The local worker image built successfully; its package
label, unprivileged user, entrypoint and image ID are recorded. No image was
published and no staging service was deployed.

Actual container probes confirmed network denial, read-only root, UID 10001,
zero capabilities, no-new-privileges and a 10-second CPU-time limit. They exposed
an important blocker: rootless Docker runs without cgroups and silently does not
enforce the requested 512 MiB memory, swap, CPU-quota or process limits. Host
qualification rejects those effective values. Three new regressions cover the
observed rejection, missing enforcement evidence and exact image-context content.
All 199 Canopy tests pass. See [WORKER-STAGING.md](WORKER-STAGING.md) and the linked
host/image reports. Next is qualification and full replay/exhaustion evidence on
a cgroup-enabled staging host. Preview and official scoring remain unchanged.

### Existing Netlify winner-verification feasibility — December 7, 2026

Following the user's decision to keep this a website tournament without new
hosting services, tested the saved winning run directly in a Netlify function on
the existing `tree-token` project. The unpublished, key-protected fixture endpoint
uses no Docker or child process and accepts no arbitrary player input. Both full
campaign checks returned 110,696 points at tick 18,418 in 3.86–4.24 seconds. Loss
matched, and forged score, premature completion and extra ending ticks were rejected.
Unauthorized invocation returned 401. The existing default 1024 MB allocation was
sufficient (about 220–224 MiB observed process high-water RSS).

The successful workflow preserved all 888 live static paths, 63 backend records,
five schedules, production configuration and the locked published ID. No new site,
plan upgrade, memory increase, hosting service, payment or live scoring was enabled.
The isolated test deploy is not a release candidate. See
[NETLIFY-WINNER-CHECK.md](NETLIFY-WINNER-CHECK.md) and its actual Netlify evidence.
All 203 Canopy tests pass. Next is connecting the actual recorder/stored attempts
and an organizer-only Verify action on the existing backend; paid launch remains
closed. Separate-host qualification is paused and is not a launch purchase requirement.


## December 7 — saved-attempt winner review

Added the organizer-only Verify score action and bounded stored-evidence verifier
in the local review setup. Persistent SQL + Chromium matched the saved 11,945-point
attempt across reload; approval stays disabled. Evidence fingerprints now tolerate
PostgreSQL JSON key ordering. All 207 tournament tests pass. See
[implementation and remaining integration](NETLIFY-WINNER-CHECK.md) and
[browser evidence](winner-review-browser-20261207.json). Production and the hosted
review demo were not updated; actual player recording and Netlify/database adapter
integration remain open. No new hosting services.


## December 7 — fresh browser recording transport

Added bounded browser gzip evidence recording and a local service rehearsal using
fresh server-issued attempts/random seeds. Automated browser movement/fire scored
10,120 and keyboard pause/resume scored 500; both submitted recordings matched
server recomputation and remained pending approval. No browser/asset errors; all
209 tournament tests pass. See [details and evidence](NETLIFY-WINNER-CHECK.md).
This is an isolated candidate rehearsal; normal player UI, persistent Netlify
integration and live enablement remain pending. No hosting or live-site changes.

## December 7 — normal page and persistent recording flow

The event Play button now supports server-ticketed recorded gameplay in a separate
local candidate overlay. The parent submits compressed evidence, retains failed
submissions for retry, and the organizer verifies the stored attempt. Persistent
PGlite/Chromium rehearsal passed through game-over, forced save failure/retry,
verification and reload, with approval disabled and no browser errors. The tested
run scored zero; earned-score browser evidence is documented separately above.
All 209 tests pass. See [browser report](recorded-game-browser-20261207.json).
The hosted preview, Netlify adapter and live database remain unchanged; combined
mobile/controller acceptance and unpublished Netlify integration remain next.


## December 7 — combined mobile and controller checks

Browser-emulated mobile and controller attempts passed the normal event-page flow,
including forced save retry, persisted score verification and reload. Fixed the
touch-device Auto Fire initial state by recording it at tick one; controller
startup now goes through the recorded sample path. Both fresh test runs ended at
zero points, with no browser errors and approval disabled. A saved earned mobile
run also verifies in regression coverage. All 210 tests pass. See
[mobile evidence](recorded-game-mobile-20261207.json),
[controller evidence](recorded-game-controller-20261207.json), and
[remaining hosted test requirements](NETLIFY-WINNER-CHECK.md). Physical-device
acceptance remains open. No new hosting, live deployment or database migration.


## December 7 — existing Netlify and preview database test passed

An unpublished function on the existing Netlify project submitted compressed run
evidence to the existing Supabase preview database, recomputed 11,945 points,
persisted the result, and rejected unauthorized verification/evidence replacement.
Money actions remain closed; authentication is fixture-only. All 212 local tests
pass. Live inventory stayed unchanged (892 paths, 63 backend records, five schedules).
See [hosted evidence](netlify-storage-rehearsal-20261207.json) and
[details, initial failure and remaining work](NETLIFY-WINNER-CHECK.md).
No new hosting or environment configuration was added. An initial empty test table
and helpers remain in the main database because their removal was declined; no
player data was deleted. The successful rehearsal uses isolated preview storage.

## December 7 — shared wallet session and organizer access source

Added a wallet-auth review entry using the existing Arcade sign-in/provider.
The closed Netlify adapter shares tested server session/organizer checks; the
frontend binds tokens to the connected wallet, hides private controls on account
change, and preserves shared login storage. 215 tests passed, as did mocked-wallet
Chromium access checks and the Node 22 package build. See
[wallet UI evidence](wallet-review-browser-20261207.json) and
[integration limits/next hosted check](NETLIFY-WINNER-CHECK.md).
No real wallet was signed, no deployment/migration was made, and money/official
score capabilities remain disabled. A complete hosted wallet review remains next.
