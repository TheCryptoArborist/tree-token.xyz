# Manual payout/refund record rehearsal — December 10, 2026

Completed an isolated local rehearsal through the actual HTTP service, transfer
verifier, domain transition and candidate SQL ledger. Both prize and cancellation
refund obligations were exercised. All wallets, transactions and initial lifecycle
states were synthetic. No hosted writes, transfers or reward delivery occurred.

Verified:
- Wrong recipient, amount, asset, sender, unsuccessful effects, mismatched digest,
  unconfirmed checkpoint, pre-obligation transaction and future transaction rejected.
- Denied organizer access prevents recording. Access revoked or session expired
  during transaction lookup prevents recording, with unchanged state.
- A digest already in the global receipt table rolls back the whole settlement,
  including its audit insert.
- A valid record persists its paid status, amount, digest, time and organizer.
- Repeating the same successful request leaves state/version/audit count unchanged.
- Reusing a transaction for a second obligation, replacing a paid record and
  submitting a stale version fail without changing records.
- A distinct second transaction records the second obligation and audit entry.

Found and fixed a service gap: settlement lookup previously checked organizer
access only before awaiting the chain adapter. The service now reauthenticates the
same wallet and checks organizer access again before committing the record.
SQL already separately rechecks the organizer allowlist. This fix is source-only,
not deployed; the hosted score-test adapter does not expose settlement actions.

Verification: 23 tests passed across settlement records, results lifecycle,
service, database, core rules and winner verification. After adding the explicit
session-expiry case, both settlement scenarios passed again.

```
node --test tests/canopy-crown-settlement-records.test.mjs tests/canopy-crown-results-lifecycle.test.mjs tests/canopy-crown-service.test.mjs tests/canopy-crown.test.mjs tests/canopy-crown-database.test.mjs tests/canopy-crown-winner-verification.test.mjs
```

Remaining O2 gates: hosted/manual organizer UI acceptance and integration with the
real read-only chain adapter. Synthetic responses do not establish live-chain
acceptance. No new live deployment was necessary for this check; other games and
all production settings remain untouched. Next independent step is permanent
reward persistence/delivery verification, including retry safety and earned-only
Profile Studio access.
