# Isolated Phaser lifecycle integration — December 9, 2026

Update: [combined real-handler/database browser verification](FULL-STACK-BROWSER.md)
now complements this synthetic-API browser suite.

Added `browser/expanded-community-game.mjs`, an explicitly opted-in isolated-review
adapter around the actual TREE FORCE game factory. It uses existing engine hooks:
`createCanopyGame` accepts `serverRunId`, and `endRun` dispatches
`treeforce-run-ended`. The existing game source is not edited. Neither this module
nor a test page is mounted in the published app.

## Lifecycle behavior

- Admission must complete before creating the game. It starts the game with the
  exact server-derived expanded run ID. Native restart and checkout are not wired
  into this isolated review; no new session or payment can bypass the boundary.
- Renewal pauses active Phaser scenes before awaiting the server. A positive
  response resumes only a still-mounted, visible, nonterminal instance. Denial
  leaves it paused.
- A 50 ms guard and Phaser `poststep` guard check client lease status. Expiry or
  visibility loss pauses scenes. Returning to the page does not silently resume;
  explicit fresh renewal is required in this review harness.
- Matching native run-ended events pause the engine and call the community finish
  controller once. Other run IDs and duplicate terminal events are ignored.
  A lost response leaves the phase uncertain; receipt recovery does not resubmit.
- Destroy removes subscriptions and the timer and destroys the Phaser instance.
  Epoch checks prevent late admission/renewal responses from creating or resuming
  a discarded game. A successful review response never returns gameplay authority.

The lifecycle uses client clocks/timers for presentation, which are neither an
anti-cheat mechanism nor the server enforcement boundary. The existing database
lease and entitlement checks remain authoritative for accepting review results.
No paid-continue restore, native account switching or production start policy is
introduced here. The harness uses explicit renewal controls, not a final public
renewal UX. Recovery across a page reload is covered by the previously completed
controller/HTTP/database tests; this browser suite covers the mounted engine.

## Real browser evidence

`check-expanded-community-game-browser.mjs` bundles the preserved Phaser source
from `phaser-restoration/provenance.json`, verifying every snapshot hash first.
Source commit: `9974d7f0b5c03b9621561d15a8040e8bf558e1db`. This is a known source
snapshot, **not a claim it equals the current live package**. No branch containing
concurrent TREE FORCE changes was modified, reset or rebased.

All requests are intercepted inside headless Chromium. The test document uses
`https://tree-token.xyz/play/__expanded-game-test__/` only as a synthetic browser
origin; it is not a published link. Assets receive local empty responses, API
responses and visibility transitions are controlled fixtures, and there are zero
live network requests or wallet interactions. Phaser scene creation, scene pause,
scene time, run state, native `endRun`, canvas and destruction are real.

Passed **10 Chromium scenarios and 94 unit/regression tests**. Evidence:
[game-browser-tests.json](game-browser-tests.json). The browser cases cover:
assigned run identity; scene-clock pause during renewal; positive resume; lease
expiry; visibility loss/return; denied renewal; native completion with response
loss and receipt recovery; teardown; delayed admission; foreign completion
identity; and delayed renewal after teardown (some assertions share a scenario).

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-expanded-community-game-browser.mjs
node --test tests/multichain-expanded-community-host.test.mjs tests/multichain-expanded-community-score.test.mjs tests/multichain-expanded-session-http.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs tests/multichain-bnb-test-auth-service.test.mjs
```

Existing pinned Playwright/esbuild/Phaser dependencies are under
`vendor/continue-browser-test`; the browser command is now included in CI after
browser setup. No hosted database or schema change was needed this milestone.

## Next concrete check

Combine the actual-engine browser harness with the real isolated HTTP handler and
disposable PostgreSQL rather than synthetic API results, including expiry/logout
while playing and lost-response completion. Then review the current published
game source/package before preparing any release candidate. Production inventory
preservation, database backup/migration, rollout policy and user activation review
remain launch gates; no deployment or activation is implied by these local tests.
