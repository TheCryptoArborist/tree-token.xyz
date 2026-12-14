# Cancellation and no-score rehearsal — December 11, 2026

Completed the next open O2/L1 branch using disposable local SQL only. No live
site deployment, hosted data writes, actual refunds or rewards were made.

18 targeted tests passed. Two new persisted lifecycle scenarios admit two
synthetic paid entrants through normal intent/confirmation transitions, then
cancel the event or finalize with no eligible scores. Each restores two 5 USDC
refund obligations (10 total) from SQL, retains the original four pending
Contender reward records, and creates no Champion records. In the no-score case,
one entrant is disqualified: current proposed policy still refunds every paid
entrant if nobody has an eligible score. This behavior is not policy approval.

The rehearsal records one synthetic refund, reads it back, retries without a
second audit entry, and rejects the same transaction for another obligation.
Closed-event finalization, new entries and incident changes are rejected.
Existing transfer tests cover wrong amounts, senders, recipients, tokens,
checkpoints, timestamps, transaction reuse and session/organizer changes.

## Defect found and fixed in source

Cancellation previously allowed pending entry-payment intents. Locking the event
could prevent later reconciliation and omit a refund for a payment already sent.
A regression test reproduced acceptance before the fix. Cancellation now returns
`payments-unreconciled` until every pending intent has a persisted resolution.
A caller-supplied resolved-ID list cannot bypass this guard. The unchanged input
and no-cancellation result are asserted when the guard rejects the request.

The candidate's receipt reconciliation adapter is still deliberately closed.
A pending intent must be resolved from verified chain evidence before being marked
expired/unpaid; passage of time alone does not establish that no transfer occurred.
This task does not implement that adapter or approve its cutoff rules.

## Remaining launch decisions

Current defaults remain unapproved: full refunds if cancelled/no eligible scores;
retained Contender cosmetics after cancellation; unfilled prize shares roll to
first place. Withdrawal/disqualification refunds during an otherwise valid event
and final receipt reconciliation rules still require explicit decisions.

The guard is source-only pending integration into the next approved tournament
release. Existing games, payment gates and production test records are unchanged.

Evidence: [18 checks](refund-lifecycle-tests-20261211.txt).
