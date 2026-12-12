# Winner verification using the existing website

Direction agreed December 7, 2026: keep the tournament on the existing Netlify
website and database. Do not add hosting services. Separate container/server
prototypes are retained as historical engineering work, not launch requirements
for this approach.

## Simple intended flow

1. The existing backend checks registration and authorizes a fresh attempt.
2. The game saves its control record with that server-issued attempt; its displayed
   score is provisional until reviewed.
3. An authenticated organizer requests verification for a prospective winner.
   A Netlify function loads the saved attempt and control record, recomputes the
   result, and reports whether the claimed score and first terminal state match.
4. The organizer approves the results; manual payouts and reward delivery remain
   separate actions. A function error must leave a run pending, not reject a player.

The verification request should contain an attempt ID, not an entire run or a
client-supplied seed/package identity. This avoids large request bodies and keeps
the trusted ticket in the existing backend. The full campaign's input JSON is
about 6.3 MiB, so it must not simply be posted uncompressed to a synchronous
function. Stored records need bounded compression and retrieval.

## Feasibility experiment

The isolated function `canopy-score-feasibility` runs the existing diagnostic
simulation directly within Netlify, without Docker, process spawning or a new
hosting service. It contains fixed saved campaign/loss inputs and accepts only a
small scenario selector protected by a random test key. No player data, database
writes, payouts or rewards are involved. The key is not included in reports or
artifacts. Unauthorized requests are rejected before gameplay work.

The test creates an unpublished deploy on the existing `tree-token` project.
Only the probe function is installed there, with no schedules. It is not a
full-site review or production release candidate. Complete live static/function/
schedule/configuration inventories are captured before and checked after the
experiment; the live release remains locked and unchanged.

The saved scenarios are: a full campaign victory (twice), a loss, a forged score,
a run cut short and a run claiming extra ticks. The experiment measures runtime,
CPU and process memory, not account credit balance or peak game-serving capacity.
The exact function package is built with the repository's existing pinned Netlify
bundler and Node 22 runtime; no site-wide runtime/memory/region setting is changed.

## Remaining integration

Passing fixed fixtures establishes platform feasibility, not launch readiness.
The actual tournament game still needs the agreed timing/input format connected
to server-authorized attempts and stored control records. Browser capture and
human gameplay acceptance must use that same build. Add an organizer-only Verify
control, idempotent saved verification results, input budgets, request limits and
real session/database tests. Never accept a score because its format looks valid,
and never turn a test-fixture result into an official player result.

No additional hosting purchase is required to perform this experiment. Future
changes should be evaluated against this existing-platform approach first.

## Observed Netlify result — December 7, 2026

**Feasibility passed on the existing project.** Unpublished deploy
`6b16d2d862cd9467ad9dc663` ran the function under Node 22.23.5, using the default
1024 MB allocation in us-east-2. No memory, region, plan or hosting service was
added. The function package was 934,570 bytes.

| Saved case | Outcome | Handler time |
| --- | --- | --- |
| Full campaign, 110,696 points | Matched, tick 18,418 | 4.24 seconds |
| Repeat campaign | Matched | 3.86 seconds |
| Loss, 11,945 points | Matched, tick 5,043 | 1.94 seconds |
| Same campaign claiming 999,999 | Rejected: score mismatch | 5.13 seconds |
| Truncated run | Rejected: no terminal result | 0.07 seconds |
| Extra declared ending tick | Rejected: first-terminal mismatch | 5.73 seconds |

Unauthorized requests returned 401. Process high-water RSS was approximately
220–224 MiB across the sequence; it is process memory, not per-request allocated
memory or a billed-memory metric. Handler timings exclude cold module loading,
HTTP transport and future database retrieval. The first authorized run followed
an authorization check, so this is not a measured cold-start latency claim.

Complete before/after live inventories match: 888 static paths, 63 function records,
five schedules, production runtime/environment/configuration and locked published
deploy `6b16ce9f44956f7af5898489`. The test deploy contains just the probe and no
scheduled jobs; it must not be promoted to production. Official scoring is disabled.

Evidence: [sanitized report](netlify-feasibility-analysis-20261207.json) and
[successful workflow](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47856322325).
The first two setup attempts stopped safely on a historical inventory-count guard
and a draft requesting unrelated function uploads; neither changed production.
The successful approach used a dedicated test function within the existing site.

