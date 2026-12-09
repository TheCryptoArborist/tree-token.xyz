# Arboretum homepage review

The existing NFTree banner owns the Arboretum disclosure. It starts closed; Explore NFTrees and NFTree Rewards remain available. The drawer contains the official emblem and Item Shop art, four featured inventory icons, and the 20-item catalogue. No wallet or backend changes are needed.

The `arboretumRelease` object in `scripts/homepage-refresh.js` defaults to `coming`.

- **coming:** show Coming soon and the disclosure, with no entry link.
- **countdown:** set `startsAt` to an approved UTC ISO timestamp (ending in `Z`). An expired or invalid date does not enable entry.
- **live:** set `entryUrl` to the approved public HTTPS destination. The entry link remains visible when the disclosure is closed. Do not put a testing URL into public source.

The published Arcade source overlay (`production/arcade-organization-static/index.html`) and the legacy `play/index.html` no longer include an Arboretum listing. Historical snapshots are unchanged. When separately authorized to publish, start from the current verified production snapshot and preserve all unrelated paths, functions and schedules. Apply the targeted Arcade removal to the freshly captured live HTML rather than replacing any newer Arcade overlays. Include the four files in `assets/arboretum-home/` alongside the homepage source changes. This PR is not a production release.
