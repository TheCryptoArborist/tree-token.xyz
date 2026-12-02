# Independent signed-in recovery entry

December 1, 2026. Disabled preserved candidate only. No live publication, payment,
NFT movement, hosted migration or gameplay activation.

The candidate adds a Recover BNB payment entry on the signed-in surface before
the game viewport. It opens the existing recovery controls without entering the
continue checkout. Opening requests only authenticated recovery context; it does
not create, resume or pay for a run. The baseline game's existing canvas behavior
is unchanged. Closing removes the recovery mount and its subscriptions.

The entry has a separate enabled flag that remains false in the generated bundle.
The BNB review and checkout recovery flags also remain disabled. Tests enable them
only in intercepted responses. No public review link or deployment is produced.

When native checkout opens, the entry is disabled and any independent recovery
panel closes. A new session/run invalidates the opened session reference and
closes recovery. Sui account changes remove the signed-in surface and controls.
Existing native payment guards and the original native checkout remain intact.
There is no new send, reset, cancellation or gameplay-start action.

## Preservation and validation

The new generator insertion uses a unique pinned signed-in viewport anchor and
refuses drift. Tests remove both candidate insertions and the import to recover
every original bundle byte exactly. Disabled entry rendering is inert and does
not inspect a session, storage or wallet. The new module is explicitly copied
into the candidate's dependency set.

Phone and desktop tests open recovery before any checkout; exactly one recovery
context request is allowed. They close it, then exercise the existing wallet-link
review, proving coexistence and checkout blocking. Dedicated account-switch cases
leave no checkout, reservation or continuation-counter change. Other cases cover
interrupted signing, lost open responses and reload/fresh-login behavior.

The tests use the historical pinned r19 capture with actual current candidate
modules, authenticated host and disposable database. Login, ownership, checkpoint
and ledger evidence are fixtures. No production request or wallet transaction is
allowed. This is not a current production inventory or a real extension test.
Exact reports and capture provenance are in independent-recovery-entry-tests.json.

## Reproduce

Prepare a fresh candidate with preparePreservedBnbReview and a hash-verified
capture reader. This run used /tmp/bnb-recovery-entry-candidate, generated from the
existing /tmp/bnb-preserved-current/captured files. Never overwrite an existing
capture/output or accept drift silently. Use the existing locked dependencies,
Chromium and non-root PostgreSQL; set BNB_PG_SHARE for relocated binaries.

```sh
RECOVERY_ENTRY_CHECK=1 RECOVERY_CONTROLS_CHECK=1 NETLIFY_CONTINUE_SCHEMA=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/bnb-recovery-entry-candidate CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
RECOVERY_ENTRY_CHECK=1 RECOVERY_CONTROLS_CHECK=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/bnb-recovery-entry-candidate CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
node --test tests/multichain-preserved-bnb-review.test.mjs tests/multichain-bnb-native-host-options.test.mjs tests/multichain-bnb-journal.test.mjs
```

The capture-dependent browser run stays opt-in; CI runs preservation/unit checks.

## Next gate

Review the complete recovery flow and remaining launch requirements together:
production-authenticated session issuance (including access-loss/expired-session
cases), trusted runtime/checkpoint inputs, unresolved or unimported payments,
legacy-writer drain, schema rollout/rollback and real wallet behavior. The new
entry requires an existing valid native session; it does not bypass NFT sign-in
requirements or create a new authentication flow.

Before any publication, capture the full current live inventory and rebase the
candidate on it, preserving newer TREE FORCE work and all authentication,
payment, scoring and tournament behavior. The historical root build and this
pinned candidate must never replace current production as-is. No remaining gate
is satisfied merely by this local test result.
