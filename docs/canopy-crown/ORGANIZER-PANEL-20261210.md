# Organizer panel integration

The canonical review now calls `canopy_crown_organizer_v1` only after shared
Arcade session authentication. The RPC revalidates the token/origin and checks
the existing enabled-organizer allowlist. Only literal boolean true exposes the
organizer view; caller-supplied wallet/role data cannot grant access.

Applied the additive read-only `canopy_crown_organizer_read_access` migration to
production. Exact SQL: `organizer-read-access.sql`. Anon/authenticated cannot
execute it; service_role can. No organizer assignment or tournament records were
changed. The preview project already contained the same RPC.

The real read-only backend and review UI were exercised with mocked wallet/RPC
responses: signed-out and ordinary players have no panel; organizer sees it with
all actions disabled; disconnect clears it; reload restores the approved role.
All 218 tests passed. Live signed-out smoke and invalid-session checks passed.
No real user organizer acceptance is claimed yet; Peter must refresh and confirm
“Organizer access verified” on the live review.

The view uses an empty review model and explicitly says tournament records are
not connected. It does not claim to show a live ledger. All POST actions remain
rejected, including for the organizer. Payments, official scoring, payouts and
reward delivery remain closed. The next independent implementation is connecting
stored tournament records and the controlled saved-score review flow.
