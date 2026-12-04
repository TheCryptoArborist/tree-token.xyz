# Draft provider clarification request — not sent

Subject: Snapshot coverage and isolated restore for a live app using a non-production database branch

Our Netlify site is `aa62f324-b880-47d6-85b8-4ba0700ff5bf` on a Pro team. The live
native game intentionally uses database branch
`feature/treeforce89-play-integration`, not the default production database branch.
Please do not reset, restore or otherwise change either database as part of this inquiry.

Using the documented GET branch endpoint with netlifydb_readonly and GET branches,
we confirmed the matching branch-list entry has that exact branch_id. GET snapshots
returned 24 snapshots on December 4, 2026 at 01:35 UTC, but none had that value as
source_branch_id. We have not selected a snapshot or performed a restore.

1. Does snapshot source_branch_id use the public branch_id, a physical Neon ID, or
   another identifier? What supported read-only surface establishes the mapping?
2. Are daily/on-publish backups limited to production as the backup guide states?
   What backup coverage exists for this specific non-production branch?
3. Does POST database/snapshot with explicit branch_id support this branch on our
   account? What retention/expiry, storage charges and access controls apply to
   that manual snapshot? What confirms it contains this branch's full data/schema?
4. The public OpenAPI restore body accepts branch_id, while the dashboard guide
   describes production-only replacement. Can an approved snapshot of this branch
   be restored into a new, separate target without modifying the source or
   production? What supported creation/restore sequence and permissions apply?
5. What provider settings, roles and recovery safeguards are included/excluded,
   and what recovery time or PITR guarantees apply? Is there a documented way to
   validate the isolated restore without deploying a public preview?

We are preparing a reviewed financial-schema migration and need a verifiable
backup/recovery plan first. Please provide documented procedures or account-specific
confirmation. We can supply redacted API observations through the authenticated
support case; no connection strings, tokens or application data are included here.
