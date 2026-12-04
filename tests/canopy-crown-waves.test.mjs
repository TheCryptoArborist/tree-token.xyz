import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {createR25WaveProbe} from '../treeforce89/frontend/tournament/r25-wave-probe.mjs';
import {createWaveMethods,worldBoundsHandler} from '../treeforce89/frontend/tournament/r25-wave-methods.mjs';
import {waves,enemyRules} from '../treeforce89/frontend/tournament/r25-rules.mjs';
import {faceFlightPath} from '../production/canopy-crown-game-source/play/treeforce89/assets/enemy-animation-r14.js';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
function fixture(wave=0,seed=123,options={}){
 const log=[];const text=()=>({setText(value){this.text=value;return this},setY(value){this.y=value;return this},setVisible(value){this.visible=value;return this},setSize(w,h){this.width=w;this.height=h;return this}});
 const presentation={lessonText:text(),waveText:text(),badgeText:text(),bossHpText:text(),bossHpFill:text(),notice:text(),children:{getByName(){}},banner(...args){log.push(['banner',...args])},setLesson(){},clearTouchState(){log.push(['clear-input'])},sound(){},tone(){}};
 const p=createR25WaveProbe({wave,seed,presentation,faceFlightPath,onWaveCleared(){this.waveClearing=true;log.push(['clear',this.time.now]);},...options});return {p,s:p.scene,log};
}
test('recovered wave methods are exact source bytes and use explicit dependencies',()=>{
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/wave-runtime.json')),source=fs.readFileSync('treeforce89/frontend/tournament/r25-wave-methods.mjs','utf8'),game=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
 assert.equal(sha(source),report.outputSha256);assert.equal(sha(game),report.gameSha256);
 assert.equal(sha(fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js')),report.baseEngineSha256);
 assert(game.includes(worldBoundsHandler.toString()));
 const f=fixture();for(const {name,sha256} of report.methods){assert(game.includes(f.s[name].toString()));assert.equal(sha(f.s[name].toString()),sha256);}f.p.close();
 assert.throws(()=>createWaveMethods({}),/dependency required/);assert.throws(()=>createR25WaveProbe({seed:-1}),/seed/);assert.throws(()=>createR25WaveProbe({seed:0,wave:10}),/wave/);assert.throws(()=>createR25WaveProbe({seed:0}),/callbacks/);
});
test('all ten wave schedules create the exact configured enemies at the first eligible tick',()=>{
 for(let wave=0;wave<waves.length;wave++){
  const f=fixture(wave),schedule=waves[wave].spawns;let previous=0;const spawned=[];
  const ticks=Math.ceil((schedule.at(-1).delay+5000)*60/1000);
  for(let tick=1;tick<=ticks;tick++){
   f.p.step();const now=tick*1000/60,expected=schedule.filter(e=>e.delay<=now).length;
   assert.equal(f.s.waveSpawned,expected,`wave ${wave}, tick ${tick}`);
   if(expected>previous){const children=f.s.enemies.getChildren();for(let i=previous;i<expected;i++){assert.equal(children[i].kind,schedule[i].type);spawned.push(now);}previous=expected;}
  }
  assert.equal(spawned.length,schedule.length);assert.equal(f.s.enemies.countActive(),schedule.length);
  for(const enemy of f.s.enemies.getChildren()){assert.equal(enemy.settled,true);assert.equal(enemy.x,enemy.homeX);assert.equal(enemy.y,enemy.homeY);}
  if(wave===5){const guardian=f.s.enemies.getChildren().at(-1);assert(guardian.getData('guardian'));assert.equal(guardian.hp,8);}
  if(wave===9){const boss=f.s.enemies.getChildren()[0];assert.equal(boss.hp,enemyRules.boss.hp);assert.equal(boss.body.sourceWidth,96);assert.equal(boss.body.sourceHeight,82);assert.equal(f.s.bossHpFill.visible,true);}
  f.p.close();
 }
});
function trace(seed){const f=fixture(5,seed),trace=[];for(let tick=0;tick<900;tick++){f.p.step();if(tick%15===0)trace.push({spawned:f.s.waveSpawned,enemies:f.s.enemies.getChildren().map(e=>[e.kind,e.x,e.y,e.phase,e.hp,e.getData('mutateAt')]),bullets:f.s.bullets.getChildren().map(b=>[b.x,b.y,b.body.velocity.x,b.body.velocity.y,b.getData('wobblePhase')])});}f.p.close();return trace;}
test('same seeded wave reproduces entry paths, mutation deadlines and delayed projectile traces',()=>{
 const first=trace(123);assert.deepEqual(trace(123),first);assert.notDeepEqual(trace(456),first);assert(first.some(frame=>frame.bullets.length));
});
test('entry-fire timer respects exact delay and skips destroyed enemies',()=>{
 for(const destroyed of [false,true]){
  const f=fixture(4);f.s.updateWaves=()=>{};f.s.spawn('bat','leftArc');const enemy=f.s.enemies.getChildren()[0];
  const delay=Math.round(Math.max(1050,1500-4*30)*.62),tick=Math.ceil(delay*60/1000);
  if(destroyed)enemy.destroy();for(let i=1;i<tick;i++)f.p.step();assert.equal(f.s.bullets.countActive(),0);
  f.p.step();assert.equal(f.s.bullets.countActive(),destroyed?0:1);f.p.close();
 }
});
test('hostile projectile body sizes, cap and world-bound cleanup use actual callbacks',()=>{
 const f=fixture();f.s.updateWaves=()=>{};
 for(const [texture,kind,size] of [['blightDart','dart',8],['barkDrill','drill',9],['sporeSeed','spore',10]]){f.s.launchHostile(240,300,texture,Math.PI/2,100,kind);const bullet=f.s.bullets.getChildren().at(-1);assert.equal(bullet.body.sourceWidth,size);assert.equal(bullet.body.sourceHeight,size);}
 for(let i=0;i<40;i++)f.s.launchHostile(240,300,'blightDart',Math.PI/2,100,'dart');assert.equal(f.s.bullets.countActive(),28);
 for(let i=0;i<300;i++)f.p.step();assert.equal(f.s.bullets.countActive(),0);f.p.close();
});
test('wave completion waits for spawns, enemies and pickups then calls its explicit transition once',()=>{
 const f=fixture();f.s.updateWaves(0);assert(!f.log.some(e=>e[0]==='clear'));
 while(f.s.waveSpawned<waves[0].spawns.length)f.p.step();f.s.enemies.clear(true,true);
 const pickup=f.s.pickups.create(100,100,'growthSeed');f.p.step();assert(!f.s.waveClearing);pickup.destroy();f.p.step();assert(f.s.waveClearing);f.p.step();
 assert.equal(f.log.filter(e=>e[0]==='clear').length,1);assert.equal(f.log.filter(e=>e[0]==='clear-input').length,1);f.p.close();
});
