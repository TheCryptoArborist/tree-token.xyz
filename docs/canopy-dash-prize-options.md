# Canopy Dash prize options on Sui

An unscheduled UTC day defaults to 50,000 TREE. The prize asset is independent of the $5 SUI-to-TREE purchase used for entry. Each round stores its coin type and exact amount when it opens. Claims for past rounds use that snapshot.

## Choose a future round

Use the project operator's database connection. Read the eligible mainnet coin types with `select symbol, decimals, coin_type from private.canopy_dash_assets order by symbol`. Call `public.canopy_dash_schedule_prize_v1(p_day, p_coin_type, p_amount)` with a future UTC date, the full allowlisted coin type, and the amount in whole-token units as a decimal string. Read the returned label back before announcing the round. Repeating the call can revise a future round until its UTC day begins or the keeper has opened it.

## Fund the prize

The existing Sui prize pool is `0x4b46d5f0543b6c036641875145b86d792f858b4315ddc08cc97d4619202438d9`. Use the package `0xf732666a9e373afc1058229a9d6c46cd58ad401471e0c55362b0accca54ae00e`, function `prize_pool::deposit<T>`, with the pool object and a coin of the selected type and amount. This typed deposit credits the pool's available balance. The historical questionnaire funding button deposits TREE only. A SUI deposit also requires SUI for gas. The funding wallet signs the deposit.

The keeper opens the round when that coin's unreserved pool balance covers the day's prize and earlier outstanding commitments in that asset. A scheduled round with insufficient funds stays closed. The public leaderboard API returns the round's prize to the game. The winner signs one claim on Sui and the service verifies the coin type, day, amount, and winning wallet.
