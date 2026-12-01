import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import {growthStages} from '../treeforce89/frontend/tournament/r25-rules.mjs';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {createSimulationObjects} from '../treeforce89/frontend/tournament/simulation-objects.mjs';
import {createSimulationPhysics} from '../treeforce89/frontend/tournament/simulation-physics.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
const game=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8'),ast=parseJS(game);
// Read literal geometry from the released texture painter, never approximate art sizes.
const painter=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='X');
const catalog={};
function walk(node){if(!node||typeof node!=='object')return;
 if(node.type==='CallExpression'&&node.callee.name==='n'&&node.arguments.length===4){const [key,w,h]=node.arguments;if(key.type==='TemplateLiteral'&&key.expressions.length===0&&w.type==='Literal'&&h.type==='Literal')catalog[key.quasis[0].value.cooked]={width:w.value,height:h.value};}
 for(const v of Object.values(node))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);
}
walk(painter);
const fixture=()=>createSimulationPhysics({objectFactory:createSimulationObjects(catalog)});
test('object dependency modules are byte-identical to pinned release',()=>{
 const source=fs.readFileSync('treeforce89/frontend/tournament/phaser-objects.mjs','utf8'),original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8'),report=JSON.parse(fs.readFileSync('docs/canopy-crown/simulation-objects.json'));
 assert.equal(sha(original),report.baseEngineSha256);assert.equal(sha(source),report.objectsSha256);
 const modules=parseJS(source).body[0].declaration.body.body.find(n=>n.declarations?.[0].id.name==='modules').declarations[0].init.properties;
 assert.equal(modules.length,report.modules.length);for(const p of modules){const body=source.slice(p.value.start,p.value.end);assert(original.includes(body));assert.equal(sha(body),report.modules.find(m=>m.id===p.key.value).sha256);}
});
test('actual sprite origins and scaled body geometry follow released texture dimensions',()=>{
 assert.deepEqual(catalog.bat,{width:30,height:22});assert.deepEqual(catalog.canopyTyrant,{width:112,height:96});
 const p=fixture(),s=p.physics.add.sprite(100,100,'bat').setScale(2);p.advance();
 assert.equal(s.displayOriginX,15);assert.equal(s.body.width,60);assert.equal(s.body.height,44);assert.equal(s.body.x,70);assert.equal(s.body.y,78);
 s.body.setSize(10,8);p.advance();assert.equal(s.body.width,20);assert.equal(s.body.height,16);assert.equal(s.body.x,90);assert.equal(s.body.y,92);
 s.setVelocityX(120);p.advance();assert.equal(s.x,102);s.destroy();p.advance();assert.equal(p.world.bodies.size,0);p.close();
});
test('real physics groups enforce capacity, reuse inactive objects and remove destroyed children',()=>{
 const p=fixture(),g=p.physics.add.group({maxSize:2,defaultKey:'bat',velocityY:60});
 const first=g.get(100,100),second=g.get(200,100);assert.equal(g.get(300,100),null);assert.equal(first.body.velocity.y,60);
 first.disableBody(true,true);assert.equal(first.body.enable,false);assert.equal(g.get(120,120),first);
 first.enableBody(true,120,120,true,true);assert.equal(first.body.enable,true);assert.equal(first.body.velocity.y,0);p.advance();assert.equal(first.y,120);first.setVelocityY(60);p.advance();assert.equal(first.y,121);
 second.destroy();assert.equal(g.getLength(),1);assert(g.get(300,100));g.destroy(true);p.advance();assert.equal(p.world.bodies.size,0);p.close();
});
test('unknown textures and frames fail closed without browser global changes',()=>{
 const before=globalThis.importScripts,objects=createSimulationObjects(catalog),p=createSimulationPhysics({objectFactory:objects});
 assert.throws(()=>p.physics.add.sprite(0,0,'missing'),/Unknown simulation texture/);
 assert.throws(()=>p.physics.add.sprite(0,0,'bat',8),/Unknown frame/);
 assert.equal(globalThis.importScripts,before);assert.throws(()=>createSimulationObjects({bad:{width:0,height:2}}),/Invalid texture/);p.close();
});

test('real sprite body extents determine overlap at the scaled edge',()=>{
 const p=fixture(),g=p.physics.add.group(),enemy=g.create(100,100,'bat').setScale(2);
 const shot=p.physics.add.sprite(135,100,'small');let hits=0;
 p.physics.add.overlap(shot,g,()=>hits++);p.advance();assert.equal(hits,1);
 shot.setPosition(137,100);p.advance();assert.equal(hits,1);
 enemy.destroy();shot.destroy();p.advance();p.close();
});

test('actual r25 growth method applies all five stage body sizes to real player sprites',()=>{
 // Pin the preload frame declaration as well as the rule-derived stage count.
 assert.match(game,/frameWidth: 128, frameHeight: 160/);
 const objectFactory=createSimulationObjects({...catalog,playerSheet:{width:128,height:160,frames:growthStages.length}});
 const p=createSimulationPhysics({objectFactory}),player=p.physics.add.sprite(240,600,'playerSheet',0);
 const gameClass=ast.body.flatMap(n=>n.declarations||[]).find(n=>n.id.name==='re').init;
 const method=gameClass.body.body.find(n=>n.key?.name==='applyStage');
 const applyStage=vm.runInNewContext('({'+game.slice(method.start,method.end)+'}).applyStage',{A:growthStages,j:[{name:'test'}]});
 const scene={player,stage:0,weaponLevel:0,stageText:{setText(){}},powerText:{setText(){}},setLesson(){}};
 for(let stage=0;stage<growthStages.length;stage++){
  scene.stage=stage;applyStage.call(scene,false);p.advance();
  assert.equal(player.frame.name,stage);assert.equal(player.body.width,growthStages[stage].hit*growthStages[stage].scale);
  assert.equal(player.body.height,(26+stage*5)*growthStages[stage].scale);
  assert.equal(player.body.x+player.body.width/2,player.x);assert.equal(player.body.y+player.body.height/2,player.y);
  // Phaser deliberately floors center half-extents for fractional scaled sizes.
  assert.equal(player.body.center.x,player.body.x+Math.floor(player.body.width/2));
 }
 player.destroy();p.advance();p.close();
});
