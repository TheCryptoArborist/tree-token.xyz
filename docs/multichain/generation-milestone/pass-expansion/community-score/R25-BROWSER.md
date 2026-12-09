# Production-matched r25 integration — December 9, 2026

Passed all five combined browser/HTTP/PostgreSQL scenarios from
[FULL-STACK-BROWSER.md](FULL-STACK-BROWSER.md), plus 37 database regressions,
using the byte-preserved r25 JavaScript modules from the saved production audit.
[Full output and module hashes](r25-browser-postgres-tests.txt).

The loader checks every module's SHA-256 and size against
`production-comparison/public-assets.json` before supplying immutable Git bytes
at the observed canonical paths. It neither rebuilds nor edits those modules.
The older preserved-engine variant also passed five browser scenarios and 37
database checks after the harness change; it runs separately in CI.

## Reproduce

Install the pinned `vendor/continue-browser-test` and `vendor/bnb-continue-store`
dependencies with `npm ci`. Fetch the three immutable source commits first:

```sh
git fetch --no-tags origin c5a4e72829716236a6c3896bb7e41cacaef6ff67
git fetch --no-tags origin 2a8a5dcb413cc7adc9716402f2bfdfd2cc1c5bf9
git fetch --no-tags origin f96b80f82a3e7522c0aca006a6cc240d8db297c1
EXPANDED_R25=1 EXPANDED_FULL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium \
  BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-expanded-existing-auth-postgres.mjs
```

The runner creates and removes a disposable PostgreSQL cluster; it does not use
hosted database credentials. Unpacked PostgreSQL installations additionally need
`BNB_PG_SHARE` and their shared-library path. CI fetches the pinned source commits
and runs both engine variants.

## Scope and limitations

The r25 engine imports bundler helpers from its actual index module, which also
mounts the native React UI. The harness provides a hidden root for that UI and a
separate visible stage for the tested engine. Assertions inspect the tested stage,
actual scene state and persisted database rows. Native UI network requests are
blocked (151 unrelated requests in this run); no request reaches production.
Artwork responses are empty, so this is not an artwork or visual acceptance test.

The synthetic HTML does not replace or validate the three unmatched HTML/CSS
files from the audit. Preserve those files from a fresh production capture.
Authentication RPCs, HTTP handler and database are real local implementations;
chain ownership remains controlled fixtures. HTTP transport is Playwright
interception, not Netlify hosting. This proves compatibility with the modules
observed in the saved audit, not with any later concurrent deployment.

## Next step

Prepare the isolated host's concrete runtime/database wiring and migration/rollback
review against a fresh production inventory. Confirm the existing authentication
store placement and exact route/cookie scope before any release candidate. Keep
public activation, sales and wallet transactions gated; no live game, Sui flow,
payment, leaderboard or database was changed by this test milestone.
