# Storage staging and real-wallet acceptance — December 10, 2026

Peter confirmed the canonical review recognizes the same Sui wallet and retains
“Arcade sign-in verified” after refresh. This is user-reported real-wallet
acceptance, extending the earlier mocked browser checks. No payment was made as
part of this check. The organizer wallet has not been selected or assigned.

Applied `canopy_crown_staging_storage` to the existing preview Supabase project
`charuqbsxmrirpxciljn`. Exact SQL is `staging-prerequisites.sql` followed by
`schema-candidate.sql`. The preview project already had Arcade sessions but lacked
organizer/USDC-policy dependencies; only those minimal dependencies were added.
No legacy draft tables or migrations were copied. No main-database objects,
website packages, environment settings or hosting services were changed.

Hosted checks:
- Four private tables have RLS enabled; anon/authenticated cannot read them.
- All three tournament RPCs deny anon/authenticated and allow service_role.
- Service-role transaction rehearsal passed: stale versions rejected, duplicate
  receipts rejected, associated state/audit changes rolled back atomically, and
  an unassigned wallet could not request organizer score verification.
- The complete rehearsal transaction was rolled back. Events, receipts, audit
  rows and assigned organizers all remain zero.
- Production count-only check found zero enabled organizers. No organizer wallet
  addresses were retrieved. Automatic review rejected a prior address-listing
  query; the count-only check supplied the needed information safely.

Five relevant local database/session tests passed, including the new minimal
staging-dependency test. The executable hosted rehearsal is
`staging-transaction-check.sql`; it requires an empty preview ledger and must not
be pointed at production. This verifies serialized stale-update handling, not a
multi-client load test.

Remaining: owner chooses the exact organizer wallet; wire organizer and stored
records into the review, rehearse fresh attempts and saved-score verification
with real sessions, and finish concurrent-request/load and checkout acceptance.
Live registration, scoring, payouts and reward delivery remain disabled.
