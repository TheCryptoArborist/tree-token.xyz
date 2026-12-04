import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {moduleDependencies} from '../scripts/canopy-crown/module-dependencies.mjs';
import {createSimulationPhysics,bindSimulationPhysics,simulationPhysicsFor} from '../treeforce89/frontend/tournament/simulation-physics.mjs';
import {simulationTimeFor} from '../treeforce89/frontend/tournament/simulation-time.mjs';
import {growthStages,combatRules,enemyRules} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
const original=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
const motion=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-motion-game.mjs','utf8');
const candidate=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-physics-game.mjs','utf8');
function methods(s){const scene=parseJS(s).body.flatMap(n=>n.type==='VariableDeclaration'?n.declarations:[]).find(n=>n.id.name==='re').init;return new Map(scene.body.body.filter(n=>n.type==='MethodDefinition').map(n=>[n.key.name,s.slice(n.start,n.end)]));}
const oldMethods=methods(original),newMethods=methods(candidate);
function fixture(rewritten=true){
 const driver=createSimulationPhysics(),log=[];
 const object=(label,x=100,y=100)=>{
  const data=new Map();const o={label,x,y,angle:0,rotation:0,scaleX:1,scaleY:1,displayOriginX:0,displayOriginY:0,displayWidth:10,displayHeight:10,width:10,height:10,active:true,texture:{key:label},
   getData:k=>data.get(k),setData(k,v){data.set(k,v);return this},setTexture(){return this},
   destroy(){this.active=false;this.body.destroy();log.push('destroy:'+label);}};
  driver.attachBody(o);return o;
 };
 const group=()=>{const list=[];list.getChildren=()=>list;return list;};
 const scene={physics:driver.physics,time:{now:100},run:{score:0,kills:0,shotsHit:0,perfect:0},stage:0,lives:3,weaponLevel:0,
  chain:0,pruneCharge:0,invulnUntil:0,clearedRows:new Set(),escortKills:new Map(),escortTargets:new Map(),
  shots:group(),enemies:group(),branches:group(),bullets:group(),pickups:group(),bonusObjects:group(),player:object('player',300),
  isCanopyRush:()=>false,touchWindfall(){log.push('bonus')},collectPickup(p){log.push('pickup');p.destroy()},
  cameras:{main:{shake(){},flash(){}}},events:{emit(name){log.push(name)}},banner(){},setLesson(){},updateHud(){},applyStage(){},rescueCapturedWing(){},
  maybeDropGrowthSeed(){},maybeDropWeaponCore(){},maybeDropVictoryTurbo(){},maybeDropBoom(){},endRun(){log.push('end')}};
 const scope={simulationPhysicsFor,simulationTimeFor,A:growthStages,M:combatRules,N:enemyRules,D:{PLAYER_DAMAGED:'damage',ENEMY_KILLED:'kill'},I:{green:0,danger:0,gold:0},Q(){},W(){},$(){},flashEnemyHit(){},enemyDeathFx(){}};
 for(const name of ['bindCollisions','hitEnemy','damagePlayer'])scene[name]=vm.runInNewContext('({'+(rewritten?newMethods:oldMethods).get(name)+'}).'+name,scope);
 if(rewritten){scene.physics={};bindSimulationPhysics(scene,driver.physics);}
 const enemy=(label,hp=1)=>{const e=object(label);e.hp=hp;e.kind='bat';e.setData('formationRow',-1);scene.enemies.push(e);return e;};
 const shot=(pierce=0)=>{const e=object('shot');e.setData('hitIds',new Set()).setData('damage',1).setData('pierce',pierce);scene.shots.push(e);return e;};
 return {driver,scene,object,enemy,shot,log,step(){scene.bindCollisions();driver.advance();}};
}
test('dependency extraction distinguishes nested shadowed loaders and rejects truly dynamic imports',()=>{
 assert.deepEqual(moduleDependencies('(e,t,n)=>{const a=n(42);function inner(n){return n(foo)};(()=>n(7))();}'),[42,7]);
 assert.deepEqual(moduleDependencies('(e,t,n)=>{let r=()=>{const n=x=>x;return n(9)};return n(42)}'),[42]);
 assert.throws(()=>moduleDependencies('(e,t,n)=>n(foo)'),/Dynamic/);
});
test('released physics module bodies retain exact source bytes and candidate edits only redirect physics',()=>{
 const captured=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8'),s=fs.readFileSync('treeforce89/frontend/tournament/phaser-physics.mjs','utf8'),report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-physics.json'));
 assert.equal(sha(captured),report.baseEngineSha256);assert.equal(sha(s),report.physicsSha256);
 const body=parseJS(s).body[0].declaration.body.body;const modules=body.find(n=>n.type==='VariableDeclaration'&&n.declarations[0].id.name==='modules').declarations[0].init.properties;
 assert.equal(modules.length,report.modules.length);for(const p of modules){const text=s.slice(p.value.start,p.value.end);assert(captured.includes(text));assert.equal(sha(text),report.modules.find(m=>m.id===p.key.value).sha256);}
 assert.equal(candidate.replace('import {simulationPhysicsFor} from "./simulation-physics.mjs";\n','').replaceAll('simulationPhysicsFor(this)','this.physics'),motion);
 assert.equal(candidate.split('simulationPhysicsFor(this)').length-1,20);
});
test('real World overlaps drive actual r25 hit/scoring callbacks identically for ordinary and piercing shots',()=>{
 for(const pierce of [0,1]){
  const results=[];
  for(const rewritten of [false,true]){
   const f=fixture(rewritten);f.enemy('first');f.enemy('second');f.shot(pierce);f.step();
   results.push({score:f.scene.run.score,kills:f.scene.run.kills,hits:f.scene.run.shotsHit,log:f.log});
   assert.equal(f.scene.run.kills,pierce+1);assert.equal(f.scene.run.score,(pierce+1)*100);assert.equal(f.scene.run.shotsHit,1);f.driver.close();
  }
  assert.deepEqual(results[0],results[1]);
 }
});
test('piercing shot cannot damage the same overlapping enemy twice across physics updates',()=>{
 const f=fixture();const e=f.enemy('armored',3);f.shot(2);f.step();assert.equal(e.hp,2);f.driver.advance();assert.equal(e.hp,2);assert.equal(f.scene.run.shotsHit,1);assert.equal(f.scene.run.kills,0);f.driver.close();
});
test('bonus/pickup callbacks precede player hazards, and same-update hazards only remove one life',()=>{
 const results=[];
 for(const rewritten of [false,true]){
  const f=fixture(rewritten);f.scene.player.x=100;
  f.scene.bonusObjects.push(f.object('bonus'));f.scene.pickups.push(f.object('pickup'));f.scene.bullets.push(f.object('bullet'));f.enemy('enemy');f.step();
  assert.equal(f.scene.lives,2);assert.equal(f.scene.invulnUntil,100+combatRules.damageInvuln);
  assert(f.log.indexOf('bonus')<f.log.indexOf('pickup'));assert(f.log.indexOf('pickup')<f.log.indexOf('damage'));assert.equal(f.log.filter(x=>x==='damage').length,1);
  results.push(f.log);f.driver.close();
 }
 assert.deepEqual(results[0],results[1]);
});
test('shield bullet clearing runs before the player bullet collision',()=>{
 const f=fixture();f.scene.player.x=100;f.scene.branches.push(f.object('branch'));f.scene.bullets.push(f.object('bullet'));f.step();assert.equal(f.scene.lives,3);assert(f.log.includes('destroy:bullet'));assert(!f.log.includes('damage'));f.driver.close();
});
test('real bodies retain fixed-step motion, pause and world-bound events',()=>{
 const f=fixture();const e=f.object('moving',100);e.body.setVelocity(120,0);f.driver.advance();assert.equal(e.x,102);
 f.driver.world.isPaused=true;f.driver.advance();assert.equal(e.x,102);f.driver.world.isPaused=false;
 e.body.setCollideWorldBounds(true);e.body.onWorldBounds=true;let boundaries=0;
 f.driver.world.on('worldbounds',body=>{assert.equal(body,e.body);boundaries++;});
 for(let i=0;i<200;i++)f.driver.advance();assert.equal(e.x,470);assert(boundaries>0);f.driver.close();
});
test('binding lifecycle is explicit and missing game-object factory fails rather than fabricating sprites',()=>{
 const p=createSimulationPhysics(),scene={physics:{}};assert.equal(simulationPhysicsFor(scene),scene.physics);const release=bindSimulationPhysics(scene,p.physics);assert.equal(simulationPhysicsFor(scene),p.physics);assert.throws(()=>bindSimulationPhysics(scene,p.physics),/already/);release();assert.equal(simulationPhysicsFor(scene),scene.physics);
 assert.throws(()=>p.physics.add.sprite(),/factory required/);assert.throws(()=>p.advance(-1),/delta/);p.close();assert.throws(()=>p.advance(),/closed/);
});
