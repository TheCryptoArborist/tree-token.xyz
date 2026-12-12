# Organizer score test — December 10, 2026

Peter's screenshot confirms real-wallet organizer access and a connected, empty
site review ledger. Both acceptance items are checked in TASKS.md.

The isolated `/canopy-score-test/` candidate uses the existing on-page wallet menu,
recorded r25 game, shared Arcade session authorization and winner verifier. Only
an authenticated organizer can start, save or check a test run. The handler expires
24 hours after packaging and rechecks authorization immediately before writes.
The page supports Sign out and clears displayed test records on sign-out.

An additive migration created `private.canopy_crown_owner_rehearsals` and two
server-only RPCs in the existing main Supabase project. The official ledger and
other games were not changed. Test state is bound to owner and expiry, uses atomic
version checks, and rejects payment/reward/finalization state. Hosted checks found
zero rows, RLS enabled, browser reads/execute denied and no server DELETE grant.
Security advisors show only the expected informational RLS-without-policies notice
for this private server-only table. No environment variables or hosting added.

Validation: 21 automated tests passed, including SQL permissions and version
conflicts, shared session revocation, replay verification, rejected forged scores,
and disabled money/reward actions. The 38 archived backend source payloads,
public routes and five schedules passed source-parity verification.

The browser rehearsal used mocked wallet/session responses and the actual new
page, game, adapter and local SQL store. A fresh completed attempt matched at
zero points; the saved check survived reload. Existing nonzero saved-score tests
also passed. Desktop/mobile layout and explicit sign-out passed with no page
errors. This is not a physical-device play test or a real wallet signature test.
See `organizer-score-browser-20261210.json`.

Human acceptance after publication: sign in with the approved organizer wallet,
start and finish one fresh attempt, wait for Attempt saved, then select Verify
score. Reload to confirm the result persists. No payment is requested. Official
registration, approvals, payouts and permanent rewards remain closed.

Published at https://tree-token.xyz/canopy-score-test/ as locked deploy
`6b1ae2672506ead911decb9e`. The test closes December 11, 11:33 AM Central.
All 951 existing files, 65 handlers and five schedules were preserved; 51 isolated
assets and one function were added. See `organizer-score-release-20261210.json`.
