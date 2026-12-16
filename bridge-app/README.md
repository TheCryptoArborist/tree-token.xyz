# TREE Community handoff · Get SUI

Continue in TheCryptoArborist/tree-token.xyz on branch feat/tree-sui-bridge. This is a review candidate for /bridge/ based on main at b7b7017. The site and dashboard have concurrent work. Reconcile against the latest Community branch before integration. The older tree-bridge repository is a different Axelar project for outbound TREE. Leave its launch lock intact.

## Review the user journey

1. Add **Get SUI** to the dashboard’s buying choices in the current Community layout. The preview script demonstrates an entry in .dashLinks. Confirm the placement with the Community owner before changing shared navigation.
2. Keep users on the canonical origin at /bridge/. The page uses Community’s actual header, footer, official logo and /community/brand.css. The swap panel has its own Shadow DOM styling. Match any newer navigation or theme in the active site work.
3. Connect the sending wallet separately. The Sui recipient can be entered or chosen using an available Sui wallet. Community sign-in is not swap authorization. If adding a shortcut to use the active Community account, make it opt-in and show the full address for confirmation. Do not mutate shared wallet state or sign-in tickets, associate trading activity with member profiles, or publish transaction history.
4. Review the minimum received, fees and full recipient before signing. Approval and swap are separate actions. Track a submitted swap on Mayan. Return to My TREE through the header.

## Build and test

From bridge-app with Node 24 run npm ci and npm run preview. This builds dist/bridge/ and copies the Community stylesheet, logo and a dashboard HTML example into dist for review. The example is only a placement reference and needs the rest of the site for dashboard functionality. Serve dist locally for layout review. Mobile wallet links require HTTPS. For integrated staging overlay only dist/bridge/ onto a current full site preview and add the link to that preview’s actual dashboard. Never publish this small dist as the entire site. Root builds and production workflows are unchanged.

Run npm test after building with TREE_SIMULATION_PAYER set to a funded public Solana mainnet address for unsigned SOL transaction preparation. Never use a private key. Tests request live quotes with synthetic recipients, use mock wallet transports, and decline before submitting the swap. The SDK can require an RPC simulation. A real wallet on the review origin can move real money. No funds are required for visual review.

## Current evidence and release work

- Mayan 16.2.0 routes 21 source pairs on nine networks into native SUI. See src/chains.json. Per-swap test caps remain in src/app.js. Review limits, 1% slippage and gas disclosures with the owner. UI caps are not on-chain enforcement.
- The original test page completed three live swaps. Ethereum ETH and Base USDC paid the Sui referral address. Solana USDC delivered SUI and showed 10 bps, but voucher collection is unverified. The branded version has simulated wallet coverage only. Test mobile return paths, real wallet prompts, account switching, stale quotes, cancellations, errors, recovery after reload and accessibility before release.
- Keep 10 bps on all routes. Fast MCTP uses the Sui address on 14 routes, including SOL and Solana USDT. Blink uses the EVM address on six and the Solana address on Solana USDC only. The public recipients are in src/index.html. Confirm them independently before release.
- The owner already emailed Mayan. Do not resend. There is no API key in this build. Confirm Blink attribution and voucher redemption with Mayan for the seven affected routes, including the prior test where the sender was also the referrer. See https://docs.mayan.finance/architecture/blink#referrer-fees . Do not assume recorded fees are claimable. Keep credentials out of this public repository, browser bundles, URLs shown to users and logs. Plan server-side authenticated quoting with allowlisted inputs and rate limits if required. Verify fee accrual and redemption before enabling Blink in production.
- Review wallet payload validation, third-party dependencies, RPC availability and privacy, and the site security policy before launch. The widget currently links out for tracking. Add resilient pending, failed and refund states and duplicate submission protection before wider use.
- Follow AGENTS.md, docs/tree-community-direction.md and the latest production/README.md. Capture the current locked Netlify inventory and preserve all unrelated files, functions, configurations and schedules. Coordinate one release with the Community work, wait for queued builds, verify the new inventory and test the canonical origin. This branch neither modifies shared site files nor deploys the bridge.
