# Permanent reward persistence rehearsal — December 10, 2026

Extended the disposable SQL lifecycle rehearsal to verify permanent reward records
and the candidate Profile Studio entitlement/selection adapters. No hosted changes,
real grants, deployments, funds or changes to other games.

Results:
- Two entrants retain their two Contender grants; the finalized winner additionally
  receives the Champion frame and badge. Six unique grant IDs persist in SQL.
- A partial delivery acknowledgement marks only that grant delivered. A retry
  without acknowledgements retains all ownership and leaves completed grants alone.
- Completing delivery then retrying cannot duplicate grants or change their saved
  delivery data; the finalized result snapshot remains unchanged.
- Freshly loaded SQL state supplies four earned choices for the winning wallet.
  Another wallet cannot reuse that authenticated view.
- Same-browser frame selection restores after recreation of the selection client.
  A fresh device receives the same earned choices, with no assumed equipment choice.
- Removing server grants makes an old browser preference ineffective.

16 tests passed across results lifecycle, reward selection, wallet and domain
rules. Chain, validation and delivery acknowledgements are synthetic.

```
node --test tests/canopy-crown-results-lifecycle.test.mjs tests/canopy-crown-selection.test.mjs tests/canopy-crown-wallet.test.mjs tests/canopy-crown.test.mjs
```

Remaining integration: `preview-server.mjs` still implements `deliverAwards` as
an immediate fixture acknowledgement. The production Profile Studio has not been
connected to the tournament's authenticated ownership reader. This rehearsal does
not establish live delivery or cross-device equipment preference synchronization.
O3 stays open. Existing pending grants represent earned ownership awaiting delivery;
client selection never creates grants. Cancellation/disqualification retention
policy remains subject to the launch policy decision already listed in TASKS.md.

Next concrete work: connect authenticated tournament reward reads to Profile
Studio in an isolated preview, keeping the approved artwork and existing wallet
adapter. Verify signed-out, wrong-wallet, expired-session and unavailable-service
states before publishing any reward integration. No extra hosting is required.
