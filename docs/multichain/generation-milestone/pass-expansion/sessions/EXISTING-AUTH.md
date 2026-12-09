# Existing BNB authentication and isolated host composition

Update: [transactional game-result ledger](GAME-RESULTS.md) implements the next
source boundary; actual native verifier integration and activation remain pending.

The expanded session coordinator can now lock the actual BNB sign-in record,
`private.arcade_bnb_test_sessions`, instead of relying on a copied credential.
`expanded-existing-auth.mjs` reads its wallet, origin, chain, scope, expiry and
revocation fields. Its lock uses the same row updated by the existing logout RPC.
The coordinator checks expiry and revocation after acquiring that lock and holds
it until commit. Existing authentication functions, guards and grants are unchanged.

`existing-auth-schema.sql` is an **alternative** to the prototype `schema.sql`,
not an incremental migration. It creates only the expanded session table, with
a foreign key to the existing authentication token hash, RLS and service-only
SELECT/INSERT/UPDATE grants. It never creates a copied credential table. Do not
apply both proposals. Neither is installed in hosted storage. This implementation
requires the authentication and expanded-session tables in the same PostgreSQL
database; a remote RPC check followed by a different database write cannot provide
the same transaction guarantee. A direct, least-privilege production database
connection and migration/recovery review remain deployment prerequisites.

## Host boundary

`contracts/bnb-generation/scripts/expanded-session-assembly.mjs` constructs the
existing-auth adapter, both concrete chain readers, exact-allocation review,
coordinator and HTTP interface using one pool and server-selected deployment pins.
There is no caller-supplied proof or authentication dependency in this factory.

The unpublished HTTP path is `/api/arcade-bnb-test/expanded-session`, beneath the
existing HttpOnly cookie's `/api/arcade-bnb-test` path. It accepts only canonical
same-origin JSON POST requests with exactly one valid cookie and a required
server rate limiter. Action/body fields are allowlisted; a browser cannot submit
credentials, entitlement proofs, allocation bindings or scores in the body.
Requests are limited to 1 KiB. Responses are non-cacheable and contain only the
opaque session ID, revision, state and expiry. A lease that expires before the
host sends its response is denied.

This interface still returns `reviewOnly:true` and `gameplayAuthorized:false`.
It does not call the native game host, publish a route, change cookie behavior,
charge USDT or accept scores. `continue` here revalidates the review lease; it is
not a paid game continue. A future game runtime must enforce persisted leases at
its own action/score commit boundary, not trust an earlier HTTP success response.
No browser signing or preview link is introduced.

## Evidence

```sh
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-existing-auth-postgres.mjs
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-session-postgres.mjs
node --test tests/multichain-expanded-session-http.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs tests/multichain-bnb-test-auth-service.test.mjs
```

Passed 9 existing-auth PostgreSQL checks, 18 previous storage scenarios, and 77
HTTP/review/reader/authentication unit tests. The disposable database loads the
committed authentication migration, issues sessions using its challenge/consume
RPCs, and revokes them using the unchanged logout RPC. Independent connections
prove a logout committed during the finalizer's lock wait defeats its previously
positive review. Tests also cover actual expiry, identity immutability, permissions,
forged credentials and cookie-based host admission/renewal/logout denial.
Function definitions and grants are fingerprinted before/after the proposal.
[Database results](existing-auth-tests.txt).

Chain state in the database suite remains controlled input to the real review
boundary. It does not establish mainnet eligibility or paired cross-chain
execution. Signature verification remains in the unchanged sign-in service;
its existing unit tests were rerun, not a real wallet signing ceremony.

## Next integration gate

Implement and test the expanded-session game-action/score boundary using the
current game runtime contract: expired/revoked/closed sessions must be unable to
write accepted gameplay or tournament results. Keep that source integration
isolated until production preservation, database recovery, rollout policy and
activation are reviewed. The existing Sui-holder BNB USDT-continue cutover remains
a separate launch requirement.
