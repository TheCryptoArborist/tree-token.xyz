# Canopy Crown ’89 — approved remaining rules

Status: approved by Peter on December 11, 2026 through “Proceed with the next
step” in response to the rules approval request. Recorded as rules version 4.
This does not approve launch, set dates, verify funding, open entry payments or
send refunds. The source candidate is updated; existing stored event snapshots
and the published site are not migrated by this change.

## Approved player-facing rules

1. **Cancelled event or no eligible scores:** refund the full 5 USDC entry fee
   to every confirmed paid entrant. No project cut is retained from those fees.
   This event-wide refund also applies to an entrant who withdrew or was
   disqualified. Refund transactions are sent manually and recorded separately.
2. **Contender cosmetics:** confirmed entrants keep their Contender cosmetic if
   the event is cancelled or ends without eligible scores. No Champion cosmetic
   is awarded when there is no eligible winner.
3. **Unfilled prize places:** move the unused share to first place. For example,
   a 200 USDC pool with only two eligible finishers pays 150 USDC to first and
   50 USDC to second. With one eligible finisher, that finisher receives the pool.
4. **Individual withdrawal or disqualification:** no entry refund solely for
   choosing not to play, withdrawing, or disqualification while the event proceeds.
   The event-wide refund rule above still takes precedence if the event is cancelled
   or has no eligible scores. Disqualified scores cannot win prizes.
5. **Payment timing and mistakes:** a valid entry transfer confirmed on-chain
   before the exclusive registration deadline can be reconciled afterward.
   Clicking Pay before the deadline is not enough if confirmation is late.
   Verified extra/duplicate transfers and late transfers that cannot create an
   entry are reviewed for return of the USDC actually received, without creating
   a second entry or enlarging the competitive prize pool. Never ask a player to
   pay again solely because verification is delayed.
6. **Closeout:** account for outstanding payment intents and relevant receipts
   before finalizing results or cancellation. A missing response from one service
   is not proof that no payment occurred. Keep the review pending until reliable
   chain evidence resolves it; record the decision and evidence. No automatic
   'unpaid' decision based solely on elapsed time or endpoint failure.

## Match to current implementation

| Rule | Current behavior / required work |
| --- | --- |
| Full cancellation/no-score refund | Implemented for confirmed entries; persisted local tests pass. Policy approved; entry payments remain closed. |
| Retained Contender; no winner/no Champion | Current default; persisted tests pass. Real reward delivery acceptance remains separate. |
| Unfilled share to first | Implemented; existing economics/results tests cover allocation. |
| Withdrawal/disqualification | Explicit no-refund policy recorded for an event that proceeds; event-wide full refund takes precedence. Candidate Rules copy updated. |
| Timely transfer reconciled later | Entry verifier supports on-chain timing. Production reconciliation adapter remains closed. |
| Duplicate/extra/late transfers | Extra payment receipts can be recorded; a complete excess-payment refund workflow and receipts outside normal entry intent acceptance still need implementation. Do not claim this workflow is finished. |
| Closeout reconciliation | Source cancellation guard now blocks pending intents. Finalization uses trusted reconciliation facts; a complete read-only receipt reconciliation adapter and acceptance tests remain necessary. |

## Remaining implementation

Rules version 4 records approval. Implement the remaining reconciliation and
excess-payment handling; align public Rules copy with organizer behavior; test
closeout and refunds against isolated data. Then continue launch readiness work.
Approval of this proposal alone does not authorize paid opening or real transfers.

## Verification of approval update

All 19 targeted tests passed: domain rules, persisted refund lifecycle,
settlement records and service capability gates. Evidence:
[policy approval tests](policy-approval-tests-20261211.txt).
Finalized records retain their own policy snapshot even if current settings change.
The 200 USDC/two-finisher case produces 150/50 prize obligations and no individual
refunds. Existing persisted events were not rewritten. No deployment, live
ledger mutation, reward issuance or funds transfer was performed for this update.
