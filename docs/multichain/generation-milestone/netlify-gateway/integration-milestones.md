Current product sequencing: [separate launch critical paths](../launch-critical-paths.md).
Both tracks remain requested scope; the next source priority is individual allocation and artwork.

# BNB continues: integration status and launch gates

Reviewed December 1, 2026 (America/Chicago), from feature commit ca60670 and the
cleanup correction recorded in recovery-launch-review-tests.json. Remote main
was cf50c6a56d9b1616bb0d0771d5ccfca70f850feb after fetch. Existing local work was
clean at review start. No deployment, migration, wallet transaction or activation
is authorized by this review. Earlier milestone notes are historical evidence.

## Product boundary

Existing Sui NFTree holders should pay 1 USDT on BNB per continue without depositing
their NFT or buying another pass. BNB network fees are separate. Existing live
Sui authentication, 20,000 TREE continues, games, scoring and tournaments remain
unchanged. Disabled BNB candidates do not mean existing Sui games are disabled.

NFT-backed passes are a separate contract/inventory track. Every original and its
unique artwork must remain individually accounted for; 250 simultaneously backed
passes require 250 distinct admitted originals. No automatic Tradeport mint/claim
or batch custody is approved. The old trial remains retired. See
[individual inventory requirements](../individual-inventory-requirements.md).

## Evidence now complete locally

| Boundary | Current evidence | Limit |
| --- | --- | --- |
| Native/BNB offer exclusion | [Reservations](../payment-reservations/README.md): both host paths, both race orders, lost responses | Proposed schema and trusted server adapters; not hosted |
| Consumption and reservation resolution | [Completion recovery](browser-journal-completion.md): exactly one consume/resolve/archive, reload and fresh same-wallet login | Synthetic verified ledger; not mainnet payment |
| Missing imported BNB identifiers | [Operational recovery](operational-payment-recovery.md): authenticated discovery and durable uncertainty | No automatic recovery for unimported, ambiguous or historical unreserved payments |
| Recovery identity | [Separate context](recovery-context.md): no ownership/checkpoint requirement for identity, offer gates unchanged | Requires an already valid native session; no new login method |
| Browser controls | [Controls](bnb-recovery-controls.md): request locks, retries, conflicting journal preservation, teardown | No send/reset action; source-only UI |
| Independent signed-in entry | [Preserved entry](independent-recovery-entry.md): outside checkout, session/account change, original bytes recoverable | Historical r19 candidate; every enable flag remains false on disk |
| Preservation | Captured hashes, reversible patch, exact copied modules and native fallback tests | Not a full current production inventory or current game rebase |

The earlier requests to build host/database review, add reservations, recover
missing imported IDs, mount controls and add an independent recovery entry are
complete at the local source/test level. They are not remaining implementation
milestones. Do not restart those tasks or treat them as proof of live readiness.

## Defect corrected during this review

A synchronous wallet subscription could notify an account change before returning
its unsubscribe callback. The recovery mount closed immediately, but never called
that callback. A regression run against the previous source reproduced zero
unsubscriptions where one was required. The corrected mount detaches once even
when disposal occurs during subscription setup. Context failure also detaches,
and failure status stays attached until successful controls mount.

Passed 105 focused unit/preservation tests and 18 Chromium UI checks after the fix.
These are this review's new runs; earlier database/preserved-browser results remain
in their dated evidence files and were not relabeled as new runs. The prior feature
head's GitHub contracts check was successful (run 46922319573); this does not certify
the next commit or confer deployment approval.

## Remaining gates, in dependency order

1. **Production trust adapters and recovery login.** Identify the authoritative
   checkpoint writer, fresh ownership reader and independently verified runtime/
   database provenance. Demonstrate their binding to the exact native run and
   continuation number. Browser snapshots and fixture attestations are not proof.
   Audit native session issuance for expired sessions and access loss; recovery
   context removes eligibility checks only after authentication. Do not loosen
   existing Sui login merely to make recovery appear available.
2. **Financial and operational recovery.** Assemble the exact BNB token/treasury/
   amount/payer/finality verifier with a separately reviewed wallet-send milestone.
   Account for unimported receipts, lost all identifiers and historical payments
   without reservations. Retain uncertainty; define operator evidence and audit
   records before any release/reset/compensation path. No timeout or wallet error
   proves non-submission. Consumption evidence does not authorize scene replay.
3. **Hosted schema and old writers.** Rehearse schema version/roles, migration,
   backup/rollback and reconciliation of existing pending payments. The reservation
   schema remains an explicit undeployed proposal. Prove old writers and in-flight
   work are drained across instances; a mode flag or self-issued attestation is
   insufficient. Preserve native authentication/game routes.
4. **Current production preservation.** Capture full live assets, function package
   bytes, runtime/provider configuration, schedules and deployment lock. Rebase
   the candidate onto current game code, preserving concurrent TREE FORCE work.
   Never publish the historical root build or r19 candidate as-is. Recheck the
   active deployment/queued builds immediately before any authorized publication.
5. **Controlled real review and activation.** Use only a reviewed canonical
   tree-token.xyz/play route for real wallet review. Record extension behavior,
   real verifier/finality results, media/artwork, gameplay/scoring/tournament
   regression evidence, rollout limits, monitoring and rollback criteria. Enabling
   sends, gameplay or a public sale requires its own concrete reviewed milestone.

## Immediate next work

The [source-backed assessment](trust-adapter-assessment.md), isolated checkpoint
adapter and [disabled host/transport composition](../native-checkpoints/host-transport.md)
and the [interrupted-run controller](../native-checkpoints/interrupted-controller.md)
and [review controls](../native-checkpoints/review-controls.md) are complete locally.
The [disabled candidate mount](../native-checkpoints/candidate-mount.md) now
preserves native-checkout exclusion and now uses the [authenticated sequence
bootstrap](../native-checkpoints/sequence-bootstrap.md). The [fresh ownership
adapter](../fresh-ownership/README.md) now has pinned-reader and database tests.
The [read-only production refresh](../production-evidence/README.md) confirms
native package/catalog compatibility, and the expanded inventory confirms all 13 proposed shared tables are absent.
The complete inventory, PG18 owner rehearsal and populated backup/restore rehearsal
are now recorded in the [hosted migration review packet](../migration-review/README.md).
Next: read-only provider backup/restore capability discovery for the pinned branch. Keep
payment and recovery flags disabled. Production proof providers and restricted
recovery authentication remain open Gate 1 work.
Do not prepare a publishable candidate from a stale capture while these runtime
and authentication questions remain unresolved.

This review provides no public preview, hosted-database result, fresh NFT ownership
observation, wallet signature or live release. Github remains the durable source;
setup and test commands are linked from the evidence documents above.
