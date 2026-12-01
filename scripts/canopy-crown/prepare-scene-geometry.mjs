// Observe released art generation without rasterizing. Build-time only (Pillow reads image headers).
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';
import {parse} from '../../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
const root='production/canopy-crown-game-source',dir='treeforce89/frontend/tournament',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const manifest=JSON.parse(fs.readFileSync(root+'/manifest.json')),sources={};
function captured(path){const bytes=fs.readFileSync(root+path);assert.equal(sha(bytes),manifest.records[path]?.sha256,path);sources[path]=sha(bytes);return bytes;}
const game=fs.readFileSync(dir+'/r25-game.mjs','utf8');assert.equal(sha(game),JSON.parse(fs.readFileSync('docs/canopy-crown/consolidated-source.json')).gameSha256);
const ast=parse(game,{ecmaVersion:'latest',sourceType:'module'}),declarations=ast.body.flatMap(n=>n.declarations||[]),slice=n=>game.slice(n.start,n.end);
const palette=vm.runInNewContext('('+slice(declarations.find(n=>n.id.name==='k').init)+')');
function evaluateModule(path,scope={}){const source=captured(path).toString(),nodes=parse(source,{ecmaVersion:'latest',sourceType:'module'}).body;const exports=[];let code='';for(const node of nodes){if(node.type==='ImportDeclaration')continue;if(node.type==='ExportNamedDeclaration'){assert.equal(node.declaration.type,'FunctionDeclaration');exports.push(node.declaration.id.name);code+=source.slice(node.declaration.start,node.declaration.end)+'\n';}else code+=source.slice(node.start,node.end)+'\n';}return vm.runInNewContext('(function(){'+code+';return {'+exports.join(',')+'};})()',scope,{timeout:1000});}
const catalog={},registry={},textureObjects=new Map();
function register(key,width,height,frames=1){assert(!catalog[key],key);assert(width>0&&height>0);catalog[key]={width,height,frames};const t={source:[],frames:new Map(),getSourceImage:()=>({width,height}),setFilter(){},remove(){},add(name,index,x,y,w,h){const frame={name,width:w,height:h,cutWidth:w,cutHeight:h,data:{sourceSize:{w,h},spriteSourceSize:{}}};this.frames.set(name,frame);return frame;}};textureObjects.set(key,t);return t;}
const boot=declarations.find(n=>n.id.name==='te').init.body.body.find(n=>n.key.name==='preload');
const preload=vm.runInNewContext('({'+slice(boot)+'}).preload');
function load(key,path,config){captured(path);const [width,height]=JSON.parse(execFileSync('python',['-c','from PIL import Image; import json,sys; print(json.dumps(Image.open(sys.argv[1]).size))',root+path],{encoding:'utf8'}));if(config){assert.equal(height,config.frameHeight);assert.equal(width%config.frameWidth,0);register(key,config.frameWidth,config.frameHeight,width/config.frameWidth);}else register(key,width,height);}
preload.call({load:{image:load,spritesheet:load}});
const drawingMethods=['clear','fillStyle','lineStyle','fillRect','strokeRect','fillRoundedRect','strokeRoundedRect','fillCircle','strokeCircle','fillEllipse','strokeEllipse','fillTriangle','strokeTriangle','beginPath','moveTo','lineTo','strokePath','lineBetween','fillPoints','destroy'];
function graphics(){const g={generateTexture(key,w,h){register(key,w,h);return g;}};for(const key of drawingMethods)g[key]=()=>g;return g;}
const display={setDepth(){return this},setName(){return this},setAlpha(){return this}};
const scene={sys:{settings:{key:'game'}},game:{renderer:{type:2}},registry:{set:(k,v)=>registry[k]=v,get:k=>registry[k]},textures:{exists:key=>!!catalog[key],get:key=>{assert(textureObjects.has(key),key);return textureObjects.get(key);},addCanvas(key,canvas){const t=register(key,canvas.width,canvas.height);t.source=[{width:canvas.width,height:canvas.height}];return t;}},make:{graphics},add:{rectangle:()=>display}};
const painter=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='X');vm.runInNewContext('('+slice(painter)+')',{L:palette.hex,I:palette.css})(scene);
const visual=evaluateModule('/play/treeforce89/assets/combat-visuals-r11.js');
const animation=evaluateModule('/play/treeforce89/assets/enemy-animation-r14.js',{setup:visual.setupCombatLook,face:visual.faceFlightPath});animation.setupCombatLook(scene,display);
const hero=evaluateModule('/play/treeforce89/assets/arborwing-hd-review-r24.mjs',{location:{pathname:'/play/treeforce89/'},document:{createElement(name){assert.equal(name,'canvas');return {getContext:()=>({drawImage(){}})};}}});hero.installSeedlingTexture(scene);
for(const frame of textureObjects.get('playerSheet').frames.values()){
 assert.equal(frame.width,catalog.playerSheet.width);assert.equal(frame.height,catalog.playerSheet.height);
 assert.equal(frame.data.sourceSize.w,catalog.playerSheet.width);assert.equal(frame.data.sourceSize.h,catalog.playerSheet.height);
}
const mountPath='/play/treeforce89/assets/arborwing-mounts-r23.mjs',mountSource=captured(mountPath).toString();
// Export exact gameplay geometry methods with their original rule and mount bindings.
const gameClass=declarations.find(n=>n.id.name==='re').init;
const names=['makeGroups','applyStage','branchMount','weaponPoints'];const methods=names.map(name=>{const node=gameClass.body.body.find(n=>n.key.name===name);assert(node);return slice(node);});
const create=gameClass.body.body.find(n=>n.key.name==='create');let player,body;
function walk(n){if(!n||typeof n!=='object')return;if(n.type==='AssignmentExpression'&&slice(n.left)==='this.player')player=n;if(n.type==='CallExpression'&&slice(n.callee)==='this.player.body.setSize')body=n;for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);}
walk(create);assert(player&&body);
const defaults=['stage','weaponLevel','volley'].map(name=>{const node=gameClass.body.body.find(n=>n.key.name===name);assert(node?.value);return name+':'+slice(node.value);}).join(',');
const generated='// Generated source-backed geometry only; not a complete game scene.\nimport {growthStages as A,weapons as j} from "./r25-rules.mjs";\n'+mountSource+'\nexport const geometryDefaults={'+defaults+'};\nexport const geometryMethods={'+methods.join(',\n')+'};\nexport function initializePlayer(){'+slice(player)+';'+slice(body)+';}\n';
fs.writeFileSync(dir+'/r25-scene-geometry.mjs',generated);
const metadata={catalog,reviewedRegistry:registry};const json=JSON.stringify(metadata,null,2)+'\n';fs.writeFileSync(dir+'/r25-geometry.json',json);
fs.writeFileSync('docs/canopy-crown/scene-geometry.json',JSON.stringify({gameSha256:sha(game),tournamentMountSha256:sha(fs.readFileSync('scripts/canopy-crown/tournament-mounts.mjs')),sources,metadataSha256:sha(json),methodsSha256:sha(generated),textureCount:Object.keys(catalog).length,scope:'Boot preload, generated base textures, combat animation textures, reviewed hero layout. No rendering or complete scene execution.',published:false},null,2)+'\n');
console.log({textures:Object.keys(catalog).length,reviewedStages:registry.growthArtLayouts.length+1});
