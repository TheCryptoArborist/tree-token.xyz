# Canopy Dash daily Challenge review

From the repository root with Node 24, run `node scripts/canopy-dash-review/serve.mjs` and open the displayed loopback address. Each browser profile receives a fictional wallet ID. The $4.99 and $5 buttons add simulated verified buys. Play one ranked run, refresh while playing to resume, and check Daily standings after 30 seconds. Practice remains available. The run survives a service restart. Set CANOPY_REVIEW_DB to a temporary file to choose a separate rehearsal database.

The review uses one qualifying purchase in the current UTC day, a 30-second game, and one ranked run per simulated wallet per UTC day. The server timestamps each accepted input and computes the score using the same maze rules as practice. Standings order positive scores by points, time of the last scoring pickup, and number of accepted actions. An exact tie is shown as pending. A round with no positive score has no winner. The previous day's simulated award is 50,000 TREE. These rules are proposed settings for review.

The static Command Center destination opens practice at /dapp/canopy-dash/. Previous Knowledge Trial claims remain available from /dapp/#canopy-draw. The loopback server supplies the simulated purchases and SQLite API. Run `node --test tests/canopy-dash-review.test.mjs` for purchase boundaries, replay, retries, persistence, and UTC rollover checks.


## Wallet-backed Challenge

The canonical game uses the Command Center Sui wallet picker and a signed, single-use personal message. One finalized, allowlisted SUI-to-TREE swap worth at least $5 during the UTC day unlocks one 30-second ranked run per wallet. The verified-buy ledger is authoritative for indexed swaps. At sign-in, the game also scans the latest 20 wallet transactions for matching pool swaps. For a missing swap, the receipt checker verifies the exact pool, buyer, amounts and checkpoint, then values SUI spent using the last completed Coinbase SUI-USD one-minute candle preceding finalization.

The keeper closes each round at UTC rollover. A positive score wins on points, fastest elapsed time to that score, fewest moves, earliest absolute scoring time and finally ascending wallet address. Empty days pay no prize. The open-round check accounts for earlier Dash commitments and outstanding Knowledge Trial rounds. The shared contract reserves the actual 50,000 TREE at winner registration. A winning wallet simulates and signs its own claim, and a submitted claim digest can be reconciled after a refresh.

The additive database migration is `supabase/migrations/20261208131739_canopy_dash_ranked.sql`. The Netlify endpoint uses the existing server-only `TREE_RAFFLE_SUPABASE_URL` and `TREE_RAFFLE_SUPABASE_SECRET_KEY` settings. The funded database round opens ranked entry. Set `CANOPY_DASH_RANKED_ENABLED=false` to pause entry or `CANOPY_DASH_CLAIMS_ENABLED=false` to pause claims independently. The Fly keeper uses its existing operator and database settings with `KEEPER_CANOPY_DASH_ENABLED=true`. Its minute poll settles completed rounds before checking funding for the current day.

Install the locked dependencies with `npm ci --legacy-peer-deps`, `npm ci --prefix vendor/arcade-monthly`, and `npm ci --prefix keeper`. Run `node --test tests/canopy-dash-wallet.test.mjs tests/canopy-dash-review.test.mjs` and `node scripts/package-canopy-dash.mjs`. Use the isolated package, its route metadata, and the game assets in a current-inventory preservation release. Keep the old quiz claim route accessible.