Conclusion: a separate replay hosting service is unnecessary for this demonstrated
workload. Next connect the actual game recorder and stored attempt evidence to an
organizer-only Netlify verification action. Test database retrieval, error/retry
handling and the accepted game build before treating real player scores as verified.
This result does not establish worst-case workload capacity, bot resistance,
remaining account credits or peak tournament traffic costs.

## Saved-attempt organizer review — December 7

The local service now accepts bounded compressed evidence tied to a server-issued
attempt profile and offers an organizer-only `verify-score` action. The request
contains only `runId` and `expectedVersion`; the verifier reads the stored controls.
Results are matched, rejected, or pending/retry on infrastructure failure. A cached
completed check avoids repeating computation for the same evidence/profile/version.
Checks are persisted with organizer identity and time. Raw controls are omitted
from organizer API views. Approval, payouts and rewards remain separate and disabled
for this diagnostic path; it cannot set authoritative score validation.

The Chromium + persisted PGlite rehearsal matched the saved 11,945-point loss,
retained the result after reload, hid the action from players, and kept approval
disabled. It exposed and resolved PostgreSQL JSON key reordering in evidence
fingerprints. Evidence: [browser report](winner-review-browser-20261207.json).
The tournament suite passes 207 tests, including malformed evidence, forged scores,
permissions, stale requests, retry behavior and evidence key-order persistence.

Reproduce the browser rehearsal with `PLAYWRIGHT_MODULE=<installed playwright module>
node scripts/canopy-crown/check-winner-review-browser.mjs` (Chromium at
`/usr/bin/chromium`). For interactive local review, use `CROWN_WINNER_REVIEW=1`
and a fresh `CROWN_DATABASE` path with `scripts/canopy-crown/preview-server.mjs`.
The seeded attempt and wallet identities are fixtures, not player records.

No deployment or live database migration was performed for this integration.
The existing Netlify adapter still has official capabilities disabled. Next connect
actual game recording, then test the full storage-to-Netlify verification path
before qualifying real player results and organizer approval.

## Fresh browser recording rehearsal — December 7

`attempt-recorder.mjs` captures the applied ordered controls under the issued
run ID, seed and package identity, then creates bounded gzip/base64 evidence in
the browser. It refuses backward ticks, oversized records, extra events per tick,
invalid terminal ranges and reuse after completion/failure. It copies input rows
so later mutation cannot rewrite prior controls. The server remains responsible
for validating event shapes, input sequences and recomputing scores.

The optional `CROWN_RECORD_ATTEMPT=1` capture rehearsal obtains a fresh ticket and
random seed from the service, plays the browser game, compresses the recording,
submits it with the attempt capability, and requests organizer verification.
This uses fixture registration/authentication and in-memory service storage;
it is not a deployed player flow or a substitute for the earlier persistent-SQL
rehearsal. No real wallet session, payment, approval or award occurs.

Run with `CROWN_RECORD_ATTEMPT=1 PLAYWRIGHT_MODULE=<installed module> node
scripts/canopy-crown/capture-fixed-browser-probe.mjs earned-run` or `keyboard`.
The former uses automated ordinary movement/fire controls; the latter uses browser
keyboard events and pause/resume. Neither skips waves or changes combat state.
The source-approved playable payload must already exist under `release/`.

The full tournament suite passes 209 tests. Deployment remains disabled. Remaining:
wire these controls into the normal candidate game launch/submission UI, qualify
mobile/controller behavior there, and rehearse persistent retrieval through the
existing Netlify adapter before enabling any official scores.

Results: [movement/fire](recording-rehearsal-earned-run-20261207.json) matched
10,120 points at tick 5,186 (1,728 compressed bytes), and
[keyboard pause/resume](recording-rehearsal-keyboard-20261207.json) matched 500
points at tick 1,516 (276 bytes). Both used newly issued random seeds, completed
with no browser/asset errors, and left approval pending. These are fresh automated
browser runs, not reused saved evidence or human-play acceptance.

## Normal tournament interface integration — December 7

The local recorded-game mode now uses the event page's existing Play button,
same-origin embedded game, and organizer review panel. The game receives the
server's random seed and package identity; it captures keyboard, canvas pointer,
DOM touchbar and sampled controller events in the established flush order. The
terminal callback compresses controls and the parent submits them with the private
attempt capability. That capability is not passed to the game frame.

