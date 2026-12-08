# Canopy Dash daily Challenge review

From the repository root with Node 24, run `node scripts/canopy-dash-review/serve.mjs` and open the displayed loopback address. Each browser profile receives a fictional wallet ID. The $4.99 and $5 buttons add simulated verified buys. Play one ranked run, refresh while playing to resume, and check Daily standings after 30 seconds. Practice remains available. The run survives a service restart. Set CANOPY_REVIEW_DB to a temporary file to choose a separate rehearsal database.

The review uses one qualifying purchase in the current UTC day, a 30-second game, and one ranked run per simulated wallet per UTC day. The server timestamps each accepted input and computes the score using the same maze rules as practice. Standings order positive scores by points, time of the last scoring pickup, and number of accepted actions. An exact tie is shown as pending. A round with no positive score has no winner. The previous day's simulated award is 50,000 TREE. These rules are proposed settings for review.

The static Command Center destination opens practice at /dapp/canopy-dash/. Previous Knowledge Trial claims remain available from /dapp/#canopy-draw. Only the local review server supplies the ranked controls and SQLite API. Run `node --test tests/canopy-dash-review.test.mjs` for purchase boundaries, replay, retries, persistence, and UTC rollover checks.

## Production integration still required

Bind the player to an authenticated wallet. The existing verifier records buys in private.tree_raffle_verified_buys with buyer, qualifies, qualifying_usd_cents, and finalized_at. The predicate in supabase/migrations/20260820214631_tree_knowledge_trial_wallet_security.sql is the reference for qualifying buys. Keep purchase recording outside the game.

Use durable wallet-bound runs, a round-specific 50,000 TREE reservation, and an idempotent daily settlement compatible with existing claim history. Existing Knowledge Trial submissions, resolution, and sudden death are quiz-specific. Game scores must have their own rules and winner records before an award enters the claim system. Decide the exact-tie rule before opening a funded round.
