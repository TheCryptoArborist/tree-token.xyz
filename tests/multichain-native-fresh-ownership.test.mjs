import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {pathToFileURL} from 'node:url';
import {createFreshNativeOwnership,ORIGINAL_NFTREE_TYPE as type} from '../scripts/multichain/native-fresh-ownership.mjs';
// Execute immutable native source, not a duplicated ownership algorithm.
const commit='bf4537220bb9a9b096cfaab9598fa2cd13556db9',dir=fs.mkdtempSync(path.join(os.tmpdir(),'native-ownership-'));
for(const file of ['nftree-access.mjs','tree-payment.mjs'])fs.writeFileSync(path.join(dir,file),execFileSync('git',['show',commit+':netlify/preview-lib/treeforce89-source/game/'+file]));
const {checkDirectNFTreeOwnership:reader,NFTREE_TYPE}=await import(pathToFileURL(path.join(dir,'nftree-access.mjs')));
test.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
const wallet='0x'+'a'.repeat(64),input={wallet,network:'sui:mainnet'},object={type};
function setup(list,extra={}){return createFreshNativeOwnership({client:{network:'mainnet',core:{listOwnedObjects:list}},checkDirectOwnership:reader,...extra});}
test('pinned native collection identity and request arguments are preserved',async()=>{
 assert.equal(NFTREE_TYPE,type);let now=1000;
 const read=setup(async args=>{assert.equal(args.owner,wallet);assert.equal(args.type,type);assert.equal(args.limit,50);assert(args.signal instanceof AbortSignal);now=1400;return {objects:[object]};},{clock:()=>now});
 assert.deepEqual(await read(input),{owned:true,checkedAt:1000});
});
test('each call rereads ownership; no cached positive survives transfer',async()=>{
 let calls=0;const read=setup(async()=>({objects:++calls===1?[object]:[]}));
 assert.equal((await read(input)).owned,true);assert.equal((await read(input)).owned,false);assert.equal(calls,2);
});
test('pagination preserves native cursor and earliest observation time',async()=>{
 let calls=0,now=1000;const read=setup(async args=>{calls++;if(calls===1){assert(!args.cursor);now=2000;return {objects:[],cursor:'next'};}assert.equal(args.cursor,'next');return {objects:[object]};},{clock:()=>now});
 assert.deepEqual(await read(input),{owned:true,checkedAt:1000});assert.equal(calls,2);
});
for(const [name,read] of [['network error',async()=>{throw Error('rpc failed');}],['malformed response',async()=>({})],['repeated cursor',async()=>({objects:[],cursor:'repeat'})]])test(name+' fails rather than returning eligibility',async()=>{await assert.rejects(setup(read)(input));});
test('slow completion and clock regression cannot be restamped fresh',async()=>{
 for(const finish of [6001,999]){let now=1000;await assert.rejects(setup(async()=>{now=finish;return {objects:[object]};},{clock:()=>now})(input),/stale/);}
});
test('timeout aborts even an uncooperative reader; late success is discarded',async()=>{
 let release,signal;const read=setup(args=>{signal=args.signal;return new Promise(r=>release=r);},{timeoutMs:10});
 await assert.rejects(read(input),/timeout/);assert.equal(signal.aborted,true);release({objects:[object]});await new Promise(r=>setImmediate(r));
});
test('cached boolean without a new owned-objects call is rejected',async()=>{
 const read=setup(()=>assert.fail(),{checkDirectOwnership:async()=>true});await assert.rejects(read(input),/observation-required/);
});
test('nonboolean observation and wrong query identity are rejected',async()=>{
 await assert.rejects(setup(async()=>({objects:[object]}),{checkDirectOwnership:async({client})=>{await client.core.listOwnedObjects({owner:wallet,type});return {owned:true};}})(input),/observation-required/);
 await assert.rejects(setup(()=>assert.fail(),{checkDirectOwnership:async({client})=>{await client.core.listOwnedObjects({owner:'0x'+'b'.repeat(64),type});return true;}})(input),/query-mismatch/);
});
test('wrong network or wallet is rejected before RPC; timeout policy bounded',async()=>{
 const read=setup(()=>assert.fail());for(const bad of [{...input,network:'mainnet'},{...input,wallet:'0x1'}])await assert.rejects(read(bad),/mainnet-wallet/);
 for(const timeoutMs of [0,5001,'4500'])assert.throws(()=>setup(()=>{}, {timeoutMs}),/adapters-required/);
});
test('concurrent wallets have independent fresh queries',async()=>{
 const queried=[];const read=setup(async args=>{queried.push(args.owner);return {objects:[object]};});
 const second='0x'+'b'.repeat(64);const results=await Promise.all([read(input),read({wallet:second,network:'sui:mainnet'})]);assert(results.every(x=>x.owned));assert.deepEqual(queried,[wallet,second]);
});
