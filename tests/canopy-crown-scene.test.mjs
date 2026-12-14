import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import vm from 'node:vm';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {createSimulationScene} from '../treeforce89/frontend/tournament/simulation-scene.mjs';
import {weapons,growthStages,combatRules,heldFireInterval} from '../treeforce89/frontend/tournament/r25-rules.mjs';
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'}),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const game=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8'),ast=parseJS(game);
const gameClass=ast.body.flatMap(n=>n.declarations||[]).find(n=>n.id.name==='re').init;
const methods=new Map(gameClass.body.body.filter(n=>n.type==='MethodDefinition').map(n=>[n.key.name,game.slice(n.start,n.end)]));
const catalog={playerSheet:{width:128,height:160,frames:5}};
function walk(node,fn){if(!node||typeof node!=='object')return;fn(node);for(const v of Object.values(node))if(Array.isArray(v))v.forEach(n=>walk(n,fn));else if(v&&typeof v==='object')walk(v,fn);}
walk(ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='X'),node=>{
 if(node.type==='CallExpression'&&node.callee.name==='n'&&node.arguments.length===4){const [key,w,h]=node.arguments;if(key.type==='TemplateLiteral'&&!key.expressions.length&&w.type==='Literal'&&h.type==='Literal')catalog[key.quasis[0].value.cooked]={width:w.value,height:h.value};}
});
const fixture=options=>createSimulationScene({catalog,...options});
test('scene dispatcher and lifecycle source hashes match the exact released engine',()=>{
 const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8'),report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-objects.json'));
 const modules=new Map();walk(parseJS(original),n=>{if(n.type==='Property'&&report.lifecycleSourceModules.some(m=>m.id===n.key.value))modules.set(n.key.value,original.slice(n.value.start,n.value.end));});
 for(const item of report.lifecycleSourceModules)assert.equal(sha(modules.get(item.id)),item.sha256);
 const p=fixture();assert.equal(sha(p.objects.sceneStep.toString()),report.sceneStepSha256);assert(modules.get(2368).includes(p.objects.sceneStep.toString()));
 assert(modules.get(42363).indexOf('UpdateList')<modules.get(42363).indexOf('Clock'));
 assert(modules.get(42363).indexOf('Clock')<modules.get(42363).indexOf('TweenManager'));
 p.close();
});
test('scene movement affects the next physics step and post-update commits positions after gameplay',()=>{
 const observed=[],p=fixture({update(){observed.push([this.player.x,this.player.body.x]);this.player.setVelocityX(60);}});
 p.scene.player=p.scene.physics.add.sprite(100,100,'bat');p.step();assert.equal(p.scene.player.x,100);p.step();
 assert.deepEqual(observed,[[100,85],[100,86]]);assert.equal(p.scene.player.x,101);p.close();
});
test('timer-created bodies collide immediately, queued child updates begin next frame, destroyed children stop',()=>{
 const log=[],p=fixture({update(){log.push('scene');}}),s=p.scene;
 const enemy=s.physics.add.sprite(100,100,'bat');let shot;
 s.time.delayedCall(0,()=>{log.push('timer');shot=s.physics.add.sprite(100,100,'small');shot.preUpdate=()=>log.push('child');s.physics.add.overlap(shot,enemy,()=>log.push('collision'));});
 s.sys.events.on(p.objects.Events.POST_UPDATE,()=>log.push('post'));
 p.step();assert.deepEqual(log,['timer','collision','scene','post']);log.length=0;
 p.step();assert.deepEqual(log,['child','collision','scene','post']);log.length=0;
 shot.destroy();p.step();assert.deepEqual(log,['scene','post']);p.close();
});
test('tween callbacks precede physics and scene update within the released dispatcher',()=>{
 const log=[],p=fixture({update(){log.push('scene');}}),s=p.scene;
 const a=s.physics.add.sprite(100,100,'bat'),b=s.physics.add.sprite(100,100,'small');
 s.physics.add.overlap(a,b,()=>log.push('collision'));
 s.tweens.add({targets:a,x:101,duration:200,onUpdate(){log.push('tween');}});
 let sawTween=false;for(let i=0;i<6;i++){log.length=0;p.step();if(log.includes('tween')){sawTween=true;assert(log.indexOf('tween')<log.indexOf('collision'));}assert(log.indexOf('collision')<log.indexOf('scene'));}
 assert(sawTween);p.close();
});
test('actual r25 update and fire methods spawn each weapon after physics, then move on the next frame',()=>{
 const scope={T:()=>({direction:1}),n:{Math:{Clamp:(v,min,max)=>Math.max(min,Math.min(max,v))}},A:growthStages,M:combatRules,v:heldFireInterval,j:weapons,arborwingMount:()=>null,L:{cyan:0,green:0,gold:0},$(){}};
 const method=name=>vm.runInNewContext('({'+methods.get(name)+'}).'+name,scope);
 for(let level=0;level<5;level++){
  const p=fixture({update:method('update')}),s=p.scene;
  Object.assign(s,{stage:0,weaponLevel:level,volley:0,lastShot:-1000,lastAutoShot:-1000,turboUntil:0,dragPointerId:-1,fireHeld:true,challenge:{},run:{shotsFired:0},
   input:{keyboard:{createCursorKeys:()=>({left:{},right:{}}),addKeys:()=>({A:{},D:{}})}},updateShield(){},updateChallenge(){},updateFireHud(){},isCanopyRush:()=>false,
   add:{circle(){return {setStrokeStyle(){return this},setDepth(){return this},destroy(){}};}}});
  for(const name of ['fire','weaponPoints','branchMount'])s[name]=method(name);
  s.player=s.physics.add.sprite(240,600,'playerSheet',0);s.shots=s.physics.add.group();let collisions=0;
  s.physics.add.overlap(s.player,s.shots,()=>collisions++);
  p.step();assert.equal(s.run.shotsFired,[1,1,2,2,3][level]);assert.equal(collisions,0);assert.equal(s.player.x,240);
  const shots=s.shots.getChildren().map(shot=>({shot,y:shot.y}));
  p.step();assert(collisions>0);assert.equal(s.player.x,240+growthStages[0].speed/60);
  for(const {shot,y} of shots)assert(Math.abs(shot.y-(y-weapons[level].speed/60))<1e-9);
  p.close();
 }
});
test('paused systems retain their distinct clock and physics behavior; faults cannot be retried',()=>{
 const p=fixture(),s=p.scene;let fired=0;
 s.time.delayedCall(20,()=>fired++);const sprite=s.physics.add.sprite(100,100,'bat').setVelocityX(60);
 s.time.paused=true;s.tweens.pauseAll();s.physics.world.isPaused=true;p.step();p.step();assert.equal(fired,0);assert.equal(sprite.x,100);assert.equal(s.time.now,1000/30);
 s.time.paused=false;s.tweens.resumeAll();s.physics.world.isPaused=false;p.step();p.step();assert.equal(fired,1);assert.equal(sprite.x,102);p.close();assert.throws(()=>p.step(),/closed/);
 const broken=fixture({update(){throw Error('broken gameplay');}});assert.throws(()=>broken.step(),/broken gameplay/);assert.throws(()=>broken.step(),/failed/);broken.close();
 const recursive=fixture({update(){recursive.step();}});assert.throws(()=>recursive.step(),/Reentrant/);recursive.close();
});
