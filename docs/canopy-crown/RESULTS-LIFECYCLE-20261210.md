# Results lifecycle rehearsal — December 10, 2026

Peter confirmed test approval and rejection persisted after refresh. The next
results-readiness check used a disposable local PGlite database with the candidate
SQL schema and actual domain transitions. No production changes or hosted writes
were performed. No transactions were sent and no real rewards were granted.

The new integration test reads state back from SQL between actions. It verifies:
- A test approval cannot substitute for authoritative score validation.
- Pending reviews block finalization without changing the saved version.
- Equal scores retain the earlier completed attempt ahead in standings.
- Disqualification removes that player from eligible standings.
- Finalization saves the remaining winner and a 25 USDC unpaid obligation.
- Later review, disqualification, repeated finalization, stale SQL writes and
  SQL review rewrites cannot alter the finalized snapshot.
- Successful review/finalize actions have the expected audit records.

Validation: 15 tests passed via:

```
node --test tests/canopy-crown-results-lifecycle.test.mjs tests/canopy-crown.test.mjs tests/canopy-crown-database.test.mjs tests/canopy-crown-test-review.test.mjs
```

Limits: payment and trusted validation facts are synthetic. This does not qualify
live checkout, official replay acceptance, hosted multi-client concurrency,
Profile Studio delivery or an organizer browser finalization workflow. O1 remains
open until those relevant integration/acceptance gates are complete. Existing
policy defaults were exercised, not approved as launch rules.

Next: persisted manual payout/refund record rehearsal, including wrong destination,
amount, duplicate transaction and retry handling, without sending funds. Official
registration, scoring, payouts and rewards remain closed.
