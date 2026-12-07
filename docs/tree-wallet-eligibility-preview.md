# TREE preview: review the automatic direct Cetus winner

Canonical review page: **https://tree-token.xyz/dapp/swap-preview/**


## Published result — December 5, 2026

The update is published on the canonical page in ready, locked deployment
`6b1427e4b4dd5ad49e496b9d`, published at `2026-12-05T15:11:48.148Z`
(9:11 a.m. America/Chicago). Source commit:
`cf1c86954e19509782aac8ce6f53cb35b9da8bf6`. Publication-control commit:
`6237d111f4e40e598ebda17af63e8f36148496d8`.

[Preparation run 47533909525](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47533909525)
and [publication run 47534614059](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47534614059)
passed. Publication consumed the same reviewed candidate and function ZIP,
SHA-256 `4949bb986d1eeb610ff35082dde0a97c63020090d1b03c32ffa61d3df22cc466`.

The actual canonical browser review observed **Connect wallet to review** for
the 10,000 TREE direct Cetus winner, with separate approval hidden and disabled
before a checked review. The 10 SUI buy selected three routes; a 100,000 TREE
sell remained simulation-only. There are no route-policy selectors.

Initial sell and buy quotes showed all six families available. A later refresh
disclosed SuiDEX V2/V3 unavailability. One subsequent read-only API check
returned all six families at all 20 sampled input sizes without warnings and
without a code or deployment change. The earlier upstream cause is unknown.
Availability labels aggregate accepted portion quotes, so a family can be
Available even when a failed fractional quote leaves a generic warning.

Evidence: [full release report](../production/tree-wallet-eligibility-preview-release-20261205.json),
[candidate browser review](tree-wallet-eligibility-preview-validation.json),
[canonical browser review and follow-up](tree-wallet-eligibility-canonical-validation.json),
and [read-only preparation](tree-wallet-eligibility-validation-20261205.json).
No user wallet was connected, signature requested or real swap submitted.


This narrowly extends the existing exact **10,000 TREE to SUI** execution test
to accept the automatically selected direct Cetus winner as well as qualifying
two-through-six-route allocations. It does not change how the aggregator
selects a route, increase the amount, or force a split to enable approval.

## Why this change is needed

The broad quote search and owner-specific gas comparison can legitimately
select a single direct Cetus route. That route already supplies the required
direct TREE/SUI activity. The earlier test gate nevertheless required at least
two routes, leaving a qualifying economic winner simulation-only.

The server, browser eligibility check and isolated review controller now agree:
one selected leg must have plan type `direct`; two through six must have type
`split`. All other protections remain in force. A single-route execution can
validate wallet approval, receipt recovery and direct Cetus activity. It cannot
establish that an actual multi-route transaction has executed.

## Exact execution scope

The limited test still requires:

- `https://tree-token.xyz` and Sui mainnet.
- Exactly 10,000 TREE sold for SUI, with 1% slippage.
- The actual automatic winner after checked owner-specific gas comparison.
- Exactly one allowlisted direct Cetus TREE/SUI leg, using pool
  `0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355`.
- At least 5% of total input and at least 0.01 SUI of quoted output through that
  direct Cetus leg. A bridge pool does not satisfy this requirement.
- The existing 0.5% gross-output-loss ceiling against the best complete sampled
  aggregate, exact input accounting, per-leg minimums and original quote expiry.
- The existing checked simulation, separate wallet approval, exact signed-byte
  match, authorized owner/account/chain checks and single submission.

The execution ID remains `tree-sell-10000-v1`, and the pending-attempt storage
key remains `tree.wallet-test.attempt.v1`. Existing two-through-six-route
attempts retain their receipt recovery. Single-route pending attempts use the
same exact transaction, owner, finality, balance and direct Cetus event checks.

Other amounts, purchases and winners without the required direct Cetus leg
remain simulation-only. The browser does not substitute a worse candidate to
unlock approval. The main swapper and purchase-credit/Telegram systems are
outside this release.

## Broad aggregation remains automatic

The six supported families remain SuiDEX V2, SuiDEX V3, direct Cetus TREE/SUI,
direct Turbos TREE/SUI, Aftermath through BOOM and Aftermath through SHOCK.
The full 5% quote grid and the shortlist of up to eight diverse candidates are
unchanged. The public quote remains a gross comparison; a connected owner
requests simulation or review to compare complete transaction costs.

There is one customer selection and no route-policy or participation-percentage
control. Optional route details show the chosen allocation and the liquidity
checked. Copy now describes a single route naturally.

