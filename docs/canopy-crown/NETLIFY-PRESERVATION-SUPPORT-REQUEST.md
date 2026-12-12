> **Resolved December 10, 2026 — support request not sent and no longer needed.**
> Published `6b1ad934aa9c6a6325c3ae79` using the existing site database connection
> with a separate server-read-only review table. Removing only the two unused
> staging settings from Functions scope allowed exact reuse of every other backend.
> Values remain saved with Builds-only scope. See [release evidence](site-connection-release-20261210.json).
> The material below records the earlier investigation; it is not the next action.

# Netlify support request — ready to send, not sent

Subject: Preserve existing Functions when deploying one function after adding environment variables

Project: tree-token.xyz (Netlify name tree-token)
Site ID: aa62f324-b880-47d6-85b8-4ba0700ff5bf
Locked live deployment: 6b1abcb4f3db0ba3ad8f632f
Unpublished candidate: 6b1ac5255079bd801e886fe3

We are updating one GET-only function, canopy-wallet-review, to use two dedicated
Functions/Production environment variables. The candidate includes the complete
live inventory: 951 static paths, 65 functions and five schedules. The create-deploy
response requests uploads for all 65 function digests, including the 64 unchanged
functions. Our preservation guard stopped before uploading or publishing.

Can you provide either:
1. A supported way to retain the 64 existing function packages and their runtime,
   routes, rate limits and schedules while deploying the changed reader with its
   new environment settings; or
2. An authorized export of the exact deployed ZIPs listed below?

We recovered 54 unchanged packages with matching SHA256 hashes. We checked 449
release artifacts and 156 historical source references. Some original workflows
did not retain ZIPs. Rebuilding the recorded Canopy Dash source with the original
Node/tool versions produces different hashes because generated source comments
contain a random temporary build-folder name.

Please do not unlock, restore an older deployment, publish the incomplete
candidate, or alter existing shared environment settings. We need instructions or
package exports first. No secret values are included in this request.

Missing original packages (SHA256):

- treeforce89-dev: `af1bc6f03de12e0ee77b10cd118ab346e8f5fa3c9e92cb05ee8ed8a264532a63`
- treeforce89-scores: `8a1442286cc0d6c006dc99124fc14cb6e7b8a31241fa61a54c4bb331ff915dde`
- arcade-streak-milestones: `33e865b72e811394969508a307bb3065d60a09e228e868ae13d5466cd569d18f`
- treeforce-session-refresh: `ec2d81f416e67a33e42ccd59203ae2b33c5f6490667c373ab5385cba6c5ae718`
- arcade-completed-runs: `95d60aaacc0b7c9ec8ab09dc7cbe4afad92156e44ca261af1d72eb617b338f2e`
- arcade-events: `c0b93960cbfd4b6234ce8352b2dab617550494cc1ef008740f2217c6cdf20633`
- arcade-bnb-test: `47a003fa5e906c48adada91426c4b442a639202cc720e035bf077682216aa2be`
- root-rage-access: `42f0f9adbaae1ef2510a8f5a1fc2f8b021cb718a7d27510d0d6893e4801c68b0`
- grove-chess: `57de7e7aae737a5ecd5a013b39d7b2c9fbac7333f39ad748afc8161cb32a0c21`
- canopy-dash: `ded97c9cc077334e983694238528fb2cc56b692ad8fcd16a07b68f4819450471`
