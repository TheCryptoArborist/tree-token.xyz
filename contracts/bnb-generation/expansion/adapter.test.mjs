import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import solc from 'solc';import ganache from 'ganache';import {BrowserProvider,ContractFactory,id,ZeroHash,ZeroAddress,sha256,toUtf8Bytes,zeroPadValue} from 'ethers';
const dir=new URL('./',import.meta.url),root=new URL('../',import.meta.url);
const files=['IndividualPass.sol','IndividualAdapter.sol','ExpansionWire.sol','WireHarness.sol','AdapterHarness.sol'];
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:Object.fromEntries(files.map(p=>[p,{content:fs.readFileSync(new URL(p,dir),'utf8')}])),settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:p=>({contents:fs.readFileSync(new URL('node_modules/'+p,root),'utf8')})}));
assert.deepEqual((out.errors??[]).filter(e=>e.severity==='error'),[],JSON.stringify(out.errors));
const reject=async fn=>assert.rejects(async()=>{const tx=await fn();if(tx.wait)await tx.wait();});
async function setup(fn){const rpc=ganache.provider({chain:{chainId:56,hardfork:'shanghai'},logging:{quiet:true}});try{
 const provider=new BrowserProvider(rpc,undefined,{cacheTimeout:-1});provider.pollingInterval=10;const a=await provider.getSigner(),b=await provider.getSigner(1);
 const deploy=async(file,name,args=[])=>{const x=out.contracts[file][name];const c=await new ContractFactory(x.abi,'0x'+x.evm.bytecode.object,a).deploy(...args);await c.waitForDeployment();return c;};
 const ep=await deploy('AdapterHarness.sol','EndpointFixture');const peer=id('sui-oapp'),registry=id('registry'),type=id('type'),pkg=id('package');
 const adapter=await deploy('AdapterHarness.sol','AdapterFixture',[ep.target,peer,registry,type,pkg]);const p=await deploy('IndividualPass.sol','IndividualPass',[adapter.target,pkg]);
 const w=await deploy('WireHarness.sol','WireHarness');const send=async tx=>(await tx).wait();await send(adapter.bindPass(p.target));
 const n=id('original'),route=id('route'),media=id('media'),image='ipfs://fixture';await send(p.admit(n,route,media,image));
 const m={kind:1,sui_eid:30378,destination_eid:30102,registry,collection:type,original:n,route,peer:zeroPadValue(adapter.target,32).toLowerCase(),media_hash:media,image_hash:sha256(toUtf8Bytes(image)),generation:1,request:ZeroHash,recipient:ZeroHash};
 const origin={srcEid:30378,sender:peer,nonce:1};
 const deliver=async(message=m,guid=id('reserve'),o=origin,opts={})=>send(ep.deliver(adapter.target,o,guid,await w.encode(message),opts));
 await fn({a,b,ep,p,adapter,w,send,m,origin,deliver,n,deploy});
 }finally{await rpc.disconnect();}}
