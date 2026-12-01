// Extract exact released Sprite, physics Group and Frame dependencies.
// The private importScripts binding selects Phaser’s existing worker capability path.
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
collect(13759);collect(60758);collect(4327);collect(50792);collect(45027);collect(44594);
let stepNode;
walk(table.get(2368),node=>{if(node.type==='Property'&&node.key.name==='step'){assert(!stepNode);stepNode=node.value;}});
assert(stepNode);const sceneStep=original.slice(stepNode.start,stepNode.end);
const recovered='// Generated exact r25 Sprite, Group and Frame modules.\n'+
 'export function createObjectRuntime(){\nconst importScripts=()=>{throw Error("External scripts disabled in simulation")};\n'+
 'const modules={'+[...modules].map(([id,r])=>id+':'+r.text).join(',')+'};\n'+
 'const cache=new Map();\nfunction requireModule(id){if(cache.has(id))return cache.get(id).exports;const module={exports:{}};cache.set(id,module);modules[id](module,module.exports,requireModule);return module.exports;}\n'+
 'const o=requireModule(44594);\n'+
 'return {Sprite:requireModule(13759),Group:requireModule(60758),Frame:requireModule(4327),EventEmitter:requireModule(50792),UpdateList:requireModule(45027),Events:o,sceneStep:'+sceneStep+'};\n}\n';
const dir='treeforce89/frontend/tournament';fs.writeFileSync(dir+'/phaser-objects.mjs',recovered);
const report={baseEngineSha256:BASE_ENGINE,modules:[...modules].map(([id,r])=>({id,sha256:r.sha256,bytes:Buffer.byteLength(r.text)})),objectsSha256:sha(recovered),sceneStepSha256:sha(sceneStep),lifecycleSourceModules:[2368,42363,45027,33385,40382,86689].map(id=>({id,sha256:sha(original.slice(table.get(id).start,table.get(id).end))})),published:false};
fs.writeFileSync('docs/canopy-crown/simulation-objects.json',JSON.stringify(report,null,2)+'\n');console.log({modules:modules.size,bytes:recovered.length});
