import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {Clock} from '../treeforce89/frontend/tournament/phaser-time.mjs';
import {createFixedStepTime,bindSimulationTime,simulationTimeFor} from '../treeforce89/frontend/tournament/simulation-time.mjs';
import {growthStages} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const source=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
const candidate=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-timed-game.mjs','utf8');
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
function walk(n,visit){if(!n||typeof n!=='object')return;visit(n);for(const v of Object.values(n))if(Array.isArray(v))v.forEach(x=>walk(x,visit));else if(v&&typeof v==='object')walk(v,visit);}
function method(name){let found;walk(parseJS(candidate),n=>{if(n.type==='VariableDeclarator'&&n.id.name==='re')found=n.init.body.body.find(m=>m.key.name===name)});assert(found);return vm.runInNewContext('({'+candidate.slice(found.start,found.end)+'})[name]',{name,simulationTimeFor,A:growthStages,I:{danger:0,green:0},$:()=>{}});}
function runTicks(time,n){for(let i=0;i<n;i++)time.step();}
function sprite(){return {active:true,body:{enable:true},setDepth(){return this},setScale(){return this},setTint(){return this},setActive(v){this.active=v;return this},setVisible(){return this},setPosition(x,y){this.x=x;this.y=y;return this}};}
function actor(){const data=new Map();return {...sprite(),getData:k=>data.get(k),setData(k,v){data.set(k,v);return this}};}
test('extracted Phaser time module bodies match their pinned source hashes',()=>{
 const s=fs.readFileSync('treeforce89/frontend/tournament/phaser-time.mjs','utf8');
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-time.json'));
 assert.equal(sha(s),report.clockSha256);
 const modules=parseJS(s).body[0].declarations[0].init.properties;
 assert.equal(modules.length,report.modules.length);
 for(const p of modules){const entry=report.modules.find(m=>m.id===p.key.value);assert(entry);assert.equal(sha(s.slice(p.value.start,p.value.end)),entry.sha256);}
});
test('all candidate edits are clock redirection; original gameplay and physics expressions otherwise identical',()=>{
 assert.equal(candidate.replace('import {simulationTimeFor} from "./simulation-time.mjs";\n','').replaceAll('simulationTimeFor(this)','this.time'),source);
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-time.json'));
 assert.equal(candidate.split('simulationTimeFor(this)').length-1,report.redirectedReads);assert.equal(report.redirectedReads,46);
});
test('fixed driver preserves insertion order, nested timer deferral and pause semantics',()=>{
 const t=createFixedStepTime({hz:100}),events=[];
 t.clock.delayedCall(20,()=>{events.push(['first',t.clock.now]);t.clock.delayedCall(0,()=>events.push(['nested',t.clock.now]));});
 t.clock.delayedCall(20,()=>events.push(['second',t.clock.now]));
 runTicks(t,2);assert.deepEqual(events,[['first',20],['second',20]]);
 t.clock.paused=true;runTicks(t,10);assert.equal(t.clock.now,120);assert.equal(events.length,2);
 t.clock.paused=false;t.step();assert.deepEqual(events[2],['nested',130]);
 t.close();assert.throws(()=>t.step(),/closed/);
});
test('fixed driver matches direct released clock updates for repeats, scaling, cancellation and pause',()=>{
 const fixed=createFixedStepTime({hz:60,startTime:123});
 const events={on(){},once(){},off(){}};const direct=new Clock({sys:{events,game:{loop:{time:123}}}});direct.boot();direct.start();
 const logs=[[],[]];[fixed.clock,direct].forEach((clock,i)=>{
  clock.addEvent({delay:75,repeat:4,timeScale:.5,callback:()=>logs[i].push(['repeat',clock.now])});
  const cancelled=clock.delayedCall(400,()=>logs[i].push(['cancelled']));clock.removeEvent(cancelled);
  clock.delayedCall(200,()=>clock.delayedCall(0,()=>logs[i].push(['nested',clock.now])));
 });
 for(let tick=1;tick<=240;tick++){
  for(const clock of [fixed.clock,direct]){clock.paused=tick>=30&&tick<60;clock.timeScale=tick>100?.75:1;}
  fixed.step();direct.preUpdate();direct.update(123+tick*1000/60,1000/60);
 }
 assert.deepEqual(logs[0],logs[1]);assert(logs[0].some(e=>e[0]==='repeat'));assert(!logs[0].some(e=>e[0]==='cancelled'));
 fixed.close();direct.destroy();
});
test('actual r25 captor raid scheduling retains delay, duplicate prevention and inactive-enemy check',()=>{
 const t=createFixedStepTime({hz:100}),enemy=actor(),calls=[];
 enemy.setData('holding',true);
 const scene={time:{},capturedWing:{active:true},captorRaid:e=>calls.push(e)};bindSimulationTime(scene,t.clock);
 const schedule=method('scheduleCaptorRaid');schedule.call(scene,enemy);schedule.call(scene,enemy);
 runTicks(t,184);assert.equal(calls.length,0);t.step();assert.deepEqual(calls,[enemy]);
 schedule.call(scene,enemy);enemy.active=false;runTicks(t,185);assert.equal(calls.length,1);assert.equal(enemy.getData('raidScheduled'),false);t.close();
});
test('actual r25 capture callback restores a reserve at 900ms or ends the final life at 750ms',()=>{
 const capture=method('capturePlayer');
 for(const lives of [1,2]){
  const t=createFixedStepTime({hz:100}),enemy=actor();let ended=0;
  const scene={time:{},player:sprite(),stage:2,lives,weaponLevel:3,physics:{add:{sprite}},
   banner(){},setLesson(){},updateHud(){},applyStage(){},endRun(){ended++},tweens:{add(){}},returnToFormation(){}};
  bindSimulationTime(scene,t.clock);capture.call(scene,enemy);
  assert.equal(scene.lives,lives-1);assert.equal(scene.player.active,false);assert.equal(scene.weaponLevel,2);
  runTicks(t,74);assert.equal(ended,0);t.step();assert.equal(ended,lives===1?1:0);
  runTicks(t,15);
  if(lives===2){assert.equal(scene.player.active,true);assert.equal(scene.stage,0);assert.equal(scene.invulnUntil,2500);assert.equal(scene.player.x,240);}
  else assert.equal(scene.player.active,false);
  t.close();
 }
});
test('clock binding defaults to Phaser, can be released, and prevents accidental double binding',()=>{
 const t=createFixedStepTime(),scene={time:{now:9}};
 assert.equal(simulationTimeFor(scene),scene.time);const release=bindSimulationTime(scene,t.clock);
 assert.equal(simulationTimeFor(scene),t.clock);assert.throws(()=>bindSimulationTime(scene,t.clock),/already/);
 release();assert.equal(simulationTimeFor(scene),scene.time);t.close();
 assert.throws(()=>createFixedStepTime({hz:0}),/configuration/);
});
