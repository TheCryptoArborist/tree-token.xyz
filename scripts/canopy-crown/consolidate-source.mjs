// Reproducible source recovery from the hash-verified r25 release. No deployment.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {parse} from '../../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import ts from '../../vendor/arcade-events/node_modules/typescript/lib/typescript.js';
import {BASE_ENGINE} from './game-runtime.mjs';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const sourceDir='production/canopy-crown-game-source';
const original=fs.readFileSync(sourceDir+'/play/treeforce89/assets/arcade-review-r25.js','utf8');
assert.equal(sha(original),BASE_ENGINE);
const parseJS=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
const canonical=node=>JSON.stringify(node,(k,v)=>['start','end','raw'].includes(k)?undefined:v);
function format(s){
 const printed=ts.createPrinter({newLine:ts.NewLineKind.LineFeed}).printFile(ts.createSourceFile('game.mjs',s,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS));
 assert.equal(canonical(parseJS(s)),canonical(parseJS(printed)),'Formatting must preserve the complete AST');
 return printed;
}
const names={r:'shieldInvulnerabilityMs',i:'bonusIntroTiming',a:'bonusIntroPhase',o:'canopyRushRules',s:'bonusModeForWave',c:'rushFlightPath',l:'rushResult',u:'sectorRules',d:'sectorForWave',h:'weapons',g:'upgradeWeapon',_:'coreDropPity',v:'heldFireInterval',y:'attackType',b:'attackPath',x:'windfallRules',S:'windfallRow',C:'windfallResult',w:'controllerState',A:'growthStages',M:'combatRules',N:'enemyRules',P:'waves',F:'SeededRandom'};
const ast=parseJS(original),game=[],rules=[],records=[];
let phaser;
for(const node of ast.body){
 if(node.type==='VariableDeclaration'){
  const retained=[];
  for(const d of node.declarations){
   if(d.id.name==='n') {assert(!phaser);phaser=original.slice(d.start,d.end);continue;}
   if(Object.hasOwn(names,d.id.name)){
    rules.push(node.kind+' '+original.slice(d.start,d.end)+';');
    records.push({name:d.id.name,export:names[d.id.name],start:d.start,end:d.end,sha256:sha(original.slice(d.start,d.end)),astSha256:sha(canonical(d))});
   }else retained.push(original.slice(d.start,d.end));
  }
  if(retained.length)game.push(node.kind+' '+retained.join(',')+';');
 }else if(node.type==='FunctionDeclaration'&&Object.hasOwn(names,node.id.name)){
  rules.push(original.slice(node.start,node.end));
  records.push({name:node.id.name,export:names[node.id.name],start:node.start,end:node.end,sha256:sha(original.slice(node.start,node.end)),astSha256:sha(canonical(node))});
 }else game.push(original.slice(node.start,node.end));
}
assert(phaser);assert.equal(records.length,Object.keys(names).length);
const header='// Generated from verified r25 by scripts/canopy-crown/consolidate-source.mjs.\n// Recovery candidate only: not an approved tournament simulation or replay engine.\n';
const rulesSource=header+format(rules.join('\n')+'\nexport {'+Object.entries(names).flatMap(([name,label])=>[name,name+' as '+label]).join(',')+'};');
const gameSource=header+format('import n from "./phaser-runtime.mjs";\nimport {'+Object.keys(names).join(',')+'} from "./r25-rules.mjs";\n'+game.join('\n').replace('"./index-review-r25.js"','"./bundle-interop.mjs"'));
const vendorSource='import {N as e,j as t} from "./bundle-interop.mjs";\nvar '+phaser+';\nexport default n;\n';
const dir='treeforce89/frontend/tournament';fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(dir+'/r25-game.mjs',gameSource);fs.writeFileSync(dir+'/r25-rules.mjs',rulesSource);
const out='release/canopy-crown-consolidated';fs.mkdirSync(out,{recursive:true});fs.cpSync(sourceDir,out,{recursive:true});
const assets=out+'/play/treeforce89/assets';
fs.writeFileSync(assets+'/arcade-review-r25.js',gameSource);fs.writeFileSync(assets+'/r25-rules.mjs',rulesSource);fs.writeFileSync(assets+'/phaser-runtime.mjs',vendorSource);fs.copyFileSync(sourceDir+'/bundle-interop.mjs',assets+'/bundle-interop.mjs');
const report={baseEngineSha256:BASE_ENGINE,sourceBytes:Buffer.byteLength(original),gameBytes:Buffer.byteLength(gameSource),rulesBytes:Buffer.byteLength(rulesSource),phaserBytes:Buffer.byteLength(vendorSource),gameSha256:sha(gameSource),rulesSha256:sha(rulesSource),phaserSha256:sha(vendorSource),rules:records,formattingAstEquivalent:true,published:false,deterministic:false,notes:['Phaser initializer preserved verbatim in a separate module','Selected rule declarations preserved structurally and exported with descriptive aliases','Wallet-entry import replaced by exact captured bundler helpers','Original regular-game lifecycle remains; do not deploy this baseline as tournament mode','Phaser clocks, physics, input and presentation callbacks are still coupled']};
fs.writeFileSync('docs/canopy-crown/consolidated-source.json',JSON.stringify(report,null,2)+'\n');
console.log({gameBytes:report.gameBytes,rulesBytes:report.rulesBytes,ruleBindings:records.length,published:false,deterministic:false});
