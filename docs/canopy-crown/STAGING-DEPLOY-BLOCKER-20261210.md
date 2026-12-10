# Staging reader deployment attempt — December 10, 2026

Owner confirmed saving CROWN_STAGING_SUPABASE_SECRET_KEY. Run 48580654921
(source cf8d09e) passed the exact-setting metadata gate: both dedicated keys exist
for Functions / Production, and the URL matches the staging project. The secret
was not read or logged. Ten targeted tests passed and the review function built.

Deployment did **not** complete. Netlify candidate 6b1ac5255079bd801e886fe3 requested
uploads for every function digest (64 unchanged functions plus the changed
canopy-wallet-review package). The release guard stopped at “Existing function
upload forbidden” before uploads or the publication lock switch. The report
confirmed productionPreserved=true and productionChanged=false. Live baseline
remains 6b1abcb4f3db0ba3ad8f632f: 951 static paths, 65 backend records, five schedules.
Do not claim the real organizer staging connection has passed: the old reader is
still deployed.

Recovery investigation:
- 38 existing function ZIPs in this workspace match the live SHA256 digests.
- GitHub artifact 14956633077 (recovered-live-function-packages) contains ten more
  matching ZIPs. They were hash-checked and saved only in ignored local
  .netlify/preserved-functions. No package was executed or uploaded.
- Sixteen unchanged packages remain unavailable in those archives, plus the
  intentionally replaced tournament reader. The new reader package is available.
- The repository's main tree also lacks those remaining ZIPs. The repository's
  artifact catalog was inspected; the earlier recovery artifact itself records
  the same older missing functions.
- The documented Netlify function search returned no package metadata; read-only
  checks for per-deploy/function download endpoints returned 404.

Next prerequisite: obtain byte-identical archives for the remaining unchanged
functions, or establish a documented Netlify mechanism for retaining them through
this environment-changing deployment. Do not remove the preservation guard,
replace current production with the historical root snapshot, rebuild unrelated
functions speculatively, or ask the owner to enter the key again. Once all bytes
are available, extend the release to accept only SHA256-matching existing uploads
and verify all runtime/configuration/schedule records before publication.

A real authenticated organizer check remains pending after successful publication.
No entries, payments, official scores, payouts, or rewards were enabled.
