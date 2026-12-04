import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import solc from 'solc';
import ganache from 'ganache';
import {BrowserProvider,ContractFactory} from 'ethers';
const dir=new URL('./',import.meta.url);
const vectors=JSON.parse(fs.readFileSync(new URL('../../nftree-expansion/wire-vectors.json',dir),'utf8'));
const out=JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:Object.fromEntries(['ExpansionWire.sol','WireHarness.sol'].map(p=>[p,{content:fs.readFileSync(new URL(p,dir),'utf8')}])),settings:{evmVersion:'shanghai',optimizer:{enabled:true,runs:200},outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}})));
assert.deepEqual((out.errors??[]).filter(e=>e.severity==='error'),[],JSON.stringify(out.errors));
test('Solidity encoder/decoder match shared Move wire vectors and reject malformed messages',async t=>{
 const rpc=ganache.provider({chain:{hardfork:'shanghai'},logging:{quiet:true}});
 try{
 const provider=new BrowserProvider(rpc,undefined,{cacheTimeout:-1});provider.pollingInterval=10;
 const x=out.contracts['WireHarness.sol'].WireHarness;
 const c=await new ContractFactory(x.abi,'0x'+x.evm.bytecode.object,await provider.getSigner()).deploy();await c.waitForDeployment();
 for(const v of vectors.valid)await t.test(v.name,async()=>{
   assert.equal(await c.encode(v.message),v.hex);
   const decoded=await c.decode(v.hex);
   for(const [key,value]of Object.entries(v.message))assert.equal(String(decoded[key]),String(value),key);
 });
 for(const v of vectors.invalid)await t.test(v.name,async()=>{await assert.rejects(c.decode(v.hex));});
 await t.test('encoder also rejects invalid semantic fields',async()=>{
  for(const field of Object.keys(vectors.valid[0].message)){
   if(['request','recipient'].includes(field))continue;
   const value=typeof vectors.valid[0].message[field]==='string'&&vectors.valid[0].message[field].startsWith('0x')?'0x'+'00'.repeat(32):0;
   await assert.rejects(c.encode({...vectors.valid[0].message,[field]:value}));
  }
 });
 }finally{await rpc.disconnect();}
});
