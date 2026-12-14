// Diagnostic comparison, not an acceptance test or an authoritative replay.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
const mode=process.argv[2]||'idle';assert(['idle','fire'].includes(mode));
const out=path.resolve('release/canopy-browser-probe'),browser=JSON.parse(fs.readFileSync(path.join(out,mode+'-browser.json')));
assert.equal(browser.errors.length,0);assert.equal(browser.missing.length,0);assert(browser.result,'Browser did not reach terminal state');
const inputHarness=createR25InputProbe(),f=fixture({inputHarness}),terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
// The journal observes event callbacks using the prior scene clock. This rounding
// is only an initial diagnostic alignment; subframe input timing is not proven.
const fireTime=mode==='fire'?browser.journal.events.find(e=>e[1]==='fire')?.[2]:null;
if(mode==='fire')assert(Number.isFinite(fireTime));
const fireTick=fireTime===null?null:Math.floor(fireTime*60/1000)+1,trace=[];
try{
 while(!f.p.halted&&f.p.tick<18000){f.p.step(f.p.tick+1===fireTick?[{type:'key',key:'Z',down:true}]:[]);trace.push({elapsed:f.s.time.now,score:f.s.run.score,lives:f.s.lives,spawned:f.s.waveSpawned,wave:f.s.run.wave,enemies:f.s.enemies.getChildren().map(e=>[e.formationIndex,e.x,e.y,e.hp,e.diving,e.returning])});}
 assert(terminal.report,'Simulation did not reach terminal state');
 let firstPositionDifference=null,maxPositionDifference=0,matchedPositions=0,livesMismatchFrames=0;
 for(const row of browser.trace){const other=trace[Math.round(row.elapsed*60/1000)-1];if(!other||(row.wave??0)!==other.wave)continue;if(row.lives!==other.lives)livesMismatchFrames++;
  for(const enemy of row.enemies){const match=other.enemies.find(e=>e[0]===enemy[0]);if(!match)continue;const distance=Math.hypot(enemy[1]-match[1],enemy[2]-match[2]);matchedPositions++;maxPositionDifference=Math.max(maxPositionDifference,distance);if(distance>1&&!firstPositionDifference)firstPositionDifference={browserTime:row.elapsed,simulationTime:other.elapsed,formationIndex:enemy[0],pixels:distance};}
 }
 const summary={mode,sourceBuild:BASE_ENGINE,reviewEngineSha256:browser.engineSha256??null,browser:browser.browser??null,renderer:browser.renderer,browserFrames:browser.trace.length,browserFirstClock:browser.trace[0].now,browserTerminalTime:browser.terminalTime??browser.trace.at(-1).now,simulationTerminalTime:terminal.report.terminalTick*1000/60,fireTime,fireTick,
  resultMatches:JSON.stringify(browser.result)===JSON.stringify(terminal.report.result),browserResult:browser.result,simulationResult:terminal.report.result,matchedPositions,maxPositionDifference,firstPositionDifference,livesMismatchFrames,
  verdict:'NOT VERIFIED: native browser timing and fixed-step simulation differ',limitations:['Nearest-60Hz timestamp alignment is diagnostic only','Native requestAnimationFrame and wall-clock tween timing were not controlled','Headless Chromium is not mobile/device coverage','Simulation presentation remains a fixture; no official score validation']};
 fs.writeFileSync(path.join(out,mode+'-simulation.json'),JSON.stringify({trace,report:terminal.report}));fs.writeFileSync(path.join(out,mode+'-comparison.json'),JSON.stringify(summary,null,2)+'\n');console.log(summary);
}finally{f.p.close();}