A readiness handshake handles an iframe that finishes loading before the parent
listener. Duplicate launch messages do not restart the same attempt. If saving
fails, the page retains the evidence in memory and offers Retry saving attempt;
it does not issue a new attempt. Reloading before a successful save still loses
that unsaved record, so the error explicitly asks the player to keep the page open.

Build with `node scripts/canopy-crown/prepare-recorded-game.mjs`, then start the
local preview with `CROWN_RECORDED_GAME=1` and a fresh `CROWN_DATABASE` path. This
uses a separate `release/canopy-crown-recorded` overlay and fixture identities with
PGlite persistent storage. The approved playable payload is preserved. Payments
and rewards are off, and computed results remain diagnostic pending approval.
The production Netlify adapter and live schema are unchanged.

Verification: [normal-interface browser report](recorded-game-browser-20261207.json).
A fresh zero-point game-over completed through the normal page, a forced 503 save
failure retried byte-equivalent submission fields, and the organizer recomputed
and persisted the result across reload. Approval stayed disabled; browser errors
were empty. This checks the terminal/storage/UI path; earlier fresh movement/fire
rehearsals cover earned scores. All 209 tournament tests pass. The test caught and
fixed a missed iframe-ready message and an obsolete pause listener after game-over;
the candidate now invokes the scene's existing shutdown cleanup on Phaser shutdown.

Next: qualify mobile/controller behavior in the combined interface and integrate
this flow with the existing Netlify/database adapter on an unpublished deployment.
No new hosting service, live migration, payment, payout or official score enablement.

## Combined input checks and next hosted test — December 7

The normal-interface browser harness now accepts `mobile` and `controller` modes.
Mobile uses a 390×844 touch viewport, canvas drag, Auto Fire toggle, DOM Fire hold
and touch cancellation. Controller mode injects browser gamepad samples for
movement/fire, pause/resume and disconnect; it does not claim physical-controller
qualification. Both inspect the submitted compressed input types and exercise
failed-save retry, persistent SQL, organizer verification and reload.

Mobile testing exposed an initial-state mismatch: r25 enables Auto Fire on touch
devices, while the verifier starts with it off. The recording now includes that
initial setting as an ordered Auto Fire action at the first tick, before queued
player inputs. A saved mobile run regression verifies the resulting score.
Controller initialization now starts neutral and receives its first state through
the recorded sampling path, rather than consuming an unrecorded startup sample.

For the unpublished Netlify/database rehearsal, the production adapter still needs
the candidate profile and winner verifier injected behind a draft-only gate, plus
a test origin/session path. Its current RPC names point at the tournament's single
state row. Fixture attempts must use isolated rehearsal tables/RPC names in the
existing database, not that live event row. Capture and preserve the full current
Netlify inventory; deploy only the isolated test function on a non-published draft.
Keep payments, awards and authoritative approval disabled. Verify authentication,
saved-evidence retrieval, retry, score rejection and unchanged live inventories.
This requires no new hosting provider. No live database migration or hosted
integration test was performed during these input checks.

Results: [mobile](recorded-game-mobile-20261207.json) and
[emulated controller](recorded-game-controller-20261207.json) both passed with no
browser errors and approval disabled. These fresh runs ended at zero points and
exercise control transport and terminal persistence; the earned mobile-score
regression covers score recomputation. All 210 tournament tests pass. The mobile
rehearsal uses an already-dismissed first-time guide; the separate guide evidence
does not replace physical-device acceptance of the combined page.

## Existing-service stored-attempt rehearsal — December 7

Initially added service-only `private.canopy_rehearsal_state` and two narrowly scoped RPCs
to existing main Supabase project `lehswszuekjqottolmsf` via migration
`canopy_isolated_storage_rehearsal`. Beforehand, inspection found no Canopy tables;
the new rehearsal table does not share the real tournament's state/RPC names.
Row security is enabled, public/anon/authenticated access is revoked, and the
server role alone can read/commit. Commits check the state version, restrict actions
to start/evidence/verify-score, and enforce the fixture organizer for verification.
Local SQL and adapter tests pass; the complete tournament suite has 212 passes.

The expiring `canopy-storage-rehearsal` function refuses production hostnames,
requires separate random organizer/player test credentials, and accepts only
setup/status/evidence/verify-score. It uses existing Netlify database environment
credentials server-side; secrets are excluded from reports and repository files.
Only a SHA256 of each test credential is bundled. The fixture capability is bound
to the stored attempt. The endpoint expires 24 hours after packaging. It has no
payment/payout/award actions and cannot approve official results.

