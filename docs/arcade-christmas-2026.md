# Tree Arcade — Christmas Grove 2026

## Design decision

Keep the growing grove and the Advent calendar together. Each accepted saved attendance date adds one tree to the grove and opens the matching calendar door. December 1–24 count down to Christmas, December 25 has a special Tree Hero illustration, and December 26–31 appear in a separate Winter Bonus group. The whole December attendance month still has 31 dates.

This is an Advent countdown with a Christmas Day finale, not a dated reenactment of The Twelve Days of Christmas. The traditional Christmas season starts on December 25 and continues through January 5, before Epiphany on January 6. Reference: https://www.churchofengland.org/liturgy/common-worship/calendar-and-date-easter-and-other-variable-dates

## Artwork and identity

Every date uses a finished transparent illustration with a recognizable traditional Christmas or winter subject. The green branching Tree Hero emblem, purple trunk accents and gold trim connect the set to the TREE website. Garden Bot appears at the toy workshop on December 20; Tree Hero appears on December 25 and December 31. These character images use the website and supplied hero artwork as references.

Opened doors have short visible subject labels and accessible full date/status names. Future and missed dates do not receive earned artwork. Selecting a saved door opens its larger illustration. The full-resolution PNG sources are preserved; the site's existing Image CDN serves 256px grove/calendar images and 768px feature images, using contain sizing and transparent WebP delivery.

| December date | Illustration | Calendar group |
|---|---|---|
| 1 | Christmas Lights | Christmas countdown |
| 2 | Christmas Wreath | Christmas countdown |
| 3 | Gingerbread Grove | Christmas countdown |
| 4 | Christmas Stockings | Christmas countdown |
| 5 | Golden Bells | Christmas countdown |
| 6 | Snowman’s Rest | Christmas countdown |
| 7 | Reindeer Grove | Christmas countdown |
| 8 | Candy Cane Crossing | Christmas countdown |
| 9 | Holly & Berries | Christmas countdown |
| 10 | Nutcracker Sentinel | Christmas countdown |
| 11 | Snowflake Wishes | Christmas countdown |
| 12 | Christmas Bows | Christmas countdown |
| 13 | Giftwood | Christmas countdown |
| 14 | Winter Lantern | Christmas countdown |
| 15 | Drummer’s Branch | Christmas countdown |
| 16 | Mistletoe Magic | Christmas countdown |
| 17 | Turtle Doves | Christmas countdown |
| 18 | Christmas Angel | Christmas countdown |
| 19 | Cocoa Hearth | Christmas countdown |
| 20 | Garden Bot’s Workshop | Christmas countdown |
| 21 | Caroling Grove | Christmas countdown |
| 22 | Poinsettia Protector | Christmas countdown |
| 23 | North Star | Christmas countdown |
| 24 | Christmas Eve Sleigh | Christmas countdown |
| 25 | Tree Hero Christmas Tree | Christmas Day finale |
| 26 | Boxing Day Glow | Winter Bonus |
| 27 | Moonlit Frost | Winter Bonus |
| 28 | Winter Wishes | Winter Bonus |
| 29 | Evergreen Resolve | Winter Bonus |
| 30 | Golden Countdown | Winter Bonus |
| 31 | Midnight Celebration | Winter Bonus |

## Attendance behavior

The existing wallet-bound, server-supplied attendance snapshot remains the sole source for saved dates, streaks and timers. The visual redesign does not award attendance, add badge eligibility, request wallet signatures or initiate payments. A new confirmed check-in plants one tree. A confirmed lapse shows the existing ember patch while retaining saved trees. A verified recovery can play the existing rain effect, now visible because December no longer hides the grove scene. Reduced-motion settings retain the existing behavior. Sign-out and account switching clear the prior wallet's earned artwork.

The main calendar counts saved dates 1–25. The Winter Bonus counts dates 26–31. The grove's monthly count and real streak cover the complete existing attendance rules, including month-boundary streak continuity.

## Source and release scope

Published presentation changes are limited to:

- scripts/arcade-advent-grove.js
- scripts/arcade-attendance-forest.js
- styles/arcade-organization.css
- play/advent-preview/index.html
- styles/arcade-advent-preview.css
- assets/arcade-seasonal/christmas-2026/day-01.png through day-31.png

scripts/build-feature-preview.mjs includes the new illustrations in future source previews. The separate Christmas release helper captures current production, retains all unrelated static files and complete backend/provider/runtime/schedule records, and requires candidate-bound browser evidence before publication. Current production release identifiers and hashes belong in the publication record, not this design document.

## Guidance consulted

Fresh MystenLabs/skills README, frontend-apps/SKILL.md, frontend-apps/non-react.md and frontend-apps/queries.md were read for this work. The existing pinned wallet integration and attendance service were retained. Netlify deployment and Image CDN guidance were checked for the preservation release and same-origin image sizing. Artwork was generated with the built-in image-generation tool; exact prompts and image hashes are recorded separately.
