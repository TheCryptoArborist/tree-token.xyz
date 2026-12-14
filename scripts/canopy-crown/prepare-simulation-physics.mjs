// Extract the released Arcade physics dependency closure. No browser,
// dependency upgrade, deployment or reimplementation of timer dispatch semantics.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parse} from '../../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import {moduleDependencies} from './module-dependencies.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');assert.equal(sha(original),BASE_ENGINE);
const ast=parse(original,{ecmaVersion:'latest',sourceType:'module'});
function walk(node,visit){if(!node||typeof node!=='object')return;visit(node);for(const [key,value]of Object.entries(node))if(key!=='start'&&key!=='end'){if(Array.isArray(value))value.forEach(n=>walk(n,visit));else if(value&&typeof value==='object')walk(value,visit);}}
let table;
walk(ast,node=>{if(node.type==='ObjectExpression'&&node.properties.some(p=>p.key?.value===33385)&&node.properties.some(p=>p.key?.value===94880)){assert(!table);table=new Map(node.properties.map(p=>[p.key.value,p.value]));}});
assert(table,'Released webpack module table not found');
const modules=new Map();
function collect(id){
 if(modules.has(id))return;const node=table.get(id);assert(node?.type==='ArrowFunctionExpression','Unknown dependency '+id);
 const text=original.slice(node.start,node.end);modules.set(id,{text,sha256:sha(text)});
 for(const dependency of moduleDependencies(text))collect(dependency);
}
collect(82248);collect(37742);
const recovered='// Generated exact r25 Arcade World and Body modules.\n'+
 'export function createPhysicsRuntime(){\n'+
 'const modules={'+[...modules].map(([id,r])=>id+':'+r.text).join(',')+'};\n'+
 'const cache=new Map();\nfunction requireModule(id){if(cache.has(id))return cache.get(id).exports;const module={exports:{}};cache.set(id,module);modules[id](module,module.exports,requireModule);return module.exports;}\n'+
 'return {World:requireModule(82248),Body:requireModule(37742)};\n}\n';
const dir='treeforce89/frontend/tournament';fs.writeFileSync(dir+'/phaser-physics.mjs',recovered);
const game=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/r25-motion-game.mjs','utf8'),gameAst=parse(game,{ecmaVersion:'latest',sourceType:'module'});
let scene;walk(gameAst,n=>{if(n.type==='VariableDeclarator'&&n.id.name==='re')scene=n.init;});assert(scene?.type==='ClassExpression');
const edits=[],uses=[];
for(const method of scene.body.body)walk(method,n=>{
 if(n.type==='MemberExpression'&&n.object.type==='ThisExpression'&&!n.computed&&n.property.name==='physics'){
  edits.push({start:n.start,end:n.end});uses.push({method:method.key.name,line:game.slice(0,n.start).split('\n').length});
 }
});
let candidate=game;for(const {start,end}of edits.sort((a,b)=>b.start-a.start))candidate=candidate.slice(0,start)+'simulationPhysicsFor(this)'+candidate.slice(end);
candidate='import {simulationPhysicsFor} from "./simulation-physics.mjs";\n'+candidate;
const assets='release/canopy-crown-consolidated/play/treeforce89/assets';fs.writeFileSync(assets+'/r25-physics-game.mjs',candidate);
for(const name of ['phaser-physics.mjs','simulation-physics.mjs'])fs.copyFileSync(dir+'/'+name,assets+'/'+name);
const report={baseEngineSha256:BASE_ENGINE,worldModule:82248,bodyModule:37742,modules:[...modules].map(([id,r])=>({id,sha256:r.sha256,bytes:Buffer.byteLength(r.text)})),physicsSha256:sha(recovered),gameSha256:sha(game),candidateSha256:sha(candidate),redirectedReads:edits.length,uses,published:false,fullSimulation:false};
fs.writeFileSync('docs/canopy-crown/simulation-physics.json',JSON.stringify(report,null,2)+'\n');console.log({modules:modules.size,bytes:recovered.length,redirectedReads:edits.length,published:false});
