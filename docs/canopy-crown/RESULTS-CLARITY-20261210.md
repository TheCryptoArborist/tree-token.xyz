# Test navigation and saved-result clarity — December 10, 2026

Read-only inspection of the owner's existing test ledger confirmed two received
attempts: the earlier 4,739-point attempt retained its replay mismatch, while the
new attempt started at 18:18:44 UTC and was verified at 18:21:38 UTC with a matching
43,099-point replay. The latter is a real owner gameplay/session acceptance, not
an automated fixture. No records were modified by this inspection. Official
entries, paid registration, payouts and awards remain closed.

The verified Organizer panel now includes **Open test run**, linking directly to
`/canopy-score-test/`. Signed-out and unauthorized states hide that shortcut.
The server's independent authorization remains unchanged.

The test page displays the latest attempt first and collapses earlier attempts
under their own heading. Each card identifies the attempt number, start time,
database save time, saved verification time and expandable recording receipt/ID.
A storage summary explains that these are wallet-bound test-database records,
separate from official tournament entries. Matched attempts no longer show an
unusable Verify button. Successful recording submission scrolls and focuses the
verification panel, with its action immediately below the result status.

Two desktop/mobile browser suites passed: current wallet/sign-out flows and
organizer shortcut visibility, plus ordering, separate historical mismatch,
record details, reload and completion-to-verification navigation. Test sessions
and game completion messages in these UI suites are fixtures. The 43,099-point
match above was confirmed separately from hosted saved records.

Release scope: four static files only; preserve all existing functions, schedules,
settings, gameplay recorder and database records. No function rebuild or migration.

Published and locked as `6b1aef2f88e5a5cb564ee3b5`. Workflow
`48616345191` passed. All four changed assets were checked on the canonical
domain after publication; 66 functions and five schedules are unchanged.
