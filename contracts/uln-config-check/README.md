# Pinned ULN configuration parser checks — NEVER DEPLOY

This isolated test package contains three unchanged configuration modules from
LayerZero-v2 commit `9c741e7f9790639537b1710a203bcdfd73b0b9ac`, the same upstream
revision as the existing vendored endpoint/OApp. Exact source paths and SHA-256
checksums are in UPSTREAM.json; the upstream license is included. It is **not**
the full ULN302 implementation and is not a dependency of the expansion contract.
Its `uln_302` package name exists only to preserve the unchanged module addresses.
Do not deploy it or use it as a message verifier.

Generated synthetic fixtures exercise JavaScript encoding against these actual
Move deserializers/validators and match the bootstrap configuration digest. The
Move tests also verify default merging and rejection of trailing bytes. Fixture
identities 0x1–0x4 and confirmation counts are test data, not approved settings.

```sh
node --test contracts/nftree-expansion/scripts/security-config.test.mjs
node contracts/nftree-expansion/scripts/security-fixtures.mjs --check
SUI_CONFIG_DIR=/tmp/generation-build-config MOVE_HOME=/tmp/generation-move-cache \
  /tmp/sui-compiler/sui move test --path contracts/uln-config-check --build-env mainnet
```

The fixture check verifies upstream source checksums. The pinned source uses two
deprecated `vector::empty()` calls; compiler warnings are retained so the original
source stays unchanged. See the expansion security-encoding handoff for limits.
