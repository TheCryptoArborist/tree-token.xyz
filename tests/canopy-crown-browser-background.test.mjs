import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
test('native Chromium hide/restore capture releases keys and matches derived replay',()=>{
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/background-browser-analysis-20261206.json'));
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','background','--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);
 assert.equal(report.checkedPreterminalTicks,2140);assert.equal(report.terminalTick,2141);assert(report.maxPositionError<1e-9);
 assert.equal(evidence.renderer,1);assert.equal(evidence.headless,false);
 assert(evidence.lifecycle.some(e=>e.type==='blur'&&e.trusted));
 assert.equal(evidence.backgroundCheck.hiddenWaitMs,1500);assert.equal(evidence.backgroundCheck.visibleWaitMs,300);
});
