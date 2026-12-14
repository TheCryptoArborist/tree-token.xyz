# Canonical review is live

**Acceptance update:** Peter confirmed real sign-in and refresh persistence: the
same wallet and “Arcade sign-in verified” remain after reload. Organizer access
and tournament-record integration remain separate checks.

https://tree-token.xyz/canopy-wallet-review/

Owner approved the visual preview and authorized the next step of placing the
read-only review on the official website. Publication and preservation checks
passed in [workflow 48473115320](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/48473115320).
The new deploy is locked. No database migration or write was performed. Existing
server credentials/session RPC are reachable: an unknown 64-character session
was rejected with HTTP 401. POST requests are rejected with HTTP 405. All four
capabilities remain false. This is not a launch or real-user sign-in acceptance.

Desktop 1440px and mobile 390px loaded without page errors, broken images or
horizontal overflow. See `canonical-wallet-browser-20261210.json` and
`canonical-wallet-release-20261210.json`. Browser-only proxy TLS bypass was needed
in this workspace; curl validated HTTPS normally. Complete before/after inventory
is retained in the workflow artifact.

User acceptance: in the same browser, use the existing free sign-in on
https://tree-token.xyz/play/, return to the review and reload. The page should show
the same wallet and “Arcade sign-in verified. Registration is closed.” Reload
again to confirm persistence. Organizer acceptance remains separate and pending.

---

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

## Hosted result

Draft: https://6b19b1ae9bef14ec554886bd--tree-token.netlify.app/canopy-wallet-review/

[Successful workflow](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/48391084798).
Nine new static files and one read-only function; no scheduled jobs in the draft.
Production `6b1976498d9c922714abee89` remained locked and unchanged: 933 static
paths, 64 backend records and five schedules. See
`netlify-wallet-review-20261209.json` for the recorded source/package identity.

Two earlier draft attempts stopped before uploads because Netlify requested
existing backend packages across contexts. The revised draft intentionally
includes only the new function. Neither attempt published or changed production.

Read-only inspection confirmed the existing main-database session RPC accepts
`p_token_sha256 text, p_origin text`, allows `service_role` execution and denies
`anon` and `authenticated`. No database rows or schema were changed.

The local Chromium trust store does not trust this workspace's HTTPS proxy.
Curl verified HTTPS normally with HTTP 200; the headless layout checks use an
explicit browser-only TLS bypass, recorded in their report. This does not change
the website's TLS configuration or the user's browser.
