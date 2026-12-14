// Compare actual browser fixed-scheduler ticks to independently derived replay.
import {gunzipSync} from 'node:zlib';import fs from 'node:fs';import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {applyOrderedInputProbe} from '../../treeforce89/frontend/tournament/ordered-input-probe.mjs';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {createFixedScheduler} from '../../treeforce89/frontend/tournament/fixed-scheduler.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
const mode=process.argv[2]||'fire';assert(['idle','fire','keyboard','focus','background','touch','touchbar','controller','mixed','guide','wave-2','wave-10','clear-regular','clear-challenge','clear-windfall','clear-victory','earned-run','campaign'].includes(mode));
const dir='release/canopy-fixed-probe/',raw=process.argv.includes('--fixture')?gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-'+mode+'.json.gz')):fs.readFileSync(dir+mode+'-browser.json'),capture=JSON.parse(raw);
if(mode==='background'){
 const hidden=capture.lifecycle.findIndex(e=>e.type==='visibilitychange'&&e.trusted&&e.hidden);assert(hidden>=0);
 assert(capture.lifecycle.slice(hidden+1).some(e=>e.type==='visibilitychange'&&e.trusted&&!e.hidden));
 const check=capture.backgroundCheck;assert(check.released&&check.explicitResume);assert.equal(check.hiddenTick,check.afterHidden.tick);assert(check.afterHidden.hidden&&check.afterHidden.paused);
}
if(mode==='guide'){assert.deepEqual(capture.guideCheck.before,capture.guideCheck.after);assert.equal(capture.guideCheck.after.tick,0);assert(capture.guideCheck.after.paused);assert.equal(capture.guideCheck.after.shots,0);assert.equal(capture.guideCheck.after.spawned,0);assert.equal(capture.guideCheck.seen,'1');assert(capture.guideCheck.startMissionTapped);}
assert(capture.result);assert.deepEqual(capture.errors,[]);assert.deepEqual(capture.missing,[]);
const baseInput=createR25InputProbe();let f;
f=fixture({inputHarness:{...baseInput,dispatch:events=>applyOrderedInputProbe(f.s,baseInput.dispatch,events)}});const terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
if(['touch','touchbar','mixed','guide'].includes(mode))f.s.autoFire=true;
if(['touchbar','mixed'].includes(mode)){f.s.stage=2;f.s.pruneCharge=100;f.s.applyStage(false);}
if(mode.startsWith('wave-'))f.s.startWave(Number(mode.slice(5))-1);
if(mode.startsWith('clear-')){f.s.startWave({'clear-regular':0,'clear-challenge':1,'clear-windfall':3,'clear-victory':9}[mode]);f.s.waveSpawned=f.s.waveData(f.s.run.wave).spawns.length;f.s.roundSequence();}
const inputByTick=new Map();for(const {tick,event} of capture.appliedInputs||[]){if(!inputByTick.has(tick))inputByTick.set(tick,[]);inputByTick.get(tick).push(event);}
let maxError=0,checked=0;
const scheduler=createFixedScheduler({step(frame){
 const applied=inputByTick.get(frame.tick)||[];
 f.p.stepRecordedFrame(frame,['keyboard','focus','background','touch','touchbar','controller','mixed','guide','earned-run','campaign'].includes(mode)?applied:(mode==='fire'||mode.startsWith('wave-'))&&frame.tick===3?[{type:'key',key:'Z',down:true}]:[]);
 const row=capture.trace[frame.tick-1];assert(row,'Browser trace ended early');assert.equal(row.now,frame.now);
 if(!f.p.halted){
  if(Object.hasOwn(row,'introState'))assert.deepEqual(f.s.bonusIntro?{elapsed:f.s.bonusIntro.elapsed,phase:f.s.bonusIntro.phase,repeat:f.s.bonusIntro.repeat}:null,row.introState);
  if(row.phase){assert.equal(f.s.bonusIntro?'intro':f.s.challenge?'challenge':f.s.windfall?'windfall':f.s.waveClearing?'clear':'combat',row.phase);assert.equal(f.s.run.clearedWaves||0,row.clearedWaves);assert.deepEqual(Object.fromEntries(Object.entries(f.s.challenge||f.s.windfall||{}).filter(([k,v])=>['number','boolean','string'].includes(typeof v))),row.bonusState);const bonus=f.s.bonusObjects.getChildren();assert.equal(bonus.length,row.bonusObjects.length);for(let i=0;i<bonus.length;i++){assert.equal(bonus[i].getData('bonusKind')??null,row.bonusObjects[i][2]);maxError=Math.max(maxError,Math.hypot(bonus[i].x-row.bonusObjects[i][0],bonus[i].y-row.bonusObjects[i][1]));}}
  if(row.stage!==undefined){assert.equal(f.s.stage,row.stage);assert.equal(f.s.pruneCharge,row.pruneCharge);assert.equal(f.s.shieldUntil||0,row.shieldUntil);}
  assert.equal(f.s.run.wave,row.wave);assert.equal(f.s.run.score,row.score);assert.equal(f.s.lives,row.lives);assert.equal(f.s.waveSpawned,row.spawned);
  assert.deepEqual([f.s.player.x,f.s.player.y],row.player);
  const enemies=f.s.enemies.getChildren(),bullets=f.s.bullets.getChildren();if(row.bossCount!==undefined)assert.equal(enemies.filter(e=>e.getData('boss')).length,row.bossCount);assert.equal(enemies.length,row.enemies.length);assert.equal(bullets.length,row.bullets.length);
  for(let i=0;i<enemies.length;i++){const e=enemies[i],r=row.enemies[i];assert.equal(e.formationIndex??null,r[0]);assert.deepEqual([e.hp??null,e.diving??null,e.returning??null],r.slice(3));maxError=Math.max(maxError,Math.hypot(e.x-r[1],e.y-r[2]));}
  for(let i=0;i<bullets.length;i++)maxError=Math.max(maxError,Math.hypot(bullets[i].x-row.bullets[i][0],bullets[i].y-row.bullets[i][1]));checked++;
 }
 return !f.p.halted;
}});
try{
 while(!scheduler.stopped&&scheduler.tick<capture.trace.length)scheduler.replay();
 assert(scheduler.stopped);assert.equal(scheduler.tick,capture.trace.length);assert.deepEqual(terminal.report.result,capture.result);assert.equal(f.s.time.now,capture.terminalTime);assert(maxError<1e-9);
 const report={mode,checkedPreterminalTicks:checked,terminalTick:scheduler.tick,maxPositionError:maxError,result:capture.result,terminalTime:capture.terminalTime,browser:capture.browser,schedulerVersion:capture.schedulerVersion,engineSha256:capture.engineSha256,traceSha256:crypto.createHash('sha256').update(raw).digest('hex'),verdict:mode==='campaign'?'Fresh input-only automated campaign matches browser through earned victory; not human playability or official acceptance':mode==='earned-run'?'Input-only fresh attempt earns two clears and challenge completion before wave-three loss; not full campaign or official acceptance':mode.startsWith('clear-')?'Controlled clear-state transition matches derived replay; not earned clears or complete campaign acceptance':mode.startsWith('wave-')?'Controlled later-wave start matches derived replay through loss; not full campaign or official acceptance':mode==='guide'?'First-time touch guide freezes startup and resumed gameplay matches replay; not official acceptance':mode==='mixed'?'Mixed diagnostic controls match replay in recorded application order; not official acceptance':mode==='controller'?'Simulated controller sampling, pause and disconnect match derived replay; not hardware or official acceptance':mode==='touchbar'?'Mobile DOM button actions match derived replay with controlled charged-shield setup; not official acceptance':mode==='touch'?'Canvas touch drag/cancel and automatic firing match derived replay; not official acceptance':['keyboard','focus','background'].includes(mode)?'Browser keyboard and pause experiment matches derived replay; not official acceptance':'Browser scheduler experiment matches derived replay; prescribed input only, not official acceptance'};
 if(!process.argv.includes('--fixture'))fs.writeFileSync(dir+mode+'-comparison.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{f.p.close();}