The workflow creates a draft on the existing Netlify project, captures complete
current production inventory, uploads only its test function, and checks live
preservation in a finally block. The draft is not a full-site release candidate.
A successful test must submit compressed evidence, recompute the stored loss,
reload the persisted check, reject non-organizer verification and evidence
replacement, and confirm cached checks and closed money actions. Test sessions
are fixtures; actual wallet login and final player-facing deployment remain open.


Hosted result: **passed** on existing preview database `charuqbsxmrirpxciljn`, using
its existing `TREE_KNOWLEDGE_TRIAL_SUPABASE_URL/SECRET_KEY` function environment
variables. No environment variables, hosting plans or projects were added/changed.
The first draft used unavailable ARCADE_GROWTH variable names and returned 503
without writing a row. Discovery then confirmed the existing preview configuration.
The same isolated schema was applied to that preview project. Removal of the empty
main-database rehearsal table/helpers was declined in Supabase's confirmation UI;
no deletion occurred and those unused objects remain. Do not retry cleanup without
new authorization. They contain no player/payment data and have no public access.

The successful draft verified the stored 11,945-point loss at tick 5,043, persisted
its review across independent requests, cached a repeated check, rejected player
verification and evidence replacement, and refused money actions. A direct database
read independently confirmed version 3 and the matched score. Fixture authentication
was used; real wallet session integration and official score approval remain open.
The one test record remains in the preview database for evidence. Test credentials
expire 24 hours after packaging and were not retained in repository/report artifacts.

Evidence: [sanitized report](netlify-storage-rehearsal-20261207.json),
[successful workflow](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47897923582).
Live baseline `6b16f442941ca3f392cef5b7` stayed locked and unchanged: **892 static
paths, 63 backend records, five schedules**, with matching runtime/environment
configuration. The unpublished draft has only one test function and no schedules;
it is not a publishable website preview. Package size 526,371 bytes, Node 22,
1,024 MB default allocation. All 212 local tournament tests pass.

Security advisor review of the initial test schema reported RLS without policies;
that is intentional for service-only storage with public privileges revoked, not
an invitation to grant client access. Existing unrelated advisor findings were
outside this change. The preview schema's RLS and role privileges were independently
queried and confirmed after applying it.

## Shared Arcade session integration — December 7

The review source now has an explicit wallet-auth entry, built with
`node scripts/canopy-crown/prepare-wallet-review.mjs`. It reuses the existing
`arcade-growth-wallet.js` provider and `tree-arcade:daily-growth:session:v1`
login. It reads existing local/tab storage without deleting or changing it,
requires the connected account to match, and directs users to the existing
same-origin Arcade sign-in. No second wallet SDK, signing flow or payment flow
was introduced. The fixture selector/clock/payment controls are hidden in this
entry. The original fixture entry remains available for local rehearsals.

Server authentication is extracted into `session-access.mjs` and wired into the
closed Netlify candidate adapter. It hashes the bearer token, resolves the
existing Arcade session RPC, checks expiry/revocation/origin/wallet, and queries
the existing organizer RPC. Only literal boolean true grants organizer access.
The adapter can use the existing TREE_KNOWLEDGE_TRIAL database configuration when
ARCADE_GROWTH variables are absent; no environment settings were modified.

Account changes immediately clear private UI and discard stale responses.
Disconnects and expiry hide authenticated UI while retaining the shared stored
session. A run capability may still submit only its already-issued attempt after
session expiry; it cannot start runs or authorize organizer actions. Signed-out
views now handle missing account/reward data safely.

Validation: 215 tournament tests passed, targeted session/service checks passed,
and [Chromium UI rehearsal](wallet-review-browser-20261207.json) covered signed-out,
player, organizer, disconnect and restoration states without browser errors.
The browser provider and session RPC were mocked: this is not an actual wallet
signature or hosted-origin acceptance. The Node 22 function package builds
successfully (641,487 bytes), with payments/scoring/awards still disabled.

No deploy or database migration occurred in this step. Next assemble the complete
hosted review with same-origin Arcade login and verified organizer/session RPCs;
then perform an actual wallet sign-in and organizer review. The hosted review must
not substitute the isolated storage-rehearsal fixture credentials for real auth.
The previously declined deletion remains untouched.
