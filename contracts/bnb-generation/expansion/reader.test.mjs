import {createExpandedBnbReader} from '../scripts/expanded-pass-reader.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import solc from 'solc';import ganache from 'ganache';import {BrowserProvider,ContractFactory,id,ZeroHash,ZeroAddress,sha256,toUtf8Bytes,zeroPadValue,keccak256} from 'ethers';
const dir=new URL('./',import.meta.url),root=new URL('../',import.meta.url);
const files=['IndividualPass.sol','IndividualAdapter.sol','ExpansionWire.sol','WireHarness.sol','AdapterHarness.sol','PurchasableIndividualAdapter.sol','SaleHarness.sol'];
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:Object.fromEntries(files.map(p=>[p,{content:fs.readFileSync(new URL(p,dir),'utf8')}])),settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:p=>({contents:fs.readFileSync(new URL('node_modules/'+p,root),'utf8')})}));
assert.deepEqual((out.errors??[]).filter(e=>e.severity==='error'),[],JSON.stringify(out.errors));
const reject=async fn=>assert.rejects(async()=>{const tx=await fn();if(tx.wait)await tx.wait();});
async function setup(fn){const rpc=ganache.provider({chain:{chainId:56,hardfork:'shanghai'},logging:{quiet:true}});try{
 const provider=new BrowserProvider(rpc,undefined,{cacheTimeout:-1});provider.pollingInterval=10;const a=await provider.getSigner(),b=await provider.getSigner(1);
 const deploy=async(file,name,args=[])=>{const x=out.contracts[file][name];const c=await new ContractFactory(x.abi,'0x'+x.evm.bytecode.object,a).deploy(...args);await c.waitForDeployment();return c;};
 const ep=await deploy('AdapterHarness.sol','EndpointFixture');const peer=id('sui-oapp'),registry=id('registry'),type=sha256(toUtf8Bytes('f6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT')),pkg='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705';
 const token=await deploy('SaleHarness.sol','SaleTokenFixture');const treasury=await (await provider.getSigner(2)).getAddress();
 const adapter=await deploy('PurchasableIndividualAdapter.sol','PurchasableIndividualAdapter',[ep.target,30378,30102,56,peer,registry,type,pkg,[token.target,treasury,25n*10n**18n]]);const p=await deploy('IndividualPass.sol','IndividualPass',[adapter.target,pkg]);
 const w=await deploy('WireHarness.sol','WireHarness');const send=async tx=>(await tx).wait();await send(adapter.bindPass(p.target));
 const n=id('original'),route=id('route'),media=id('media'),image='ipfs://fixture';await send(p.admit(n,route,media,image));
 const m={kind:1,sui_eid:30378,destination_eid:30102,registry,collection:type,original:n,route,peer:zeroPadValue(adapter.target,32).toLowerCase(),media_hash:media,image_hash:sha256(toUtf8Bytes(image)),generation:1,request:ZeroHash,recipient:ZeroHash};
 const origin={srcEid:30378,sender:peer,nonce:1};
 const deliver=async(message=m,guid=id('reserve'),o=origin,opts={})=>send(ep.deliver(adapter.target,o,guid,await w.encode(message),opts));
 const price=await adapter.price();const deadline=2n**255n;
 for(const user of [a,b]){await send(token.mint(await user.getAddress(),price*3n));await send(token.connect(user).approve(adapter.target,price*3n));}
 const open=async()=>{await send(p.setPaused(false));await send(adapter.setPurchasesPaused(false));};
 await fn({a,b,ep,p,adapter,w,send,m,origin,deliver,n,deploy,token,treasury,price,deadline,open,rpc,peer,pkg});
 }finally{await rpc.disconnect();}}
