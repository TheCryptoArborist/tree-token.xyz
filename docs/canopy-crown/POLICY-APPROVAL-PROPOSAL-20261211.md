# Canopy Crown ’89 — proposed remaining rules

Status: proposal for Peter's approval. This does not approve launch, set dates,
verify funding, open entry payments or send refunds. Existing `approved:false`
remains unchanged. These rules govern money and permanent rewards, so the owner
must choose them before they become public tournament terms.

## Recommended player-facing rules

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
| Full cancellation/no-score refund | Implemented for confirmed entries; persisted local tests pass. Policy is still unapproved. |
| Retained Contender; no winner/no Champion | Current default; persisted tests pass. Real reward delivery acceptance remains separate. |
| Unfilled share to first | Implemented; existing economics/results tests cover allocation. |
| Withdrawal/disqualification | Withdrawal policy is unset. Publish approved wording and add explicit rule fields/tests; do not infer approval from existing no-refund behavior. |
| Timely transfer reconciled later | Entry verifier supports on-chain timing. Production reconciliation adapter remains closed. |
| Duplicate/extra/late transfers | Extra payment receipts can be recorded; a complete excess-payment refund workflow and receipts outside normal entry intent acceptance still need implementation. Do not claim this workflow is finished. |
| Closeout reconciliation | Source cancellation guard now blocks pending intents. Finalization uses trusted reconciliation facts; a complete read-only receipt reconciliation adapter and acceptance tests remain necessary. |

## Following approval

Record the exact agreed rules/version; implement the remaining reconciliation and
excess-payment handling; align public Rules copy with organizer behavior; test
closeout and refunds against isolated data. Then continue launch readiness work.
Approval of this proposal alone does not authorize paid opening or real transfers.
