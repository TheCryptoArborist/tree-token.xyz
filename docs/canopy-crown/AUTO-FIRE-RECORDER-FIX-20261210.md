# Canvas Auto Fire recording fix — December 10, 2026

Peter's real organizer run displayed 4,739 points but replay ended at tick 1,637
with 400 points, instead of the recorded 3,178 ticks. Read-only inspection and
local replay reproduced the rejection. Peter confirmed keyboard play with Auto
Fire. The saved event stream contained pointer and arrow-key events but no Auto
Fire action.

The recorder captured keyboard, canvas play-area pointers and mobile DOM
controls. Canvas HUD controls retained native callbacks, and the pointer bridge
intentionally excluded interactive HUD objects. Consequently, clicking canvas
Auto Fire changed the browser game without recording the toggle. Shield and
canvas Fire used the same unrecorded route.

`recorded-hud-controls.mjs` replaces only those three candidate HUD callbacks
with queued recorder actions, including Fire release outside the button. The
existing replay action vocabulary and verifier are unchanged. This is limited to
the isolated recorded candidate; the normal TreeForce game is unchanged.

Reproduced before the fix: actual canvas Auto Fire click produced a nonzero
browser result with no Auto Fire event; replay rejected it. After the fix: a
fresh browser attempt recorded the toggle and matched all 600 points in replay.
The regression script asserts the event exists and the computed score matches.
Fourteen targeted automated checks passed, including the new HUD action test,
SQL isolation, shared-session revocation and forged-score rejection.

The original attempt remains unchanged. Missing events must not be guessed or
inserted to approve it. A new run after refreshing the updated page is required.
The displayed rejection wording now describes a replay mismatch requiring
diagnosis rather than implying the player's score is fraudulent.

The correction retains the original test window and dedicated database key.
No migrations, environment changes, payments, grants or official results.
