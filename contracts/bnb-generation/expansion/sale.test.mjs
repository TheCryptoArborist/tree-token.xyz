import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import solc from 'solc';import ganache from 'ganache';import {BrowserProvider,ContractFactory,id,ZeroHash,ZeroAddress,sha256,toUtf8Bytes,zeroPadValue} from 'ethers';
const dir=new URL('./',import.meta.url),root=new URL('../',import.meta.url);
const files=['IndividualPass.sol','IndividualAdapter.sol','ExpansionWire.sol','WireHarness.sol','AdapterHarness.sol','PurchasableIndividualAdapter.sol','SaleHarness.sol'];
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:Object.fromEntries(files.map(p=>[p,{content:fs.readFileSync(new URL(p,dir),'utf8')}])),settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}}),{import:p=>({contents:fs.readFileSync(new URL('node_modules/'+p,root),'utf8')})}));
assert.deepEqual((out.errors??[]).filter(e=>e.severity==='error'),[],JSON.stringify(out.errors));
const reject=async fn=>assert.rejects(async()=>{const tx=await fn();if(tx.wait)await tx.wait();});
async function setup(fn){const rpc=ganache.provider({chain:{chainId:56,hardfork:'shanghai'},logging:{quiet:true}});try{
 const provider=new BrowserProvider(rpc,undefined,{cacheTimeout:-1});provider.pollingInterval=10;const a=await provider.getSigner(),b=await provider.getSigner(1);
 const deploy=async(file,name,args=[])=>{const x=out.contracts[file][name];const c=await new ContractFactory(x.abi,'0x'+x.evm.bytecode.object,a).deploy(...args);await c.waitForDeployment();return c;};
 const ep=await deploy('AdapterHarness.sol','EndpointFixture');const peer=id('sui-oapp'),registry=id('registry'),type=id('type'),pkg=id('package');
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
 await fn({a,b,ep,p,adapter,w,send,m,origin,deliver,n,deploy,token,treasury,price,deadline,open});
 }finally{await rpc.disconnect();}}
