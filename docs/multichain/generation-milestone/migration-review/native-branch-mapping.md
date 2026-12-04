# Native backup source binding — December 3, 2026

[Read-only run 47244692843](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47244692843)
succeeded. Five projection/identity tests passed locally and in the workflow.
The redacted report is `native-branch-mapping.json`.

At 7:35 PM Chicago, the explicit readonly native binding and exactly one entry
from the documented branch-list endpoint matched pinned database identity
`df2f0abee059d9898495a125018fa0a291d50b9050c0d4557231f409bed53065`.
That entry's branch_id is `feature/treeforce89-play-integration`, identical to the
logical branch name. The snapshot endpoint returned 24 site snapshots, none with
that source_branch_id. No alternate physical provider ID has been verified.

This narrows the uncertainty: the public branch-list ID is not a different alias
we can simply substitute. It does not prove the branch has no recoverable provider
backup. The public API evidence still does not bind any listed snapshot to this
database, establish manual retention, or demonstrate isolated restoration.

The inventory uses only three documented GETs: explicit readonly branch binding,
branch list, and snapshot list. Branch-list connection strings are processed in
memory solely for identity matching and are never logged or persisted. Reports
exclude arbitrary metadata and unrelated branch details. Ambiguous/missing matches,
a different binding identity, and an owner-role binding fail closed. The old
catalog-audit allowlist is unchanged; this is a separately scoped metadata reader.

## Remaining provider question

[Prepared support request](netlify-backup-support-request.md) asks Netlify to
resolve snapshot source-ID semantics, non-production branch retention and
explicit separate-target restore support. It has not been sent. Use the
connected team's authenticated Netlify support channel; do not provide secrets,
connection strings, application rows or database dumps. Provider confirmation is
needed before we can select an existing snapshot or propose a fully specified
hosted recovery test. Do not repeat unchanged inventory polls as proof of recovery.

No snapshots or branches were created, restored, reset or deleted. No migration,
publication, wallet action or payment interruption occurred. Schema installation
and writer/player activation gates remain open as documented in the review packet.
