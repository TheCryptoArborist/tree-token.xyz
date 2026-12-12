import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import vm from 'node:vm';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {createSimulationMotion,bindSimulationMotion,simulationMotionFor} from '../treeforce89/frontend/tournament/simulation-motion.mjs';
import {createMotionRuntime} from '../treeforce89/frontend/tournament/phaser-motion.mjs';
import {createFixedStepTime,bindSimulationTime,simulationTimeFor} from '../treeforce89/frontend/tournament/simulation-time.mjs';
import {faceFlightPath} from '../production/canopy-crown-game-source/play/treeforce89/assets/enemy-animation-r14.js';
import {attackPath} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const source=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
const timed=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-timed-game.mjs','utf8');
const candidate=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-motion-game.mjs','utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
function sceneMethods(s){const declaration=parseJS(s).body.flatMap(n=>n.type==='VariableDeclaration'?n.declarations:[]).find(n=>n.id.name==='re');return new Map(declaration.init.body.body.filter(m=>m.type==='MethodDefinition').map(m=>[m.key.name,s.slice(m.start,m.end)]));}
const oldMethods=sceneMethods(source),newMethods=sceneMethods(candidate);
function actor(){const data=new Map();return {active:true,x:0,y:0,angle:0,formationIndex:3,homeX:213,homeY:112,
 setPosition(x,y){this.x=x;this.y=y;return this},setAngle(v){this.angle=v;return this},getData:k=>data.get(k),setData(k,v){data.set(k,v);return this}};}
