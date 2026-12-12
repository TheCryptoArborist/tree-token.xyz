> **Resolved December 10, 2026 — support request not sent and no longer needed.**
> Published `6b1ad934aa9c6a6325c3ae79` using the existing site database connection
> with a separate server-read-only review table. Removing only the two unused
> staging settings from Functions scope allowed exact reuse of every other backend.
> Values remain saved with Builds-only scope. See [release evidence](site-connection-release-20261210.json).
> The material below records the earlier investigation; it is not the next action.

# Published organizer connection diagnosis — December 10, 2026

Update: owner key setup is complete and metadata checks passed. Deployment is now
blocked on preserving existing function uploads; see [current blocker](STAGING-DEPLOY-BLOCKER-20261210.md). The setup instructions below are historical.

The authorized organizer session and role check pass in the main database. The
staging read RPC also passes under service_role and returns null (empty ledger).
The published reader fails because it reused TREE_KNOWLEDGE_TRIAL_SUPABASE_URL:
that setting resolves to the main project in production, and the staging project
only in deploy-preview/branch-deploy contexts. Its pinned-staging guard therefore
correctly rejects the production value.

Prepared source uses dedicated CROWN_STAGING_SUPABASE_URL and
CROWN_STAGING_SUPABASE_SECRET_KEY in Functions / Production. Authentication still
uses the original shared settings. Ten focused tests pass, including a regression
case where shared settings point to the main project but dedicated settings point
to staging. No database records, sessions, grants, or existing variables changed.

The dedicated URL variable has been added in Netlify for Functions / Production.
The dedicated secret is still missing.

**Not deployed yet.** Netlify redacts the existing staging secret even in the
exact-key API response, so copying it was refused by the setup assertion. The two
release attempts stopped before deployment. An earlier broad environment listing
was denied by automatic approval review; subsequent diagnostics queried only the
named URL settings and the relevant exact credential setting without logging it.

Required owner setup: on the existing Netlify site, add the secret variable
CROWN_STAGING_SUPABASE_SECRET_KEY with the existing staging project's server-side
secret key, Functions scope, Production context. Project: charuqbsxmrirpxciljn.
Do not use the public/anon key or the main database's key. Enter it directly in
Netlify, never in chat or source. No new project or hosting is required.

Once present, trigger canopy-staging-connection-fix from the updated source; do
not rerun an older failed commit. It checks
only dedicated variable metadata, then deploys only canopy-wallet-review with a
fresh inventory and preserves all static paths, other backend packages, schedules
and site settings. Existing environment variables are not listed or modified;
full environment-value hash comparison is intentionally omitted. Confirm the
organizer's real session then shows Staging database connected.

The historical backend-source parity command could not start because the root
workspace lacks @netlify/zip-it-and-ship-it. Only the isolated review handler was
packaged using the pinned vendor dependency; no archived backend is rebuilt.
