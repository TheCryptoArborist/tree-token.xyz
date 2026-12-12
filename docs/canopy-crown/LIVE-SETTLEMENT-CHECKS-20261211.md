# Read-only mainnet payout verification — December 11, 2026

Peter confirmed both database-backed simulated payouts remained paid after refresh,
then authorized verification using existing blockchain transactions without funds.

## Evidence

Used pinned `@mysten/sui 2.26.1`, the actual `readRecoveryTransaction` adapter used
by the candidate tournament function, and `verifyTransfer`. Read from
`https://fullnode.mainnet.sui.io:443`. The adapter independently reads Core API
transaction/balance facts and Ledger API timestamp/checkpoint facts for the same
digest. No wallet, signing key, broadcasting method, hosted database write or
production deployment was used.

Positive historical transfer:
`2wxXcbVf7X1eV3Pba3dVH9qS3yd3UvfACuajzt7t82mx`
— 48.581153 native USDC, confirmed December 8, 2026 at 07:00:20 Central.
Its actual sender/recipient/amount and ledger facts are recorded in
[live-settlement-checks-20261211.json](live-settlement-checks-20261211.json).
The expected historical sender was used only in this test. Production's fixed
funding wallet was not changed. The same transfer fails against that configured
funding wallet and was never credited as a tournament payout.

Negative real transaction:
`HQpNcniPDEC3FP5hob5Mq51kd5Bhcao31RmW2UQtANwn` has no native USDC balance changes
and is rejected. Both transactions were read unchanged from mainnet.

## Passed checks (12)

1. Actual USDC transfer matches its own historical expected facts.
2. Wrong expected amount rejected.
3. Wrong expected recipient rejected.
4. Wrong expected sender rejected.
5. Unrelated transfer rejected against tournament funding wallet.
6. Transfer before obligation finalization rejected.
7. Transfer at exclusive end boundary rejected.
8. Mismatched digest rejected.
9. Existing non-USDC transaction rejected.
10. Same actual digest cannot settle a second disposable obligation.
11. Retry of the same already-recorded obligation is idempotent.
12. Local SQL receipt uniqueness rejects duplicate digest and rolls back the entire
    attempted state/audit update. The first record and one audit entry remain.

Mismatch cases change the expected obligation, not the blockchain response.
Duplicate/retry checks run only against disposable in-memory and local SQL state.
No hosted test or official ledger entry was created for these transactions.

## Endpoint limitation

Existing digest `6VhmPjKGe8V6MfBTwYsHUDHB7ayKsXq8SH8dChfvXMfo` appears in the public
GraphQL index but the configured fullnode returns `notFound`. The endpoint reports
a lowest available checkpoint: indexed historical existence does not guarantee
retrieval from this node. Unavailable evidence fails closed. This is not proof of
an invalid payment and must never instruct someone to pay twice. Before launch,
confirm the payout-recording window fits available history or validate a supported
historical lookup path on existing infrastructure. No fallback was added here.

Reproduce: `node --use-env-proxy scripts/canopy-crown/check-live-settlement.mjs`
(Node 24 in this workspace). Historical availability can change; the script must
not replace a missing response with synthetic data.

O2's live reader/verifier checks pass. Full launch acceptance still includes
agreed refund rules and a complete staged lifecycle with approved funding/dates;
these historical transactions are not official payout obligations.
