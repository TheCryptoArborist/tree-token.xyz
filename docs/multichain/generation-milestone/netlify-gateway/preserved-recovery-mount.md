Follow-up: [separate recovery context](recovery-context.md) removes the backend zero-life/ownership dependency for recovery identity. The candidate still needs an entry outside checkout; all flags remain disabled.

# Preserved candidate receipt recovery mount

December 1, 2026. Source and offline candidate only. No deployment, wallet payment,
NFT movement, hosted migration or gameplay activation.

The preserved BNB checkout wrapper now has an independent recoveryEnabled flag,
false by default. When explicitly enabled for a test, it mounts recovery beside
the wallet-link review. The original native checkout fallback and pending-native
payment guard are unchanged. Both BNB review and recovery remain disabled in the
candidate entry on disk; the test enables them only in intercepted response bytes.

The new connected mount obtains account/run context through the existing
canonical authenticated transport. It matches the selected Sui wallet, native run,
session expiry and network, and uses only the returned shared account/run IDs.
The native dApp Kit adapter is reused without changing signing or SDK behavior.
Receipt recovery requires no BNB provider selection or wallet signature.

Closing the checkout or changing the Sui account/session destroys the controls
and subscriptions. Late context responses cannot remount a closed surface.
A BNB account change tears down wallet-link signing, while Sui-authenticated
receipt recovery can remain available until the panel closes. The first browser
assertion incorrectly expected both to disappear and was corrected to test that
distinction. No production behavior was weakened to satisfy it.

## Evidence

Passed 28 preservation/native-host/journal unit tests, 14 control/teardown browser
checks, and 61 Netlify-role / 59 restricted-role database/browser checks.
The preserved browser runs include both phone and desktop widths, normal review,
closing/changing accounts during signing, lost open responses, reload/fresh login,
visible recovery controls and explicit discovery with no imported receipt. That
last case must remain unresolved and allow only a safe search retry.

The tests use the actual preserved r19 entry, current candidate modules, real
throwaway message signatures, authenticated host and disposable database. Login,
ownership, checkpoint and cutover proofs are injected fixtures. No requests reach
production, no chain RPC runs and no transaction signing is allowed. Media is
stubbed. This is a pinned historical capture, not a current production inventory
or a release-ready deployment. Exact results: preserved-recovery-mount-tests.json.

## Reproduce

Prepare a fresh isolated output using preparePreservedBnbReview and a hash-verified
captured reader. The completed local run used the earlier captured bytes at
/tmp/bnb-preserved-current/captured and wrote /tmp/bnb-preserved-recovery-final.
Do not overwrite captures or reuse an existing output directory. For a new cloud
workspace follow preserved-review.md; if canonical hashes drift, capture/review a
new baseline rather than accepting different bytes silently.

```sh
RECOVERY_CONTROLS_CHECK=1 NETLIFY_CONTINUE_SCHEMA=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/bnb-preserved-recovery-final CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
RECOVERY_CONTROLS_CHECK=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/bnb-preserved-recovery-final CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-bnb-recovery-controls-browser.mjs
node --test tests/multichain-preserved-bnb-review.test.mjs tests/multichain-bnb-native-host-options.test.mjs tests/multichain-bnb-journal.test.mjs
```

Use locked dependencies, non-root PostgreSQL and BNB_PG_SHARE for relocated
binaries. The standalone UI checker runs in CI; preserved-capture checks remain
opt-in because CI has no current canonical capture.

## Remaining gate

The existing context endpoint requires a reviewed zero-life checkpoint and current
entitlement. That is appropriate for this checkout-only candidate but insufficient
for general recovery after consumption or access loss. Next implement and test a
separate authenticated recovery context that can identify the signed-in wallet's
server mapping without granting payment, entitlement or gameplay. Keep offer and
activation guards unchanged. Until then, unavailable context retains the receipt
and shows review-required; this mount is not a general recovery solution.

A fresh full production inventory, real-wallet verification, operational writer
drain and reviewed release remain required before any live publication.