test('receiver authenticates endpoint, peer, nonce, GUID and rejects unexpected value',()=>setup(async({p,adapter,w,m,origin,deliver})=>{
 await reject(()=>adapter.lzReceive(origin,id('x'),w.encode(m),ZeroAddress,'0x'));
 for(const o of [{...origin,srcEid:1},{...origin,sender:id('bad')},{...origin,nonce:0}])await reject(()=>deliver(m,id('x'),o));
 await reject(()=>deliver(m,ZeroHash));await reject(()=>deliver(m,id('x'),origin,{value:1}));
 assert.equal((await p.allocation(m.original)).phase,1n);assert.equal(await adapter.delivered(id('x')),ZeroHash);
 await deliver();assert.equal((await p.allocation(m.original)).phase,2n);
}));
test('every identity and artwork mismatch fails without reserving or recording GUID',()=>setup(async({p,adapter,m,deliver})=>{
 for(const key of ['sui_eid','destination_eid','registry','collection','original','route','peer','media_hash','image_hash']){
  const bad={...m,[key]:key.endsWith('eid')?42:id('wrong')};await reject(()=>deliver(bad,id(key)));
  assert.equal(await adapter.delivered(id(key)),ZeroHash);
 }
 for(const kind of [2,4])await reject(()=>deliver({...m,kind,request:id('r'),recipient:id('to')}));
 assert.equal((await p.allocation(m.original)).phase,1n);
}));
test('bound pass cannot be replaced; foreign binder fails',()=>setup(async({adapter,p,b})=>{
 await reject(()=>adapter.bindPass(p.target));await reject(()=>adapter.connect(b).bindPass(p.target));
 assert.equal(await adapter.pass(),p.target);
}));
test('authenticated reserve retries preserve lock; ack burns; stale messages cannot resurrect pass',()=>setup(async({a,b,p,adapter,w,m,deliver,send,n})=>{
 await deliver();await deliver();await send(p.setPaused(false));await send(adapter.activate(n,1,a.getAddress()));
 const token=await p.tokenId(n,1);await send(p.requestReturn(token,id('recipient')));
 const o=await p.allocation(n);await deliver();assert.equal((await p.allocation(n)).phase,4n);
 await reject(()=>p.transferFrom(a.getAddress(),b.getAddress(),token));
 const returned=await w.decode(await adapter.outboundPayload(n,2));assert.equal(returned.recipient,o.recipient);assert.equal(returned.image_hash,m.image_hash);
 const ack={...m,kind:3,request:o.request,recipient:o.recipient};
 await reject(()=>deliver(ack,id('reserve'))); // Same GUID, different payload.
 await reject(()=>deliver({...ack,request:id('wrong')},id('bad-ack')));assert.equal(await adapter.delivered(id('bad-ack')),ZeroHash);
 await deliver(ack,id('ack'));await deliver(ack,id('ack'));await reject(()=>p.ownerOf(token));
 const completed=await w.decode(await adapter.outboundPayload(n,4));assert.equal(completed.request,o.request);
 await reject(()=>adapter.outboundPayload(n,2));await deliver();assert.equal((await p.allocation(n)).phase,5n);
 await deliver({...m,generation:2},id('next'));await reject(()=>deliver());await reject(()=>deliver(ack,id('ack')));
 assert.equal((await p.allocation(n)).generation,2n);assert.equal((await p.allocation(n)).phase,2n);
}));
test('two admitted originals cannot substitute artwork or affect each other',()=>setup(async({p,m,deliver,send})=>{
 const other=id('second-original'),route=id('second-route'),media=id('second-media'),image='ipfs://second';
 await send(p.admit(other,route,media,image));
 const second={...m,original:other,route,media_hash:media,image_hash:sha256(toUtf8Bytes(image))};
 await reject(()=>deliver({...m,original:other},id('substitution')));
 await deliver(second,id('second'));assert.equal((await p.allocation(m.original)).phase,1n);
 await deliver();assert.equal((await p.allocation(other)).phase,2n);
}));
test('constructor and binding reject mismatched endpoint and pass configuration',()=>setup(async({ep,deploy,b})=>{
 const args=[ep.target,30378,30102,56,id('peer'),id('registry'),id('type'),id('package')];
 for(const [index,value]of [[0,await b.getAddress()],[1,0],[2,42],[3,1],[4,ZeroHash],[5,ZeroHash],[6,ZeroHash],[7,ZeroHash]]){
  const bad=[...args];bad[index]=value;await reject(()=>deploy('IndividualAdapter.sol','IndividualAdapter',bad));
 }
 const adapter=await deploy('IndividualAdapter.sol','IndividualAdapter',args);
 const wrong=await deploy('IndividualPass.sol','IndividualPass',[adapter.target,id('wrong-package')]);
 await reject(()=>adapter.bindPass(wrong.target));
 assert.equal(await adapter.pass(),ZeroAddress);
 assert.equal(await adapter.allowInitializePath({srcEid:30378,sender:id('peer'),nonce:1}),false);
}));
test('outbound sends use locked state, exact native fee and rollback failed endpoint receipts',()=>setup(async({a,b,ep,p,adapter,w,m,deliver,send,n})=>{
 await reject(()=>adapter.quote(n,2));await deliver();await send(p.setPaused(false));await send(adapter.activate(n,1,a.getAddress()));
 await send(p.requestReturn(await p.tokenId(n,1),id('recipient')));
 assert.equal((await adapter.quote(n,2)).nativeFee,100n);
 for(const value of [0,99,101])await reject(()=>adapter.send(n,2,{value}));
 for(const mode of [1,2,3,4]){await send(ep.setMode(mode));await reject(()=>adapter.send(n,2,{value:100,gasLimit:800000}));assert.equal(await ep.sends(),0n);}
 await send(ep.setMode(0));await send(adapter.connect(b).send(n,2,{value:100,gasLimit:800000}));
 assert.equal(await ep.lastMessage(),await adapter.outboundPayload(n,2));assert.equal(await ep.lastRefund(),await b.getAddress());
 assert.equal(await ep.lastReceiver(),(await adapter.suiPeer()));
 const o=await p.allocation(n);await deliver({...m,kind:3,request:o.request,recipient:o.recipient},id('ack'));
 await reject(()=>adapter.send(n,2,{value:100}));await send(adapter.send(n,4,{value:100}));await send(adapter.send(n,4,{value:100}));
 assert.equal((await w.decode(await ep.lastMessage())).kind,4n);assert.equal(await ep.sends(),3n);
}));
