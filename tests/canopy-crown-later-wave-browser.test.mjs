import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/later-wave-browser-analysis-20261206.json'));
for(const mode of ['wave-2','wave-10'])test('controlled '+mode+' browser loss matches derived replay',()=>{
 const expected=evidence.scenarios.find(r=>r.mode===mode);
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs',mode,'--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,expected.traceSha256);assert.equal(report.engineSha256,expected.engineSha256);assert.equal(report.result.wave,expected.diagnosticWave-1);assert.equal(report.result.terminal,'game-over');assert(report.maxPositionError<1e-9);
 assert(expected.maxHostileBullets>0);assert.equal(expected.renderer,1);
 if(mode==='wave-10'){assert(expected.maxBossCount>0);assert(report.result.shotsHit>0);assert.equal(report.result.kills,0);}
});
