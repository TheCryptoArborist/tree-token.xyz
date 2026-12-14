# Historical settlement lookup — December 11, 2026

The existing public Sui GraphQL service retrieves the September 13 transaction
that the configured fullnode no longer retains. No hosting, account, secret,
funds, hosted ledger write or live website deployment was added.

The candidate tournament's settlement adapter now uses the unchanged fullnode
reader first. Only its explicit `notFound` result invokes the fixed mainnet history
endpoint. Failed verification and other errors do not trigger an alternate result.
Entry verification remains on the original reader because it requires memo inputs.
The fallback is intentionally settlement-only.

The historical response must identify mainnet and the exact digest, successful
execution, checkpoint, timestamp, sender and complete address-owned balance
changes. Pagination, partial GraphQL errors, missing fields, invalid amounts,
wrong chain, oversized responses and failed requests remain unverified. The
existing verifier still enforces native USDC, exact amount, funding sender,
recipient and the obligation time window. Existing duplicate protection remains.

Four regression tests passed. Live read-only comparison confirmed exact agreement
between fullnode and history service for the recent USDC transaction's digest,
sender, balance changes, checkpoint and millisecond timestamp. The old September
transaction was retrieved through the real `notFound` fallback and rejected as a
USDC payout. Evidence: [checks](settlement-history-checks-20261211.json).

No claim is made that a public endpoint provides permanent retention or an SLA.
If both sources cannot establish complete facts, keep the obligation unpaid and
retry verification without sending a second payment. Before production activation,
package/deploy the candidate handler through the full preservation process and
verify it on Netlify. This source change does not enable entry fees or payouts.

Reproduce: `node --test tests/canopy-crown-settlement-history.test.mjs` and
`node --use-env-proxy scripts/canopy-crown/check-live-settlement-history.mjs`.