async function readerContext(x){
 const {p,adapter,ep,a,m,n,rpc,peer,pkg}=x;
 const deployment={pass:p.target.toLowerCase(),adapter:adapter.target.toLowerCase(),endpoint:ep.target.toLowerCase(),controller:(await a.getAddress()).toLowerCase(),registry:m.registry,suiPeer:peer,collectionHash:m.collection,collectionPackage:pkg};
 for(const name of ['pass','adapter','endpoint'])deployment[name+'CodeHash']=keccak256(await rpc.request({method:'eth_getCode',params:[deployment[name],'latest']}));
 const args={...deployment,original:n,generation:'1',tokenId:(await p.tokenId(n,1)).toString()};
 const request=({method,params})=>rpc.request({method,params});
 return {deployment,args,request};
}
test('reader derives actual ownership/provenance and observes transfer, lock and burn',()=>setup(async x=>{
 const {p,adapter,a,b,n,m,send,deliver,open,deadline}=x;
 await deliver();await open();await send(adapter.purchase(n,1,deadline));
 const ctx=await readerContext(x),read=createExpandedBnbReader(ctx);let r=await read(ctx.args);
 assert.equal(r.owner,(await a.getAddress()).toLowerCase());assert.equal(r.phase,3);assert.equal(r.original,n);assert.equal(r.imageHash,m.image_hash);
 await send(p.transferFrom(a.getAddress(),b.getAddress(),ctx.args.tokenId));r=await read(ctx.args);assert.equal(r.owner,(await b.getAddress()).toLowerCase());
 await send(p.connect(b).requestReturn(ctx.args.tokenId,id('recipient')));r=await read(ctx.args);assert.equal(r.phase,4);assert.notEqual(r.request,ZeroHash);
 await deliver({...m,kind:3,request:r.request,recipient:r.recipient},id('burn'));await assert.rejects(()=>read(ctx.args));
}));
test('wrong code, deployment binding, token identity and absent mint fail closed',()=>setup(async x=>{
 const ctx=await readerContext(x);await assert.rejects(()=>createExpandedBnbReader(ctx)(ctx.args));
 await x.deliver();await x.open();await x.send(x.adapter.purchase(x.n,1,x.deadline));
 for(const key of ['passCodeHash','adapterCodeHash','endpointCodeHash','registry','suiPeer','collectionPackage','collectionHash']){
  await assert.rejects(()=>createExpandedBnbReader({...ctx,deployment:{...ctx.deployment,[key]:id('wrong')}})(ctx.args));
 }
 for(const change of [{original:id('other')},{generation:'2'},{tokenId:'123'},{adapter:ZeroAddress}])await assert.rejects(()=>createExpandedBnbReader(ctx)({...ctx.args,...change}));
}));
test('RPC chain, stale head, changed block hash, failure and timeout cannot produce evidence',()=>setup(async x=>{
 await x.deliver();await x.open();await x.send(x.adapter.purchase(x.n,1,x.deadline));const ctx=await readerContext(x);
 for(const mode of ['chain','stale','reorg','error']){
  let headers=0;
  const request=async q=>{
   if(mode==='error')throw Error('unavailable');if(mode==='chain'&&q.method==='eth_chainId')return '0x1';
   const result=await ctx.request(q);
   if(q.method==='eth_getBlockByNumber'){headers++;if(mode==='stale')return {...result,timestamp:'0x1'};if(mode==='reorg'&&headers===2)return {...result,hash:id('changed')};}
   return result;
  };
  await assert.rejects(()=>createExpandedBnbReader({...ctx,request})(ctx.args));
 }
 let signal;await assert.rejects(()=>createExpandedBnbReader({...ctx,timeoutMs:10,request:q=>{signal=q.signal;return new Promise(()=>{});}})(ctx.args));assert.equal(signal.aborted,true);
 const abort=new AbortController();abort.abort();await assert.rejects(()=>createExpandedBnbReader(ctx)({...ctx.args,signal:abort.signal}));
}));
test('real contract reader composes with authenticated review and denies after transfer',()=>setup(async x=>{
 const {createExpandedPassReview}=await import('../../../scripts/multichain/expanded-pass-review.mjs');
 const {BNB_ORIGIN,BNB_IDENTITY_SCOPE}=await import('../../../scripts/multichain/bnb-game-access-core.mjs');
 await x.deliver();await x.open();await x.send(x.adapter.purchase(x.n,1,x.deadline));
 const ctx=await readerContext(x),wallet=(await x.a.getAddress()).toLowerCase();
 const binding={...ctx.args,route:x.m.route,mediaHash:x.m.media_hash,imageHash:x.m.image_hash};
 const calls=[];const readBnb=createExpandedBnbReader({...ctx,request:q=>{calls.push(q);return ctx.request(q);}});
 const api=createExpandedPassReview({binding,readBnb,readSession:async()=>({authenticated:true,revoked:false,origin:BNB_ORIGIN,scope:BNB_IDENTITY_SCOPE,chainId:56,wallet,expiresAt:new Date(Date.now()+60000).toISOString()}),
 // Sui remains synthetic here; no cross-chain verification claim.
 readSui:async()=>({...binding,observedAt:Date.now(),checkpointTime:Date.now(),chain:'sui:mainnet',checkpoint:'1',destinationEid:30102,peer:zeroPadValue(ctx.deployment.adapter,32),phase:1,paused:false,nftHeld:true,announced:true,ackSent:false,request:ZeroHash,recipient:ZeroHash})});
 const input={origin:BNB_ORIGIN,sessionToken:'bnbtest_'+'a'.repeat(64)};
 const result=await api.review(input);assert.equal(result.backingEligible,true);assert.equal(result.gameplayAuthorized,false);
 const pinned=calls.filter(q=>q.method==='eth_call'||q.method==='eth_getCode');assert(pinned.length>0);assert(pinned.every(q=>/^0x[0-9a-f]+$/.test(q.params[1])));
 await x.send(x.p.transferFrom(wallet,x.b.getAddress(),ctx.args.tokenId));assert.equal((await api.review(input)).backingEligible,false);
}));
test('assembled readers revalidate custody, owner and session without caching a positive review',()=>setup(async x=>{
 const {createExpandedReviewAssembly}=await import('../scripts/expanded-review-assembly.mjs');
 const {BNB_ORIGIN,BNB_IDENTITY_SCOPE}=await import('../../../scripts/multichain/bnb-game-access-core.mjs');
 await x.deliver();await x.open();await x.send(x.adapter.purchase(x.n,1,x.deadline));
 const ctx=await readerContext(x),wallet=(await x.a.getAddress()).toLowerCase();
 const binding={...ctx.args,route:x.m.route,mediaHash:x.m.media_hash,imageHash:x.m.image_hash};
 const suiDeployment={package:ctx.deployment.suiPeer,registry:ctx.deployment.registry,originalsTable:id('table')};
 const nft='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT';
 let custody=true,revoked=false,queryCount=0;
 const querySui=async({query,signal})=>{
  queryCount++;assert.equal(signal.aborted,false);assert(query.includes('dynamicObjectField'));
  return {data:{chainIdentifier:'4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S',checkpoint:{sequenceNumber:100,timestamp:new Date().toISOString()},
   registry:{address:binding.registry,owner:{__typename:'Shared'},asMoveObject:{contents:{type:{repr:suiDeployment.package+'::custody::Registry'},json:{id:binding.registry,collection:Buffer.from(nft.slice(2)).toString('base64'),originals:{id:suiDeployment.originalsTable},paused:false}}}},
   allocation:{dynamicField:{value:{type:{repr:suiDeployment.package+'::custody::Allocation'},json:{route:binding.route,destination:30102,peer:zeroPadValue(binding.adapter,32),media_hash:Buffer.from(binding.mediaHash.slice(2),'hex').toString('base64'),image_hash:binding.imageHash,generation:'1',phase:custody?1:2,announced:true,ack_sent:false,request:ZeroHash,recipient:ZeroHash}}}},
   held:{dynamicObjectField:custody?{value:{address:x.n,contents:{type:{repr:nft},json:{id:x.n}}}}:null}}};
 };
 const options={binding,bnbDeployment:ctx.deployment,suiDeployment,requestBnb:ctx.request,querySui,readSession:async()=>({authenticated:true,revoked,origin:BNB_ORIGIN,scope:BNB_IDENTITY_SCOPE,chainId:56,wallet,expiresAt:new Date(Date.now()+60000).toISOString()})};
 for(const key of ['pass','adapter','registry','collectionHash'])assert.throws(()=>createExpandedReviewAssembly({...options,bnbDeployment:{...ctx.deployment,[key]:id('wrong')}}));
 assert.throws(()=>createExpandedReviewAssembly({...options,suiDeployment:{...suiDeployment,registry:id('other')}}));
 const api=createExpandedReviewAssembly(options),input={origin:BNB_ORIGIN,sessionToken:'bnbtest_'+'b'.repeat(64)};
 assert.equal((await api.review(input)).backingEligible,true);
 custody=false;assert.equal((await api.review(input)).backingEligible,false);
 custody=true;assert.equal((await api.review(input)).backingEligible,true);
 revoked=true;const before=queryCount;assert.equal((await api.review(input)).backingEligible,false);assert.equal(queryCount,before);
 revoked=false;await x.send(x.p.transferFrom(wallet,x.b.getAddress(),ctx.args.tokenId));
 const result=await api.review(input);assert.equal(result.backingEligible,false);assert.equal(result.gameplayAuthorized,false);
}));
