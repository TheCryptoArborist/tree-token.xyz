import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
import {canopyRushRules,windfallRules} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/transition-browser-analysis-20261206.json'));
for(const mode of ['clear-regular','clear-challenge','clear-windfall','clear-victory'])test('browser '+mode+' transition matches independently scheduled replay',()=>{
 const expected=evidence.scenarios.find(r=>r.mode===mode);
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs',mode,'--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,expected.traceSha256);assert.equal(report.engineSha256,expected.engineSha256);assert.equal(report.terminalTick,expected.terminalTick);assert(report.maxPositionError<1e-9);
 assert.equal(expected.phases[0].state[0],'clear');
 if(mode==='clear-victory'){assert.equal(report.result.terminal,'campaign-complete');assert.equal(report.result.trusted,false);assert.equal(report.result.kills,0);}
 else{assert.equal(expected.phases.at(-1).state[0],'combat');assert.equal(report.result.terminal,'game-over');}
 if(mode==='clear-challenge'){assert.equal(expected.maxEscaped,canopyRushRules.targets);assert.deepEqual(expected.phases.map(p=>p.state[0]),['clear','intro','challenge','combat']);assert.deepEqual(expected.bonusLives,[3]);}
 if(mode==='clear-windfall'){assert.equal(expected.maxRows,windfallRules.rows);assert.deepEqual(expected.phases.map(p=>p.state[0]),['clear','intro','windfall','combat']);assert.deepEqual(expected.bonusLives,[3]);assert(report.result.score>0);}
});
