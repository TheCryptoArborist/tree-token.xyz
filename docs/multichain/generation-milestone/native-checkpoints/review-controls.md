# Disabled interrupted-run review controls

December 3, 2026. Source only; no live files, database, wallets or game state changed.

`mountInterruptedBnbCheckpointControls` in
`scripts/multichain/browser/interrupted-bnb-checkpoint-controls.mjs` wraps the
existing controller with three buttons: Save run for review, Retry review and
Cancel review. The boolean flag defaults off; disabled mounting adds no DOM,
subscriptions or requests. There is no payment, wallet-send or game-resume control.

The enabled review surface explains that saving takes no payment and requests no
signature. A live status region reports progress, review-required failures,
completion or cancellation. Save/retry disable while busy. A lost save requires
explicit retry of the same run; a lost context retries only context. Provider
errors and credentials are never displayed. The ready message makes no gameplay
grant. Cancellation explicitly says a server-side save is not undone.

The controller's change subscription also refreshes visible controls. Wallet or
session changes immediately cancel them, including away-and-back changes after
ready. The public `refresh()` checks expiry/current state; the eventual host must
call it for expiry notifications and cover all wallet/run/session changes in its
subscription. No timer is installed. `destroy()` detaches the controller, removes
DOM listeners and the surface, and ignores pending results. Synchronous initial
subscription notifications are covered. A setup failure shows a fixed unavailable
message and disables all actions.

## Tests

**20 Chromium checks passed**, ten each at 390px and 1000px widths:

- Default-off inert mount, disabled duplicate controls and busy state.
- Lost save, exact explicit retry, and successful review-only completion.
- Lost context retry without another save.
- Cancellation during save and teardown during context; late results do not remount.
- Session changes, wallet away-and-back changes after ready, expiry refresh.
- Synchronous subscription cancellation detaches exactly once.

The test uses actual controls/controller/transport modules and intercepts all
requests to an in-memory canonical test path. Unknown requests are aborted and
asserted absent. Service results are synthetic. No live page, wallet extension,
payment, database or game mount was exercised. Both widths also check no
horizontal overflow, browser errors or browser-storage writes.

**108 focused unit/preservation tests passed** again. Earlier database evidence
remains in its own files; database tests were not rerun for this DOM-only wrapper.

Evidence: `review-controls-browser.json` and `review-controls-unit.txt`.
Reproduce with installed `vendor/continue-browser-test` dependencies:

```sh
CHROMIUM_PATH=/usr/bin/chromium \
  node scripts/multichain/check-interrupted-checkpoint-controls-browser.mjs
```

The unit command remains in [interrupted-controller.md](interrupted-controller.md).
CI now includes the browser checker and its file triggers. No root build or public
preview was generated.

## Next

Add the disabled review surface at the preserved candidate's interrupted-run
boundary, using its actual session and wallet subscriptions and snapshot getter.
Check opening/closing, native checkout exclusion and byte-exact preservation of
existing game source. Keep it outside live publication. A current production
capture, trusted runtime/ownership providers, hosted schema rehearsal and recovery
login remain separate activation gates; the historical candidate cannot replace
the live game.
