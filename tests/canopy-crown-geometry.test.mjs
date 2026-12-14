import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {createR25GeometryScene} from '../treeforce89/frontend/tournament/r25-geometry-scene.mjs';
import {geometryMethods,initializePlayer} from '../treeforce89/frontend/tournament/r25-scene-geometry.mjs';
import metadata from '../treeforce89/frontend/tournament/r25-geometry.json' with {type:'json'};
import {growthStages} from '../treeforce89/frontend/tournament/r25-rules.mjs';
import {animateEnemy} from '../production/canopy-crown-game-source/play/treeforce89/assets/enemy-animation-r14.js';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
test('geometry metadata and source methods retain captured provenance',()=>{
 const report=JSON.parse(fs.readFileSync('docs/canopy-crown/scene-geometry.json')),manifest=JSON.parse(fs.readFileSync('production/canopy-crown-game-source/manifest.json'));
 const game=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');assert.equal(sha(game),report.gameSha256);assert.equal(sha(fs.readFileSync('scripts/canopy-crown/tournament-mounts.mjs')),report.tournamentMountSha256);
 for(const [path,hash] of Object.entries(report.sources)){assert.equal(sha(fs.readFileSync('production/canopy-crown-game-source'+path)),hash);assert.equal(hash,manifest.records[path].sha256);}
 assert.equal(sha(fs.readFileSync('treeforce89/frontend/tournament/r25-geometry.json')),report.metadataSha256);
 assert.equal(sha(fs.readFileSync('treeforce89/frontend/tournament/r25-scene-geometry.mjs')),report.methodsSha256);
 for(const method of Object.values(geometryMethods))assert(game.includes(method.toString()));
 const initialization=initializePlayer.toString().slice(initializePlayer.toString().indexOf('{')+1,-1).split(';').filter(Boolean);for(const expression of initialization)assert(game.includes(expression));
 assert.equal(Object.keys(metadata.catalog).length,99);
});
test('source bootstrap creates original six groups and player body with approved shot capacity',()=>{
 const p=createR25GeometryScene(),s=p.scene;
 assert.equal(s.player.x,240);assert.equal(s.player.y,460);assert.equal(s.player.frame.realWidth,128);assert.equal(s.player.frame.realHeight,160);
 assert.equal(s.player.body.sourceWidth,18);assert.equal(s.player.body.sourceHeight,26);assert.equal(s.player.body.collideWorldBounds,true);
 for(const key of ['shots','enemies','bullets','branches','pickups','bonusObjects'])assert(s[key].isParent);
 for(let i=0;i<90;i++)assert(s.shots.get(100,100,'small'));assert.equal(s.shots.get(100,100,'small'),null);
 p.step();p.close();assert.equal(s.player.active,false);
});
test('reviewed source layouts match tournament mounts at every stage across renderer profiles',()=>{
 const webgl=createR25GeometryScene(),canvas=createR25GeometryScene({artMode:'original-canvas'});
 for(let stage=0;stage<5;stage++){
  webgl.scene.stage=stage;canvas.scene.stage=stage;
  assert.deepEqual(webgl.scene.branchMount(),geometryMethods.branchMount.call(webgl.scene));
  assert.deepEqual(webgl.scene.branchMount(),canvas.scene.branchMount());
  for(let weaponLevel=0;weaponLevel<5;weaponLevel++)for(const volley of [0,1]){
   Object.assign(webgl.scene,{weaponLevel,volley});Object.assign(canvas.scene,{weaponLevel,volley});
   assert.deepEqual(webgl.scene.weaponPoints(),canvas.scene.weaponPoints());
   for(const point of webgl.scene.weaponPoints())assert(Number.isFinite(point.x)&&Number.isFinite(point.y));
  }
 }
 assert.notDeepEqual(geometryMethods.branchMount.call(canvas.scene),canvas.scene.branchMount());
 webgl.close();canvas.close();assert.throws(()=>createR25GeometryScene({artMode:'unknown'}),/Unsupported/);
});
test('real animation helper can select every wing pose/bank without changing enemy body geometry',()=>{
 const p=createR25GeometryScene();
 for(const kind of ['bat','wasp']){
  const enemy=p.scene.enemies.create(100,100,kind);enemy.phase=0;
  for(let pose=0;pose<6;pose++)for(let bank=-2;bank<=2;bank++){
   enemy.setData('flightBank',bank);animateEnemy(enemy,pose*250/6+1);p.step();
   assert.equal(enemy.texture.key,`${kind}-wing-${pose}-${bank}`);
   assert.equal(enemy.body.width,metadata.catalog[kind].width);assert.equal(enemy.body.height,metadata.catalog[kind].height);
  }
 }
 p.close();
});
test('all generated and preloaded textures create real frames; HD metadata is isolated per scene',()=>{
 const a=createR25GeometryScene(),b=createR25GeometryScene();
 for(const [key,{width,height,frames}] of Object.entries(metadata.catalog)){
  const object=a.scene.physics.add.sprite(200,200,key,frames-1);a.step();assert.equal(object.body.width,width);assert.equal(object.body.height,height);object.destroy();
 }
 a.scene.registry.get('seedlingArtLayout').width=999;assert.notEqual(b.scene.registry.get('seedlingArtLayout').width,999);
 a.close();b.close();
});
test('all growth stages resize the initialized player with reviewed origins intact',()=>{
 const p=createR25GeometryScene(),s=p.scene;Object.assign(s,{stageText:{setText(){}},powerText:{setText(){}},setLesson(){}});
 for(let stage=0;stage<5;stage++){s.stage=stage;s.applyStage(false);p.step();assert.equal(s.player.body.width,growthStages[stage].hit*growthStages[stage].scale);assert.equal(s.player.body.x+s.player.body.width/2,s.player.x);assert.equal(s.player.frame.name,stage);}
 p.close();
});
