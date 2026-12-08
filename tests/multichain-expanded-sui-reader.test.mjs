import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {createExpandedSuiReader} from '../scripts/multichain/expanded-sui-reader.mjs';
const h=n=>'0x'+n.repeat(64),now=1700000000000;
const nft='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT';
const deployment={package:h('1'),registry:h('2'),originalsTable:h('3')};
const args={registry:h('2'),original:h('4'),pass:'0x'+'5'.repeat(40),adapter:'0x'+'6'.repeat(40),tokenId:'123'};
function response(){
 const registry={address:h('2'),owner:{__typename:'Shared'},asMoveObject:{contents:{type:{repr:h('1')+'::custody::Registry'},json:{id:h('2'),originals:{id:h('3')},collection:Buffer.from(nft.slice(2)).toString('base64'),paused:false}}}};
 const allocation={dynamicField:{value:{type:{repr:h('1')+'::custody::Allocation'},json:{route:h('7'),peer:h('8'),media_hash:Buffer.alloc(32,9).toString('base64'),image_hash:h('a'),generation:'2',phase:1,announced:true,ack_sent:false,request:h('0'),recipient:h('0'),destination:30102}}}};
 const held={dynamicObjectField:{value:{address:h('4'),contents:{type:{repr:nft},json:{id:h('4')}}}}};
 return {data:{chainIdentifier:'4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S',checkpoint:{sequenceNumber:123,timestamp:new Date(now).toISOString()},registry,allocation,held}};
}
const reader=(edit=()=>{},options={})=>createExpandedSuiReader({deployment,clock:()=>now,query:async()=>{const r=response();edit(r);return r;},...options});
test('reads exact table key and dynamic custody, hashes original collection bytes',async()=>{
 let captured;const r=await reader(()=>{},{query:async q=>{captured=q;return response();}})(args);
 assert.equal(r.original,args.original);assert.equal(r.generation,'2');assert.equal(r.phase,1);assert.equal(r.nftHeld,true);
 assert.equal(r.collectionHash,'0x'+createHash('sha256').update(nft.slice(2)).digest('hex'));
 assert(captured.query.includes(Buffer.from(args.original.slice(2),'hex').toString('base64')));
 assert(captured.query.includes('dynamicObjectField'));assert.equal(captured.signal.aborted,true);
});
const corruptions={
 chain:r=>r.data.chainIdentifier='wrong', registry:r=>r.data.registry.address=h('9'),owner:r=>r.data.registry.owner.__typename='AddressOwner',
 table:r=>r.data.registry.asMoveObject.contents.json.originals.id=h('9'),registryType:r=>r.data.registry.asMoveObject.contents.type.repr=nft,
 collection:r=>r.data.registry.asMoveObject.contents.json.collection=Buffer.from('other').toString('base64'),
 allocationType:r=>r.data.allocation.dynamicField.value.type.repr=nft,allocationMissing:r=>r.data.allocation.dynamicField=null,
 custodyMissing:r=>r.data.held.dynamicObjectField=null,nftIdentity:r=>r.data.held.dynamicObjectField.value.address=h('9'),nftType:r=>r.data.held.dynamicObjectField.value.contents.type.repr=h('9')+'::collection::NFT',
 nftContents:r=>r.data.held.dynamicObjectField.value.contents.json.id=h('9'),generation:r=>r.data.allocation.dynamicField.value.json.generation='18446744073709551616',
 media:r=>r.data.allocation.dynamicField.value.json.media_hash='bad',flag:r=>r.data.allocation.dynamicField.value.json.announced='true',
 errors:r=>r.errors=[{message:'partial failure'}],stale:r=>r.data.checkpoint.timestamp=new Date(now-5001).toISOString(),future:r=>r.data.checkpoint.timestamp=new Date(now+1).toISOString()
};
for(const [name,edit]of Object.entries(corruptions))test(`rejects ${name}`,()=>assert.rejects(()=>reader(edit)(args)));
test('released state cannot claim custody when child removed',()=>assert.rejects(()=>reader(r=>{r.data.allocation.dynamicField.value.json.phase=2;r.data.held.dynamicObjectField=null;})(args)));
test('pause and pending-return state preserved for boundary denial, never rewritten',async()=>{
 const r=await reader(r=>{r.data.registry.asMoveObject.contents.json.paused=true;r.data.allocation.dynamicField.value.json.request=h('9');})(args);
 assert.equal(r.paused,true);assert.equal(r.request,h('9'));
});
test('RPC error, timeout and pre-abort fail closed',async()=>{
 await assert.rejects(()=>reader(()=>{},{query:async()=>{throw Error('RPC');}})(args));let signal;
 await assert.rejects(()=>reader(()=>{},{timeoutMs:10,query:q=>{signal=q.signal;return new Promise(()=>{});}})(args));assert.equal(signal.aborted,true);
 const a=new AbortController();a.abort();await assert.rejects(()=>reader()({...args,signal:a.signal}));
});
