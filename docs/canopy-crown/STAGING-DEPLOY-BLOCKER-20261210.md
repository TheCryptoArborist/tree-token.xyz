> **Resolved December 10, 2026 — support request not sent and no longer needed.**
> Published `6b1ad934aa9c6a6325c3ae79` using the existing site database connection
> with a separate server-read-only review table. Removing only the two unused
> staging settings from Functions scope allowed exact reuse of every other backend.
> Values remain saved with Builds-only scope. See [release evidence](site-connection-release-20261210.json).
> The material below records the earlier investigation; it is not the next action.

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

Latest recovery result: **54 of 64 unchanged packages verified**. Read-only
[run 48585142297](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/48585142297)
inspected 449 release artifacts with zero download errors and retained 50 exact
packages in artifact 16424113031. Historical Git blobs supplied four additional
matches: arcade-growth, canopy-access, arcade-social and arcade-campaign.
Machine-readable provenance and the ten remaining names/digests are in
[package-recovery/summary.json](package-recovery/summary.json),
[artifact-scan.json](package-recovery/artifact-scan.json) and
[git-archive-matches.json](package-recovery/git-archive-matches.json).
No deployment or authenticated organizer verification has occurred since this
recovery. Repeating the same archive scan is unlikely to resolve the remaining gap.

Earlier recovery investigation:
- 38 existing function ZIPs in this workspace match the live SHA256 digests.
- GitHub artifact 14956633077 (recovered-live-function-packages) contains ten more
  matching ZIPs. They were hash-checked and saved only in ignored local
  .netlify/preserved-functions. No package was executed or uploaded.
- At that stage, sixteen unchanged packages remained unavailable in those archives, plus the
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

## Follow-up: source recovery exhausted for the current evidence

An expanded read-only Git scan checked 156 relevant historical references and 82
unique ZIP objects; none matched the remaining ten digests. The archived source
parity check now passes for all 38 archived executable payloads, public routes,
and five schedules after installing locked dependencies and making the existing
vendor TypeScript peer available locally. No dependency manifests were changed.

Two isolated Canopy Dash builds from its recorded release commit, using the same
Node 24.22.3 and locked vendor dependencies, produce different hashes. Their only
different payload is the handler; normalizing the random temporary build-folder
name makes the payloads equal. Neither ZIP matches the live digest. Neither was
uploaded. This demonstrates a reproducibility problem, not proof of parity with
the inaccessible live ZIP.

The next actionable prerequisite is a supported Netlify preservation mechanism
or export of the ten original packages. A [support request](NETLIFY-PRESERVATION-SUPPORT-REQUEST.md)
is prepared but has not been sent. Repeating the same scan or blindly rebuilding
unrelated handlers is not a resolution. Production and real organizer connection
verification remain pending; the owner's secret does not need to be entered again.
