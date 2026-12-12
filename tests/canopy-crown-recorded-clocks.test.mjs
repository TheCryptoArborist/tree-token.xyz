import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import crypto from 'node:crypto';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
function replay(mode,useTween=true){
 const raw=gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/'+mode+'.json.gz')),capture=JSON.parse(raw),evidence=mode==='pause'?JSON.parse(fs.readFileSync('docs/canopy-crown/pause-clock-analysis-20261206.json')):JSON.parse(fs.readFileSync('docs/canopy-crown/browser-parity-20261206.json')).scenarios.find(s=>s.mode===mode);
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),evidence.browserTraceSha256);assert.equal(capture.engineSha256,evidence.reviewEngineSha256);assert.equal(capture.journal.complete,true);assert.equal(capture.errors.length,0);assert.equal(capture.missing.length,0);
 const firstFire=capture.journal.events.findIndex(e=>e[1]==='fire'),fireFrame=mode==='fire'?capture.journal.events.slice(0,firstFire).filter(e=>e[1]==='preupdate').length:-1;
 const f=fixture({inputHarness:createR25InputProbe()}),terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});let maxError=0;
 try{
  for(let i=0;i<capture.trace.length&&!f.p.halted;i++){
   const row=capture.trace[i];f.p.stepRecordedFrame({now:row.now,delta:row.delta,wallTime:useTween?row.tweenNow-capture.trace[0].tweenStart:Math.floor(row.now)},capture.inputs?capture.inputs.filter(e=>e.frame===i).map(e=>e.event):i===fireFrame?[{type:'key',key:'Z',down:true}]:[]);
   if(f.p.halted)break;
   const enemies=f.s.enemies.getChildren(),bullets=f.s.bullets.getChildren();
   if(useTween){if(mode==='pause')assert.equal(!!f.s.paused,row.paused);assert.equal(f.s.run.score,row.score);assert.equal(f.s.lives,row.lives);assert.equal(f.s.waveSpawned,row.spawned);assert.equal(enemies.length,row.enemies.length);assert.equal(bullets.length,row.bullets.length);assert.deepEqual([f.s.player.x,f.s.player.y],row.player);}
   for(const e of row.enemies){const q=enemies.find(q=>q.formationIndex===e[0]);if(q){maxError=Math.max(maxError,Math.hypot(q.x-e[1],q.y-e[2]));if(useTween)assert.deepEqual([q.hp,q.diving,q.returning],e.slice(3));}}
   if(useTween)for(let j=0;j<bullets.length;j++)assert(Math.hypot(bullets[j].x-row.bullets[j][0],bullets[j].y-row.bullets[j][1])<1e-9);
  }
  if(useTween){assert(f.p.halted);assert.deepEqual(terminal.report.result,capture.result);assert.equal(f.s.time.now,capture.terminalTime);assert(maxError<1e-9);}
  return {report:terminal.report,maxError};
 }finally{f.p.close();}
}
for(const mode of ['idle','fire','pause'])test('captured '+mode+' browser clocks reproduce preterminal states and result',()=>replay(mode));
test('scene timing without the recorded tween clock still changes held-fire outcome',()=>{const r=replay('fire',false);assert.equal(r.report.result.score,500);assert(r.maxError>1);});
test('recorded frames reject mixed timing and invalid clocks before advancing',()=>{
 const f=fixture();for(const frame of [{now:NaN,delta:16,wallTime:16},{now:10,delta:-1,wallTime:16},{now:10,delta:16,wallTime:.5}])assert.throws(()=>f.p.stepRecordedFrame(frame),/Invalid recorded/);assert.equal(f.p.tick,0);
 f.p.stepRecordedFrame({now:700,delta:15,wallTime:100});assert.throws(()=>f.p.step(),/mix/);assert.throws(()=>f.p.stepRecordedFrame({now:699,delta:15,wallTime:101}),/Invalid recorded/);assert.throws(()=>f.p.stepRecordedFrame({now:701,delta:15,wallTime:99}),/Invalid recorded/);assert.equal(f.p.tick,1);f.p.close();
 const fixed=fixture();fixed.p.step();assert.throws(()=>fixed.p.stepRecordedFrame({now:30,delta:15,wallTime:30}),/mix/);fixed.p.close();
});

test('pause capture exercises frozen tweens and resume lag smoothing',()=>{const c=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/pause.json.gz')));const paused=c.trace.filter(r=>r.paused);assert(paused.length>=90);assert.equal(new Set(paused.map(r=>r.tweenNow)).size,1);assert(new Set(c.trace.map(r=>r.tweenStart)).size>1);assert(paused.at(-1).now-paused[0].now>1000);assert.deepEqual(c.inputs.filter(i=>i.event.key==='ESC').map(i=>i.event.down),[true,false,true,false]);});
