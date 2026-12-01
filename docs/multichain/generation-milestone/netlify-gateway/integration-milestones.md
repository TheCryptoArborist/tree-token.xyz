# BNB continues: integration milestones and launch gates

Reviewed November 30, 2026 (America/Chicago), from feature commit c4247e5.
Remote main remained cf50c6a56d9b1616bb0d0771d5ccfca70f850feb after fetch.
Working tree was clean. Concurrent game branches were fetched, not modified.
This document authorizes no deployment, migration, wallet transaction or activation.

## Product boundary

Existing Sui NFTree holders should be able to pay **1 USDT on BNB per continue**
without depositing their NFT or purchasing another pass. BNB network fees are
separate. Native 20,000 TREE continues, Sui sign-in, games, scoring and tournaments
must remain intact. New NFT-backed passes are a separate inventory/contract track:
see [individual inventory requirements](../individual-inventory-requirements.md).
Each original and its unique artwork must be accounted for individually; 250
simultaneous backed passes require 250 distinct admitted originals. No batch is
approved, no Tradeport listing is automatically claimed, and the old trial stays
retired. This plan does not enable BNB gameplay or alter existing Sui gameplay.

## Evidence map

| Boundary | Implementation / evidence | What remains unproven |
| --- | --- | --- |
| Preserved r19 native behavior | `check-preserved-bnb-session-browser.mjs`, `check-preserved-native-restoration-browser.mjs`; [restoration evidence](preserved-native-restoration-tests.json) | Real extensions, new purchase signing, complete media/game regression, current full release inventory |
| BNB provider choice and interrupted signing | `browser/preserved-bnb-checkout.mjs`, `check-preserved-bnb-review-browser.mjs`; [lifecycle evidence](preserved-review-lifecycle-tests.json) | Browser responses are fixtures, not the host/database |
| Native identity to BNB v2 checkout | `native-bnb-checkout.mjs`, `native-sui-session.mjs`; [bridge](native-bnb-checkout.md) | Production checkpoint and runtime proof providers |
| HTTP and host assembly | `native-continue-host.mjs`, `native-continue-composition.mjs`, `continue-restore-http.mjs`; [HTTP boundary](bnb-http.md) | Current preserved browser exercised against this actual composition |
| Receipt verification/import and completion | `sui-bnb-continue.mjs`, `native-payment-completion.mjs`, `check-native-sui-session-postgres.mjs`; [completion](bnb-completion.md) | Real wallet/RPC flow and production finality operations |
| Durable recovery | `browser/bnb-payment-journal.mjs`; [journal](bnb-journal.md) | Mounted UI coordination across native/BNB payments and missing-payment-ID recovery after session expiry |
| Database and cutover | `schema.sql`, `native-continue-host.mjs`; [host gates](host.md) | Hosted migration rehearsal, backup/rollback and operational proof old writers have stopped |

Script paths in this table are relative to `scripts/multichain/` except `schema.sql`
which is beside this document. Earlier milestone documents describe their state
at that time: the v2 native bridge and strict HTTP actions now exist. Their older
“implement bridge/HTTP” notes are superseded by the evidence above. Source code
existence and local test passes are not proof of production integration.

## Browser → host → disposable database review

Implemented locally in [assembled browser/database review](assembled-browser-database.md).
The acceptance scope below remains the specification; production trust providers
and payment activation are still excluded. The next work is pending-payment
coordination and missing-ID recovery, described in the subsequent gates.

Build one local integration harness using the current preserved browser modules,
`createNativeContinueHost`, its real composition/HTTP handlers and the disposable
PostgreSQL setup in `check-native-sui-session-postgres.mjs`. Reuse the existing
native-session/database fixtures and disposable signing keys. Do not add a second
simplified coordinator or return canned success responses for context/challenge/open.

The only simulated trust inputs are native login/ownership, runtime provenance,
reviewed checkpoint evidence, release/cutover policy and wallets. Label these
explicitly. Do not connect a hosted database or chain RPC. Route every browser
request locally or reject it. Bind all fixture identities to the same native
session/run; allow no browser-selected account ID, price or delivery protocol.

Acceptance checks:

1. Authenticate the native fixture session; choose an EIP-6963 BNB fixture wallet;
   derive context through the actual host and database.
2. Issue a real stored v2 challenge, sign its exact message with disposable Sui/EVM
   keys through wallet fixtures, and open review through the actual HTTP boundary.
   The browser shows 1 USDT terms with every payment/restoration permission false.
3. Inspect database state: the expected checkout/link exists once, but no payment
   receipt/import, delivery activation or native continuation increment occurred.
4. Replay open/challenge and attempt foreign bearer, changed account, expired
   challenge and invalid signature. Each must fail without creating a second
   checkout or advancing gameplay/payment state.
5. Withhold a signing response, close or switch wallets, then release it. No late
   open request is sent. A challenge already issued remains unconsumed; closing
   the UI does not pretend to roll back a server record.
6. Missing/mismatched checkpoint or runtime proof must deny admission. The test
   must not silently fabricate that evidence inside the production adapter.
7. Confirm no wallet send/approval method, public API call or game restoration
   occurs. Run phone/desktop viewports and the native preservation regressions.
8. Commit exact setup, test output, fixture limitations and hashes. Keep the
   saved candidate disabled and update PR #280; publish nothing.

Stop this milestone when these checks pass. It proves the assembled review path,
not real payment readiness. If current canonical bytes have changed, refresh the
preservation assessment before using a new candidate; historical r19 fixtures
may still be tested but must be labeled historical, not a current release candidate.

## Subsequent gates, in dependency order

1. **Trusted admission evidence:** identify and review the production checkpoint
   writer, runtime/database identity proof and fresh entitlement reader. Verify
   zero-life/not-cleared state and continuation number against trusted evidence.
   Browser score, wave or localStorage is not authoritative evidence.
2. **Payment and recovery coordination:** one native/BNB pending reservation per
   intended continue, cross-tab exclusion, no repayment after uncertain outcomes,
   and fresh-login lookup/rebind when a BNB hash exists but payment ID is missing.
   Verify both race orders and lost-response recovery with real database transactions.
3. **Both-chain financial assembly:** mount the journal and real verifier/settler
   with exact token, chain, treasury, amount, payer and finality checks. Prove one
   consumed payment yields at most one restoration. Keep sends disabled until a
   separately reviewed wallet/payment milestone is concrete.
4. **Migration and old-writer drain:** rehearse against the actual hosted schema
   version and roles, record backups/rollback, block all old payment writers and
   drain in-flight work across deployments. A mode flag or self-issued attestation
   alone is insufficient. Do not disturb ordinary native auth/game routes.
5. **Preservation and canonical review:** capture full current assets, backend
   packages, runtime/provider configuration and schedules; check queued builds
   and deployment lock immediately before any authorized publication. Use only
   a reviewed `tree-token.xyz/play/...` route for real wallet review. No preview
   URL is currently being offered. Never deploy the historical root build.
6. **Controlled activation:** real extension, media/artwork, gameplay, scoring and
   tournament evidence; explicit rollout/rollback criteria and observability.
   Broader NFT inventory and pass metadata remain separately reviewed contract work.

## Validation during this review

Re-ran 89 tests successfully with:

```sh
node --test tests/multichain-native-gateway.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-native-host.test.mjs tests/multichain-restore-http.test.mjs tests/multichain-shared-checkout.test.mjs
```

These are unit/boundary tests, not a new database or browser integration run.
Historical evidence counts remain dated in their own JSON files. No new live
inventory, ownership, wallet, RPC or hosted-database verification is claimed.
