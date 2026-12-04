# Singleton initialization and one-time BNB setup (undeployed)

`bootstrap.move` has the package initializer; there is no public factory.
Publication is restricted to the approved Sui dev address ending `45c4`. Init
uses its one-time witness to create the LayerZero OApp/call capabilities, one
registry for the canonical original NFTree Move type, and one linked Bridge.
It creates no admitted inventory and transfers no NFT. Registry starts paused.

The shared Registry, Bridge and OApp IDs are emitted together. Custody AdminCap
and SetupCap go to the dev address. SetupCap has key but not store; its controlled pre-inventory handoff preserves all
state. It embeds
the OApp admin, exposes no extraction API, and binds registry/Bridge/OApp IDs.
The UpgradeCap follows normal Sui publication behavior and remains powerful:
this source does not constrain upgrades or establish final upgrade governance.

`register` requires SetupCap, the matching Bridge and Sui endpoint EID 30378;
it creates the channel once. `configure` must apply the one-time library/executor/ULN configuration while the
registry is paused and empty; see [security setup](SECURITY-SETUP.md). `bind` then requires the same capability, matching
OApp and a canonical nonzero left-padded BNB address, and sets peer EID 30102 once.
Neither call unpauses custody or admits inventory. Registration/binding emit
events. A wrong setup choice has no reset or peer-replacement API in this version;
resolve review errors before signing. A fresh package publication would have a
different registry identity, which destinations must never silently substitute.

The approved original type is stored as immutable canonical bytes so init can
pin the original on-chain type without importing its package as a build-time
source dependency. Actual funding/release still compare
`type_name::with_original_ids<T>()` bytes against that exact value. Its SHA-256
commitment remains unchanged. This storage change applies only to the undeployed
expansion package, not the original deployed registry.

## Tests

Eight setup tests cover the paused/empty default, exact collection commitment,
capability ownership, successful registration/binding, wrong publisher, duplicate
registration, zero/noncanonical BNB peers, rebinding and mismatched Bridge.
The total expansion suite includes earlier custody, wire and transport tests.
Test fixtures call init explicitly; the real VM controls initializer invocation
and the one-time witness. No test-only constructor is included in a release build.

Use the README Move test/build commands with the pinned Sui 1.83.1 compiler.
Results are in `docs/multichain/generation-milestone/pass-expansion/bootstrap-tests.txt`.

## Remaining release prerequisites

This implements initialization and peer setup, **not the complete production
security configuration**. Review and implement the necessary library/DVN/executor
configuration path without extracting the wrapped admin or permitting arbitrary
peer replacement. Define capability rotation/recovery and upgrade governance.
Verify the actual endpoint/package IDs, both peers, library/security settings,
receive gas and quoted fees before any deployment approval.

Then run composed cross-chain failure/recovery tests, complete authorized
purchase/activation, verify artwork/inventory and prepare a controlled pilot.
An empty initializer does not authorize publication, admission, unpause, NFT
deposit, public sale or gameplay. No such action occurred in this milestone.
