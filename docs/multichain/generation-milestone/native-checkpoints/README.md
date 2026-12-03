# Payment-independent native checkpoint adapter

December 3, 2026. Source-only, unregistered and undeployed. This is an
**authenticated client-reported, non-reward checkpoint**, not authoritative proof
of score, remaining lives, prizes or tournament eligibility.

`scripts/multichain/native-checkpoint.mjs` exports `createNativeCheckpointWriter`
and `readNativeReviewedCheckpoint`. Construct the existing native session adapter
with this reader, then inject that adapter and the same pool into the writer.
The caller supplies the existing independently verified runtime and fresh
ownership adapters. No HTTP route, production bootstrap, policy enablement or
wallet integration is added in this milestone.

The writer accepts the authenticated session hash, native run, expected
`continuesUsed`, zero lives and a native snapshot. It uses the pinned native
snapshot validator, takes the existing native-session/wallet locks, verifies
fresh entitlement and the current sequence, then takes the same account lock as
payment reservation. It refuses cleared/expired sessions, existing native
pending payments and unresolved account reservations when saving a new record.

The new isolated schema stores canonical snapshot text/hash against the exact
native session, mapped run and next continue sequence. Records are immutable:
first valid save wins even before a payment is reserved. Exact retries are
idempotent; changed retries require review, not overwrite. Database triggers
reject update/delete/truncate. The proposal grants no new native-table rights
and is deliberately outside hosted/automatic migration directories.

Saving sets the native `game_over` flag to true but does not change the continue
counter, create a native Sui offer, set `continue_pending`, store a native payment
snapshot, reserve a payment, collect money or issue a restoration grant. This
separates interrupted-run recording from payment choice. Expiry and sequence are
rechecked after the account lock, including on exact retries.

The reader uses its caller's transaction connection, checks account/run/session/
wallet mapping, expiry, game-over and cleared state, then verifies canonical
content/hash and the current continuation number. Missing or malformed records
fail closed. Consumption makes the old sequence unreadable; restart/logout
prevent its reuse. The writer deliberately does not decide production release
policy or bypass recovery authentication.

## Validation and reproduction

`netlify-postgres.json`: **60 checks passed** with the nonsuperuser Netlify owner.
`restricted-postgres.json`: **58 checks passed** with restricted application
permissions. Each includes eleven new checkpoint cases and the existing native
session/payment/reservation regressions. Checks include first BNB context with
no Sui offer or financial write; concurrent exact retries; conflicting initial
snapshots; reservation races; same-wallet fresh-run bypass attempts; wrong token,
run or sequence; missing/stale entitlement; expiry/clear/pending-payment guards;
consumption/restart/logout; database immutability; malformed stored records.

Existing host/composition/restoration tests: **55 passed, zero failed**. The
initial combined harness run exposed an absolute reservation-count assertion;
it now measures the existing reservation baseline before its own three fixtures.
No application failure was suppressed and fixture reservations remain immutable.

```sh
# Existing Node dependencies: root and vendor/bnb-continue-store.
# Use PostgreSQL 17+ tools (run as a non-root OS user).
BNB_PG_BIN="$(pg_config --bindir)" NETLIFY_CONTINUE_SCHEMA=1 \
  node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-native-sui-session-postgres.mjs
node --test tests/multichain-native-host.test.mjs \
  tests/multichain-native-composition.test.mjs \
  tests/multichain-restore-authorization.test.mjs
```

For unpacked PostgreSQL tools also set `BNB_PG_SHARE` to their share directory.
The harness creates and destroys a local socket-only database, installs the
proposal there, and grants only test-role select/insert on the checkpoint table.
No hosted database is accessed. Existing custody CI includes these cases and now
triggers for changes to the new adapter, cases and schema.

## Next milestone

Compose a separately disabled checkpoint-save operation into the shared host and
HTTP/browser transport. Test request allowlisting, credential binding, account
switches, lost responses and legacy fallback before wiring any checkout UI.
Keep the exact retry identity and never automatically start a payment after save.
Fresh ownership/runtime/release/drain providers and restricted recovery login
remain outstanding in the [trust assessment](../netlify-gateway/trust-adapter-assessment.md).
Production schema rehearsal and current full-site preservation remain separate
reviewed gates. This source adapter does not enable gameplay or payments.
