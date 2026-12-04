# Sui endpoint transport (undeployed)

`transport.move` connects custody to the pinned vendored LayerZero OApp and
endpoint interfaces. Its package-only constructor binds a Bridge to one registry,
OApp and call capability. The bootstrap initializer now creates it; there is no public factory. Do not
publish or deposit until production security configuration is reviewed.

Incoming calls pass through `OApp.lz_receive`, which enforces the endpoint caller,
callee capability and configured peer. The wrapper then rejects zero nonce/GUID
or attached value and records a SHA-256 payload hash per GUID. Conflicting GUID
reuse fails. Exact retries still enter custody's full identity and generation
checks; an old delivery cannot bypass a later generation. Registry and OApp
substitution fail before any state mutation. The new module never accepts public
raw bytes as an authenticated message.

`deposit_and_send` puts the owned original in custody and creates the reserve
send in one PTB. Both its LayerZero Call and the additional Pending proof have
no drop/store abilities. The proof binds bridge, call ID, original, generation,
kind and fee budget. Only `confirm_send` can consume it; that function requires
the endpoint-completed call, matching call identity and a valid receipt before
marking reserve/ack successful. A missing or failed confirmation cannot commit
the transaction. The checked confirmation returns SendParam/receipt; the caller
must also consume the remaining fee coins through the pinned SDK's normal flow.

`send` supports fixed-state reserve/ack sponsorship and retries. Payloads come
from custody; OApp's current destination peer must match the admitted peer.
Quote/send use the same fixed executor options: 200,000 BNB gas and no attached
native value. Only native SUI fees are supported; budget must be positive and
receipt charges cannot exceed it. Actual gas adequacy, fee estimation and
production security configuration remain deployment-review requirements.

## Tests and boundaries

The successful test uses the real vendored endpoint/channel/Call send and
confirmation chain, with a synthetic fee library. It deposits, confirms reserve,
processes return retries, confirms acknowledgment and processes burn completion.
Adversarial cases reject a forged endpoint, wrong peer, zero nonce/GUID, conflicting
GUID bytes, zero send budget and confirmation before endpoint completion.
These abort tests verify transaction rejection; Move's transaction semantics
provide rollback. They are not observations of a mainnet failed transaction.

Receive fixtures construct endpoint calls using test-only capabilities. These
tests check the OApp/transport boundary; they do not exercise DVN verification or
executor delivery across a live network. No vendored dependency or deployed
single-original package is modified.

Run the existing expansion Move test/build commands in README.md. The new lock
uses the same framework revision and vendored LayerZero sources as the original
package. CI already includes this package and its lock must remain committed.

## Still required before deployment

- Reviewed singleton initialization with the approved original collection type,
  Bridge/OApp creation, capability custody, endpoint registration and peer setup.
- Cross-language end-to-end delivery tests, including failure/recovery across both
  chains, production gas measurements and LayerZero security configuration review.
- Authorized sale/activation, verified artwork admission and wallet rendering,
  inventory approval and controlled pilot. No old route should be reused.

Public sales and gameplay remain disabled; this milestone contains no live action.
