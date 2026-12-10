# Controlled Crown artwork demo — December 10, 2026

Built a static `/canopy-artwork-demo/` page derived from the isolated v20 Studio
preview. A prominent banner distinguishes this from earned ownership. Contender
and Champion buttons apply their approved frame and badge together; photo,
positioning and PNG export use the existing Studio rendering controls.

The demo-specific access adapter has no wallet import, network calls, session
reads, storage writes or grant delivery. It exposes static artwork choices only.
The main Profile Studio and authenticated reward reader are unchanged. The demo
is never imported by either. Other earned-only badge galleries are hidden and
locked. Download filenames explicitly identify the artwork demo.

Chromium verification at 1440 and 390 pixels passed:
- Switch Contender → Champion → Contender; the correct frame/badge stays selected.
- Download the frame for each tier and a composed PNG after uploading a sample.
- No wallet bridge, API or function requests; no browser storage writes.
- No horizontal overflow or uncaught page errors.

The checks use the actual demo module, with canonical public assets as fallback
for files absent locally. Photos remain in the browser. This verifies artwork
controls, not genuine reward earning or live delivery.

Build: `node scripts/canopy-crown/build-artwork-demo.mjs`.
Check: `node scripts/canopy-crown/check-artwork-demo.mjs`.

Peter previously confirmed the authenticated profile review displays no earned
Crown rewards, as expected from the empty official ledger. His artwork acceptance
on the new demo remains pending.

Published: https://tree-token.xyz/canopy-artwork-demo/
Locked deploy `6b1b0336dad4fa4947fed88f`, source `80d96ce`, workflow
`48633356241`. Release verification passed for all three added files and complete
existing static/backend/schedule/settings preservation.
