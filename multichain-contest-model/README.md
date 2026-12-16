# TREE Arcade multichain contest — isolated reference model

**Status: offline, non-production.** No wallet connection, funds, chain transactions, deployment scripts, public entry endpoint or website changes. All four networks are disabled. This is an original TREE implementation of generic staged funding and prize mechanics, not a reproduction of an external game's UI, assets or code. The existing Canopy Draw package, rules, keeper and site remain untouched.

## Reference settings and evidence limits
Historical comparison settings from July 2025: $25 face-value ticket, 20% discount for a purchase of five or more, five purchased tickets unlock two gameplay-earned tickets, $3,375 advertised starting prize, 2.6x illustrative funding target ($8,775 gross), token-trade eligibility opens at halfway, token trades and bonus tickets do not themselves fill the funding meter, 10%/20% staged designated-token purchase allocation, six announced prize positions (60/12/10/8/6/4%, normalized to correct a reported $3 arithmetic discrepancy). Full funding or expiration triggers the draw. Milestone awards were separately configurable. These are reference settings from announcements, not independently audited contract constants or approved TREE product economics.

Do not silently substitute the earlier illustrative TREE $5 / 3:1 / 70:15:10:5 proposal. The historical model used a pre-existing bankroll and additional reserve/treasury flows; the exact phase-by-phase accounting, fee priority, rounding, pricing and final asset destinations still require verified reconstruction and owner approval. Early expiry settlement, unsold tickets, multiple prizes per beneficiary, draw-time mechanics, and timing of free-ticket/milestone awards must be explicitly agreed. The simulation deliberately returns no distributable prize amount. Boundary purchase split and cent rounding are illustrative assumptions, not confirmed historical behavior.

## Network design (proposed settlement asset; no enabled networks)
- Sui / Move: native USDC; Sui protocol randomness.
- BNB Smart Chain / EVM: verified USDT contract (not configured); Chainlink VRF.
- Base / EVM: native USDC; Chainlink VRF.
- Robinhood Chain / EVM: USDG; verifiable randomness adapter remains unresolved. Do not substitute timestamps, block hashes or an admin-generated seed.

Use separate reserve, immutable round terms, registry, draw and liabilities per chain. Never count a trade, earned ticket or external DEX purchase as net reserve funding. Verify actual received balances, coin types, price impact, conversion routes and rounding. Do not assume BNB/Base/Robinhood assets can be locked in Sui VICTORY or Kelpie; only enable independently verified, authorized routes with reconciled accounting. The existing Canopy Draw operator can register a winner/amount off-chain, so it must not be reused unchanged for a trustless six-prize protocol.

## Gates before any real-money activation
1. Written operator and jurisdiction-per-network approvals, including Mexican SEGOB review of each random drawing mechanism, crypto assets, geographic scope, inspection, taxes and reporting, and US counsel review of continuing operations. No entry accepted from an unapproved jurisdiction; eligibility checks must apply equally to direct contract calls.
2. Source-verified and owner-approved round configuration: precise allocation waterfall, bankroll, guaranteed liabilities, fees, ticket discounts/bonus rules, ticket supply, fixed deadline, cancellation/refunds, eligible wallets/players, prize payout/claim policy. No changes to active terms.
3. Independently audited Move and EVM contracts, testnet and adversarial tests, immutable eligibility snapshot, no rerolls or selective settlement, verified token allowlists, segregated reserves, supported random provider, no privileged winner override, replay-resistant claims, incident and refund controls, and reproducible build.
4. Independent approved chain-specific integration and testnet rehearsal (including Robinhood randomness). No use of mainnet funds, private keys, deploy hooks or existing public Canopy Draw infrastructure. Obtain explicit activation approval after the above evidence is recorded.

Run offline: `node --test multichain-contest-model/model.test.mjs`
