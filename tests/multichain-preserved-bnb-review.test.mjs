import test from 'node:test';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import os from 'node:os';import fs from 'node:fs';import path from 'node:path';
import {patchPreservedEntry,preparePreservedBnbReview,recoveryEntryInsertion} from '../scripts/multichain/prepare-preserved-bnb-review.mjs';
import {PreservedBnbCheckout} from '../scripts/multichain/browser/preserved-bnb-checkout.mjs';
import {transform} from '../vendor/continue-browser-test/node_modules/esbuild/lib/main.js';
const bytes=execFileSync('git',['show','64060196606bd8636c498c1cd6dc5c6c318d75a8:production/treeforce-pilot-r19/play/treeforce89/assets/index-review-r19.js'],{maxBuffer:16*1024*1024}),sha=b=>createHash('sha256').update(b).digest('hex');
test('r19 wrapper is reversible with every original bundle byte retained',()=>{
 const p=patchPreservedEntry(bytes,sha(bytes)).toString();const restored=p.slice(p.indexOf('\n')+1).replace(recoveryEntryInsertion,'').replace('function Ih(p){return (0,S.jsx)(__BnbPreservedCheckout,{React:x,Native:__BnbNativeIh,props:p,kit:ee(),pending:()=>Mh(p.session.wallet),enabled:false})}function __BnbNativeIh(', 'function Ih(');assert.equal(restored,bytes.toString());
});
test('drift and duplicate checkout anchors refuse patching',()=>{assert.throws(()=>patchPreservedEntry(bytes,'0'.repeat(64)),/entry-drift/);const duplicate=Buffer.concat([bytes,Buffer.from('function Ih({session:e,run:t,onClose:n,onContinue:r})')]);assert.throws(()=>patchPreservedEntry(duplicate,sha(duplicate)),/anchor-drift/);});
test('patched current bundle remains valid JavaScript',async()=>{await transform(patchPreservedEntry(bytes,sha(bytes)).toString(),{loader:'js',format:'esm'});});
test('disabled wrapper preserves native component and props without reading payment storage',()=>{const Native=()=>{},props={session:{},onContinue:()=>{}},React={createElement:(type,passed)=>({type,passed})};const result=PreservedBnbCheckout({React,Native,props,pending:()=>assert.fail()});assert.equal(result.type,Native);assert.equal(result.passed,props);});
test('pending native payment cannot enter BNB review even with explicit enablement',()=>{const Native=()=>{},props={},React={createElement:(type,passed)=>({type,passed})};assert.equal(PreservedBnbCheckout({React,Native,props,enabled:true,pending:()=>true}).type,Native);assert.notEqual(PreservedBnbCheckout({React,Native,props,enabled:true,pending:()=>false}).type,Native);});
test('fresh output and captured-baseline drift checks prevent partial candidate output',async()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'bnb-preserved-'));try{await assert.rejects(preparePreservedBnbReview(root),/fresh-output/);const out=path.join(root,'candidate');await assert.rejects(preparePreservedBnbReview(out,{read:async()=>Buffer.from('changed')}),/baseline-drift/);assert(!fs.existsSync(out));}finally{fs.rmSync(root,{recursive:true,force:true});}});

test('recovery entry remains inert without explicit enablement',async()=>{
 const {PreservedBnbRecoveryEntry}=await import('../scripts/multichain/browser/preserved-bnb-recovery-entry.mjs');
 assert.equal(PreservedBnbRecoveryEntry({React:{createElement:()=>assert.fail()},session:null}),null);
});
test('recovery entry refuses a missing signed-in surface anchor',()=>{
 const altered=Buffer.from(bytes.toString().replace('className:`game-viewport`','className:`changed-viewport`'));
 assert.throws(()=>patchPreservedEntry(altered,sha(altered)),/recovery-entry-anchor-drift/);
});

test('checkpoint candidate is exclusive with native pending checkout and preserves snapshot reference',()=>{
 const Native=()=>{},props={session:{},run:{runId:'native'}},React={createElement:(type,passed)=>({type,passed})};
 assert.equal(PreservedBnbCheckout({React,Native,props,checkpointEnabled:true,pending:()=>true}).type,Native);
 const review=PreservedBnbCheckout({React,Native,props,checkpointEnabled:true,pending:()=>false});
 assert.notEqual(review.type,Native);assert.equal(review.passed.props,props);assert.equal(review.passed.sequence,undefined);
});
