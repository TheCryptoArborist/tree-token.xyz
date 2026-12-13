# Inactive expanded-schema installation review — December 10, 2026

**Not ready for installation approval. No production changes performed.**
The exact source proposal is pinned in [packet.json](packet.json). The only proposed
installation scope is the additive two-table schema and NOLOGIN runtime role.
It excludes runtime login creation, secret configuration, host deployment, native
payment cutover, sales, deposits and gameplay activation.

## Target and fresh read-only evidence

Supabase project `lehswszuekjqottolmsf`, region `us-east-2`, is ACTIVE_HEALTHY,
PostgreSQL 17.6.1.127. The provider reports the direct database hostname as
`db.lehswszuekjqottolmsf.supabase.co`. This does not establish network reachability,
TLS certificate trust or a working restricted login from Netlify.

[Catalog](catalog.json) and [project](project.json) capture the December 10 review.
The SQL tool connects as `postgres`, which owns the auth table, can create roles
and bypasses RLS, but is not a superuser. The proposed role and schema do not exist;
the existing auth table has no policies. Observed installer default grants apply
to public/storage only. No player rows or secrets were read. Read-only capability
is not permission to install the schema.

The [non-superuser installer rehearsal](local-installer/README.md) now passes
24 scenarios on PostgreSQL 17 and 24 on PostgreSQL 18 using a separate owner login
matching the three observed installer attributes. The SQL proposal is unchanged.
Provider-specific role hooks and hosted operational behavior still need review.

## Backup decision and evidence still needed

Recommend an existing provider-managed backup plus restore into an isolated target,
if this project's plan supports it. Do not restore over production. Verify the
backup belongs to this project and record its ID, completed timestamp, mode,
retention, recovery range, protection/access policy and recovery operator. Keep
data dumps and secret material outside this public repository.

The connected Supabase tools expose project and SQL metadata but no backup-list
operation. Their generic `restore_project` operation is not evidence of a backup
or authorization to restore. This review did not inspect account tokens, create
backups/branches, read application rows or incur charges.

Current provider documentation says:

- Daily backups are available on paid plans, with retention depending on plan.
  The dashboard showed Pro and eight physical backups covering December 4–11.
- Restore to a new project requires a paid plan and physical backups. The provider
  quotes additional project costs before execution; obtain that exact quote and
  approval before creating a target.
- Custom-role passwords are not in downloadable daily logical backups. Recovery
  must re-provision the restricted login securely; never reset the existing global
  postgres password as an incidental setup step.
- Storage objects, API keys, edge functions and several project settings are not
  all carried into a restored project. Database restoration alone is insufficient
  to claim full application recovery.
- Review cloned cron jobs, webhooks and extensions before allowing outbound effects.
  Provider docs recommend logical restoration when those must be inspected before
  execution; physical clones may carry active integrations. Isolation/egress and
  side-effect handling must be concrete before starting any rehearsal.

Sources consulted December 10:
https://supabase.com/docs/guides/platform/backups
https://supabase.com/docs/guides/platform/clone-project
https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore
https://supabase.com/docs/guides/database/managing-passwords

If provider-managed recovery is unavailable, prepare a protected logical backup
and isolated restore proposal with role/schema/data coverage and secure handling.
Do not silently substitute a local empty-fixture rehearsal for recovery of the
hosted database. Creating a data copy is a separate concrete review scope.

## Connection policy preparation

For a future server wrapper, resolve the exact provider transaction-pooler hostname,
port, database user and actual `session_user` through the project Connect panel.
Do not derive the pooler hostname from region or copy another project's example.
Verify custom-login support, required membership, TLS CA, network restrictions,
connection budget and transaction-mode behavior. The direct hostname above is an
alternative only after reachability is established.

Provision a new restricted server login only in a later approved step. Grant only
the reviewed runtime membership, with no owner/service_role membership. Store its
password in protected server configuration; never in Git, logs, browser code or
chat. The disabled wrapper already pins fields and denies excessive privilege,
but no hosted credential or policy is populated yet.

## Concrete installation sequence after prerequisites

1. Recheck project identity, absent namespace/role, installer ownership/attributes,
   auth functions/grants/policies, default ACLs and the pinned SQL hash. Any drift
   requires reconciliation, never automatic DROP or adoption.
2. Confirm the recorded non-superuser installer rehearsal still matches the exact
   proposal and target attributes. Verify protected backup and isolated restore
   evidence, operator access, bounded workload impact and installation window.
3. Present the exact SQL hash, target, schema-only scope and rollback evidence for
   approval. No blanket migration approval is requested by this packet.
4. Apply the single transaction with error-stop behavior and its 2-second lock /
   10-second statement timeouts through a reviewed provider-supported mechanism.
   If transport outcome is unknown, inspect catalog state before retrying.
5. Verify exactly the two intended tables, constraints, RLS policies, dedicated
   role attributes and new grants; compare all preexisting auth definitions/grants
   and native objects. Confirm no login, membership, handler or activation changed.
   Record the provider migration/transaction receipt without secrets.

## Rollback

Any pre-commit error aborts the full transaction. After commit, retain the unused
schema and stop rollout while reconciling. Do not delete auth data or drop populated
results. The new HTTP wrapper remains permanently disabled. A future code rollback
must preserve the then-current whole site; never restore an older deploy over
concurrent TREE FORCE work. Database restoration first targets a separate isolated
project, with reconciliation of newer data before any production recovery decision.

## December 12 handoff during website upgrades

Operator screenshots show the December 11 backup at 05:01:47 UTC as completed.
The separate-project restore form quoted $9.68 additional monthly compute and
$0 additional disk, with a 1.5× disk allocation and a spend-cap warning. The
visible dates do not establish guaranteed retention. No restore was initiated.

Defer the paid copy and production rollout while the site changes. Keep local
tests and feature work isolated. Before resuming, compare current main and the
actual published inventory, including authentication, game bundles, routes and
database changes. Repeat affected tests and refresh the backup and quote.

A read-only catalog check on December 13 at 02:31 UTC found no cron.job table,
foreign servers or direct outbound trigger matches. One routine matched the
HTTP/dblink text search. Inspect it and any integrations before cloning.
This limited check cannot establish isolation of the December 11 backup.
Keep the restored project disconnected from live clients and services.
