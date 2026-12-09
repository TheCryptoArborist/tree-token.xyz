# Read-only hosted wallet acceptance — December 9, 2026

The shared Arcade session is origin-bound. A Netlify draft URL cannot reuse a
login made on tree-token.xyz. Do not copy tokens, relax that boundary, or add a
second wallet login implementation to get around it.

The prepared `/canopy-wallet-review/` page reuses the existing wallet module and
silently restores the saved provider, including providers that register late.
It links back to the actual Arcade `/play/` route. No SDK changes.

The dedicated `canopy-wallet-review` function only permits GET status. On the
canonical domain it reads `arcade_growth_read_session_v1` through existing
server credentials; on draft URLs it provides the signed-out review only and
rejects session tokens. It cannot write tournament state, accept entries, score
attempts, grant organizer access, send money or deliver rewards. Its displayed
empty event is a review model, not the live tournament. Dates/funding remain
unconfirmed. No database migration is needed for this acceptance step.

The draft workflow captures fresh production inventory and adds a separate path
and function. The draft contains existing static assets plus the review, but only
the new read-only function and no schedules; it is not a full-site release candidate.
Every production static path, backend record, schedule and configuration is checked
unchanged after the draft operation. It has no publish, lock, settings or database
mutation operation. A draft is not authorization to publish the canonical page.

Validation: 216 automated tests passed. Chromium with a mocked wallet and session
RPC passed signed-out, player/organizer separation, disconnect, retained session,
and full-page navigation/provider restoration. Actual user signing and hosted
organizer acceptance remain pending. The read-only hosted handler intentionally
grants no organizer rights.

After reviewing the draft, the next action is a preservation release of this
read-only page on the canonical domain, followed by the user's existing Arcade
sign-in and return to the page. This publishes a review, not a tournament launch.
Capture a new live baseline and prepare the release again if production changes.
