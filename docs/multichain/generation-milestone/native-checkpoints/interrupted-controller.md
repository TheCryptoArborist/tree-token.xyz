# Disabled interrupted-run checkpoint controller

December 3, 2026. Source-only, default-off and not mounted into the live game.
No published file, wallet integration, database schema or production flag changed.

`createInterruptedBnbCheckpointController` in
`scripts/multichain/browser/interrupted-bnb-checkpoint-controller.mjs` connects the
interrupted-run boundary to the existing checkpoint/BNB-context transport.
Supply the existing session getter, interrupted-run getter, Sui selection getter,
and a subscription covering session/run/wallet changes. The flag must be a
boolean; default false performs no reads, subscriptions or network requests.

An enabled instance captures one session, selected wallet object/address/network
and exact interrupted-run input. `prepare()` explicitly saves that checkpoint,
then reads BNB context. A successful result contains only the matching account,
run, sequence, expiry, network and Sui wallet, with permission flags false. It
never signs, opens checkout, pays, starts a game or restores a scene. Checkpoints
remain authenticated client-reported non-reward state, not score/prize evidence.

`retry()` is available only after a review-required failure. If the save response
was lost, it resends the same captured checkpoint; the server's immutable record
makes that safe. If save succeeded but context failed, it retries only context.
There is no automatic retry. Concurrent calls are rejected. The captured input
is copied for each request, and changes to the current interruption cancel the
instance rather than silently substituting a different snapshot.

Account, wallet object, network, session, native run, snapshot, continuation count
or expiry changes cancel the flow. Cancellation is sticky even when the user
switches away and back. Freshness is checked before requests, after responses
and when reading controller state. The subscription handles synchronous initial
notifications and detaches once. `destroy()` invalidates pending results; it does
not claim to roll back a checkpoint already committed by the server. The caller
must destroy on UI teardown and notify the subscription on every relevant change.
There is no timer or persistent browser storage in this controller.

## Evidence

- **108 focused tests passed**, including 17 controller cases, HTTP/transport/
  composition/gateway tests and preserved-candidate regression checks.
- **62 Netlify-role / 60 restricted-role disposable PostgreSQL checks passed**.
- Full controller → transport → HTTP → host → database case: response lost after
  a successful save, one explicit retry, one persisted checkpoint, matching BNB
  context and no Sui offer, reservation or continuation consumption.
- Controller tests cover default-off behavior, double submissions, both failure
  stages, exact retries, account/session/run changes during requests, synchronous
  subscription cancellation, teardown and mismatched/permission-bearing context.

These are local tests with synthetic wallet/runtime evidence. No real wallet
signature, live payment, production trust proof or browser UI mounting is claimed.
Evidence files alongside this document: `controller-tests.txt`,
`controller-netlify-postgres.json`, `controller-restricted-postgres.json`.

Run the database commands from [README.md](README.md). Focused tests:

```sh
node --test tests/multichain-interrupted-bnb-checkpoint.test.mjs \
  tests/multichain-native-checkpoint-http.test.mjs \
  tests/multichain-native-gateway.test.mjs tests/multichain-native-host.test.mjs \
  tests/multichain-native-composition.test.mjs tests/multichain-restore-http.test.mjs \
  tests/multichain-preserved-bnb-review.test.mjs
```

CI now runs the controller cases and triggers on the controller/test files.
No Sui API, SDK or native game rules were changed.

## Next

Build disabled interruption review controls around this controller, with clear
save/retry/cancel status and no wallet-send button. Exercise them in Chromium for
lost responses, session changes and teardown before attaching them to a preserved
candidate's interruption boundary. Do not publish the historical candidate.
Production trust providers, recovery login, hosted schema rehearsal and a fresh
full production-preservation review remain outstanding activation gates.
