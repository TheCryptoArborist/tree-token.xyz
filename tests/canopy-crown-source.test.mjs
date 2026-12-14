import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {parse} from '../vendor/arcade-events/node_modules/acorn/dist/acorn.mjs';
import * as rules from '../treeforce89/frontend/tournament/r25-rules.mjs';
import {BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
const original=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');
const recovered=fs.readFileSync('treeforce89/frontend/tournament/r25-game.mjs','utf8');
const pure=fs.readFileSync('treeforce89/frontend/tournament/r25-rules.mjs','utf8');
const report=JSON.parse(fs.readFileSync('docs/canopy-crown/consolidated-source.json'));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const ast=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
const canonical=n=>JSON.stringify(n,(k,v)=>['start','end','raw'].includes(k)?undefined:v);
function declarations(s){const map=new Map();for(const n of ast(s).body){if(n.type==='VariableDeclaration')for(const d of n.declarations)map.set(canonical(d.id),d);else if(n.type==='FunctionDeclaration')map.set(canonical(n.id),n);}return map;}
const id=name=>canonical({type:'Identifier',name});
const baseline=declarations(original),candidate=new Map([...declarations(recovered),...declarations(pure)]);
const source=report.rules.map(r=>{const n=baseline.get(id(r.name));return(n.type==='VariableDeclarator'?'var ':'')+original.slice(n.start,n.end)+';';}).join('\n');
const reference=vm.runInNewContext(source+'\n;({'+report.rules.map(r=>r.name).join(',')+'})');
const plain=value=>JSON.parse(JSON.stringify(value));
const outcome=fn=>{try{return {value:plain(fn())}}catch(error){return {error:error.message}}};
test('every recovered game declaration and every extracted rule retains the verified r25 AST',()=>{
 assert.equal(sha(original),BASE_ENGINE);assert.equal(sha(recovered),report.gameSha256);assert.equal(sha(pure),report.rulesSha256);
 for(const [name,node] of baseline){if(name===id('n'))continue;assert.equal(canonical(candidate.get(name)),canonical(node),name);}
 assert.equal(candidate.size,baseline.size-1);
 const vendor=fs.readFileSync('release/canopy-crown-consolidated/play/treeforce89/assets/phaser-runtime.mjs','utf8');
 assert.equal(canonical(declarations(vendor).get(id('n'))),canonical(baseline.get(id('n'))));
 assert.equal(sha(vendor),report.phaserSha256);
});
test('all stage, weapon, enemy and wave data preserve actual released values',()=>{
 for(const name of ['r','i','o','u','h','x','A','M','N','P'])assert.deepEqual(plain(rules[name]),plain(reference[name]),name);
 assert.equal(rules.waves.length,10);assert.equal(rules.growthStages.length,5);assert.equal(rules.weapons.length,5);
 for(const r of report.rules)assert.equal(rules[r.export],rules[r.name],r.export);
});
test('seeded random sequences and derived ranges match the original across boundary seeds',()=>{
 for(const seed of [0,1,42,0x7fffffff,0x80000000,0xffffffff]){
  const a=new rules.SeededRandom(seed),b=new reference.F(seed);
  for(let i=0;i<10000;i++){assert.equal(a.next(),b.next());assert.equal(a.range(-150,500),b.range(-150,500));assert.equal(a.int(17),b.int(17));}
 }
});
test('released bonus scoring, weapon upgrades and attack trajectories remain equivalent',()=>{
 for(let wave=0;wave<10;wave++){
  assert.equal(rules.bonusModeForWave(wave),reference.s(wave));
  assert.deepEqual(plain(rules.sectorForWave(wave)),plain(reference.d(wave)));
  for(let serial=0;serial<12;serial++){
   assert.deepEqual(plain(rules.windfallRow(wave,serial)),plain(reference.S(wave,serial)));
   for(const kind of ['bat','borer','spore','boss'])for(const transformed of [false,true]){
    const input={wave,kind,serial,transformed,x:125,y:180,playerX:400,escort:2};
    assert.equal(rules.attackType(input),reference.y(input));assert.deepEqual(plain(rules.attackPath(input)),plain(reference.b(input)));
   }
  }
 }
 for(let weapon=0;weapon<5;weapon++)for(let cores=0;cores<10;cores++)assert.deepEqual(outcome(()=>rules.upgradeWeapon(weapon,cores)),outcome(()=>reference.g(weapon,cores)));
 for(let weapon=0;weapon<5;weapon++)for(const automatic of [true,false])for(const turbo of [true,false])assert.equal(rules.heldFireInterval(weapon,{automatic,turbo}),reference.v(weapon,{automatic,turbo}));
 for(let collected=0;collected<=16;collected++)for(const bumps of [0,1,6])assert.deepEqual(plain(rules.windfallResult({collected,bumps})),plain(reference.C({collected,bumps})));
 for(const destroyed of [0,1,20,40]){const input={destroyed,escaped:40-destroyed,shots:80,hits:destroyed};assert.deepEqual(plain(rules.rushResult(input)),plain(reference.l(input)));}
});
test('controller fire/shield/pause edges match baseline including simultaneous buttons and held state',()=>{
 for(let mask=0;mask<32;mask++)for(const axis of [-1,-0.45,0,0.45,1]){
  const buttons=Array.from({length:16},()=>({pressed:false}));[0,1,9,14,15].forEach((button,i)=>buttons[button].pressed=!!(mask&(1<<i)));
  const pad={buttons,axes:[axis]},a=rules.controllerState(pad),b=reference.w(pad);
  assert.deepEqual(plain(a),plain(b));assert.deepEqual(plain(rules.controllerState(pad,a)),plain(reference.w(pad,b)));
 }
});
