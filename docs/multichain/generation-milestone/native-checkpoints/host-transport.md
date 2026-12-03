# Disabled checkpoint host and transport

December 3, 2026. Source-only continuation of the checkpoint adapter. No Netlify
function, hosted migration, public route, payment flag or gameplay was activated.

The shared dispatcher now recognizes the proposed canonical path
`/play/treeforce89/api/shared-continue-checkpoint`. The existing default legacy
mode denies it, preserving ordinary native routes. In shared mode it still needs
the existing verified cutover proof and a separately explicit server-side
`checkpointEnabled: true` option. The host default is false; non-boolean options
are rejected. No environment value or browser parameter can enable it.

With that option enabled in a reviewed assembly, the host constructs the writer
and defaults to its matching persisted checkpoint reader. Existing callers that
inject a trusted reader retain that explicit dependency. Production ownership,
runtime, database and drain providers are still required; test fixtures are not
production attestations.

The HTTP operation accepts exactly `nativeRunId`, `continuesUsed`, `lives: 0` and
`snapshot`. It validates the pinned native snapshot and rejects additional fields,
including wallet, account and credential overrides. Only the bearer header
supplies the session; the handler hashes it before calling the writer. Existing
same-origin, POST, no-store and 2 KiB body limits apply. Responses expose only
status, mapped run, sequence and checkpoint hash, with payment, continue,
restoration and gameplay permissions forced false. Native snapshots and raw
credentials never appear in the response.

The browser transport sends once to the canonical origin. It rejects a wrong
native run before sending; checks session identity/expiry after fetch and JSON
parsing; and verifies response status, sequence, mapped run when known, hash and
inert permissions. The expected sequence is captured before sending so mutation
of the caller's input cannot alter response validation. It neither retries nor
opens checkout. Following a lost response, the caller may explicitly repeat the
same request: the immutable database adapter returns `existing`.

## Verification

- 91 focused HTTP, composition, gateway, transport and preservation tests passed.
- Disposable PostgreSQL: 61 Netlify-role checks and 59 restricted-role checks.
- A new full host → HTTP → transport → database case deliberately loses the first
  successful response, proves no automatic resend, retries explicitly and gets
  `existing`, then obtains BNB context without opening a native Sui offer or
  creating a reservation. It also proves the default flag denies saving.
- Tests cover missing bearer, injected identity, malformed/wrong-run snapshots,
  invalid continuation numbers, oversized requests, legacy/disabled behavior,
  account changes during response/JSON parsing, wrong mapped run, altered sequence
  and forbidden permission flags. Existing native payment tests remain included
  in both database runs. These are local synthetic-wallet tests, not live wallet
  or production-runtime evidence.

Evidence: `host-netlify-postgres.json`, `host-restricted-postgres.json` and
`host-transport-tests.txt` alongside this document. Setup and database commands
remain in [README.md](README.md). Run the focused unit checks with:

```sh
node --test tests/multichain-native-checkpoint-http.test.mjs \
  tests/multichain-native-gateway.test.mjs tests/multichain-native-host.test.mjs \
  tests/multichain-native-composition.test.mjs tests/multichain-restore-http.test.mjs \
  tests/multichain-preserved-bnb-review.test.mjs
```

CI includes the new HTTP tests and triggers on changes to them. Gateway test
fixtures now include the additional required action; an incomplete shared
assembly continues to fail closed. No SDK, wallet or native game source changed.

## Next

Add a disabled client controller that saves the exact interrupted-run checkpoint
before requesting BNB checkout context, with explicit retry after a lost response
and cancellation on account/run changes. Test this against the composed local
host before mounting it into a preserved game candidate. Saving alone must never
prompt a signature, payment or scene restoration. Current production trust
providers, restricted recovery authentication, schema rehearsal and fresh full
production preservation remain separate gates.
