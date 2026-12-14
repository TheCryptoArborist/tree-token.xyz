import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {
  TOURNAMENT_MOUNTS,
  tournamentMount,
} from "../scripts/canopy-crown/tournament-mounts.mjs";
import { arborwingMount } from "../treeforce89/frontend/game/arborwing-mounts.mjs";
// Execute the actual emitted weaponPoints method. No reimplementation of projectile offsets.
const engine = fs.readFileSync(
  "release/treeforce-title-r25/play/treeforce89/assets/arcade-review-r25.js",
  "utf8",
);
const weapon = engine.slice(
  engine.indexOf("weaponPoints(){"),
  engine.indexOf("updateFireHud(){"),
);
const make = vm.runInNewContext(`(A)=>({${weapon}})`, {});
const stageScales = [1.75, 1.7, 1.55, 1.45, 1.35];
const method = make(stageScales.map((scale) => ({ scale }))).weaponPoints;
const sources = [
    { width: 363, height: 580, y: 38 },
    { width: 364, height: 595, y: 36 },
    { width: 379, height: 608, y: 36 },
    { width: 436, height: 608, y: 36 },
    { width: 512, height: 671, y: 36 },
  ],
  boxes = [
    { y: 75, width: 36, height: 59 },
    { y: 71, width: 41, height: 55 },
    { y: 57, width: 56, height: 68 },
    { y: 49, width: 63, height: 79 },
    { y: 25, width: 84, height: 110 },
  ];
const layouts = sources.map((s, i) => {
  const b = boxes[i],
    scale = Math.min(b.width / s.width, b.height / s.height),
    width = s.width * scale,
    height = s.height * scale;
  return {
    width,
    height,
    y: b.y + b.height - height,
    mountFront: (535 - s.y) / s.height,
  };
});
const registry = {
  get: (k) =>
    ({
      seedlingHDReview: true,
      seedlingArtLayout: layouts[0],
      growthArtLayouts: layouts.slice(1),
    })[k],
};
test("r25 fallback discrepancy quantified; canonical candidate matches approved HD origins at every stage", () => {
  const legacy = [
      { x: 9, y: 15 },
      { x: 14, y: 13 },
      { x: 18, y: 8 },
      { x: 21, y: 1 },
      { x: 25, y: -8 },
    ],
    report = [];
  for (let stage = 0; stage < 5; stage++) {
    assert.deepEqual(
      TOURNAMENT_MOUNTS[stage],
      arborwingMount({ registry, stage }),
    );
    assert.notDeepEqual(TOURNAMENT_MOUNTS[stage], legacy[stage]);
    report.push({
      stage,
      hd: TOURNAMENT_MOUNTS[stage],
      canvas: legacy[stage],
      physicalDifference: {
        x: (TOURNAMENT_MOUNTS[stage].x - legacy[stage].x) * stageScales[stage],
        y: (TOURNAMENT_MOUNTS[stage].y - legacy[stage].y) * stageScales[stage],
      },
    });
  }
  fs.writeFileSync(
    "docs/canopy-crown/mount-comparison.json",
    JSON.stringify(report, null, 2),
  );
});
test("actual r25 projectile calculations match across desktop/mobile WebGL/Canvas for all stages, weapons and alternating volleys", () => {
  for (let stage = 0; stage < 5; stage++)
    for (let weaponLevel = 0; weaponLevel < 5; weaponLevel++)
      for (let volley = 0; volley < 2; volley++) {
        const results = [
          "desktop-webgl",
          "mobile-webgl",
          "desktop-canvas",
          "mobile-canvas",
        ].map((renderer) =>
          method.call({
            stage,
            weaponLevel,
            volley,
            renderer,
            registry: { get: () => false },
            branchMount() {
              return tournamentMount(this);
            },
          }),
        );
        for (const r of results)
          assert.equal(JSON.stringify(r), JSON.stringify(results[0]));
      }
});
test("candidate changes only physics origin lookup; collision and scoring implementation remain byte exact", () => {
  const candidate = fs.readFileSync(
    "release/canopy-crown-game/arcade-crown-review.js",
    "utf8",
  );
  const normalized = candidate
    .replace('import {tournamentMount} from "./tournament-mounts.mjs";\n', "")
    .replace(
      "branchMount(){return tournamentMount(this)}",
      "branchMount(){const mount=arborwingMount(this);if(mount)return mount;return[{x:9,y:15},{x:14,y:13},{x:18,y:8},{x:21,y:1},{x:25,y:-8}][this.stage]}",
    );
  assert.equal(normalized, engine);
});
