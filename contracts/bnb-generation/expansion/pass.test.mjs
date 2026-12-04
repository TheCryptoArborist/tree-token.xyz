import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import solc from 'solc';import ganache from 'ganache';import {BrowserProvider,ContractFactory,id,ZeroHash} from 'ethers';
const dir=new URL('./',import.meta.url),root=new URL('../',import.meta.url);
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:Object.fromEntries(['IndividualPass.sol','Harness.sol'].map(p=>[p,{content:fs.readFileSync(new URL(p,dir),'utf8')}])),settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:p=>({contents:fs.readFileSync(new URL('node_modules/'+p,root),'utf8')})}));
assert.deepEqual((out.errors??[]).filter(e=>e.severity==='error'),[],JSON.stringify(out.errors));
const reject=async fn=>assert.rejects(async()=>{const tx=await fn();if(tx.wait)await tx.wait();});
async function setup(fn){const rpc=ganache.provider({chain:{chainId:56,hardfork:'shanghai'},logging:{quiet:true}});try{
 const provider=new BrowserProvider(rpc,undefined,{cacheTimeout:-1});provider.pollingInterval=10;const a=await provider.getSigner(0),b=await provider.getSigner(1);
 const deploy=async(file,name,args=[])=>{const x=out.contracts[file][name];const c=await new ContractFactory(x.abi,'0x'+x.evm.bytecode.object,a).deploy(...args);await c.waitForDeployment();return c;};
 const h=await deploy('Harness.sol','ExpansionHarness'),p=await deploy('IndividualPass.sol','IndividualPass',[h.target,id('collection')]);
 const n=id('original-one'),m=id('original-two'),r=id('route');const send=async tx=>(await tx).wait();
 await fn({p,h,a,b,n,m,r,send});
 }finally{await rpc.disconnect();}}
const metadata=async(p,t)=>JSON.parse(Buffer.from((await p.tokenURI(t)).split(',')[1],'base64'));
test('two originals retain distinct immutable artwork and transfer provenance',()=>setup(async({p,h,a,b,n,m,r,send})=>{
 for(const [obj,image] of [[n,'ipfs://fixture-one'],[m,'ipfs://fixture-two']]){await send(p.admit(obj,r,id(image),image));await send(h.reserve(p.target,obj,r,1));}
 await send(p.setPaused(false));for(const obj of [n,m])await send(h.activate(p.target,obj,1,await a.getAddress()));
 const t=await p.tokenId(n,1),u=await p.tokenId(m,1);assert.notEqual(t,u);assert.equal((await metadata(p,t)).image,'ipfs://fixture-one');assert.equal((await metadata(p,u)).original_object,m);
 await send(p.transferFrom(await a.getAddress(),await b.getAddress(),t));assert.equal((await metadata(p,t)).original_object,n);
 await reject(()=>p.admit(n,id('other-route'),id('other'),'ipfs://other'));
}));
test('unauthorized admission and adapter messages, malformed media and premature activation fail',()=>setup(async({p,h,a,b,n,r,send})=>{
 await reject(()=>p.connect(b).admit(n,r,id('x'),'ipfs://x'));
 for(const image of ['https://x','ipfs://bad"json','ipfs://'])await reject(()=>p.admit(n,r,id('x'),image));
 await send(p.admit(n,r,id('x'),'ipfs://valid'));await reject(()=>p.reserve(n,r,1));await reject(()=>h.reserve(p.target,n,id('wrong'),1));await reject(()=>h.activate(p.target,n,1,awaitAddress(a)));
 await send(h.reserve(p.target,n,r,1));await reject(()=>h.activate(p.target,n,1,a.getAddress()));
}));
function awaitAddress(s){return s.getAddress();}
test('duplicate activation, stale generations and redemption cannot leave a transferable token',()=>setup(async({p,h,a,b,n,r,send})=>{
 await send(p.admit(n,r,id('x'),'ipfs://one'));await send(h.reserve(p.target,n,r,1));await send(p.setPaused(false));await send(h.activate(p.target,n,1,await a.getAddress()));
 const t=await p.tokenId(n,1);await reject(()=>h.activate(p.target,n,1,a.getAddress()));await reject(()=>h.reserve(p.target,n,r,2));
 await send(p.requestReturn(t,id('sui-recipient')));const locked=await p.allocation(n);await send(h.reserve(p.target,n,r,1));assert.equal((await p.allocation(n)).phase,4n);
 await reject(()=>p.transferFrom(a.getAddress(),b.getAddress(),t));await reject(()=>h.ack(p.target,n,1,id('wrong'),locked.recipient));
 await send(h.ack(p.target,n,1,locked.request,locked.recipient));await reject(()=>p.ownerOf(t));await reject(()=>p.tokenURI(t));
 await send(h.ack(p.target,n,1,locked.request,locked.recipient));await send(h.reserve(p.target,n,r,1));assert.equal((await p.allocation(n)).phase,5n);
 await send(h.reserve(p.target,n,r,2));await reject(()=>h.ack(p.target,n,1,locked.request,locked.recipient));await send(h.activate(p.target,n,2,a.getAddress()));assert.notEqual(await p.tokenId(n,2),t);
}));
test('competing activation transactions mint one token and leave the other original independent',()=>setup(async({p,h,a,b,n,m,r,send})=>{
 for(const [obj,image] of [[n,'ipfs://first'],[m,'ipfs://second']]){await send(p.admit(obj,r,id(image),image));await send(h.reserve(p.target,obj,r,1));}
 await send(p.setPaused(false));
 const results=await Promise.allSettled([send(h.activate(p.target,n,1,a.getAddress(),{gasLimit:500000})),send(h.connect(b).activate(p.target,n,1,b.getAddress(),{gasLimit:500000}))]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal((await p.allocation(n)).phase,3n);assert.equal((await p.allocation(m)).phase,2n);
 await send(h.activate(p.target,m,1,a.getAddress()));assert.equal((await metadata(p,await p.tokenId(m,1))).image,'ipfs://second');
}));
test('rejected receiver rolls back activation; pause blocks mint/transfer but not return',()=>setup(async({p,h,a,b,n,r,send})=>{
 await send(p.admit(n,r,id('x'),'ipfs://one'));await send(h.reserve(p.target,n,r,1));await send(p.setPaused(false));
 await reject(()=>h.activate(p.target,n,1,h.target));assert.equal((await p.allocation(n)).phase,2n);
 await send(h.activate(p.target,n,1,a.getAddress()));const t=await p.tokenId(n,1);await send(p.setPaused(true));
 await reject(()=>p.transferFrom(a.getAddress(),b.getAddress(),t));await send(p.requestReturn(t,id('recipient')));assert.equal((await p.allocation(n)).phase,4n);
}));
test('redemption of one original leaves another token and artwork unchanged',()=>setup(async({p,h,a,n,m,r,send})=>{
 await send(p.setPaused(false));
 for(const [obj,image] of [[n,'ipfs://first'],[m,'ipfs://second']]){await send(p.admit(obj,r,id(image),image));await send(h.reserve(p.target,obj,r,1));await send(h.activate(p.target,obj,1,a.getAddress()));}
 await send(p.requestReturn(await p.tokenId(n,1),id('recipient')));const o=await p.allocation(n);await send(h.ack(p.target,n,1,o.request,o.recipient));
 assert.equal(await p.ownerOf(await p.tokenId(m,1)),await a.getAddress());assert.equal((await metadata(p,await p.tokenId(m,1))).image,'ipfs://second');
}));
