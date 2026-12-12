# TREE navigation audit · December 12, 2026

The [homepage](https://tree-token.xyz/) introduces the Community, [TREE Community](https://tree-token.xyz/community/#challenges) hosts the challenges and gallery entries, and [TREE Arcade](https://tree-token.xyz/play/) handles sign-in and records game progress. [NFTree.net](https://nftree.net/mint#mint) remains the shop. [My NFTrees](https://nftree.net/grove) opens owned artwork.

| Area | What changed | What to check on each release |
|---|---|---|
| Homepage | The mobile menu used to be the only Community route. The invitation now leads the main action grid. A plain-language purchase link appears in the opening sentence. | Confirm the challenge link is visible without scrolling and that buying and viewing owned NFTs have distinct destinations. |
| Arcade | Community now stays in the main navigation when the wallet link becomes a player profile. Monthly challenges links back from the wallet panel. | Test signed-out and matched accounts, wallet switch, expiry and return navigation. |
| Community | Gallery Curator features a signed, currently owned NFTree for the UTC month. Arcade Explorer requires three check-in days and a credited Passport game. | Verify opt-in, withdrawal, ownership loss and month rollover. Keep private progress on the Arcade origin. |
| NFTree shop | The phone header covered purchase details. The next-available route now shows the price and buy control together. TradePort remains available for a specific artwork. | Check the title, live price, wallet gate and TradePort link. No live purchase or transaction signing in this audit. |
| Command Center | The existing Community tab beside My NFTrees works, but its left edge starts at 768 pixels on phones. | Prioritize a visible mobile navigation shortcut or a clearly labeled overflow menu in the next Command Center pass. |

## Browser evidence

Chromium, 860 pixels high. Positions in CSS pixels. The check followed the homepage invitation to Community, opened Arcade sign-in, returned to challenges and followed the Command Center Community link. It also checked the shop independently.

| Width | Homepage invitation top | Arcade Community left | Shop header bottom | Purchase details top |
|---:|---:|---:|---:|---:|
| 320 | 495 | 199 | 218 | 236 |
| 390 | 391 | 234 | 218 | 236 |
| 820 | 380 | 554 | 142 | 156 |
| 1280 | 406 | 1004 | 80 | 96 |

Wallet and completion tests use simulated accounts and results. Browser widths do not establish native wallet behavior on iOS or Android. Challenge badges have no financial value. The editor, leaderboard and feed permissions remain independent.
