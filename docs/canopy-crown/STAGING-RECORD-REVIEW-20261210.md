# Organizer staging-record connection — December 10, 2026

The canonical read-only review now reads the existing preview tournament ledger
only after validating the shared Arcade session and organizer role. The role and
session are checked again after storage I/O. The adapter is pinned to preview
project `charuqbsxmrirpxciljn`; it cannot fall back to production storage. There
are no new tables, migrations, grants, hosting services or database writes.

The organizer desk labels connected-but-empty storage separately from loaded
staging records and displays the saved version when records exist. Staging
accounting is limited to the organizer desk; the public prize panel is not fed
staging counts. Run capabilities and replay payloads are omitted. Failures return
503 rather than pretending the ledger is empty. All POST actions remain 405 and
all tournament capability flags remain false.

Verification:
- Hosted SQL: zero event rows; anonymous/authenticated cannot execute the read RPC;
  service_role can. An actual service-role read returned null as expected.
- Ten targeted session, read-only and storage tests passed locally and in CI.
- Browser rehearsal used mocked sessions and saved records with the actual handler
  and UI: ordinary players cannot see the desk, saved runs/version render, actions
  stay disabled, disconnect hides private data, and reload restores the same wallet.
- Published locked deploy `6b1ab1610b8b540c27aa1124` preserved 949 other static paths,
  64 other backend packages, all schedules, environment and site settings.
- Historical archived-backend source-parity command could not start because the
  root workspace lacks `@netlify/zip-it-and-ship-it`. No archived backend was rebuilt;
  the isolated review package uses the pinned vendor dependency, and current live
  package preservation passed independently.

Actual owner organizer access to the deployed staging reader is still pending;
no user's signature or session token was acquired for automated testing. The
staging ledger is deliberately empty. This is a read-only connection milestone,
not a saved-run rehearsal or approval to accept entries.

Next: Peter opens Organizer while signed in and confirms “Staging database
connected.” Then rehearse a fresh recorded attempt, saved evidence and organizer
score verification with real sessions, followed by approval/payout/reward acceptance.
