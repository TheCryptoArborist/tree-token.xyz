# Typed security configuration encoder — December 4, 2026

`contracts/nftree-expansion/scripts/security-config.mjs` is an offline pure
validator/encoder. It imports no retired-route constants, makes no RPC calls,
constructs no transaction and performs no signing or deployment. Both proposed
values and a separate explicit policy are required; there is no production
policy baked into this milestone.

It validates full nonzero Sui addresses, exact library/executor policy matches,
positive canonical decimal u64 strings, per-direction confirmation floors and
exact required-DVN membership. It deterministically sorts addresses and rejects
duplicates, zero identities, unknown fields, inherited-default knobs and optional
quorums. Its initial supported policy requires 2–127 required DVNs, stricter than
the upstream parser's one-verifier minimum. Two addresses alone do not establish
independent operators or acceptable security; that is a policy-review obligation.

The executor bound must carry the complete 306-byte v4 message and not exceed the
policy's maximum. Serialized configs must fit the bootstrap's 4096-byte limit.
Output includes the three config types/bytes, decoded review values and exactly
the SHA-256 commitment computed by Move bootstrap (BCS address followed by three
BCS byte vectors). `liveVerified` and `transactionBuilt` are always false.

## Evidence

Reviewed the upstream ULN302 dispatcher and executor/OApp-ULN/ULN layout and
validation source at the repository's pinned LayerZero revision. Added an
isolated, non-deployable test package with the three unchanged parser modules,
license and checksums. This is not a copy of the whole library or its deployment.

Passed 22 JavaScript tests and four Move parser tests; test-package build passed.
The tests independently encode expected bytes, compare every config with actual
Move parsers, recompute the commitment in Move, verify explicit settings do not
inherit verifier defaults, reject malformed inputs and trailing bytes, and cover
u64 bounds. Results: `security-encoding-tests.txt`. CI checks generated fixtures,
source checksums and both language suites.

Mysten README was fetched before Sui decisions; the previously reviewed current
security/access-control/testing guidance applies. No runtime, SDK, wallet,
deployed contract or vendored endpoint source was changed.

## What this does not verify

The policy argument is a trusted caller input, not independently approved evidence.
A UI must not accept an attacker-provided policy as approval. The raw Move setup
API still allows its authorized owner to submit other library-valid configurations;
this off-chain encoder is not an on-chain quorum enforcement rule.

No live executor/DVN support, independent ownership, fee adequacy, deployed library
bytecode, destination compatibility or current security state was verified here.
Do not import the synthetic fixture into a deployment builder. Before signing,
select and review real two-direction settings, verify current identities and
support on both chains, bind the approved policy to a fresh deployment review,
and compare the resulting on-chain digest/settings after execution.

Next: real-policy read-only verification and the unsigned setup review builder,
including executor receive metadata; composed cross-chain failure/recovery tests
and capability/upgrade governance remain required. No deposit or activation.
