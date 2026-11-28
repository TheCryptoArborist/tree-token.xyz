// Reproducible targeted patch of the hash-verified r25 engine, not an older game build.
import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import { BUILD } from "./domain.mjs";
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const input =
  "release/treeforce-title-r25/play/treeforce89/assets/arcade-review-r25.js";
let source = fs.readFileSync(input, "utf8");
assert.equal(sha(source), BUILD.engine);
const original =
  "branchMount(){const mount=arborwingMount(this);if(mount)return mount;return[{x:9,y:15},{x:14,y:13},{x:18,y:8},{x:21,y:1},{x:25,y:-8}][this.stage]}";
assert.equal(source.split(original).length, 2);
source =
  'import {tournamentMount} from "./tournament-mounts.mjs";\n' +
  source.replace(original, "branchMount(){return tournamentMount(this)}");
const out = "release/canopy-crown-game";
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + "/arcade-crown-review.js", source);
fs.copyFileSync(
  "scripts/canopy-crown/tournament-mounts.mjs",
  out + "/tournament-mounts.mjs",
);
const manifest = {
  partial: true,
  publishable: false,
  source: BUILD,
  engineSha256: sha(source),
  patch: "Only branchMount is replaced; all other r25 engine bytes preserved.",
  blocked: [
    "Authoritative replay/evidence validation",
    "Game entry and wallet bridge",
    "Canvas art alignment visual review",
    "Live full inventory composition",
  ],
};
fs.writeFileSync(out + "/manifest.json", JSON.stringify(manifest, null, 2));
fs.writeFileSync(
  "docs/canopy-crown/game-candidate.json",
  JSON.stringify(manifest, null, 2),
);
console.log(manifest);
