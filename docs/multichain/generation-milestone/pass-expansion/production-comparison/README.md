# Read-only TREE FORCE production comparison — December 9, 2026

The native API still matches the recovered package, but the frontend has advanced
beyond the source used by the expanded-game browser tests. Do not build or publish
the older test snapshot over the current game.

## Observed deployment

Netlify project `aa62f324-b880-47d6-85b8-4ba0700ff5bf` reported current ready/locked
deploy `6b1976498d9c922714abee89`. The current-deploy ID remained unchanged through
the final recheck at 11:44 AM America/Chicago. It is a manual deployment with no
commit_ref, so its title is not evidence of the TREE FORCE source commit.
The record contains 64 functions and five schedules. This audit saves only the
selected TREE FORCE/BNB function records and schedules, **not a full preservation
inventory**. No environment values, database credentials or signing keys were read.

Evidence: [deployment-observation.json](deployment-observation.json) and
[deployment-recheck.json](deployment-recheck.json).

| Component | Finding | Implication |
| --- | --- | --- |
| `treeforce89-dev` | SHA-256 `af1bc6f03de12e0ee77b10cd118ab346e8f5fa3c9e92cb05ee8ed8a264532a63`, 1,753,757 bytes; equals the committed recovered ZIP | Existing native API package identity remains established at this observation |
| Native runtime | Node 22, stream invocation, bootstrap 2.24.0; `/play/treeforce89/api/*` and 60/minute IP limit | Preserve these records; archive identity does not approve changing runtime/database settings |
| `treeforce89-scores` | Observed digest `8a1442286cc0d6c006dc99124fc14cb6e7b8a31241fa61a54c4bb331ff915dde` | Preserve; this audit did not reproduce this ZIP from source |
| `treeforce-session-refresh` | Present at `/play/treeforce89/session-refresh` | Keep native session refresh intact |
| BNB auth / old run review | Existing packages remain present | Do not replace or expand their permissions implicitly |
| Frontend | Live entry uses `index-review-r25.js`, not the older test source snapshot | Refresh the isolated compatibility harness against r25 before release preparation |

## Public frontend byte comparison

Fetched canonical `/play/treeforce89/` and its quoted same-origin JS/CSS references
with read-only GET requests. The bounded scan covered 30 files, not all images,
audio, computed imports, site routes or headers. It found Git blob matches for 27
files in the searched refs. The offline checker then read those pinned Git files
and verified SHA-256 and size against the public bytes. Exact paths, hashes,
source commits and searched refs are in [public-assets.json](public-assets.json).
No source-map or decompilation claim is made.

The live engine and entry match committed artifacts under
`production/treeforce-title-r25/play/treeforce89/assets/` on the recorded title
polish branch. The engine also matches the newer Canopy Crown source capsule.
Primary SHA-256 values:

- `index-review-r25.js`: `46906d897fc2c1260bedcfc72a6d4e8a2ff82156f5dc49af46c762f06569a1fc`
- `arcade-review-r25.js`: `50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a`

The r25 artifact still contains the `createCanopyGame`, `serverRunId`,
`treeforce-run-ended`, `requestNewRun` and `requestCheckout` hooks. This is a source
inspection, not a completed runtime compatibility test against r25. Its dependency
set includes newer title polish, Arborwing rendering, holiday presentation, sound,
input, enemy animation and end-share modules. These must survive integration.

Three observed files had no byte match in the searched refs:

- `/play/treeforce89/`
- `/play/treeforce89/assets/index-Bw7NF3rR.css`
- `/play/treeforce89/mobile-review-r5.css`

This does not prove they are absent from all Git history. The HTML differs from
the inspected title candidate by an additional inline Arboretum-link script near
its end. Do not remove it as incidental cleanup. Preserve all three files from a
fresh current production capture, or locate exact source bytes before modifying
them. No live asset was changed by this comparison.

## Reproduce the saved evidence check

```sh
git fetch origin
node scripts/multichain/check-expanded-production-comparison.mjs
```

The pinned source commits listed in `public-assets.json` must be available. The
checker validates the saved observations, archive match and 27 Git/public-byte
matches; it does **not** query production or grant release authorization.
[Check output](check-results.json).

To refresh evidence, first read the current project/deploy with Netlify, then
capture canonical HTML and referenced same-origin JS/CSS bytes and record hashes.
Resolve matches against immutable Git commits and recheck the published deploy ID
afterward. Do not treat this limited asset graph as the full deployment inventory.

## Next concrete implementation

Update the isolated browser compatibility test to load the matched r25 artifact
and its exact required modules, preserving their byte hashes. Re-run the combined
engine/HTTP/disposable-database cases there, including existing native hooks and
session refresh boundaries. This closes the specific older-engine test gap found
by this audit; no live deployment is needed.

Before any later release, capture the **complete then-current** static inventory,
backend packages/provider/runtime records, five schedules and configuration, and
recheck the published lock/ID immediately before publication. Never publish the
historical root build or this audit's partial capture. Main-branch conflicts,
production database recovery/migration, rollout policy, real inventory and
cross-chain security checks remain independent launch gates. No NFT deposit,
public sale, USDT payment or gameplay activation occurred or is authorized by
this read-only comparison.
