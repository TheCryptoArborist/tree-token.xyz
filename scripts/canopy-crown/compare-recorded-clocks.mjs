// Diagnostic ablation: use captured scene/delta/tween clocks, never validate scores.
import {gunzipSync} from 'node:zlib';
import fs from 'node:fs';import assert from 'node:assert/strict';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
const mode=process.argv[2]||'idle';assert(['idle','fire'].includes(mode));
const dir='release/canopy-browser-probe/',capture=JSON.parse(fs.existsSync(dir+mode+'-browser.json')?fs.readFileSync(dir+mode+'-browser.json'):gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/'+mode+'.json.gz')));
fs.mkdirSync(dir,{recursive:true});
assert(capture.journal.complete);assert.equal(capture.errors.length,0);assert.equal(capture.missing.length,0);assert.equal(new Set(capture.trace.map(r=>r.tweenStart)).size,1,'Changing lag-smoothed tween origins need a richer capture');
const fireIndex=capture.journal.events.findIndex(e=>e[1]==='fire');
const fireFrame=mode==='fire'?capture.journal.events.slice(0,fireIndex).filter(e=>e[1]==='preupdate').length:-1;
if(mode==='fire')assert(fireIndex>=0&&capture.journal.events[fireIndex-1][1]==='postupdate','Only captured between-frame keydown is supported');
const results=[];
for(const clockMode of ['scene-only','scene-and-tween']){
 const f=fixture({inputHarness:createR25InputProbe()}),terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
 let firstDifference=null,maxDistance=0,matchedPositions=0,stateMismatchFrames=0,frames=0,maxBulletDistance=0,maxPlayerDistance=0;
 const origin=capture.trace[0].tweenStart;
 try{
  for(let index=0;index<capture.trace.length&&!f.p.halted;index++){
   const row=capture.trace[index],wallTime=clockMode==='scene-only'?Math.floor(row.now):row.tweenNow-origin;
   f.p.stepRecordedFrame({now:row.now,delta:row.delta,wallTime},index===fireFrame?[{type:'key',key:'Z',down:true}]:[]);frames++;
   if(f.p.halted)break;
   const enemies=f.s.enemies.getChildren(),bullets=f.s.bullets.getChildren();
   maxPlayerDistance=Math.max(maxPlayerDistance,Math.hypot(f.s.player.x-row.player[0],f.s.player.y-row.player[1]));
   if(bullets.length===row.bullets.length)for(let i=0;i<bullets.length;i++)maxBulletDistance=Math.max(maxBulletDistance,Math.hypot(bullets[i].x-row.bullets[i][0],bullets[i].y-row.bullets[i][1]));
   if(f.s.run.score!==row.score||f.s.lives!==row.lives||f.s.waveSpawned!==row.spawned||enemies.length!==row.enemies.length||bullets.length!==row.bullets.length)stateMismatchFrames++;
   for(const e of row.enemies){const q=enemies.find(q=>q.formationIndex===e[0]);if(!q)continue;const distance=Math.hypot(e[1]-q.x,e[2]-q.y);matchedPositions++;maxDistance=Math.max(maxDistance,distance);if(distance>1e-6&&!firstDifference)firstDifference={frame:index,now:row.now,id:e[0],pixels:distance};}
  }
  results.push({clockMode,frames,matchedPositions,maxDistance,maxBulletDistance,maxPlayerDistance,firstDifference,stateMismatchFrames,browserResult:capture.result,simulationResult:terminal.report?.result??null,resultMatches:JSON.stringify(capture.result)===JSON.stringify(terminal.report?.result),browserTerminalTime:capture.terminalTime,simulationTerminalTime:f.p.halted?f.s.time.now:null});
 }finally{f.p.close();}
}
const report={mode,fireFrame,results,verdict:'Diagnostic only; captured client timing is untrusted and this is not replay acceptance'};
fs.writeFileSync(dir+mode+'-recorded-clocks.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
