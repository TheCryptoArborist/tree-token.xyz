# Market Overview — guarded Market Insights release

This release moves Altcoins vs. BTC immediately after TOTAL3ES in Market Size,
renames Metals & Ratios to Precious Metals, and expands its educational guide.
All fourteen chart symbols, existing share links and internal group keys remain unchanged.

## Fresh production baseline and permitted changes

Use `.github/workflows/publish-market-overview.yml`. The observed locked ready
production deployment is `6b0e5b1ed022077adfd5346b`, published
`2026-12-01T05:30:38.432Z`, with 62 complete backend records and five schedules.
The static count must come from a fresh capture, not a historical release.

Capture the entire current deployment afresh. Only these two existing static
paths may change. The input hashes below were calculated from the verified Git
blobs at the PR base `cf50c6a56d9b1616bb0d0771d5ccfca70f850feb`; the capture
must independently match them against the actual live Netlify inventory.
If the live bytes differ, stop for reconciliation, not a baseline override.

| Public path | Required input SHA1 |
| --- | --- |
| `/market-insights/index.html` | `32fdac8d1e9fe5d4f96e7cd3f0ffc3fb31094d9f` |
| `/market-insights/insights.js` | `c50cd7bf23d06206c1dfa577e9885761234bbd53` |

No public paths may be added or removed. Preserve every other captured static
hash, all 62 complete backend/provider/package records, all five schedules,
runtime settings, site snippets and API-visible protected configuration.
No wallet, payment, backend package or environment changes are authorized.
Never use the historical root build as the release body.

## Prepare and review

Use the fresh branch `release/market-overview-altcoin-prepare` with both
`[prepare market overview]` and `[skip netlify]` in the source commit message.
The workflow checks the complete preservation guards, creates the candidate
from the full current inventory, verifies exact public asset delivery and
checks the candidate with isolated Chromium.

Provider-mocked checks cover all fourteen chart choices, four groups,
plain-language guides, view links, remembered state and layouts at 320, 390,
768 and 1363 pixels. Mocked provider tests cannot establish live data
availability. A separate check must render populated actual TradingView data
for all five new symbols, exercise a native chart control and verify source
links. Review the resulting screenshots and bound real-provider report before
publication.

The source verification job also runs the existing Market Insights regression
checker once with the same isolated Chromium installation. This checks the
seven Explorer sections, including Fear & Greed, price charts, Rainbow, CBBI,
On-Chain and Cycle Tools, because remembered navigation affects those views.
Its provider-mocked report and screenshots accompany the layout artifacts.

| New chart | Required TradingView symbol |
| --- | --- |
| OTHERS | `CRYPTOCAP:OTHERS` |
| ETH Dominance | `CRYPTOCAP:ETH.D` |
| Stablecoin Market Cap | `CRYPTOCAP:STABLE.C` |
| DeFi Market Cap | `CRYPTOCAP:TOTALDEFI` |
| Altcoins vs. BTC | `CRYPTOCAP:TOTAL3ESBTC` |

The prepare run emits `market-overview-candidate-<run ID>` and
`market-overview-visual-<run ID>` artifacts. The candidate artifact contains
the complete baseline, exact plan, candidate identity and verification report.
The real-provider report must name the same candidate, source commit, source
tree, plan digest and candidate origin. A review from another origin, a
different source or mocked data cannot be substituted.

## Publish and record the observed result

Merge the exact reviewed source tree into `main`. Create one control commit
directly on that merged main using `release/market-overview-publish`; the
commit may change only `production/market-overview-publish.json` and
`production/market-overview-browser-review.json`. Include
`[publish market overview]` and `[skip netlify]` in the message. The control
binds the prepare run, original branch, successful conclusion, artifact ID,
archive SHA256, plan SHA256, source, candidate and merged main.

The workflow revalidates the downloaded records and exact reviewed candidate,
waits for all real queued Git builds to reach terminal states, rechecks current
production and main, and locks only the newly created reviewed candidate.
It then verifies canonical delivery, layouts, complete static inventory,
backend records, schedules, protected configuration and the production lock.

Record the actual published source commit, deployment ID and complete release
evidence in `production/README.md` and a dated production JSON record. Do not
claim publication from a candidate or an incomplete workflow. If a publication
request succeeded before a timeout, inspect the exact candidate with the
read-only `release/market-overview-audit` branch and
`[audit market overview] [skip netlify]` markers; never restore an earlier
deployment or retry publication blindly.

## Candidate preparation

This branch requests an unpublished candidate only. Publication remains separately gated on the exact reviewed source tree and actual provider evidence.
