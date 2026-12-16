# TREE Community handoff · Get SUI

Continue in TheCryptoArborist/tree-token.xyz on branch feat/tree-sui-bridge. This is a review candidate for /bridge/ based on main at b7b7017. The site and dashboard have concurrent work. Reconcile against the latest Community branch before integration. The older tree-bridge repository is a different Axelar project for outbound TREE. Leave its launch lock intact.

## Send from Sui

Use the arrows between the swap fields on an EVM pair to swap native SUI to any of the 18 EVM assets in src/chains.json. Connect a Sui mainnet Wallet Standard account supporting sui:signAndExecuteTransaction. On mobile use a compatible wallet browser. Enter the receiving EVM address separately. Changing direction clears inputs and local wallet selection. No Solana destination is offered.

Reverse swaps use a 100 SUI test cap, 1% slippage, a 60-second quote lifetime and a 0.1 SUI gas budget ceiling. The SDK prepares a transaction which the Sui mainnet GraphQL service simulates before the wallet prompt. The 12 Fast MCTP pairs use the EVM referral address. The six BNB Smart Chain and Robinhood pairs use Blink with the Sui referral address. All require 10 bps. Actual settlement, wallet compatibility and referral collection remain unverified for reverse swaps. Review on-chain payload validation and pending transaction recovery before production.

After npm run build use npm run test:reverse with TREE_SUI_SIMULATION_PAYER set to a public Sui mainnet address holding at least 10 SUI plus gas. This uses 10 SUI for each unsigned simulation and a mock wallet that declines the request. No secret keys are needed. Run the inbound suite separately with npm test.

## Review the user journey

1. Add **Get SUI** to the dashboard’s buying choices in the current Community layout. The preview script demonstrates an entry in .dashLinks. Confirm the placement with the Community owner before changing shared navigation.
2. Keep users on the canonical origin at /bridge/. The page uses the homepage navigation from src/navigation.js, the Community header as a fallback, its footer, official logo and /community/brand.css. The swap panel has its own Shadow DOM styling. Match any newer navigation or theme in the active site work.
3. Connect the sending wallet separately. The Sui recipient can be entered or chosen using an available Sui wallet. Community sign-in is not swap authorization. If adding a shortcut to use the active Community account, make it opt-in and show the full address for confirmation. Do not mutate shared wallet state or sign-in tickets, associate trading activity with member profiles, or publish transaction history.
4. Check the minimum received, fees and full recipient on the form. The Swap button runs the transaction checks and requests wallet confirmation directly. Approval and swap are separate actions. Track a submitted swap on Mayan. Return via TREE Community → My Dashboard.

## Build and test

From bridge-app with Node 24 run npm ci and npm run preview. This builds dist/bridge/ and copies the Community stylesheet, logo and a dashboard HTML example into dist for review. The example is only a placement reference and needs the rest of the site for dashboard functionality. Serve dist locally for layout review. Mobile wallet links require HTTPS. For integrated staging overlay only dist/bridge/ onto a current full site preview and add the link to that preview’s actual dashboard. Never publish this small dist as the entire site. Root builds and production workflows are unchanged.

Run npm test after building with TREE_SIMULATION_PAYER set to a funded public Solana mainnet address for unsigned SOL transaction preparation. Set SIMULATE_USDC=1 to also simulate a 10 USDC transaction using this public address on Solana mainnet. The SDK signs only its temporary CCTP account. The wallet signature remains empty. Never use a private key. Tests request live quotes with synthetic recipients, use mock wallet transports, and decline before submitting the swap. The SDK can require an RPC simulation. A real wallet on the review origin can move real money. No funds are required for visual review.

## Current evidence and release work

- Mayan 16.2.0 routes 21 inbound pairs and 18 reverse pairs. See src/chains.json. Per-swap test caps remain in src/app.js. Review limits, 1% slippage and gas disclosures with the owner. UI caps are not on-chain enforcement.
- Live Ethereum ETH, Base USDC and Solana SOL swaps paid the Sui referral address. Earlier Solana USDC swaps used Blink. Their voucher status is unresolved. Solana USDC on Fast MCTP has passed an RPC simulation. Verify real wallet signing and settlement separately. Test mobile return paths, real wallet prompts, account switching, stale quotes, cancellations, errors, recovery after reload and accessibility before release.
- For the 21 inbound pairs keep 10 bps on all routes. Fast MCTP uses the Sui address on 15 routes, including SOL, Solana USDT and Solana USDC. There is no Blink fallback for Solana. Blink uses the EVM address on six BNB Smart Chain and Robinhood Chain routes. The public recipients are in src/index.html. Confirm them independently before release.
- The owner already emailed Mayan. Do not resend. There is no API key in this build. Confirm Blink attribution and voucher redemption with Mayan for the six remaining routes and the prior Solana test where the sender was also the referrer. See https://docs.mayan.finance/architecture/blink#referrer-fees . Do not assume recorded fees are claimable. Keep credentials out of this public repository, browser bundles, URLs shown to users and logs. Plan server-side authenticated quoting with allowlisted inputs and rate limits if required. Verify fee accrual and redemption before enabling Blink in production.
- Review wallet payload validation, third-party dependencies, RPC availability and privacy, and the site security policy before launch. Allow https://explorer-api.mayan.finance in connect-src for automatic tracking. Review duplicate submission protection before wider use.
- Follow AGENTS.md, docs/tree-community-direction.md and the latest production/README.md. Capture the current locked Netlify inventory and preserve all unrelated files, functions, configurations and schedules. Coordinate one release with the Community work, wait for queued builds, verify the new inventory and test the canonical origin. This branch neither modifies shared site files nor deploys the bridge.

## Automatic tracking

Both directions check [Mayan clientStatus](https://docs.mayan.finance/build/track-transactions) for the matching public transaction ID. The widget checks every two seconds initially and slows down after two minutes. It pauses in hidden tabs and retries temporary errors. COMPLETED displays the actual output when available. REFUNDED displays the refund separately. No lookup failure proves a swap failed.

The current tab stores up to ten pending transaction IDs and timestamps per direction in sessionStorage for reload recovery. Checks stop on settlement or after 24 hours. Dismissing a banner preserves the history link while the page is open. Run node tests/status.cjs for the offline state transitions.

## Presentation checks

Run node tests/branding.cjs and node tests/status.cjs after building. The navigation is a local adaptation of the homepage component with canonical links for staging. Reconcile future updates with the shared site navigation and avoid mounting two headers. The ten local PNGs use the logo URLs from Mayan token metadata in src/tokens/sources.json. Allow bundled data images plus https://tree-token.xyz for the shared header assets. Done closes the receipt. The optional TREE link opens the separate Sui swap page and passes no wallet or transaction data.

## The Living Bridge

Deploy both living-bridge.webp and living-mobile.webp with the complete dist/bridge/ directory. The responsive picture uses the mobile composition up to 600 CSS pixels. The scene in the receipt mirrors the banner. The beam follows the direction of the pending swap, and Mayan COMPLETED lights the golden canopy. Checking and refund states do not trigger the completion effect. The operating system's reduced-motion setting disables the movement. Get TREE opens the existing /dapp/#swap in a separate tab and never initiates a purchase.
