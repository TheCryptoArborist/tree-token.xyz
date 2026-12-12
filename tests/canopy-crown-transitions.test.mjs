import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {canopyRushRules,windfallRules} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const controlled=()=>{const f=fixture();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};return f;};
function until(f,predicate,max=6000){for(let i=0;i<max&&!predicate();i++)f.p.step();assert(predicate(),'condition not reached');}
function capture(f){f.s.beginRootSnare();until(f,()=>!f.s.player.active,180);return f.s.snareEnemy;}
test('round-presentation helper is byte-identical to the captured release',()=>{
 const path='/play/treeforce89/assets/round-presentation-r12.js',source=fs.readFileSync('treeforce89/frontend/tournament/r25-round-presentation.mjs'),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
 assert.equal(sha(source),JSON.parse(fs.readFileSync('production/canopy-crown-game-source/manifest.json')).records[path].sha256);assert.equal(sha(source),JSON.parse(fs.readFileSync('docs/canopy-crown/combat-runtime.json')).roundPresentationSha256);
});
test('capture removes a life, deploys reserve after 900ms, then enables rescue and dual firing',()=>{
 const f=controlled(),s=f.s;s.stage=2;s.weaponLevel=2;s.applyStage(false);const captor=capture(f),capturedAt=s.time.now;
 assert.equal(s.lives,2);assert.equal(s.capturedStage,2);assert.equal(s.weaponLevel,1);assert.equal(s.player.body.enable,false);
 until(f,()=>s.time.now>=capturedAt+850);assert.equal(s.player.active,false);until(f,()=>s.player.active,10);assert.equal(s.stage,0);assert.equal(s.player.body.enable,true);
 s.player.body.enable=false;until(f,()=>captor.getData('rescueWindow'),300);const before=s.run.score;s.hitEnemy(captor,6,false);
 assert.equal(s.grafted,true);assert(s.run.score>=before+2500);assert.equal(s.capturedWing,undefined);assert.equal(s.rescuedWing.body,null);
 s.lastShot=-1000;s.fire(true);assert.equal(s.shots.countActive(),2);const lives=s.lives;s.invulnUntil=0;s.damagePlayer();assert.equal(s.grafted,false);assert.equal(s.lives,lives);f.p.close();
});
test('capture on the final life invokes terminal callback after the original 750ms delay',()=>{
 const f=controlled();f.s.lives=1;capture(f);const at=f.s.time.now;assert.equal(f.s.lives,0);until(f,()=>f.s.time.now>=at+700);assert.equal(f.log.filter(e=>e[0]==='terminal').length,0);until(f,()=>f.log.some(e=>e[0]==='terminal'),10);assert(f.s.time.now>=at+750);assert.equal(f.s.player.active,false);f.p.close();
});
test('three protected-captor hits respect corruption cooldown and create a corrupted attacker',()=>{
 const f=controlled(),s=f.s,captor=capture(f);s.hitEnemy(captor,1,false);assert.equal(captor.getData('corruptionHits'),1);s.hitEnemy(captor,1,false);assert.equal(captor.getData('corruptionHits'),1);
 for(let i=2;i<=3;i++){const at=captor.getData('lastCorruptAt');until(f,()=>s.time.now>=at+701);s.hitEnemy(captor,1,false);assert.equal(captor.getData('corruptionHits'),i);}
 assert.equal(s.capturedWing,undefined);assert.equal(s.snareEnemy,undefined);assert.equal(captor.getData('holding'),false);const corrupted=s.enemies.getChildren().find(e=>e.getData('corrupted'));assert(corrupted);assert.equal(corrupted.hp,3);assert.equal(corrupted.diving,true);f.p.close();
});
test('challenge runs all 40 escape paths without harming lives, then resumes its next wave once',()=>{
 const f=controlled(),s=f.s;s.startChallenge(2);const lives=s.lives;until(f,()=>s.challenge?.finishing);assert.equal(s.challenge.spawned,canopyRushRules.targets);assert.equal(s.challenge.escaped,canopyRushRules.targets);assert.equal(s.lives,lives);const score=s.run.score;s.finishChallenge();assert.equal(s.run.score,score);until(f,()=>!s.challenge,240);assert.equal(s.run.wave,2);assert.equal(s.bonusIntro,undefined);f.p.close();
});
test('perfect challenge scores targets and completion separately with one delayed transition',()=>{
 const f=controlled(),s=f.s;s.startChallenge(2);until(f,()=>!s.bonusIntro);let guard=0;
 while(!s.challenge.finishing&&guard++<4000){f.p.step();for(const enemy of [...s.enemies.getChildren()])s.hitEnemy(enemy,1,false);}
 assert(s.challenge.finishing);assert.equal(s.rushDestroyed,40);assert.equal(s.run.score,40*canopyRushRules.targetScore+10000);const score=s.run.score;s.finishChallenge();assert.equal(s.run.score,score);until(f,()=>!s.challenge,240);assert.equal(s.run.wave,2);f.p.close();
});
test('windfall collisions grant seed points and count bumps without costing lives; real rows finish',()=>{
 const f=controlled(),s=f.s;s.startWindfall(4);until(f,()=>!s.bonusIntro);const lives=s.lives;
 for(const kind of ['seed','limb'])s.bonusObjects.create(s.player.x,s.player.y,kind==='seed'?'bonusSeed':'windfallLimb').setData('bonusKind',kind);
 f.p.step();assert.equal(s.windfall.collected,1);assert.equal(s.windfall.bumps,1);assert.equal(s.run.score,100);assert.equal(s.lives,lives);
 until(f,()=>s.windfall.finishing);assert.equal(s.windfall.row,windfallRules.rows);const score=s.run.score;s.finishWindfall();assert.equal(s.run.score,score);until(f,()=>!s.windfall,180);assert.equal(s.run.wave,4);assert.equal(s.lives,lives);f.p.close();
});
test('clean windfall grants its bonus/core once and repeat introductions retain shorter timing',()=>{
 const f=controlled(),s=f.s;s.startWindfall(4);let ticks=0;while(s.bonusIntro){f.p.step();ticks++;}const first=ticks;
 s.finishWindfall();assert.equal(s.run.score,3000);assert(s.weaponLevel>0||s.weaponCharge>0);const score=s.run.score;s.finishWindfall();assert.equal(s.run.score,score);until(f,()=>!s.windfall,180);
 s.startWindfall(7);ticks=0;while(s.bonusIntro){f.p.step();ticks++;}assert(Math.abs((first-ticks)*1000/60-1900)<=1000/60+1e-9);f.p.close();
});
test('round card selects regular/challenge/windfall/final paths with released delays',()=>{
 for(const [wave,kind,delay] of [[0,'regular',2400],[1,'challenge',1800],[3,'windfall',1800],[9,'terminal',3600]]){
  const f=controlled(),s=f.s;s.run.wave=wave;s.roundSequence();assert(s.waveClearing);assert.equal(s.run.clearedWaves,wave+1);until(f,()=>s.time.now>=delay-50);assert.equal(s.challenge,undefined);assert.equal(s.windfall,undefined);assert(!f.log.some(e=>e[0]==='terminal'));
  until(f,()=>kind==='regular'?s.run.wave===wave+1:kind==='challenge'?!!s.challenge:kind==='windfall'?!!s.windfall:f.log.some(e=>e[0]==='terminal'),10);f.p.close();
 }
});
