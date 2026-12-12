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

## Champion opening and optional badge revision

At Peter's request, edited the original Champion frame using image generation to
remove the belt and its embedded medallions. Gold laurels and purple accents stay;
a small gold crown sits at the top. New alpha PNG is demo-only `champion-open.png`;
the official reward asset has not been replaced. Verified transparent center and
lower portrait opening.

Both demo tiers default to no badge. The visible Show badge checkbox enables a
180-pixel badge (previous default 280) near the lower-right rim. The size control
can shrink to 120 pixels. Gallery selection also enables the checkbox. Toggling
it off removes the badge and leaves photo/frame controls available.

Desktop 1440 and mobile 390 browser checks passed: default-off, optional toggles,
180-pixel size, tier switching, photo and frame downloads, no overflow, no wallet
or API requests and no browser storage writes. Mobile render visually inspected.

Revision published successfully: deploy `6b1b070c67298a179cf893c0`, workflow
`48636567700`, source `53ae18d`. Four demo asset checks and complete unrelated
site/backend/settings preservation passed.

## Bottom-rim championship belt revision

At Peter's request, restored wrestling identity as a compact curved belt within
the bottom rim, replacing TREE TOKEN • SUI there with CHAMPION and two small green
tree side plates. The portrait aperture remains clear. Gold laurels, the top
crown and purple gems remain. New demo-only asset: champion-belt-rim.png.

Desktop 1440/mobile 390 checks passed for tier switching, optional smaller badges,
photo/frame PNG export, no wallet/grant requests, no storage writes and no overflow.
Mobile composition visually inspected. Image center and lower portrait region
have zero alpha. Official reward artwork remains unchanged pending approval.

Bottom-rim belt published: `6b1b08ba9463b0190d322016`, workflow `48637971667`,
source `360a0d8`. Live asset and full site preservation checks passed.

## Contender-only bottom ribbons

Published source `6fecfef`, workflow `48639770320`, locked deploy
`6b1b0af096b5ea57c9e329ef`. Ribbons fit over the Contender lower rim,
leaving the tournament title visible. Selecting Champion clears the ribbon
and hides its controls; the bottom championship belt stays visible.
Both widths (1440 and 390), tier switching and PNG exports passed.
No wallet/API requests or storage writes. Existing 67 functions and five
schedules preserved; only isolated demo assets changed.
