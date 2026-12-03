# Production evidence refresh

December 3, 2026. Read-only observation; no activation or publication.

Current site metadata identifies locked/ready deployment
`6b0e5b1ed022077adfd5346b`. Its native `treeforce89-dev` record still matches the
reproduced 1,753,757-byte archive at SHA-256
`af1bc6f03de12e0ee77b10cd118ab346e8f5fa3c9e92cb05ee8ed8a264532a63`.
The existing verifier also confirms Node 22, streaming invocation, bootstrap/API
versions, the native route and rate limit. Site metadata reports 62 functions and
five schedules. This is a focused metadata check, not a complete static/backend
preservation inventory or current provider/environment verification.

The existing read-only database audit completed successfully in
[GitHub run 47178069122](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47178069122)
at source commit `573ecf2800ebbc91cb37c3f8eb3451cb5448909f`.
It verified the pinned database identity
`df2f0abee059d9898495a125018fa0a291d50b9050c0d4557231f409bed53065`
on the existing `feature/treeforce89-play-integration` branch using the
`netlifydb_readonly` role. The native package selects this isolated binding,
not the deployment metadata's default `production` database branch.

All seven native catalog comparisons passed: columns, constraints, indexes,
triggers, policies, row security and required tables. PostgreSQL reported version
180007. The audit read zero application rows, applied no migration and verified
the same locked deployment before and after. The final independent site lookup
also reported the same published deployment.

None of the seven proposed shared tables enumerated by this audit are present.
That list covers native account/run mappings, native paid recovery/payment records,
and shared payment/claim/event tables. It does not enumerate every newer BNB,
reservation, resolution or checkpoint proposal, so their presence/permissions are
not independently established by this report. Do not interpret catalog success
as shared-schema readiness.

The live native status endpoint, called with its documented same-origin POST,
returned HTTP 200: four native tables ready, isolation verified, native payment
schema ready and existing native payments enabled. Its GET request correctly
returned HTTP 503 under the method guard; this is not evidence of an outage.
This status check does not exercise a wallet, payment or game, and does not enable
shared BNB continues. No changes were made to the working native payment flow.

Artifact download was denied by the artifact blob endpoint; the identical JSON
printed by the successful hosted audit was retrieved from completed workflow
logs and saved as `database-audit.json`. No credentials were extracted or stored.
A direct Node fetch to the site was refused in this environment; the supported
curl path succeeded. These transport issues did not prevent the evidence checks.

Historical evidence is retained unchanged. Neither package equality nor catalog
compatibility establishes shared-schema readiness, effective runtime binding,
release-policy approval or cross-instance legacy-writer drain. No observation here
is a short-lived live request authorization.

## Release gates after this refresh

| Gate | Result |
| --- | --- |
| Published native package/runtime/route identity | Fresh metadata and archive comparison pass. |
| Pinned native database catalog | Fresh read-only hosted audit passes. |
| Existing native service status | Ready, with existing native payments enabled. |
| Shared schema, permissions and migration | Not ready; seven audited shared tables absent, newer proposals need full enumeration/rehearsal. |
| Fresh ownership provider | Source adapter tested; deployed uncached client/provider not wired or verified here. |
| Approved frontend/release policy | No reviewed shared release binding issued; full current frontend inventory not captured. |
| Cross-instance legacy writer drain | Not performed; native payments remain running. |
| Restricted recovery login | Still an implementation gate for expired sessions after ownership loss. |

These reports are durable audit evidence, not `verified:true` inputs for the
five-second authorization window. Never restamp their observation times or use
the native package digest as proof that the proposed shared package is deployed.
No proof-provider implementation, cutover or activation is included here.

## Validation and next work

46 runtime/archive, release-authorization and composition guard tests passed
(`guard-tests.txt`). The hosted audit also passed its disposable-database audit
checks before accessing the pinned read-only database. Its result and commit are
recorded in `database-audit-run.json`. Historical evidence remains unchanged.

Next: consolidate the currently separate shared-schema, reservation/resolution
and checkpoint proposals into a complete reviewed migration/rehearsal inventory.
Verify dependency order, least privileges, existing native table preservation,
backup/rollback and every pending-payment path locally before proposing any
hosted schema operation. Production migration and activation remain separate
reviewed steps. Refresh full production inventory and lock again before any
future publication; this focused report is not a preservation baseline.
