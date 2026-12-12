# Isolated Netlify settlement verifier — December 11, 2026

User authorized deployment and read-only tests with payments closed and other
games preserved. This adds only `canopy-settlement-verifier`; it does not publish
the official candidate tournament handler or change any existing static asset.

The probe has a randomly generated bearer secret whose hash is embedded in its
package, a one-hour expiration, GET-only handling, and two fixed transaction cases.
The secret remains in the ephemeral CI package metadata and is not uploaded in
release artifacts. No arbitrary digest, sender, recipient or URL is accepted.
No database RPC, wallet/signing key, transaction broadcast or reward grant is used.
The probe is rate-limited and rejects unauthorized and non-GET requests before
any chain lookup. Expiry is checked before chain lookup as well.

Recent transaction case compares the actual fullnode and history service facts,
verifies the historical USDC transfer against its historical details, and confirms
wrong sender, recipient, amount and time are rejected. Historical case exercises
the actual fullnode `notFound` fallback and rejects the retrieved non-USDC
transaction. These transactions are not credited as tournament payouts.

Six local and CI tests cover expiry/authentication, fixed-case restriction,
source comparison, incomplete history, bad network, paging, response size,
HTTP failure and fallback conditions. The release checks both actual cases on
the candidate hostname before publication and repeats them on the canonical host.

The release captures the fresh full production baseline, waits for queued builds,
checks every existing static path and backend package/configuration, preserves
all five schedules and runtime/site settings, then verifies the published lock.
Payments remain closed because the existing tournament handlers and their
capabilities are preserved byte-for-byte. The source candidate integration remains
separate from this read-only probe. Public-history availability is not guaranteed;
unavailable evidence must remain unverified without asking for a second payment.

Published deploy `6b1c6064dc9f894d935c9d7a`, source e2aff53, workflow 48871615899.
Both candidate and canonical checks passed. Preserved 1,061 static paths, all 68
prior functions and five schedules; the sole addition is the verifier. Full report:
[release](netlify-settlement-verifier-release-20261211.json). An initial candidate
failed before publication due to an omitted SDK dependency; the corrected
self-contained bundle passed. No production restoration was performed.
