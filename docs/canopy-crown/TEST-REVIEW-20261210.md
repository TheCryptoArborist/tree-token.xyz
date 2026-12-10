# Isolated organizer test decisions — December 10, 2026

Added an organizer-only `review-test` action and clearly labeled Approve test run
and Reject test run controls. Every decision requires a reason, saves the
organizer wallet and timestamp, and appends history when changed. A matched
verification must agree with the saved evidence hash, package and claimed score
before test approval. Rejection can preserve a mismatched attempt and reason.

These decisions live in `testReview` and `testReviewHistory` inside the existing
private rehearsal ledger. They never change the authoritative `review` field,
score, standings, financial obligations or reward records. The official review
service/domain rules are unchanged. Existing attempts and the original test
expiry are preserved. No owner's decision has been made by the assistant.

An additive `canopy_crown_owner_rehearsal_commit_v2` function permits this one
additional test action with the existing atomic version check and no-money state
guards. The original writer remains unchanged. Hosted checks confirmed server
execute allowed, browser roles denied, and the existing single ledger retained.
Security advisors returned only the previously expected informational notice for
private RLS tables with no browser policies.

Validation: 21 targeted tests passed, covering saved approval/rejection history,
no official/financial effects, malformed or stale requests, non-matching approval,
revoked/unauthorized access, SQL permissions and existing replay protections.
Desktop/mobile UI fixtures confirmed reasons, saved decisions after reload,
unmatched approval disabled, existing latest-first history and verification focus.

Owner acceptance after deployment:
1. Organizer → Open test run; refresh the test page.
2. Under the matching 43,099-point attempt, enter “Replay matched” and select
   Approve test run. Refresh records and confirm Test decision: Approved.
3. Expand Earlier attempts. For the earlier mismatch, enter “Auto Fire recording
   was missing” and select Reject test run. Refresh and confirm the saved reason.
4. Inspect Test decision history. Payments, payouts and rewards remain disabled.

Published successfully via workflow `48618867716`, source `5474ead`, locked deploy
`6b1af227e5f07c23dd0713d0`. Release checks confirmed both changed static assets,
preserved 65 other functions and five schedules, signed-out denial and official
action blocking. The exact deployed function archive was downloaded and its
SHA256 checked against the package manifest before archival. Owner acceptance
above is still pending; real-wallet decisions were not executed by automation.

Owner acceptance completed December 10: Peter supplied a screenshot showing the
43,099-point attempt approved with reason “Replay matched”, organizer wallet and
audit timestamp. He subsequently confirmed both approval and rejection remained
saved after refresh. This is user-reported browser acceptance; no assistant
review decisions or new hosted writes were performed.
