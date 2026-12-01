import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {createR25WaveProbe} from '../treeforce89/frontend/tournament/r25-wave-probe.mjs';
import {attachR25Combat} from '../treeforce89/frontend/tournament/r25-combat-probe.mjs';
import {faceFlightPath,animateEnemy} from '../production/canopy-crown-game-source/play/treeforce89/assets/enemy-animation-r14.js';
import {applyEnemyFeedback,setDiveWarning,flashEnemyHit} from '../production/canopy-crown-game-source/play/treeforce89/assets/enemy-feedback-r7.js';
import {arborwingMount} from '../treeforce89/frontend/tournament/r25-scene-geometry.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function visual(){const data=new Map();return {active:true,x:0,y:0,alpha:1,scale:1,setText(){return this},setY(y){this.y=y;return this},setVisible(){return this},setSize(){return this},setDepth(){return this},setStrokeStyle(){return this},setAngle(){return this},setPosition(x,y){this.x=x;this.y=y;return this},setData(k,v){data.set(k,v);return this},getData:k=>data.get(k),destroy(){this.active=false}};}
function fixture({wave=0,seed=123,missing}={}){
 const log=[],presentation={lessonText:visual(),waveText:visual(),badgeText:visual(),bossHpText:visual(),bossHpFill:visual(),notice:visual(),children:{getByName(){}},banner(){},setLesson(){},clearTouchState(){},sound(){},tone(){}};
 const p=createR25WaveProbe({seed,wave,presentation,faceFlightPath,onWaveCleared(){this.waveClearing=true;log.push(['clear',this.time.now]);}});
 const callbacks={};
 for(const name of ['updateShield','updateCapture','updatePickups','drawMeters','updateHud','rescueCapturedWing','maybeDropGrowthSeed','maybeDropWeaponCore','maybeDropVictoryTurbo','maybeDropBoom'])callbacks[name]=function(){log.push([name,this.time.now]);};
 callbacks.endRun=function(){log.push(['terminal',this.time.now]);this.player.setActive(false);this.waveClearing=true;};
 if(missing)delete callbacks[missing];
 const services={add:{rectangle:visual,circle:visual},cameras:{main:{shake(){},flash(){}}},input:{manager:{pointers:[]},keyboard:{createCursorKeys:()=>({left:{},right:{}}),addKeys:()=>({A:{},D:{}})}},game:{loop:{actualFps:60}},stageText:visual(),powerText:visual(),turboText:visual(),fpsText:visual(),coordText:visual(),fireText:visual()};
 const effects={faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,arborwingMount,sound(){},tone(){},particles(){},enemyDeathFx(){}};
 attachR25Combat(p,{effects,services,callbacks});return {p,s:p.scene,log,effects,services,callbacks};
}
test('all fourteen integrated combat methods retain exact released source and dependencies',()=>{
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/combat-runtime.json')),game=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
 assert.equal(sha(game),report.gameSha256);assert.equal(sha(fs.readFileSync('treeforce89/frontend/tournament/r25-combat-methods.mjs')),report.outputSha256);
 assert.equal(sha(fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js')),report.baseEngineSha256);
 const f=fixture();for(const {name,sha256} of report.methods){assert(game.includes(f.s[name].toString()));assert.equal(sha(f.s[name].toString()),sha256);}assert.throws(()=>attachR25Combat(f.p,{effects:f.effects,services:f.services}),/fresh/);f.p.close();
});
function trace(seed){const f=fixture({seed}),trace=[];f.s.fireHeld=true;for(let i=0;i<1500;i++){f.p.step();if(i%30===0)trace.push({run:{...f.s.run},lives:f.s.lives,charge:f.s.pruneCharge,enemies:f.s.enemies.getChildren().map(e=>[e.x,e.y,e.hp,e.diving,e.returning,e.phase]),bullets:f.s.bullets.getChildren().map(b=>[b.x,b.y]),shots:f.s.shots.countActive()});}f.p.close();return trace;}
test('seeded 25-second combat repeats movement, actual firing, collisions and scoring',()=>{
 const a=trace(123);assert.deepEqual(trace(123),a);assert.notDeepEqual(trace(456),a);
 assert(a.some(frame=>frame.run.shotsFired>0));assert(a.some(frame=>frame.run.shotsHit>0));assert(a.some(frame=>frame.run.score>0));assert(a.some(frame=>frame.enemies.some(e=>e[3]||e[4])));
});
test('formation dive chooses seeded escorts, emits delayed shots and returns to formation',()=>{
 const f=fixture({wave:1});f.s.player.body.enable=false;while(f.p.tick<400)f.p.step();
 const enemies=f.s.enemies.getChildren();assert(enemies.some(e=>e.settled));
 // Isolate the chosen attack from periodic re-selection while retaining exact trajectory callbacks.
 f.s.beginFormationDive(f.s.time.now);f.s.nextDiveAt=1e9;f.s.nextEnemyFireAt=1e9;
 const divers=enemies.filter(e=>e.diving);assert(divers.length);let fired=false,returned=false;f.s.bullets.createCallback=()=>{fired=true;};for(let i=0;i<360;i++){f.p.step();returned ||= divers.some(e=>e.active&&e.settled&&!e.diving&&!e.returning);}
 assert(fired);assert(returned);f.p.close();
});
test('mutation activation and real animation preserve the transformed combat state',()=>{
 const f=fixture({wave:4});f.s.updateWaves=()=>{};f.s.spawn('bat','leftArc');const enemy=f.s.enemies.getChildren()[0];f.s.tweens.killAll();enemy.setPosition(100,150);enemy.settled=true;enemy.setData('mutateAt',1);const hp=enemy.hp;
 f.p.step();assert.equal(enemy.getData('transformed'),true);assert.equal(enemy.hp,hp+1);assert.equal(enemy.texture.key,'wasp');assert.equal(enemy.scaleX,1.12);f.p.step();assert(enemy.texture.key.startsWith('wasp-wing-'));assert.equal(enemy.hp,hp+1);f.p.close();
});
test('real overlap scoring counts a piercing shot once and grants row-clear bonus',()=>{
 const f=fixture();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};
 for(let i=0;i<2;i++){f.s.spawn('bat');const e=f.s.enemies.getChildren().at(-1);e.setPosition(100,150);e.setData('formationRow',0);e.hp=1;}
 f.s.tweens.killAll();const shot=f.s.shots.create(100,150,'small');shot.setData('damage',1).setData('pierce',1).setData('hitIds',new Set());
 f.p.step();assert.equal(f.s.run.kills,2);assert.equal(f.s.run.shotsHit,1);assert.equal(f.s.run.score,700);assert.equal(shot.active,false);f.p.step();assert.equal(f.s.run.score,700);f.p.close();
});
test('simultaneous hazards cost one life and terminal callback follows three separated seedling hits',()=>{
 const f=fixture();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};
 const hit=()=>{for(let i=0;i<2;i++)f.s.bullets.create(f.s.player.x,f.s.player.y,'small');f.p.step();};
 hit();assert.equal(f.s.lives,2);assert.equal(f.log.filter(e=>e[0]==='terminal').length,0);
 for(let life=1;life>=0;life--){while(f.s.time.now<f.s.invulnUntil)f.p.step();hit();assert.equal(f.s.lives,life);}
 assert.equal(f.log.filter(e=>e[0]==='terminal').length,1);f.p.close();
});
test('unintegrated gameplay callback stops the probe and prevents subsequent stepping',()=>{
 const f=fixture({missing:'updateShield'});assert.throws(()=>f.p.step(),/Unintegrated gameplay callback: updateShield/);assert.throws(()=>f.p.step(),/failed/);f.p.close();
});
