# TREE preview: wallet-specific gas comparison

Canonical review page: **https://tree-token.xyz/dapp/swap-preview/**

Published December 5, 2026 at 7:48 a.m. America/Chicago. The ready, locked
deployment is `6b1414cec350b480de7ececf`, built from source
`2bccc2d102e0a324ccffe67ee854f96cb91b7ba6` and published by control commit
`3f334d9e937bb6e175088e127d95458635fff827`.
The [release record](../production/tree-gas-swap-preview-release-20261205.json)
and [canonical review](tree-gas-swap-canonical-validation.json) record the
publication, preserved inventory, actual browser observations and subsequent
read-only venue recovery check. No wallet was connected and no swap was sent.

This change adds a measured gas comparison to the existing broad aggregator.
SuiDEX V2, SuiDEX V3, Cetus TREE/SUI, Turbos TREE/SUI, Aftermath via BOOM, and
Aftermath via SHOCK remain in the full quote search. Customers receive one
automatic selection. There are no routing-policy or participation selectors.

## Two stages, with separate evidence

The GET quote endpoint still searches the complete 5% allocation grid over the
six supported route families. Its `selectedPlan` is the gross-output winner
under the existing fixed visibility rule: at least 5% of input through direct
Cetus/Turbos TREE/SUI routes, with at least 0.01 SUI of direct activity. Selected
plans must retain at least 99.5% of the best unconstrained sampled aggregate's
quoted output. Per-leg output minima and the 5% maximum price-impact filter
remain unchanged.

The server now retains the best qualifying allocation for each exact family
set, then returns at most eight distinct `gasCandidates`:

1. The best gross allocation for each available route count, from one to six.
2. Both qualifying visible single-route families, when available.
3. The best qualifying two-route allocation using direct pools only.
4. Remaining family sets ordered by fewer underlying pools, then greater output.

The original gross winner is always included. Every candidate has the same
assets, total input, slippage, original expiry and gross-output protections.
No extra upstream quote requests are required to construct this shortlist.
`gasSearch` identifies its method and bounded candidate count. The server's
`policy.gasIncludedInRanking` remains `false`, and candidate `gasEstimate` remains
`null`: the public endpoint does not know a customer's gas funding.

When a connected customer requests simulation or review, the app refreshes the
automatic quote once and compares complete transactions for that owner. It
builds the original plan first, uses its resolved funding as the reference, and
simulates at most two alternatives concurrently. The deadline is 12 seconds or
the original quote expiry minus 1.5 seconds, whichever arrives first. A fresh
comparison never extends a quote's lifetime.

## What is optimized

Each successful measurement comes from full transaction bytes with
`checksEnabled: true`, explicit nonempty gas payment references, owner balance
changes, effects, events and returned transaction bytes. Its net gas is the
signed integer:

```text
computationCost + storageCost - storageRebate
```

The gas budget is a spending cap, not an additional charge. Gas price and
nonrefundable-storage metadata are not added again. Negative net storage
rebates remain negative.

For a TREE sell, the winner maximizes **simulated SUI output minus net gas**.
For a SUI buy, it maximizes **simulated TREE output divided by SUI input plus net
gas**. Buy comparisons use exact integer cross-products; SUI units are never
subtracted from TREE units. A nonpositive total SUI cost is unrankable and fails
closed. Actual simulated output drives the comparison, not the older quote.

This is the best result among the successfully measured shortlist. It is not a
continuous global optimum. Incomplete measurements are disclosed, and failed
candidates cannot win. The original gross plan must pass its own checked
simulation before alternatives are compared.

## Funding and pinned-SDK compatibility

Alternatives reuse the same owner, gas price and full ordered gas payment
reference vector. TREE coin pages are cached within a comparison so each plan
uses the same owned input coins. This prevents differences in unrelated coin
cleanup from being mistaken for a route improvement. The SDK still resolves
each transaction's gas budget.

The unchanged browser SDK is `@mysten/sui` **2.23.1**. The server package remains
on the existing locked **2.26.1** version. No wallet module, transaction-builder
adapter, dependency lock or SDK import pin is changed.

The live 2.23.1 response can omit its top-level `digest` value. The comparison
requires both byte-for-byte matching returned BCS and a matching
`effects.transactionDigest`; any provided top-level digest must also agree.

The SDK can prepend a version-zero compatibility reservation for the owner's
actual SUI address balance when a buy consumes `tx.gas`. This is an explicit
funding reference, not an invented input coin. The comparison retains that
reference, its real companion coin references, and its exact mainnet
`ValidDuring` replay bounds across all candidates. Checked network simulation
verifies its funding. Empty gas-payment lists remain unsupported in this preview
because the pinned SDK cannot expose the newer `gasPaymentMocked` flag reliably.

