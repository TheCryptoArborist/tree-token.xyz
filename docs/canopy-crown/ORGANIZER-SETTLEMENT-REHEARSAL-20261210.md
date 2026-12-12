# Organizer results and manual payout rehearsal

December 10, 2026. Completed locally with synthetic wallets, scores, transaction
responses and a disposable PGlite SQL database. No real funds, hosted writes,
production grants or deployments. Production organizer actions remain closed.

## Browser acceptance — candidate UI, desktop and mobile

The new check-organizer-settlement-browser.mjs runs the actual candidate page
and HTTP service at 1440 and 390 pixels. It registers two synthetic entrants,
submits one valid fixture and one fabricated fixture, and exercises:

- Player identity cannot see organizer approval controls.
- Invalid evidence cannot be approved.
- A valid synthetic result can be approved with a saved reason.
- Finalization fails while another run remains unreviewed.
- Rejecting that run with a reason permits finalization after the event closes.
- Finalized results disable the finalization control.
- A simulated manual transfer records a 25 USDC prize obligation as paid.
- Reload retains the paid record and removes the transfer button.
- Neither viewport reports JavaScript errors.

This is a controlled UI rehearsal, not an independent verification of a real
winning run. The fixture server supplies enumerated score and transaction facts.
Its transfer button records only simulated facts; it cannot send funds.

## Service and SQL checks

23 tests passed across settlement records, results lifecycle, service, core
rules, database and winner verification. Coverage includes prize/refund records;
wrong recipient, sender, asset, amount, failed transaction, digest and checkpoint;
transactions outside the allowed time; access revoked/session expiry during
lookup; globally reused receipts; atomic rollback; identical retry; different
obligation reuse; stale version; immutable finalized results; tie ordering and
disqualification. Reward retry/persistence checks use synthetic grants only.

Evidence: organizer-settlement-browser-20261210.json and
organizer-settlement-tests-20261210.txt. Reproduce with:

    node scripts/canopy-crown/check-organizer-settlement-browser.mjs
    node --test tests/canopy-crown-settlement-records.test.mjs tests/canopy-crown-results-lifecycle.test.mjs tests/canopy-crown-service.test.mjs tests/canopy-crown.test.mjs tests/canopy-crown-database.test.mjs tests/canopy-crown-winner-verification.test.mjs

## Remaining acceptance

O1/O2 remain open for the user's hosted/manual organizer acceptance and real
read-only chain adapter integration. Do not promote this fixture harness to a
live payment or official scoring endpoint. The source-side access recheck fix
recorded in SETTLEMENT-RECORDS-20261210.md still needs to accompany any future
release exposing settlement writes. No new hosting service is needed.
