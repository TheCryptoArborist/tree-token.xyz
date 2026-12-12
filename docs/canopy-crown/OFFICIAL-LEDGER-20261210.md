# Official ledger installation — December 10, 2026

Applied additive migration `canopy_crown_official_ledger` to the existing main
project lehswszuekjqottolmsf. Inspection first confirmed the three official tables
were absent and the shared organizer table, terms function and organizer RPC
already existed. The migration preserves those shared objects and all review/test
records. It adds only the official state, receipts, audit tables and read/commit
RPCs from the tested candidate schema. No event rows or rewards were inserted.

Post-migration checks: empty ledger true; anon reader permission false;
authenticated writer permission false; service-role reader permission true;
all three new tables have row-level security. No browser write API was published.
Six local database/reader tests passed. Official registration and scoring remain
closed. The permanent ledger has no test-run fallback.

Migration source: official-ledger-main.sql. The existing organizer RPC was not
recreated or replaced. Live reward ownership remains empty until official entry
and results workflows have been qualified and authorized.
