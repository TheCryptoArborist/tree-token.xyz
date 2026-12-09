# Expanded BNB community-score adapter — December 9, 2026

Update: [isolated host/client composition](HOST-CLIENT.md) now connects these
methods through an unpublished HTTP factory and unmounted recovery controller.

Implemented a separate, unpublished community-score adapter for expanded-pass
sessions. It preserves the inspected TREE FORCE client-recorded score semantics;
it does not convert client reports into authoritative evidence or prize eligibility.
No live game, native score table, leaderboard, tournament, payment or route changed.

## Preserved rules

`upstream/rules.mjs` is copied byte-for-byte from commit
`091d60f692b86b0e9d2a43ea447499f7f22a0aa0`, path
`treeforce89/achievements/rules.mjs`. SHA-256:
`aff2a4c41ebc2e1313c73508165cde4e7c6a812b39f4fd5998a42579e94ca2a3`.
A unit test checks that hash. The source contains the existing stat ranges,
consistency checks, ranked-run validation and all 13 badge rules. This source pin
is not a fresh live-package verification; concurrent game work remains preserved.

The adapter calls the pinned `validateRun` and `earnedBadges`. It also preserves
the inspected handler's elapsed-time plausibility limits (score <= elapsed ms *
20; kills <= elapsed ms / 20), using the locked expanded session's server-created
timestamp and PostgreSQL time. Those limits are not anti-cheat or reward proof.

## Identity, persistence and recovery

The server derives the expanded native run ID as `grove-` plus the session UUID
without hyphens. A caller cannot substitute an existing Sui game run. A future
frontend must use this run ID when starting its expanded session; this does not
adopt or relabel any currently running native game.

`createExpandedCommunityAssembly` constructs existing BNB auth, concrete chain
readers and this adapter with server-selected bindings. `finish` revalidates
backing and locks the credential/session through the existing coordinator. It
writes the community score and terminal session transition in the same database
transaction. Failed SQL/time limits roll back both. Concurrent finishes have one
winner. This source path accepts one final result per session, not native-style
incremental profile updates.

The new `expanded_review.community_results` table is separate from both native
leaderboard tables and `expanded_review.game_results`. It stores cleaned stats,
badges, a fixed client-recorded label, and `prize_eligible=false` enforced by a
constraint. Runtime grants permit SELECT/INSERT, with RLS enabled and no public
access. Schema installation is a proposal only, after the existing-auth session
schema, and was exercised solely in disposable PostgreSQL.

`recover` returns an authenticated historical community receipt with its explicit
client-recorded label and `prizeEligible:false`. It shares the existing recovery
credential/allocation checks and performs no write or lease extension. The
verified-result recovery path cannot see a community result. The receipt source
is selected by server construction, never browser input. These methods remain
server-source interfaces, not a published HTTP route or lobby integration.

All outputs retain `reviewOnly:true` and `gameplayAuthorized:false`. No badge in
this ledger qualifies for financial rewards, tournament entry or native progress.

## Verification

```sh
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-existing-auth-postgres.mjs
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-session-postgres.mjs
node --test tests/multichain-expanded-community-score.test.mjs tests/multichain-expanded-session-http.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs tests/multichain-bnb-test-auth-service.test.mjs
```

Passed **35 auth/result/recovery/community database scenarios**, **18 storage
regressions**, and **82 unit/regression tests**. [Database output](postgres-tests.txt).
The community additions check preserved score/badges, separate trust ledger,
wrong run IDs, malformed/unranked statistics, elapsed-time rejection, concurrent
finish/retry, logout/expiry, SQL rollback and lost-response recovery. Tests use
fixture chain state through the review boundary; they are not mainnet execution.

## Next integration

Add an isolated cookie-authenticated community submit/receipt host and client
integration that assigns the derived run ID, reports the community-score label,
and recovers uncertain responses without resubmission. Keep native Sui paths and
public leaderboard writes unchanged. Before rollout, compare the current game
source/package with this pinned rules version and review preservation, migration,
backup, runtime connection and launch policy. The BNB-paid $1 USDT continue track
and production activation gates remain independent requirements.
