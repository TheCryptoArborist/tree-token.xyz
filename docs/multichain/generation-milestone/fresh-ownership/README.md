# Fresh native ownership adapter

December 3, 2026. Source-only contract and tests; not production provider wiring.
No live NFT query, wallet request, package deployment, database migration or
feature flag changed. Existing Sui authentication, payments and games are intact.

`createFreshNativeOwnership` in `scripts/multichain/native-fresh-ownership.mjs`
wraps the verified native `checkDirectNFTreeOwnership` reader. The caller supplies
that reader and an uncached mainnet SDK client. The adapter satisfies the existing
shared host's `checkOwnership({wallet,network}) -> {owned,checkedAt}` contract;
it is exercised through the real session guard and packaged host in local tests.
It constructs no SDK/client, fetches no secrets and is not a default host provider.

The original direct-ownership semantics remain: exact original NFTree type,
mainnet Core API pagination, no Kiosk/custody traversal and no BNB-pass entitlement.
The adapter rejects a noncanonical wallet/network or a changed query owner/type.
It requires a strictly boolean native result and at least one owned-objects call
on its scoped client, rejecting a cached boolean that bypasses the reader.
Each invocation issues its own request; concurrent wallets share no result cache.

`checkedAt` is captured **before** the read starts and never replaced with its
completion time. Default deadline is 4.5 seconds (configurable only within
1–5000 milliseconds). Slow completion and clock regression fail closed. A timer
races the reader and aborts its query signal, so even an uncooperative provider
cannot return a late eligibility result. RPC and malformed/pagination failures
remain errors, not “not owned.” The shared session guard still independently
checks freshness against database time and rejects observations older than five
seconds. A negative fresh result denies entitlement normally.

## Trust limits and production assembly

A fresh method invocation is not proof that an arbitrary injected SDK transport,
proxy or node serves uncached/current chain data. The trusted production assembly
must supply the pinned reader and a verified uncached mainnet client/provider,
with endpoint freshness/health and host/database clock checks. This adapter cannot
detect a hidden cache inside that provider or attest to node synchronization.
Do not wrap a cached boolean with a new timestamp or relabel a cached RPC response
as fresh. No remote provider identity or live ownership was certified here.

Expected assembly (trusted backend only):

```js
const checkOwnership = createFreshNativeOwnership({
  client: verifiedUncachedMainnetClient,
  checkDirectOwnership: checkDirectNFTreeOwnership,
});
// Inject checkOwnership into createNativeContinueHost with separately verified
// runtime/database/release/cutover providers; keep current flags disabled.
```

No SDK migration is included. The native release uses `@mysten/sui` 2.37.0; its
reader calls `core.listOwnedObjects({owner,type,limit,signal,cursor})`. We preserve
that inspected source rather than substituting newer example argument shapes.

## Guidance and source provenance

Fetched the current MystenLabs skills README, read `accessing-data/SKILL.md` and
its `grpc.md` reference before the implementation. Upstream main observed at
`4fb62dc91f0bdb908cb55b3c799b9742ac49a578`:
https://github.com/MystenLabs/skills/tree/4fb62dc91f0bdb908cb55b3c799b9742ac49a578/accessing-data
The guidance supports gRPC for backend reads; existing gRPC semantics are retained.

Unit and bundle tests execute native source extracted directly from release
`bf4537220bb9a9b096cfaab9598fa2cd13556db9`, specifically
`netlify/preview-lib/treeforce89-source/game/nftree-access.mjs` and its original
`tree-payment.mjs` dependency. The disposable bundle now includes the ownership
reader and records source hashes alongside the existing native payment sources.
No production archive was rebuilt.

## Validation and setup

**123 focused tests passed**, including 12 new ownership cases: pinned type and
arguments, earliest timestamp, no result reuse after transfer, pagination, RPC
error, malformed response, repeated cursor, slow result, clock regression,
timeout/late success, cached boolean, wrong query identity, wrong network/wallet,
invalid timeout policy and independent concurrent wallets.

**68 Netlify-role / 66 restricted-role PostgreSQL checks passed** with
`NATIVE_BUNDLE_CHECK=1`. They use the pinned reader through this adapter in the
session guard and existing packaged-host payment flow. Simulated ownership loss,
old evidence and provider failure cannot grant entitlement or increment the
continuation counter. All chain/provider results are local fixtures.

```sh
# The immutable native source must be available in Git:
git fetch --no-tags origin bf4537220bb9a9b096cfaab9598fa2cd13556db9
node --test tests/multichain-native-fresh-ownership.test.mjs
NATIVE_BUNDLE_CHECK=1 NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN="$(pg_config --bindir)" \
 node scripts/multichain/check-native-sui-session-postgres.mjs
NATIVE_BUNDLE_CHECK=1 BNB_PG_BIN="$(pg_config --bindir)" \
 node scripts/multichain/check-native-sui-session-postgres.mjs
```

Use existing root, `vendor/bnb-continue-store` and `vendor/continue-browser-test`
dependencies. Unpacked PostgreSQL additionally needs `BNB_PG_SHARE`. Evidence in
this directory includes the full unit output and both database/bundle reports.
CI runs the ownership tests; its existing bundle-enabled database run exercises
the adapter. The restricted local run additionally enabled that bundle check.

## Next

Review and implement independently sourced runtime/database/release proof inputs
for the disabled host. Do not let constant fixture attestations or package hash
matching alone authorize cutover. Fresh provider wiring, cross-instance legacy
writer drain, restricted recovery login, hosted schema rehearsal and fresh full
production preservation remain prerequisites to activation.
