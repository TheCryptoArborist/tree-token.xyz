// Recover exact wave/spawn/projectile methods for diagnostic integration.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parse} from '../../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
const dir='treeforce89/frontend/tournament',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const game=fs.readFileSync(dir+'/r25-game.mjs','utf8'),report=JSON.parse(fs.readFileSync('docs/canopy-crown/consolidated-source.json'));
assert.equal(sha(game),report.gameSha256);
const ast=parse(game,{ecmaVersion:'latest',sourceType:'module'}),declarations=ast.body.flatMap(n=>n.declarations||[]),slice=n=>game.slice(n.start,n.end);
const gameClass=declarations.find(n=>n.id.name==='re').init;
const names=['waveData','isCanopyRush','startWave','updateWaves','spawn','spawnCanopyTyrant','flyEntry','enemyFire','launchHostile','updateHostileBullets'];
const methods=names.map(name=>{const node=gameClass.body.body.find(n=>n.key.name===name);assert(node);return {name,source:slice(node)};});
const defaults=['bossDamageFx','clearedRows','escortKills','escortTargets','waveSpawned','waveStart','waveKillsStart','waveClearing','waveDamage','nextDiveAt','nextEnemyFireAt'].map(name=>{const node=gameClass.body.body.find(n=>n.key.name===name);assert(node.value);return name+':'+slice(node.value);});
const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');assert.equal(sha(original),report.baseEngineSha256);
let angle;
function walk(n){if(!n||typeof n!=='object')return;if(n.type==='Property'&&n.key.value===31040){const assignment=n.value.body.body[0].expression;assert.equal(assignment.right.type,'FunctionExpression');angle=original.slice(assignment.right.start,assignment.right.end);}for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);}
walk(parse(original,{ecmaVersion:'latest',sourceType:'module'}));assert(angle);
let bounds;
function findBounds(n){if(!n||typeof n!=='object')return;if(n.type==='CallExpression'&&slice(n.callee)==='this.physics.world.on'&&n.arguments[0]?.quasis?.[0]?.value.cooked==='worldbounds')bounds=slice(n.arguments[1]);for(const v of Object.values(n))if(Array.isArray(v))v.forEach(findBounds);else if(v&&typeof v==='object')findBounds(v);}
findBounds(gameClass.body.body.find(n=>n.key.name==='create'));assert(bounds);
const generated='// Generated exact wave methods; presentation and transitions are explicit dependencies.\nimport {waves as P,enemyRules as N,combatRules as M,sectorForWave as d} from "./r25-rules.mjs";\n'+
 'const D='+slice(declarations.find(n=>n.id.name==='D').init)+';\nconst palette='+slice(declarations.find(n=>n.id.name==='k').init)+';\nconst I=palette.css;\n'+
 'export const worldBoundsHandler='+bounds+';\n'+
 'export function createWaveState(){return {'+defaults.join(',')+'};}\n'+
 'export function createWaveMethods({Vector2,CubicBezier,faceFlightPath,sound:W,tone:$}){\n'+
 'for(const value of [Vector2,CubicBezier,faceFlightPath,W,$])if(typeof value!=="function")throw Error("Wave runtime dependency required");\n'+
 'const n={Math:{Vector2,Angle:{Between:'+angle+'}},Curves:{CubicBezier}};\nreturn {\n'+methods.map(m=>m.source).join(',\n')+'\n};}\n';
fs.writeFileSync(dir+'/r25-wave-methods.mjs',generated);
fs.writeFileSync('docs/canopy-crown/wave-runtime.json',JSON.stringify({gameSha256:sha(game),baseEngineSha256:sha(original),outputSha256:sha(generated),angleSha256:sha(angle),methods:methods.map(m=>({name:m.name,sha256:sha(m.source)})),published:false},null,2)+'\n');
console.log({methods:methods.length});