A separate read-only negative control changed a real built reservation from its
actual 1,900-MIST balance to `U64_MAX`. The node rejected it for insufficient
address balance with checks enabled and gas selection disabled. No transaction
was signed or submitted for that control.

## Display, review and approval

The server quote and owner-specific comparison are separate objects. After a
successful check, the receive headline uses the simulated output and is labeled
as simulated. The route cards and gas estimate follow the same winning plan.
Optional details disclose the number of measured candidates and the objective.

Input, quote, owner, authorized account, wallet, chain or origin changes abort
and invalidate the comparison. Source-quote mutation also invalidates it.
Expired, late or failed preparation cannot leave an approvable review behind.

The comparison keeps the winning bytes in a private one-use preparation handle.
For the existing canonical 10,000-TREE sell test, eligibility is evaluated only
after selecting the gas-aware winner. The same existing rule still requires
two to six routes and a meaningful direct Cetus leg. The controller consumes the
exact winning bytes and performs its usual fresh simulation, event checks,
owner checks and separate wallet approval. It never rebuilds a different plan
as a fallback. Single-route or Turbos-only winners remain simulation-only.

The legacy controller preparation path and saved pending-transaction recovery
remain compatible. No comparison, quote or validation script signs or submits
a transaction. Chart indexing is not proven by simulation.

## Validation and release

`docs/tree-gas-swap-validation-20261205.json` records the actual-owner mainnet
acceptance cases with the pinned browser SDK: a 10-SUI buy, a 10,000-TREE sell,
and a 500,000-TREE sell. Every shortlisted candidate must pass for the acceptance
record, and each winner's exact bytes are separately resimulated before expiry.
The public treasury fixture is not a connected user wallet; its costs are not a
promise for another owner's funding or a later pool state.

Early checks caught a buy collection deadline, an overly broad rejection of
legitimate compatibility reservations, and an assumption that the RPC always
returned a top-level digest. These were investigated before publication. The
acceptance report preserves a concise record of those earlier observations;
they are not counted as passing tests.

Focused tests cover candidate diversity, all six route families, exact amounts,
gas math, funding stability, actual-output ranking, failed/late responses,
owner/context binding, exact winning-byte transfer, UI state and the existing
approval/recovery boundaries. Release tests protect the scoped update.

The release used baseline deployment `6b1397b60f1f2e0bf34151c0` and protected
source commit `e52a4050ff77cf75170b0bf08b3a54bcb5da6581`. Preparation captured the
fresh production inventory and ran another unsigned mainnet acceptance check.
All 202 focused tests, the preview build and archived backend source parity
passed. Both the local and fresh preparation acceptance runs checked eight
candidates in each of three scenarios, then separately resimulated each
winner's exact bytes: 24 candidate measurements plus three winner checks per
run. Each scenario included a complete six-route transaction.

The published artifact preserves 850 existing static paths, 62 other complete
function records, all five schedules and protected site configuration. It adds
`/dapp/tree-gas-routing.js`, updates the preview page/controller, and replaces
only the existing `tree-swap-plan` function. The builder and shared wallet are
explicitly protected. Publication consumed the exact successful artifact after
actual candidate browser review, source fingerprint verification and a final
no-race check. There are now 854 static paths and 63 functions.

During canonical browser review, SuiDEX V2 and V3 briefly returned no matching
direct quote, which the UI disclosed. One bounded follow-up API check returned
all six available families and the three-route buy quote without a code or
deployment change. The exact cause of the earlier upstream response is not
known. The canonical evidence distinguishes browser observations from this
subsequent API observation.

## Current guidance consulted

The live [MystenLabs skills README](https://github.com/MystenLabs/skills/blob/main/README.md)
was checked for this development turn. Relevant current guidance was read from:

- `sui-networks-gas/SKILL.md` for signed net gas, budgets and gas price.
- `ptbs/SKILL.md`, `ptbs/building.md`, `ptbs/fundamentals.md` and `ptbs/commands.md`
  for complete transaction construction and gas behavior.
- `frontend-apps/SKILL.md`, `frontend-apps/transactions.md` and
  `frontend-apps/limitations.md` for wallet approval and frontend constraints.
- `accessing-data/SKILL.md` and `accessing-data/grpc.md` for checked simulation
  and owner/effects data.

Newer guidance was checked against the actual pinned SDK source. Additional
primary references: [Sui gas fees](https://docs.sui.io/develop/transaction-payment/gas-in-sui),
[compatibility reservations](https://docs.sui.io/onchain-finance/asset-custody/address-balances/migrate-address-balances),
and [SDK simulation options](https://sdk.mystenlabs.com/sui/clients/executing).
