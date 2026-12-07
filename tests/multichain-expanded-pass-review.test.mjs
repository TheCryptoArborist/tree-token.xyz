import test from 'node:test';import assert from 'node:assert/strict';
import {createExpandedPassReview} from '../scripts/multichain/expanded-pass-review.mjs';
import {BNB_ORIGIN,BNB_IDENTITY_SCOPE} from '../scripts/multichain/bnb-game-access-core.mjs';
const h=n=>'0x'+n.repeat(64),a=n=>'0x'+n.repeat(40),zero=h('0'),now=1700000000000;
const binding={pass:a('1'),adapter:a('2'),registry:h('3'),collectionHash:h('4'),original:h('5'),route:h('6'),mediaHash:h('7'),imageHash:h('8'),generation:'2',tokenId:'123'};
const input={origin:BNB_ORIGIN,sessionToken:'bnbtest_'+'a'.repeat(64)};
function setup(options={}){
 const wallet=a('9');const session={authenticated:true,revoked:false,origin:BNB_ORIGIN,scope:BNB_IDENTITY_SCOPE,chainId:56,wallet,expiresAt:new Date(now+60000).toISOString()};
 const bnb={...binding,observedAt:now,blockTime:now,chainId:56,blockNumber:'100',blockHash:h('a'),phase:3,paused:false,owner:wallet,request:zero,recipient:zero};
 const sui={...binding,observedAt:now,checkpointTime:now,chain:'sui:mainnet',destinationEid:30102,peer:'0x'+binding.adapter.slice(2).padStart(64,'0'),checkpoint:'200',phase:1,paused:false,nftHeld:true,announced:true,ackSent:false,request:zero,recipient:zero};
 let count=0,sessions=0;
 return createExpandedPassReview({binding,clock:()=>now,readSession:async()=>{sessions++;return {...session,...(options.session?.(sessions)??{})};},readBnb:async()=>{count++;if(options.fail)throw Error('RPC');return {...bnb,...(options.bnb?.(count)??{})};},readSui:async()=>({...sui,...options.sui}),...options.providers});
}
const denied=async api=>{const r=await api.review(input);assert.equal(r.backingEligible,false);assert.equal(r.gameplayAuthorized,false);};
test('authenticated exact allocation is review-only and bound to all identities',async()=>{
 const r=await setup().review(input);assert.equal(r.backingEligible,true);assert.equal(r.gameplayAuthorized,false);assert.deepEqual(r.binding,binding);assert.equal(r.scope,'expanded-pass-review:v1');
});
for(const phase of [0,1,2,4,5])test(`BNB phase ${phase} denied (legacy active=2 is not expanded Active=3)`,()=>denied(setup({bnb:()=>({phase})})));
for(const field of ['pass','adapter','registry','collectionHash','original','route','mediaHash','imageHash','generation','tokenId'])test(`substituted ${field} denied on either chain`,async()=>{
 await denied(setup({bnb:()=>({[field]:'wrong'})}));await denied(setup({sui:{[field]:'wrong'}}));
});
for(const change of [{phase:2},{nftHeld:false},{paused:true},{announced:false},{ackSent:true},{request:h('1')},{recipient:h('1')},{chain:'sui:testnet'},{destinationEid:1},{peer:h('1')}])test(`Sui custody denial ${JSON.stringify(change)}`,()=>denied(setup({sui:change})));
test('owner transfer between reads denies without a cached grant',async()=>{
 await denied(setup({bnb:n=>({owner:n===1?a('9'):a('8')})}));
 await denied(setup({bnb:()=>({owner:a('8')})}));
});
test('BNB pause, pending redemption and reorg deny',async()=>{
 for(const change of [{paused:true},{request:h('1')},{recipient:h('1')},{blockNumber:'99'},{blockHash:h('b')}])await denied(setup({bnb:n=>n===2?change:{}}));
});
test('session revocation or account switch during assessment denies',async()=>{
 for(const change of [{revoked:true},{wallet:a('8')},{scope:'other'},{expiresAt:new Date(now-1).toISOString()}])await denied(setup({session:n=>n===2?change:{}}));
});
test('stale/future observations and chain heads deny',async()=>{
 for(const at of [now-5001,now+1]){
  for(const f of ['observedAt','blockTime'])await denied(setup({bnb:()=>({[f]:at})}));
  for(const f of ['observedAt','checkpointTime'])await denied(setup({sui:{[f]:at}}));
 }
});
test('reader failure and uncooperative timeout deny and abort',async()=>{
 await denied(setup({fail:true}));let signal;
 await denied(setup({providers:{timeoutMs:10,readBnb:async args=>{signal=args.signal;return new Promise(()=>{});}}}));assert.equal(signal.aborted,true);
});
test('invalid origin never reads a session',async()=>{
 let called=false;const api=setup({providers:{readSession:()=>{called=true;throw Error();}}});
 assert.equal((await api.review({...input,origin:'https://evil.example'})).backingEligible,false);assert.equal(called,false);
});
