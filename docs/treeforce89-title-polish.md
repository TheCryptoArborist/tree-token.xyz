# Local title-screen polish — awaiting owner visual review

Based on published r24 (`12fb2ff2`, deploy `6b0b2f6f72939559805c273f`). Local branch `dev/treeforce-title-polish`; no publication or Netlify build was requested or performed.

Reuses the approved stage-zero hero artwork, uniformly scaled from 1.18 to 2.4 for the entry screen only. Crisp offset title shadow, calmer two-enemy framing, gentle hover/glider light and eight deterministic forest particles. New motion respects reduced-motion preference. Game facts move beneath the hero. Wallet panel text is larger and flows without an internal scroll box on narrow screens. The canvas retains its 2:3 aspect ratio; gameplay viewport rules are untouched.

The preparation script replaces only the engine's `homeOnly` title branch, imports a separate presentation module and adds scoped CSS to the local HTML. Authenticated title, gameplay, wallet/app modules, authentication, fees and backend remain unchanged. Existing source/frozen release files are not edited.

Local Chromium checks: 1440×1100, 390×844 and 320×740; no page errors or horizontal overflow, no clipped wallet panel copy, wallet picker opens and closes with Escape. No wallet connection, signature or payment performed. Screenshots are actual local renders, not generated concepts. Physical-phone testing and owner approval remain outstanding.

Reproduce from a copy of the r24 local preview assets:

```sh
node scripts/treeforce-local/prepare-title-polish.mjs /workspace/treeforce-title-preview
node scripts/treeforce-local/serve.mjs /workspace/treeforce-title-preview 4207
node tests/treeforce-title-polish-browser.cjs
```

Screenshots: [desktop](treeforce89-title-polish/title-1440.png), [phone](treeforce89-title-polish/title-390.png), [narrow phone](treeforce89-title-polish/title-320.png).

## Owner-approved visuals; release preparation completed

The owner approved the screenshots and asked to continue. Prepared an immutable r25 static payload using new module filenames so an eventual release will not overwrite cached r24 modules. This remains local; publication has not occurred.

`node scripts/treeforce-local/prepare-title-release.mjs` creates `release/treeforce-title-r25/`: six files totaling 2,011,906 bytes, consisting of one replacement main HTML and five new static paths. No artwork, SDK, wallet, backend or schedule rebuild. The payload is explicitly partial and not a complete deployable website; it must be merged with a freshly captured complete live inventory at publication time, preserving concurrent work from other chats.

Four source-preservation checks passed: wallet/GraphQL application code exact after module-reference normalization; authenticated title and gameplay byte-exact; main HTML only changes entry reference and adds scoped stylesheet; payload remains explicitly non-publishable by itself.

Packaged browser checks passed at 1440×900, 390×844, 320×568 and 844×390. Correct 2:3 canvas ratio and uniform hero scale, no horizontal overflow or clipped panel text, wallet picker opens/closes, and no page errors. Reduced-motion checks confirm the new hero hover is disabled when requested. Evidence: [release checks](treeforce89-title-polish/release-checks.json). No actual wallet authorization/payment or physical-phone performance claim.

Next publication step: capture fresh live inventory, validate main r24 entry and dependencies still match, compose preserved candidate, then publish only after owner authorization. No GitHub workflow trigger or Netlify deployment was run for this work.
