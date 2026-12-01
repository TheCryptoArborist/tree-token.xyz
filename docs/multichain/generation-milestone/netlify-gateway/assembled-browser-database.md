Current follow-up: [consumed-payment browser recovery](browser-journal-completion.md) now covers lost completion responses, reload and concurrent archival in a standalone journal harness. Preserved game UI evidence below remains separate.

# Preserved browser review through the real host and database

November 30, 2026 (America/Chicago). Source and disposable local tests only.
No deployment, hosted migration, wallet payment or gameplay activation.

The optional `PRESERVED_BNB_REVIEW_ROOT` mode of
`check-native-sui-session-postgres.mjs` now invokes
`check-preserved-bnb-database-browser.mjs` against the pinned r19 capture. The
browser uses the real review wrapper, native session adapter, canonical transport,
strict HTTP boundary, `createNativeContinueHost`, v2 BNB coordinator and PostgreSQL
store. Context, challenge and open responses come from the host, not canned JSON.

Each scenario receives a new native session and account/run mapping in a disposable
Unix-socket database. Wallet fixtures forward personal-message requests to real
throwaway Ed25519/EVM keys held by the test process. No signing key enters the
browser. Native login, ownership, reviewed zero-life checkpoint, runtime identity
and drain/pause proof remain explicitly injected trust fixtures. No chain RPC
reader may run; transaction methods throw. Unknown browser requests are aborted.

At phone and desktop widths, the harness covers full review, closing during Sui
signing, switching Sui accounts during signing, changing BNB accounts during signing, and loss of the checkout-open response
after the actual host has committed it. Late signatures cannot trigger open after teardown. The lost-response cases clear both browser stores and reload, then repeat the
review using either the same credential or a fresh same-wallet credential and
new native run. The old credential is expired in the fresh-login case. Both
signatures are valid; the server denies the second open. Exactly one immutable
reservation and one open checkout remain, alongside the retry's unopened
challenge. No resolution is recorded because no payment was consumed.

Normal completed review leaves one reservation/open checkout. Interrupted signing
leaves one challenge and no reservation. Late signatures cannot reserve or open. The actor's native continuation counter,
receipt count and imported payment count remain zero. Review responses explicitly
keep payment and restoration permissions false. The harness rejects missing
checkpoint admission, open replay, invalid signature, foreign bearer and expired
stored terms. Expiry is tested by test-owner time shifting both SQL timestamps
and JSON signed terms; changing only SQL expiry does not change the coordinator's
signed envelope and was an incorrect first test fixture.

The test-only checkout callback and enabled flag exist only in intercepted entry
bytes; candidate files are hash-checked and remain disabled on disk. Media is
stubbed. This tests the archived pinned r19 runtime; it does not claim a fresh
current-site inventory or current release permission. It is not an extension,
mainnet, full gameplay or payment-restoration test.

## Results

Passed 60 Netlify-role and 58 restricted-role database checks, each
including thirteen browser/integrity checks; also 71 host, composition, reservation,
review-wallet and offline preservation unit tests. PostgreSQL 17.12 and Chromium 156.0.8078.79.
See `assembled-browser-database-tests.json` for exact evidence and limitations.
Unit command: `node --test tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-payment-reservation.test.mjs tests/multichain-bnb-checkout-review.test.mjs tests/multichain-bnb-review-wallets.test.mjs tests/multichain-preserved-bnb-review.test.mjs`.

The optional bundled-native/standalone-Phaser modes were not rerun in this
milestone; prior evidence remains historical.

## Reproduce

Install the locked root, `vendor/continue-browser-test` and
`vendor/bnb-continue-store` dependencies with `npm ci --ignore-scripts`. Use an
existing hash-verified candidate or prepare a fresh one following
`preserved-review.md`; stop if canonical hashes drift. Run as a non-root OS user:

```sh
NETLIFY_CONTINUE_SCHEMA=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/pinned-candidate CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
PRESERVED_BNB_REVIEW_ROOT=/tmp/pinned-candidate CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
```

The second run uses the existing restricted-role model. No hosted URL is accepted.
The checker stops PostgreSQL and removes its temporary directory even on failure.
Set `BNB_PG_SHARE` only for relocated binaries. The browser mode is opt-in because
CI does not have a fresh canonical capture; default database checks remain intact.

## Remaining work

The review path and durable reservation behavior are assembled locally, including
uncertain open, reload and fresh-login denial. This is safe blocking, not financial
recovery: no payment was sent. Next test a recorded payment journal through the
browser, host consumption and completion resolution, including a lost completion
response. Missing checkout/transaction identifiers and authoritative non-submission
recovery remain separate work; an uncertain reservation cannot be cleared by a
browser reset or elapsed time.

Production trust inputs, real extensions, real financial verification, old-writer
drain, hosted migration and full preservation remain launch gates in
`integration-milestones.md`. Individual NFT artwork, inventory and custody rules
remain unchanged and outside this continue-payment test.
