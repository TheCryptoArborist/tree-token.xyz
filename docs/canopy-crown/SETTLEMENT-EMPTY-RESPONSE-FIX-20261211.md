# Saved review incorrectly reported unavailable

The owner's screenshot showed `test-unavailable` after approving Avery. Hosted
readback confirmed three review audit entries and version 3, with Avery verified
and Birch/Cedar still pending. No saved decisions were deleted or changed.

Root cause: the SQL commit function returns void. PostgREST can respond with HTTP
204 and an empty body. The adapter unconditionally called response.json(), so a
successful committed save threw a JSON parsing error before the service read back
the saved state. Local SQL tests returned null directly and missed this HTTP detail.

Fix: read the response text first; accept an empty successful response only for
the allowlisted commit RPC. Empty reads still fail closed. JSON null commits and
structured reads remain supported. Session failures and version conflicts preserve
their existing error codes. No schema, session integration or saved-data changes.

Four tests passed: empty 204 commit, JSON null/read compatibility, empty read and
error guards, and the durable service/SQL workflow. New transport regression tests
are in tests/canopy-crown-settlement-storage.test.mjs.

User acceptance: refresh /canopy-settlement-test/, continue with Birch and Cedar,
finalize and record sample payouts. Avery's saved approval should remain visible.
