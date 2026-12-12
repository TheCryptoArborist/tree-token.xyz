# Profile Studio integration preview — December 10, 2026

Built `production/canopy-profile-review/` from the current v16 Profile Studio
source and profile-border-fit page. Production Profile Studio sources, wallet
bridge, dependencies and artwork were left unchanged. No release or hosted writes.

The additive access wrapper delegates wallet and monthly/NFT access to the existing
adapter. It reads Crown rewards from the existing candidate `/api/canopy-crown`
contract with the shared Arcade session. It checks wallet identity, session expiry,
asset allowlist and response generation; stale responses cannot restore access
following a wallet change. Errors and sign-out clear Crown choices. Export refreshes
ownership and aborts if the selected badge/frame loses access.

The preview adds an earned Crown badge group and earned frame options. Approved
artwork is reused. Existing photo, cropping, other badges and ordinary border
controls remain in the generated page. The builder makes a separate module;
it does not patch the published Profile Studio module.

Verification:
- 19 unit/integration tests passed: new wrapper, selection, existing Studio access
  and existing Studio sign-in.
- Chromium fixtures at 1440 and 390 pixels: two earned badge choices, Champion
  frame plus badge selection, PNG export, no horizontal overflow, unavailable
  reward service clearing, sign-out clearing and no uncaught page errors.
- Browser fixtures use synthetic wallet and ownership responses, not real grants.
  Some unrelated legacy gallery images are not present in the local fixture asset
  mapping; this is not a full visual or complete asset signoff of the site.

Rebuild: `node scripts/canopy-crown/build-profile-preview.mjs`.
Browser harness: `node scripts/canopy-crown/check-profile-preview.mjs` (uses the
workspace Chromium/Playwright installation). Generated route: `/canopy-profile-review/`.
This route is not published; do not present it as a live link.

Remaining: deploy an authenticated read-only reward endpoint with the real official
ledger, verify the empty/earned states with real sessions in a hosted isolated
preview, and validate full asset inventory before public release. Test-run approvals
must never create these grants. O3 remains open. Reward ownership restores from
server records; equipment preference synchronization across devices is not added.

## Published follow-up

The initial local v16 baseline was superseded before publication by the verified
live v20 module, HTML and access adapter archived in production/canopy-profile-baseline.
Desktop/mobile fixtures passed again, with missing local assets fetched from the
canonical site. Existing main Profile Studio remains byte-for-byte unchanged.
The isolated preview is now published at https://tree-token.xyz/canopy-profile-review/.
The wrapper uses the direct `/.netlify/functions/canopy-crown-rewards` URL, so no
shared redirects changed. Release evidence is profile-review-release-20261210.json.
Real-wallet acceptance remains pending. The official ledger is empty; expected
signed-in message is “No Canopy Crown rewards earned yet.”

Earlier release attempts stopped before publication on dependency/HTML hash
checks; one queued run was cancelled by workflow concurrency. The final corrected
workflow 48630628406 passed all release checks. No earlier snapshot was restored.
