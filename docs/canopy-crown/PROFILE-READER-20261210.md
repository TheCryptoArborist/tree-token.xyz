# Authenticated official reward reader — December 10, 2026

Implemented `createProfileRewardReader` and a packaged Netlify GET-only function
for `/api/canopy-crown-rewards`. The isolated Studio wrapper now uses this route.
No official HTTP mutation service is included in the function.

The reader authenticates the existing shared Arcade session, reads only
`canopy_crown_read_v1`, and reauthenticates after the database call. It returns only
the authenticated wallet's canonical event reward fields and approved asset paths.
It omits other wallets, evidence, payout data and arbitrary internal grant fields.
Missing official storage, malformed state and rehearsal-tagged state fail closed.
A valid empty official ledger returns an empty reward list. Responses are no-store.

Hosted read-only schema inspection on the existing main project confirmed:
- private.canopy_crown_state: absent
- public.canopy_crown_read_v1(): absent
- private.canopy_crown_site_review_ledger: present

The site review ledger is not official ownership. Neither it nor the owner score-test
ledger is used as a fallback. No database mutation, grant or deployment occurred.
The endpoint was not published in a known unavailable state.

Nine tests passed: reader isolation and session controls, shared session tests and
Studio integration tests. Desktop 1440/mobile 390 browser fixtures passed again
with the new endpoint, including export, failure and sign-out clearing.

Package built successfully: Node 22 streaming function, 340917 bytes, SHA256
baea1f7eda81bb0509b344781d3347b67061231c5caf59c73195f7f0e4a51a21.
Rebuild with `node scripts/canopy-crown/package-profile-reward-reader.mjs`.
No credentials are embedded; existing Arcade server environment variables are used.

Next prerequisite: apply the already-tested official ledger schema additively to
the main project, after checking shared prerequisites and name collisions. Keep
all official write endpoints closed. Then publish the isolated GET reader and
Studio preview with full-site preservation and verify the real-wallet empty state.
Earned-state acceptance must remain synthetic until genuine official grants exist.
