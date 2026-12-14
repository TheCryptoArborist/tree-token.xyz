# Hosted database rehearsal — December 10, 2026 (Central)

Peter confirmed both browser-practice payouts persisted after refresh and authorized
database testing without real funds. The Supabase connector executed the rehearsal
against project `lehswszuekjqottolmsf` successfully.

## Method and isolation

Generated fixtures with the actual domain transition and transfer verifier modules.
Created temporary copies of the three tournament tables, including indexes/checks
and equivalent receipt/audit foreign keys. Copied the deployed commit function
inside the transaction, changing only its function name, table targets and advisory
lock key. Kept its real terms function and organizer allowlist checks. Used the
already-authorized organizer wallet; did not change the allowlist.

Executed three reviews (two approvals, one rejection), finalization, and two sample
payout records. Read the stored rows back within the transaction. Rolled back the
entire transaction. No permanent schema, official ledger, owner score-test history,
website deployment, wallet session or reward ownership was changed.

## Results

- PASS: 3 reviews, 6 audit records, 2 unique receipt records.
- PASS: payout records read back as paid: 75 USDC and 25 USDC (synthetic).
- PASS: stale version rejected; post-finalization review rejected.
- PASS: unauthorized organizer rejected by copied deployed SQL.
- PASS: duplicate receipt rejected and its entire attempted state/audit update rolled back.
- PASS: official ledger unchanged during test.
- Follow-up independent query: official state/receipt/audit counts all zero;
  temporary state absent; anon and authenticated roles cannot execute official commit.
- Generator also checked incomplete-review finalization and wrong transfer amount
  rejection using the current JavaScript modules.

## Limits and next acceptance step

This is a hosted PostgreSQL transaction test, not a hosted website end-to-end test.
The connector executes as a privileged database caller; organizer allowlist checks
were tested, but HTTP wallet authentication was not part of this run. All chain and
score facts were synthetic. No Sui transaction was sent or queried. Test rows were
rolled back, so they cannot be inspected later in the organizer UI and do not prove
persistence across independent sessions. Full O1/O2 acceptance remains open for
an isolated durable test adapter through the website and actual read-only chain
transaction verification. The existing generic rehearsal RPC permits only start,
evidence and score verification; it was not expanded to money actions.

Reproduce fixture generation with:
`node scripts/canopy-crown/build-hosted-settlement-rehearsal.mjs`
It writes `/tmp/crown-hosted-test.sql` and does not execute it.
