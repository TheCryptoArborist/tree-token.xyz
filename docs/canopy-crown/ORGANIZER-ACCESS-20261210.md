# Organizer assignment — December 10, 2026

Peter explicitly approved organizer access for the exact Sui wallet confirmed in
chat and used for successful Arcade sign-in/refresh acceptance. Display reference:
`0x18d72fc2…f48d35d6`. No session token or signing key was requested or retrieved.

Enabled only that wallet in the existing `private.arcade_event_organizers`
allowlist in production (`lehswszuekjqottolmsf`) and the existing preview database
(`charuqbsxmrirpxciljn`). Exact-wallet readback confirmed enabled=true in both.
No other organizer rows were changed. This uses the existing Arcade event
organizer role, not a new event-specific role.

This assignment does not enable payments, official scoring, payouts or reward
delivery. No website deployment or schema change was performed. The current
canonical wallet review deliberately remains read-only and does not expose the
organizer desk. Connecting that desk to real authenticated sessions and stored
tournament records, then testing it with Peter, remains the next integration step.

The earlier staging-storage report records the pre-assignment state: its zero
organizer count was correct at that time. The test database now intentionally
contains this one owner-approved organizer entry.