## Actual gas-winner-to-review validation

`scripts/validate-tree-wallet-test.mjs` now exercises the same sequence as the
browser:

1. Collect a fresh automatic quote.
2. Compare its complete owner-funded candidate transactions.
3. Wrap the winning plan in the unchanged bounded execution contract.
4. Pass the original one-use comparison handle to the review controller.
5. Independently verify that its fresh checked simulation uses the identical
   winning bytes, matching digest and original quote expiry.

The signer, both transaction-execution entry points and broadcast-lock callback
throw if reached. The script never calls approval and never persists a pending
broadcast attempt. The wallet/account context is an explicitly declared test
double; the coin objects and checked mainnet simulations use an already-public
treasury fixture, not a connected user wallet.

The [recorded acceptance](tree-wallet-eligibility-validation-20261205.json)
completed at `2026-12-05T14:56:32.169Z` with browser SDK 2.23.1. All eight
shortlisted candidates passed, followed by the controller's ninth checked
simulation. The direct Cetus winner's transaction bytes were identical across
both stages; the handle could not be consumed again. The observed output was
0.268333011 SUI with a protected minimum of 0.265649681 SUI and net gas of
0.000100908 SUI. These expired fixture observations are not a current quote or
an estimate for another wallet. Signing, execution and broadcast-lock counts
were all zero.

Focused regression tests cover direct Cetus acceptance, wrong plan shapes,
single Turbos/SuiDEX/bridge rejection, fixed amount and slippage, visibility and
output floors, expiry, owner/context changes, exact gas-winner handoff, separate
approval, uncertain-result persistence, reload and receipt reconciliation.
Existing multi-route and pending-attempt cases remain covered.

Local validation passed 173 routing, transaction and UI tests, plus 25 dedicated
release/package/control tests. The 387-file preview build and archived backend
source parity check also passed. These are separate from the nine checked live
simulations described above.

## Visibility evidence

The fresh read-only DEX Screener pair lookup at `2026-12-05T14:56:18Z` returned
**both** exact configured Cetus and Turbos TREE/SUI pair IDs. The earlier
absence of the Turbos pair was a historical observation, not a current finding.
This scope retains Cetus because the existing bounded execution contract and
receipt verifier require its exact event; the current selected winner also
uses Cetus.

Pair presence and aggregate activity do not establish that a particular
transaction digest appears in an indexer's trade list. On-chain execution and
transaction-level DEX Screener visibility remain separate results. No actual
user-wallet signature, new finalized swap or third-party transaction inclusion
has been verified by this acceptance run.

## Release boundary

This release was built from ready, locked deployment `6b1414cec350b480de7ececf`,
with 854 static paths, 63 functions and five schedules. The protected source
baseline is `9c63140d82ef46ea8afb21e0f24eac9b92ad0dcb`.

Only `/dapp/swap-preview/app.js`, `/dapp/tree-swap-test.js` and the existing
read-only `tree-swap-plan` function are eligible to change in this stage. The
other 852 static paths, 62 complete function/provider/runtime records, all five
schedules and protected configuration were preserved. The shared wallet,
strict transaction builder, gas-comparison module, provider sources and SDK
pins remain byte-identical.

The dedicated `tree-wallet-eligibility-preview` release stage pins the current
live inventory, source fingerprint, successful acceptance, exact function ZIP,
prepared artifact and actual candidate browser review. Publication uses that
exact candidate after a final build-race check, then verifies the canonical
domain and its complete published inventory. Historical release tooling and
evidence are retained. Before a future release, capture the complete live inventory
from the new published deployment `6b1427e4b4dd5ad49e496b9d`; do not use an older
root snapshot as the production package.

## Current guidance consulted

The live [MystenLabs skills README](https://github.com/MystenLabs/skills/blob/main/README.md)
was refreshed for this request. Applicable guidance was read from:

- `frontend-apps/SKILL.md`, `frontend-apps/transactions.md` and
  `frontend-apps/limitations.md`.
- `ptbs/SKILL.md` and `ptbs/building.md`.
- `accessing-data/SKILL.md` and `accessing-data/grpc.md`.
- `sui-networks-gas/SKILL.md`.

The generic frontend guidance prefers wallet-managed gas and construction.
This project retains its existing, documented exact-byte review flow: the pinned
SDK resolves funding before checked simulation, and a wallet that changes the
reviewed bytes is rejected. This eligibility change does not migrate the SDK
or rewrite the shared wallet. The Netlify deployment skill was also consulted
for the scoped, locked, forward release.
