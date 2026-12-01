// Source-preserving formation/combat integration, not a complete replay executor.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parse} from '../../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
const dir='treeforce89/frontend/tournament',sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const game=fs.readFileSync(dir+'/r25-game.mjs','utf8'),report=JSON.parse(fs.readFileSync('docs/canopy-crown/consolidated-source.json'));assert.equal(sha(game),report.gameSha256);
const ast=parse(game,{ecmaVersion:'latest',sourceType:'module'}),declarations=ast.body.flatMap(n=>n.declarations||[]),slice=n=>game.slice(n.start,n.end),gameClass=declarations.find(n=>n.id.name==='re').init;
const names=['update','updateEnemies','beginFormationDive','primeDive','executeDive','returnToFormation','formationFire','fire','bindCollisions','hitEnemy','damagePlayer','addBossDamage','clearTouchState','updateFireHud'];
const methods=names.map(name=>{const node=gameClass.body.body.find(n=>n.key.name===name);assert(node);return {name,source:slice(node)};});
const defaults=gameClass.body.body.filter(n=>n.type==='PropertyDefinition'&&n.value).map(n=>n.key.name+':'+slice(n.value));
const controller=slice(ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='T'));
const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');assert.equal(sha(original),report.baseEngineSha256);
let clamp;function walk(n){if(!n||typeof n!=='object')return;if(n.type==='Property'&&n.key.value===45319){const fn=n.value.body.body[0].expression.right;assert.equal(fn.type,'FunctionExpression');clamp=original.slice(fn.start,fn.end);}for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);}walk(parse(original,{ecmaVersion:'latest',sourceType:'module'}));assert(clamp);
const deps=['faceFlightPath','animateEnemy','applyEnemyFeedback','setDiveWarning','flashEnemyHit','enemyDeathFx','arborwingMount'];
const generated='// Generated exact r25 combat methods; missing lifecycle callbacks must fail closed.\nimport {attackPath as b,combatRules as M,enemyRules as N,growthStages as A,weapons as j,canopyRushRules as o,heldFireInterval as v,controllerState as w} from "./r25-rules.mjs";\n'+
 'const D='+slice(declarations.find(n=>n.id.name==='D').init)+';\nconst palette='+slice(declarations.find(n=>n.id.name==='k').init)+';\nconst I=palette.css,L=palette.hex;\n'+controller+'\nexport function createCombatState(){return {'+defaults.join(',')+'};}\n'+
 'export function createCombatMethods({Vector2,CubicBezier,'+deps.join(',')+',sound:W,tone:$,particles:Q}){\n'+
 'for(const value of [Vector2,CubicBezier,'+deps.join(',')+',W,$,Q])if(typeof value!=="function")throw Error("Combat runtime dependency required");\n'+
 'const n={Math:{Vector2,Clamp:'+clamp+'},Curves:{CubicBezier}};\nreturn {\n'+methods.map(m=>m.source).join(',\n')+'\n};}\n';
fs.writeFileSync(dir+'/r25-combat-methods.mjs',generated);
fs.writeFileSync('docs/canopy-crown/combat-runtime.json',JSON.stringify({gameSha256:sha(game),baseEngineSha256:sha(original),outputSha256:sha(generated),methods:methods.map(m=>({name:m.name,sha256:sha(m.source)})),published:false},null,2)+'\n');console.log({methods:methods.length});
