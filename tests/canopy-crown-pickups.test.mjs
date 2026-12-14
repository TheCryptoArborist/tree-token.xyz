import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {growthStages,combatRules,coreDropPity} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const controlled=()=>{const f=fixture();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};return f;};
const pickup=(s,type,value=5)=>s.pickups.create(s.player.x,s.player.y,'growthSeed').setData('pickupType',type).setData('growthValue',value);
test('growth pickup collision upgrades a real player body and maximum growth converts to score',()=>{
 const f=controlled();pickup(f.s,'growth',growthStages[0].need);f.p.step();assert.equal(f.s.stage,1);assert.equal(f.s.run.maxStage,1);assert.equal(f.s.growth,0);assert.equal(f.s.player.body.sourceWidth,growthStages[1].hit);
 f.s.stage=4;f.s.applyStage(false);const score=f.s.run.score;pickup(f.s,'growth');f.p.step();assert.equal(f.s.run.score,score+250);assert.equal(f.s.stage,4);f.p.close();
});
test('weapon cores progress through every weapon and award the maximum-level bonus once',()=>{
 const f=controlled();let collected=0;
 while(f.s.weaponLevel<4){const object=pickup(f.s,'weapon');f.s.collectPickup(object);assert.equal(object.active,false);assert(++collected<30);}
 const score=f.s.run.score,object=pickup(f.s,'weapon');f.s.collectPickup(object);assert.equal(f.s.run.score,score+500);f.s.collectPickup(object);assert.equal(f.s.run.score,score+500);f.p.close();
});
test('guaranteed drops retain physics sizes and do not duplicate an active weapon core',()=>{
 const f=controlled(),s=f.s;s.killsSinceSeed=3;s.maybeDropGrowthSeed(100,100,'bat');assert.equal(s.killsSinceSeed,0);
 s.killsSinceCore=coreDropPity(0)-1;s.maybeDropWeaponCore(120,100,'bat');s.maybeDropWeaponCore(120,100,'boss');
 s.killsSinceTurbo=combatRules.turboPity-1;s.maybeDropVictoryTurbo(140,100,'bat');s.killsSinceBoom=14;s.maybeDropBoom(160,100,'bat');
 const items=s.pickups.getChildren();assert.equal(items.length,4);assert.deepEqual(items.map(p=>p.getData('pickupType')),['growth','weapon','turbo','boom']);
 assert.deepEqual(items.map(p=>p.body.sourceWidth),[15,19,320,208]);assert(items.every(p=>p.getData('halo').active));f.p.close();
});
test('seeded drop sequence includes real RNG consumption, velocities and pity counters',()=>{
 function run(seed){const f=fixture({seed});const s=f.s;for(let i=0;i<30;i++){for(const name of ['maybeDropGrowthSeed','maybeDropWeaponCore','maybeDropVictoryTurbo','maybeDropBoom'])s[name](100+i,150,'bat');}
 const result={items:s.pickups.getChildren().map(p=>[p.getData('pickupType'),p.body.velocity.x,p.getData('spin')]),counters:[s.killsSinceSeed,s.killsSinceCore,s.killsSinceTurbo,s.killsSinceBoom],next:s.rng.next()};f.p.close();return result;}
 const a=run(123);assert.deepEqual(run(123),a);assert.notDeepEqual(run(456),a);assert(a.items.length>10);
});
test('turbo collection retains its timed duration and pickup expiry destroys halo tweens',()=>{
 const f=controlled(),s=f.s;f.p.step();const turbo=pickup(s,'turbo');s.collectPickup(turbo);assert.equal(s.turboUntil,s.time.now+combatRules.turboMs);assert.equal(s.run.turboPickups,1);
 s.killsSinceSeed=3;s.maybeDropGrowthSeed(100,636,'bat');const object=s.pickups.getChildren().at(-1),halo=object.getData('halo');f.p.step();assert.equal(object.active,false);assert.equal(halo.active,false);f.p.step();assert.equal(s.tweens.getTweensOf(halo).length,0);f.p.close();
});
test('BOOM clears hostile fire and damages only divers through the original hit method',()=>{
 const f=controlled(),s=f.s;
 for(const diving of [false,true]){s.spawn('bat');const enemy=s.enemies.getChildren().at(-1);enemy.hp=3;enemy.diving=diving;enemy.setData('formationRow',-1);}
 s.tweens.killAll();s.bullets.create(100,100,'small');s.collectPickup(pickup(s,'boom'));
 assert.equal(s.bullets.countActive(),0);assert.deepEqual(s.enemies.getChildren().map(e=>e.hp),[3,1]);assert.equal(s.run.boomPickups,1);f.p.close();
});
test('shield spends growth and charge, clears bullets, scores once, and expires at the original deadline',()=>{
 const f=controlled(),s=f.s;s.stage=2;s.applyStage(false);s.pruneCharge=combatRules.pruneChargeMax;
 // Preserve the released live-array iteration: destroying entries skips alternating bullets.
 for(let i=0;i<16;i++)s.bullets.create(s.player.x+i,s.player.y,'small');s.prune();assert.equal(s.stage,1);assert.equal(s.pruneCharge,0);assert.equal(s.bullets.countActive(),8);assert.equal(s.run.score,400);assert.equal(s.shieldUntil,combatRules.pruneInvuln);
 const lives=s.lives;s.damagePlayer();assert.equal(s.lives,lives);assert.equal(s.stage,1);
 for(let i=0;i<25;i++)f.p.step();assert.equal(s.run.perfect,0);f.p.step();assert.equal(s.run.perfect,1);assert.equal(s.run.score,3400);
 while(s.time.now<s.invulnUntil)f.p.step();assert.equal(s.shieldRing,undefined);assert.equal(s.shieldUntil,0);assert.equal(s.run.perfect,1);s.damagePlayer();assert.equal(s.stage,0);f.p.close();
});
