# Shared-session and saved-score integration — December 10, 2026

The local SQL integration rehearsal recomputed the recorded 11,945-point attempt,
saved its verification, closed and reopened the database, and retrieved the same
matched result. Its review remained pending, with no payout or reward records.

This combines the actual shared-session reader and organizer SQL with
`createSessionAccess`, `CrownStore`, the tournament service, and the winner
verifier. The database is temporary PGlite storage; sessions and admission are
synthetic fixtures. The started attempt uses the existing deterministic recorded
input. This is not a new physical gameplay run, a wallet-signature test, or hosted
acceptance. No production or staging records were written.

The rehearsal exposed and reproduced a gap: revoking the organizer session while
replay was running still allowed the result to commit. The service now reads the
session again and rechecks the organizer grant after replay, before saving.
Revocation now leaves the event version and audit history unchanged. A valid
organizer can retry successfully.

Verified boundaries:

- Unknown and expired sessions cannot start a new attempt.
- A previously issued capability can save only its bound run after player-session
  expiry; wrong capabilities and foreign origins are denied.
- Retrying identical evidence does not add a version or audit entry.
- Anonymous and signed-in non-organizer callers cannot verify a score.
- Revocation during verification prevents the result from being saved.
- Reload preserves the matched score; a cached recheck avoids another replay.
- Responses exclude raw evidence, session tokens and the submitted capability.
- Paid entry and reward delivery remain disabled; approval stays pending.

Verification: **14 tests passed**, zero failed:

```
node --test tests/canopy-crown-session-ledger.test.mjs tests/canopy-crown-winner-verification.test.mjs tests/canopy-crown-session.test.mjs
node --test tests/canopy-crown-service.test.mjs tests/canopy-crown-database.test.mjs
```

The existing canonical review remains read-only. Its deployed handler does not
import this write service, so this change does not require a live backend release.
Next: confirm real on-page wallet sign-in and organizer/staging-read status, then
rehearse a newly recorded attempt with actual shared sessions. That acceptance
remains unchecked in TASKS.md; no launch permission is implied by these tests.