function setup(rewritten,wave=0){
 const motion=createSimulationMotion(),time=createFixedStepTime({hz:100});
 const scope={simulationMotionFor,simulationTimeFor,faceFlightPath,setDiveWarning:()=>{},b:attackPath,n:{Math:{Vector2:motion.Vector2},Curves:{CubicBezier:motion.CubicBezier}}};
 const events=[],scene={run:{wave},player:{active:true},time:time.clock,tweens:motion.manager,attackPatternSerial:0,
  isCanopyRush:()=>false,enemyFire:()=>events.push(['fire',time.clock.now]),scheduleCaptorRaid:()=>events.push(['raid',time.clock.now])};
 for(const name of ['flyEntry','executeDive','returnToFormation'])scene[name]=vm.runInNewContext('({'+(rewritten?newMethods:oldMethods).get(name)+'}).'+name,scope);
 if(rewritten){scene.time={};scene.tweens={};bindSimulationTime(scene,time.clock);bindSimulationMotion(scene,motion.manager);}
 return {scene,motion,time,events,step(){time.step();motion.advanceTo(Math.round(time.clock.now));},close(){time.close();motion.close();}};
}
test('released tween and curve dependency bodies are preserved verbatim',()=>{
 const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');
 const module=fs.readFileSync('treeforce89/frontend/tournament/phaser-motion.mjs','utf8');
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-motion.json'));
 assert.equal(sha(original),report.baseEngineSha256);assert.equal(sha(module),report.motionSha256);
 const body=parseJS(module).body[0].declaration.body.body;
 const modules=body.find(n=>n.type==='VariableDeclaration'&&n.declarations[0].id.name==='modules').declarations[0].init.properties;
 assert.equal(modules.length,report.modules.length);
 for(const p of modules){const text=module.slice(p.value.start,p.value.end),record=report.modules.find(m=>m.id===p.key.value);assert.equal(sha(text),record.sha256);assert(original.includes(text),String(record.id));}
});
test('motion candidate changes only tween access; clocks, collision and score code are preserved',()=>{
 assert.equal(candidate.replace('import {simulationMotionFor} from "./simulation-motion.mjs";\n','').replaceAll('simulationMotionFor(this)','this.tweens'),timed);
 assert.equal(candidate.split('simulationMotionFor(this)').length-1,33);
});
test('private clock driver matches released TweenManager update, lag smoothing and pause behavior',()=>{
 const a=createSimulationMotion();let now=0;const {TweenManager}=createMotionRuntime(()=>now);
 const events={on(){},once(){},off(){}};const b=new TweenManager({sys:{events}});b.boot();b.start();
 const targets=[{x:0},{x:0}],logs=[[],[]];[a.manager,b].forEach((manager,i)=>manager.add({targets:targets[i],x:100,duration:500,ease:'Sine.inOut',yoyo:true,repeat:1,onComplete:()=>logs[i].push('done')}));
 for(const next of [...Array.from({length:100},(_,i)=>(i+1)*10),1700,...Array.from({length:260},(_,i)=>1710+i*10)]){
  now=next;a.manager.paused=b.paused=next>=200&&next<400;a.advanceTo(next);b.update();assert.equal(targets[0].x,targets[1].x);
 }
 assert.deepEqual(logs[0],['done']);assert.deepEqual(logs[0],logs[1]);a.close();b.destroy();
});
test('actual r25 entry curves and completion match baseline on all path types at early/late waves',()=>{
 for(const wave of [0,4,9])for(const pattern of ['leftArc','rightArc','cross','sweep']){
  const a=setup(false,wave),b=setup(true,wave),x=actor(),y=actor();a.scene.flyEntry(x,pattern);b.scene.flyEntry(y,pattern);
  for(let i=0;i<500;i++){
   a.step();b.step();assert.deepEqual([y.x,y.y,y.angle,y.settled],[x.x,x.y,x.angle,x.settled]);
  }
  assert.equal(y.settled,true);assert.deepEqual([y.x,y.y],[y.homeX,y.homeY]);assert.deepEqual(a.events,b.events);a.close();b.close();
 }
});
test('actual dive and return callbacks preserve position, scheduled fire and captor raid continuation',()=>{
 for(const type of ['charge','hook','crossfire']){
  const a=setup(false,5),b=setup(true,5),x=actor(),y=actor();
  const plan={type,c1:{x:100,y:300},c2:{x:350,y:450},end:{x:200,y:755},duration:1400};
  for(const [s,e]of [[a,x],[b,y]]){e.diving=true;e.setData('divePlan',plan).setData('isCaptor',true).setData('holding',true);s.scene.executeDive(e);}
  for(let i=0;i<300;i++){a.step();b.step();assert.deepEqual([y.x,y.y,y.angle,y.returning,y.settled],[x.x,x.y,x.angle,x.returning,x.settled]);}
  assert.equal(y.settled,true);assert.equal(y.returning,false);assert(a.events.some(e=>e[0]==='raid'));assert.equal(a.events.filter(e=>e[0]==='fire').length,2);assert.deepEqual(a.events,b.events);a.close();b.close();
 }
});
test('an enemy destroyed during entry is not moved or settled by later tween callbacks',()=>{
 const t=setup(true,0),enemy=actor();t.scene.flyEntry(enemy,'leftArc');for(let i=0;i<20;i++)t.step();enemy.active=false;
 const position=[enemy.x,enemy.y];for(let i=0;i<500;i++)t.step();assert.deepEqual([enemy.x,enemy.y],position);assert.notEqual(enemy.settled,true);t.close();
});
test('motion bindings, shutdown and timestamp validation prevent accidental double stepping',()=>{
 const t=createSimulationMotion(),scene={tweens:{}};assert.equal(simulationMotionFor(scene),scene.tweens);
 const release=bindSimulationMotion(scene,t.manager);assert.equal(simulationMotionFor(scene),t.manager);assert.throws(()=>bindSimulationMotion(scene,t.manager),/already/);release();assert.equal(simulationMotionFor(scene),scene.tweens);
 t.advanceTo(10);assert.throws(()=>t.advanceTo(9),/Monotonic/);assert.throws(()=>t.advanceTo(10.5),/integer/);t.close();assert.throws(()=>t.advanceTo(11),/closed/);
});