test('sale requires both pause gates, authenticated backing, generation and deadline',()=>setup(async({a,b,p,adapter,token,treasury,price,deadline,open,deliver,n,send})=>{
 await reject(()=>adapter.connect(b).setPurchasesPaused(false));
 await reject(()=>adapter.purchase(n,1,deadline));await open();
 await reject(()=>adapter.purchase(n,1,deadline));await deliver();
 await reject(()=>adapter.purchase(n,2,deadline));await reject(()=>adapter.purchase(n,1,1));
 await reject(()=>adapter.purchase(n,1,deadline,{value:1}));
 await send(p.setPaused(true));await reject(()=>adapter.purchase(n,1,deadline));await send(p.setPaused(false));
 await send(adapter.purchase(n,1,deadline));
 assert.equal(await token.balanceOf(treasury),price);assert.equal(await token.balanceOf(a.getAddress()),price*2n);
 assert.equal(await p.ownerOf(await p.tokenId(n,1)),await a.getAddress());
}));
test('competing buyers and retries charge only the single winner',()=>setup(async({a,b,p,adapter,token,treasury,price,deadline,open,deliver,n,send})=>{
 await deliver();await open();
 const results=await Promise.allSettled([send(adapter.purchase(n,1,deadline,{gasLimit:700000})),send(adapter.connect(b).purchase(n,1,deadline,{gasLimit:700000}))]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(await token.balanceOf(treasury),price);
 assert.equal((await token.balanceOf(a.getAddress()))+(await token.balanceOf(b.getAddress())),price*5n);
 await reject(()=>adapter.purchase(n,1,deadline));await reject(()=>adapter.connect(b).purchase(n,1,deadline));
 assert.equal((await p.allocation(n)).phase,3n);
}));
test('false, reverting, taxed and insufficient-allowance payments leave no mint or charge',()=>setup(async({a,p,adapter,token,treasury,price,deadline,open,deliver,n,send})=>{
 await deliver();await open();
 for(const mode of [1,2,3]){
  await send(token.setMode(mode));await reject(()=>adapter.purchase(n,1,deadline,{gasLimit:700000}));
  assert.equal(await token.balanceOf(treasury),0n);assert.equal(await token.balanceOf(a.getAddress()),price*3n);assert.equal((await p.allocation(n)).phase,2n);
  await reject(()=>p.ownerOf(p.tokenId(n,1)));
 }
 await send(token.setMode(0));await send(token.approve(adapter.target,0));await reject(()=>adapter.purchase(n,1,deadline));
 assert.equal(await token.balanceOf(treasury),0n);
}));
test('no-return token works; token and NFT callbacks cannot reenter purchase',()=>setup(async({p,adapter,token,treasury,price,deadline,open,deliver,n,send,deploy})=>{
 await deliver();await open();const receiver=await deploy('SaleHarness.sol','SaleReceiverFixture');
 await send(token.mint(receiver.target,price));await send(token.setMode(4));
 await send(token.setCallback(adapter.target,adapter.interface.encodeFunctionData('purchase',[n,1,deadline])));
 await send(receiver.buy(adapter.target,n,1,0));
 assert.equal(await token.callbackSucceeded(),false);assert.equal(await receiver.reentered(),false);
 assert.equal(await token.balanceOf(treasury),price);assert.equal(await p.ownerOf(await p.tokenId(n,1)),receiver.target);
}));
test('rejecting or redeeming NFT receiver rolls back both payment and activation',()=>setup(async({p,adapter,token,treasury,price,open,deliver,n,send,deploy})=>{
 await deliver();await open();const receiver=await deploy('SaleHarness.sol','SaleReceiverFixture');await send(token.mint(receiver.target,price));
 for(const mode of [1,2]){
  await reject(()=>receiver.buy(adapter.target,n,1,mode,{gasLimit:1000000}));
  assert.equal(await token.balanceOf(receiver.target),price);assert.equal(await token.balanceOf(treasury),0n);assert.equal((await p.allocation(n)).phase,2n);
 }
}));
test('redemption burn and old reserve replay cannot permit another purchase',()=>setup(async({p,adapter,token,treasury,price,deadline,open,deliver,n,m,send})=>{
 await deliver();await open();await send(adapter.purchase(n,1,deadline));const id=await p.tokenId(n,1);
 await send(p.requestReturn(id,sha256(toUtf8Bytes('sui recipient'))));const o=await p.allocation(n);
 await reject(()=>adapter.purchase(n,1,deadline));await deliver({...m,kind:3,request:o.request,recipient:o.recipient},sha256(toUtf8Bytes('ack')));
 await deliver();await reject(()=>adapter.purchase(n,1,deadline));await reject(()=>p.ownerOf(id));assert.equal(await token.balanceOf(treasury),price);
}));
test('sale terms reject invalid token, treasury and zero price',()=>setup(async({ep,m,deploy,token,treasury,b})=>{
 const args=[ep.target,30378,30102,56,id('peer'),m.registry,m.collection,id('package')];
 for(const terms of [[await b.getAddress(),treasury,1],[token.target,ZeroAddress,1],[token.target,token.target,1],[token.target,treasury,0]])
  await reject(()=>deploy('PurchasableIndividualAdapter.sol','PurchasableIndividualAdapter',[...args,terms]));
}));
test('insufficient balance cannot consume another original; independent backing can be purchased',()=>setup(async({a,b,p,adapter,token,treasury,price,deadline,open,deliver,n,m,send})=>{
 await deliver();await open();
 await send(token.connect(b).transfer(await a.getAddress(),price*3n));
 await reject(()=>adapter.connect(b).purchase(n,1,deadline));assert.equal((await p.allocation(n)).phase,2n);
 const other=id('another'),route=id('another-route'),media=id('another-media'),image='ipfs://another';
 await send(p.admit(other,route,media,image));await deliver({...m,original:other,route,media_hash:media,image_hash:sha256(toUtf8Bytes(image))},id('another-reserve'));
 await send(adapter.purchase(other,1,deadline));assert.equal((await p.allocation(n)).phase,2n);
 await send(adapter.purchase(n,1,deadline));assert.equal(await token.balanceOf(treasury),price*2n);
 assert.notEqual(await p.tokenId(other,1),await p.tokenId(n,1));
}));
test('production sale composes return/completion retries and second-generation purchase without resurrection',()=>setup(async({a,b,p,adapter,ep,w,token,treasury,price,deadline,open,deliver,n,m,send})=>{
 await deliver();await open();await send(adapter.purchase(n,1,deadline));
 const first=await p.tokenId(n,1),buyer=await a.getAddress(),successor=await b.getAddress();
 await send(p.transferFrom(buyer,successor,first));
 await reject(()=>p.requestReturn(first,id('former-owner')));
 await send(p.connect(b).requestReturn(first,id('return-to-sui')));
 const locked=await p.allocation(n),payload=await adapter.outboundPayload(n,2);
 const decoded=await w.decode(payload);
 assert.equal(decoded.request,locked.request);assert.equal(decoded.recipient,locked.recipient);
 assert.equal(decoded.original,n);assert.equal(decoded.generation,1n);
 // No charge/refund on transport failure: original purchase is permanent revenue.
 for(const mode of [3,4]){
  await send(ep.setMode(mode));await reject(()=>adapter.send(n,2,{value:100,gasLimit:700000}));
  assert.equal(await ep.sends(),0n);assert.equal((await p.allocation(n)).phase,4n);
  assert.equal(await token.balanceOf(treasury),price);assert.equal(await p.ownerOf(first),successor);
 }
 await send(ep.setMode(0));
 await send(adapter.send(n,2,{value:100}));await send(adapter.connect(b).send(n,2,{value:100}));
 assert.equal(await ep.lastMessage(),payload);assert.equal(await ep.lastRefund(),successor);
 assert.equal(await ep.sends(),2n);
 // Successful sending is not an acknowledgment; delayed delivery keeps access locked.
 await deliver();await reject(()=>adapter.purchase(n,1,deadline));
 await reject(()=>p.connect(b).transferFrom(successor,buyer,first));
 await reject(()=>adapter.send(n,4,{value:100}));assert.equal((await p.allocation(n)).phase,4n);
 const ack={...m,kind:3,request:locked.request,recipient:locked.recipient};
 await deliver(ack,id('lifecycle-ack'));await deliver(ack,id('lifecycle-ack'));
 await reject(()=>p.ownerOf(first));await reject(()=>adapter.send(n,2,{value:100}));
 const completion=await adapter.outboundPayload(n,4);
 await send(ep.setMode(3));await reject(()=>adapter.send(n,4,{value:100,gasLimit:700000}));
 assert.equal(await ep.sends(),2n);assert.equal((await p.allocation(n)).phase,5n);
 await send(ep.setMode(0));await send(adapter.send(n,4,{value:100}));await send(adapter.connect(b).send(n,4,{value:100}));
 assert.equal(await ep.lastMessage(),completion);assert.equal(await ep.sends(),4n);
 assert.equal(await token.balanceOf(treasury),price);
 // The synthetic endpoint now delivers a separately authorized generation-2 reserve.
 await deliver({...m,generation:2},id('lifecycle-reserve-2'));
 await reject(()=>adapter.purchase(n,1,deadline));
 await reject(()=>deliver(ack,id('lifecycle-ack')));await reject(()=>deliver());
 await send(adapter.connect(b).purchase(n,2,deadline));
 const second=await p.tokenId(n,2);assert.notEqual(first,second);
 assert.equal(await p.ownerOf(second),successor);await reject(()=>p.ownerOf(first));
 assert.equal(await token.balanceOf(treasury),price*2n);
 const metadata=JSON.parse(Buffer.from((await p.tokenURI(second)).split(',')[1],'base64').toString());
 assert.equal(metadata.original_object,n);assert.equal(metadata.generation,2);assert.equal(metadata.image,'ipfs://fixture');
 await reject(()=>deliver(ack,id('late-ack-new-guid')));
 assert.equal((await p.allocation(n)).phase,3n);assert.equal(await p.ownerOf(second),successor);
}));
test('sale pause does not strand paid redemption; wrong acknowledgment cannot burn or unlock',()=>setup(async({a,p,adapter,ep,token,treasury,price,deadline,open,deliver,n,m,send})=>{
 await deliver();await open();await send(adapter.purchase(n,1,deadline));
 const tokenId=await p.tokenId(n,1);await send(adapter.setPurchasesPaused(true));
 await send(p.setPaused(true)); // Even the pass transfer pause must permit return.
 await send(p.requestReturn(tokenId,id('paused-return')));
 const locked=await p.allocation(n);await send(adapter.send(n,2,{value:100}));
 for(const field of ['request','recipient']){
  await reject(()=>deliver({...m,kind:3,request:locked.request,recipient:locked.recipient,[field]:id('substitute')},id(field)));
  assert.equal((await p.allocation(n)).phase,4n);assert.equal(await p.ownerOf(tokenId),await a.getAddress());
 }
 await deliver({...m,kind:3,request:locked.request,recipient:locked.recipient},id('paused-ack'));
 await send(adapter.send(n,4,{value:100}));await reject(()=>p.ownerOf(tokenId));
 assert.equal(await token.balanceOf(treasury),price);assert.equal(await ep.sends(),2n);
 assert.equal(await adapter.purchasesPaused(),true);assert.equal(await p.paused(),true);
}));
