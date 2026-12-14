# Known-receipt reconciliation — December 11, 2026

Source candidate only; no deployment, hosted database writes, grants or real
transfers. Netlify payment, scoring, award and reconciliation capabilities remain
false. Other game packages and live routes are unchanged.

## Implemented

- Organizer-only, version-checked `reconcile-payment` action accepts an intent ID,
  digest and review reason. Amount, sender, recipient, checkpoint, confirmation
  time, native USDC effects and intent memo are verified server-side using the
  existing pinned transaction reader. HTTP-supplied verification facts are rejected.
- Timely exact-fee receipts create one entry after holder eligibility verification,
  even when checked later. Existing checkout expiry and exclusive registration
  cutoff remain enforced. Ambiguous effects or unavailable transactions fail closed.
- Separate duplicate/extra, incorrect-amount and late receipts create a manual
  refund obligation for the actual USDC received. Obligations are keyed by incoming
  digest, not wallet, so multiple payments do not collapse into one refund. These
  do not add entrants, rewards or competitive pool funds.
- Reviewed receipts and reasons appear in the private organizer response. Reviews,
  obligations, receipt uniqueness and audit snapshots commit atomically. An old
  `extra-payment` receipt can be reviewed without inserting the same receipt twice.
- Both finalization and cancellation require persisted resolution of pending
  intents and recorded extra payments. The old transient `pendingResolved` list
  cannot bypass this requirement.
- Refund settlement uses the refund obligation creation timestamp where applicable.
  Records never initiate a transfer. Organizer session/access is rechecked after
  chain lookup. SQL candidate includes organizer enforcement for the new action.

## Verification

25 tests passed across reconciliation, refund lifecycle, settlement records,
service guards, domain and persisted results lifecycle. Tests use synthetic chain
responses and disposable local PGlite SQL, not real transfers. Evidence:
[payment reconciliation test output](payment-reconciliation-tests-20261211.txt).

Covered known-receipt retries, separate duplicate payments, exact refund amounts,
late receipts, wrong memo/sender/failed/missing evidence, access revocation,
closed capability, SQL rollback for unauthorized writes, reload, and simulated
manual settlement. Prior live-chain verifier evidence remains separate; this
reconciliation endpoint has not been deployed or tested against live receipts.

## Still required before enabling

1. Organizer controls and isolated hosted acceptance for this new path. Apply an
   additive migration updating the existing commit function's action allowlist;
   do not rerun the fresh-install schema against an existing database.
2. Reliable discovery/coverage for intents with no known digest and additional
   receipts, plus a durable evidence-based no-payment resolution. No automatic
   expiry, timeout or endpoint-not-found may be treated as proof of nonpayment.
3. Review transfers without a valid intent memo, current-holder-loss cases and
   receipts discovered after event lock. These remain unresolved, not silently
   accepted or refunded by this path. Historical fallback must preserve memo
   evidence before being used for entry reconciliation.
4. Verify production packaging and full preservation inventory before any release.
   Funding, schedule and launch approval remain separate requirements.
