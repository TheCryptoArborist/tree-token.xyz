# Organizer database test — December 11, 2026

Separate destination: `/canopy-settlement-test/`.
Reuses the existing on-page Arcade wallet menu and organizer session validation.
The new handler accepts only status, review, finalize and settle. Every write
rechecks the session and organizer access after computing the transition. It
accepts only review fields or a named simulated transfer scenario, never a client
state snapshot or client-provided chain facts. Request size is capped at 4 KiB.

The `canopy_settlement_test_*` tables are private, RLS-enabled, and unavailable to
anon/authenticated roles. Only service_role can call the two new SQL functions.
Writes use per-owner advisory locks, optimistic versions and transactionally
inserted receipt/audit rows. Finalized reviews cannot be changed. No real grants
are stored: both handler and SQL require an empty grants array. There is no chain
client, signing operation, official ledger write or award delivery in this adapter.

The hosted additive migration `canopy_isolated_settlement_test` was applied and
read back successfully. Security advisors reported only the expected informational
[RLS without browser policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
for these server-only tables. No browser policy should be added.

Local service/SQL and actual-page desktop/mobile tests passed approval/rejection,
incomplete review blocking, finalization, wrong-amount rejection, duplicate
rejection (service test), saved paid records and six audit entries after refresh.
The browser test mocks the wallet bridge and uses local PostgreSQL-compatible
storage; it does not establish real-wallet hosted acceptance.

Peter's next check: sign in with the approved organizer wallet, approve Avery and
Birch, reject Cedar with reasons, finalize, try the incorrect transfer then record
both matching transfers, refresh, and confirm both payouts still say paid. The
page reports the database save timestamp. Previous browser-practice records are
not imported; these are new separate test records. No entry fees were collected.

Official tournament registration, finalization, actual transfer verification and
rewards remain closed. Real-wallet hosted acceptance and actual read-only chain
adapter acceptance stay open on the task list.

Published verification: workflow 48860246075, source 8a487cc. Both desktop and
mobile fresh signed-out browsers loaded all modules, kept finalization disabled,
and reported no page errors or overflow. Direct function route returns 401 for
missing and invalid sessions. Official state and receipt counts remain zero;
test owner count was zero before Peter’s first action.
