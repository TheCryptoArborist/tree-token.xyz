# Disabled checkpoint mount in preserved candidate

December 3, 2026. Offline source candidate only; no live deployment or wallet action.

The existing preserved checkout wrapper now accepts a separate default-off
`checkpointEnabled` flag. Without it, native checkout behavior is unchanged. A
pending native payment always takes precedence and retains the native component.
With explicit test enablement, the checkpoint surface replaces checkout; they
are not mounted together. The close action uses the existing native close callback.
There is no payment or scene-restoration callback on the checkpoint surface.

The mount adapts the pinned dApp Kit stores through the existing host options.
It takes the actual native session/run props, uses the run as the snapshot,
destroys controls on session/run changes, and detaches on close. All new modules
are included in the offline candidate generator. No additional modification to
the original minified game entry is needed: the existing wrapper is the insertion
point. Reversing the prior wrapper/import/entry insertion still recovers every
original bundle byte. No SDK or native game logic was changed.

## Counter boundary discovered

The preserved native `bh` function deliberately projects only the native snapshot
fields before passing `run` into checkout. Those fields do not contain the native
server continuation counter. The session entry response also does not provide it.
Consequently this mount requires a separately supplied `checkpointSequence` from
a reviewed, authenticated server observation bound to the same session/run.
It does **not** infer zero from a new login or from missing browser state.

That production observation is not wired yet. If the flag alone is enabled, the
candidate displays “Checkpoint review needs a verified continuation number” and
sends no checkpoint request. The browser tests supply sequence 1 only in an
intercepted synthetic fixture; this is not a production verifier. Existing
checkpoint writer validation remains the final server-side sequence guard.

## Evidence and reproduction

- 32 unit/adapter/preservation tests passed, including pending-native precedence,
  inert defaults, exact snapshot reference preservation and reversible entry bytes.
- `candidate-browser.json`: nine checks (inventory plus eight cases at 390/1000px)
  exercise missing sequence, save/context, wallet switch and close inside the
  actual preserved React/runtime boundary. No native offer or transaction occurs.
- `candidate-preservation.json`: original/candidate wallet gates and captured
  asset hashes checked with the feature off.
- `candidate-session.json`: original/candidate sign-in, wallet switching, expiry
  and pending native payment behavior checked with the feature off.

All browser traffic is intercepted locally; unknown traffic is blocked. The
candidate remains disabled on disk, and enabled cases change only the browser's
intercepted response. Login signatures, API replies and interruption callbacks
are synthetic. Media is stubbed: these checks do not certify artwork, game-over
mechanics, scoring, tournaments, chain proofs or real wallet behavior.

A fresh candidate was generated at `/tmp/bnb-checkpoint-mounted-candidate` from
`/tmp/bnb-preserved-current/captured` using `preparePreservedBnbReview` with its
injected filesystem reader. In a fresh cloud checkout, first restore the complete
pinned capture described by `netlify-gateway/preserved-review-baseline.json`;
never replace missing historical bytes with mismatching live files. The generator
requires a new output directory and verifies all capture hashes twice.

```sh
node --test tests/multichain-preserved-bnb-review.test.mjs \
 tests/multichain-interrupted-bnb-checkpoint.test.mjs \
 tests/multichain-bnb-native-host-options.test.mjs
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-preserved-checkpoint-browser.mjs /tmp/bnb-checkpoint-mounted-candidate
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-preserved-bnb-browser.mjs /tmp/bnb-checkpoint-mounted-candidate
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-preserved-bnb-session-browser.mjs /tmp/bnb-checkpoint-mounted-candidate
```

The preserved browser runs require the local capture and are recorded local
checks, not a new hosted CI result. CI path triggers include the new files and
existing preservation unit tests cover the wrapper. No database tests were rerun
for this candidate-only mount.

## Next

Implement an authenticated, read-only checkpoint identity/sequence bootstrap
bound to the native session and run, plus stale/cross-run/expiry tests. Feed that
observation into the disabled mount; never accept a caller-supplied account or
assume a counter. Then rerun the candidate flow without a synthetic sequence prop.
Production trust providers, schema rehearsal, recovery login and a fresh full
live preservation capture remain prerequisites to any activation. This historical
candidate must never replace the live site.
