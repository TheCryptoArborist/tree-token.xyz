# Receipt recovery and score source audit — December 9, 2026

## Completed recovery

`expanded-result-recovery.mjs` reads a historical result by session ID and its
committed revision. The submitted revision advances by one on success: a lost
response to finishing revision 1 can be recovered by requesting receipt revision
2. Recovery locks the existing authentication record, then the exact bound session,
using the same lock order as writers. It checks authentication expiry/revocation
with the database clock after reads and matches wallet, credential and complete
allocation binding. A closed/completed or expired game lease may have a receipt;
it is not a new access grant.

The unpublished same-origin host supports `{action:'receipt',id,revision}` under
its existing cookie path. It returns only recorded status and, when present,
ID/revision/native run/kind/score. It never exposes raw credentials, credential or
evidence hashes, current backing claims, or a renewed lease. All receipts carry
`diagnosticOnly:true`, `reviewOnly:true`, `gameplayAuthorized:false`. Reads perform
no mutation, do not rerun the game verifier, and do not repeat a paid action.

`available:false` denotes an unavailable/unauthorized lookup; it must not be
interpreted as proof that a prior transaction failed. `recorded:false` is returned
only after authenticating the caller and matching its exact session/allocation.
The host reports unavailable lookups as generic denial, without revealing other
sessions. Reauthentication-based recovery across different credentials is not
implemented: expired or revoked credentials cannot fetch old receipts.

Validation: **27 existing-auth/result/recovery database scenarios and 79
HTTP/reader/auth regression tests passed**. [Database output](recovery-tests.txt).
The new scenarios cover lost completion responses, recovery after lease expiry,
logout, credential/allocation substitution, absent revisions, database failure,
logout during a lock wait and the cookie-based HTTP path. Persisted rows and
result counts remain unchanged after recovery. CI runs these checks using a fresh
local PostgreSQL cluster; no hosted database was contacted.

## Concrete score source finding

Fetched remote refs; main remains `f05687c`. Inspected leaderboard source on
`origin/feature/treeforce89-leaderboard-achievements` at
`9974d7f0b5c03b9621561d15a8040e8bf558e1db`. A history search across fetched refs
found the newer handler change at
`091d60f692b86b0e9d2a43ea447499f7f22a0aa0` on
`origin/feature/treeforce89-telegram`; that diff adds a completion-feed GET path
and leaves score validation/writing unchanged.

Sources at that newer commit:

- `netlify/leaderboard-functions/treeforce89-scores.mts`
- `treeforce89/achievements/rules.mjs`

The handler labels results **“Community scores · recorded by the game client”**.
Its comment explicitly disclaims server-authoritative anti-cheat and financial
prize qualification. It authenticates the Sui session, checks current run identity,
validates client statistics and elapsed-time limits, then upserts the client score.
`validateRun` validates shape/ranges/relationships; it does not simulate a run or
derive its score. A local read-only audit confirmed that in-range scores 100 and
1000 are both accepted for otherwise identical valid input. This is evidence of
its stated trust model, not a newly inferred defect.

Rules source SHA-256:
`aff2a4c41ebc2e1313c73508165cde4e7c6a812b39f4fd5998a42579e94ca2a3`.
These are committed-source observations, **not a new live deployment/package
parity claim**. No source on the other branches was edited or merged.

## Consequence for integration

The prior plan to “connect the current authoritative verifier” assumed a verifier
that these inspected sources do not provide. Do not map `validateRun` success to
`verified:true` in the authoritative result boundary. That boundary remains denied
by default, and its tests use explicitly synthetic verifier evidence.

The next source integration should preserve existing community-score semantics
for BNB players in a separately labeled community-score adapter, enforcing the
exact allocation/session lease, run binding and atomic write checks without
claiming anti-cheat or reward eligibility. Do not make a new authoritative game
simulation a prerequisite for ordinary multi-chain access. Financial rewards and
tournament qualification retain their own existing verification requirements.
Before any live integration, verify the current published game source/package,
preserve its native Sui behavior, and review rollout, database recovery and schema
changes. No live score policy, leaderboard, wallet, payment or gameplay changed.
