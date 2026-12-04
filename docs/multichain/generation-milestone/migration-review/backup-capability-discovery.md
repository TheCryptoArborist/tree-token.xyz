Latest result: [completed native snapshot inventory](native-backup-inventory.md).

# Hosted backup capability discovery — December 3, 2026

## Confirmed documentation and account facts

The connected Netlify team reports **Pro**, and the connected user has **Owner**
access. No credentials or application records were requested. The official
[backup/recovery guide](https://docs.netlify.com/build/data-and-storage/netlify-database/backup-and-recovery/)
(last updated September 1, 2026) states:

- Scheduled backups occur daily; Pro retains them 30 days.
- Publish backups retain the last 10 deploys on Pro, not a guaranteed number of days.
- Automatic backups and dashboard restore operate on the production database branch.
- A locked deploy receives its publish backup at publication, not at build time.
- Site rollback does not roll back the database.
- Dashboard restore replaces production data/schema, losing later changes, and requires Team Owner.

**The native game's branch is `feature/treeforce89-play-integration`.** None of
those production backup guarantees establishes coverage for this pinned branch.
Do not equate the live site's publication with use of the production DB binding.

The current [public OpenAPI](https://open-api.netlify.com/swagger.json) documents:

| Operation | Documented behavior |
| --- | --- |
| GET database/snapshots | List site snapshots with source_branch_id, created_at, expires_at and timestamp |
| POST database/snapshot | Explicit branch_id selects snapshot source; omission defaults to production |
| POST database/branch | branch_id plus explicit parent_branch_id; omission of parent defaults to production |
| POST database/snapshot/{id}/restore | Explicit branch_id selects restore target; omission defaults to production |

Relevant schema excerpts and whole-source hash are in `backup-api-reference.json`.
The skill's older deploy_id terminology differs from this current branch_id API.
The dashboard guide's production-only flow and API's explicit branch target need
separate treatment. A documented parameter does not prove this account's ability
to restore a native-branch snapshot into a separate target. No POST/DELETE was run.
No arbitrary point-in-time recovery retention/SLA is established by these sources.

## Native-branch snapshot inventory

Added `.github/workflows/native-backup-inventory.yml` and
`scripts/multichain/check-native-backup-inventory.mjs`. The script performs exactly
one documented GET using the existing GitHub audit secret. It has no database
connection or mutation code. Only exact pinned-branch snapshot IDs and dates are
retained; arbitrary metadata, other-branch records and credentials are excluded.
Three tests passed for projection, empty inventory and malformed data rejection.
A listing never marks coverage or restore verified, even if snapshots exist.

The push containing the inventory workflow is
`1341afb824b34f435d4c74294085f6cad23881c1`. At this milestone's check, GitHub had not
registered an Actions run for that push (workflow lookup returned HTTP 404; commit
run list was empty). This is not a Netlify API failure or an empty snapshot list.
That historical status is superseded by the linked completed inventory. Do not mark the backup gate complete.

## Review-packet correction and remaining requirements

The Netlify Database skill's house rule says: "Schema changes reach hosted
databases only as committed migration files applied by the deploy." The earlier
packet's direct-owner SQL session is therefore only a local rehearsal model,
not the chosen hosted mechanism. A reviewed release mechanism must demonstrably
target the pinned native branch and preserve the live site; never put this SQL in
auto-detected migration directories until that targeting is proven. Do not change
the native connection or historical root build to satisfy a generic setup guide.

Next: obtain the redacted snapshot-listing run result, then resolve native-branch
retention and separate-target restore semantics through documented provider
surfaces. Prepare the exact source snapshot, target branch, cost/access handling
and validation plan before proposing a hosted rehearsal. Owner access does not
prove a successful restore. Existing backup IDs, their validity, protected access,
recovery timing and operator assignments remain unverified. No snapshot creation,
restore, branch creation, migration, deployment or payment interruption occurred.
