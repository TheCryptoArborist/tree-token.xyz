// Read-only snapshot of the completed pilot, NOT expansion policy or activation evidence.
// No signer, transaction construction, simulation, or submission.
import {writeFile} from 'node:fs/promises';
import {Interface, AbiCoder, keccak256} from 'ethers';
import {C, STATE_QUERY} from '../../nftree-generation/scripts/configuration-encoding.mjs';
import Q from '../../bnb-generation/browser/configuration-pinned.json' with {type:'json'};
const output=process.argv[2];
if(!output) throw Error('Provide an evidence output filename');
const evidence={schema:1,startedAt:new Date().toISOString(),purpose:'Completed pilot reference only; expansion policy unapproved',expansionApproved:false,transactionsSubmitted:false};
async function post(url,body){
 const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`HTTP ${response.status} from ${url}`);
 const result=await response.json();if(result.errors||result.error)throw Error(JSON.stringify(result.errors??result.error));return result;
}
async function sui(){
 const response=await post(C.graphql,{query:STATE_QUERY});
 if(response.data?.chainIdentifier!==C.chain)throw Error('Unexpected Sui chain');
 for(const key of ['appLibraries','appSend','appReceive','appExecutor'])if(!response.data[key]?.dynamicField?.value?.json)throw Error(`Missing ${key}`);
 return {url:C.graphql,query:STATE_QUERY,response};
}
async function bnb(){
 const url='https://bsc-rpc.publicnode.com';let id=0;
 const rpc=async(method,params=[])=>{
  if(!['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_call'].includes(method))throw Error('Read-only method required');
  return (await post(url,{jsonrpc:'2.0',id:++id,method,params})).result;
 };
 if(BigInt(await rpc('eth_chainId'))!==56n)throw Error('Unexpected BNB chain');
 const block=await rpc('eth_blockNumber'),header=await rpc('eth_getBlockByNumber',[block,false]);
 const ei=new Interface(['function getSendLibrary(address,uint32)view returns(address)','function getReceiveLibrary(address,uint32)view returns(address,bool)','function getConfig(address,address,uint32,uint32)view returns(bytes)']);
 const call=async(name,args)=>Array.from(ei.decodeFunctionResult(name,await rpc('eth_call',[{to:Q.endpoint,data:ei.encodeFunctionData(name,args)},block])));
 const libraries={send:await call('getSendLibrary',[Q.adapter,30378]),receive:await call('getReceiveLibrary',[Q.adapter,30378])};
 const raw={executor:(await call('getConfig',[Q.adapter,libraries.send[0],30378,1]))[0],send:(await call('getConfig',[Q.adapter,libraries.send[0],30378,2]))[0],receive:(await call('getConfig',[Q.adapter,libraries.receive[0],30378,2]))[0]};
 const abi=AbiCoder.defaultAbiCoder();
 const decode=value=>{const x=abi.decode(['tuple(uint64 confirmations,uint8 requiredDVNCount,uint8 optionalDVNCount,uint8 optionalDVNThreshold,address[] requiredDVNs,address[] optionalDVNs)'],value)[0];return {confirmations:String(x[0]),requiredCount:Number(x[1]),optionalCount:Number(x[2]),threshold:Number(x[3]),required:Array.from(x[4]),optional:Array.from(x[5])};};
 const exec=abi.decode(['uint32','address'],raw.executor);
 const code=[];for(const [address,pinnedHash]of Object.entries(Q.codeHashes)){const bytes=await rpc('eth_getCode',[address,block]);const hash=keccak256(bytes);code.push({address,hash,pinnedHash,matches:hash===pinnedHash,nonempty:bytes!=='0x'});}
 const after=await rpc('eth_getBlockByNumber',[block,false]);if(after.hash!==header.hash)throw Error('Block changed during snapshot');
 return {url,chainId:56,block,blockHash:header.hash,blockTimestamp:header.timestamp,adapter:Q.adapter,endpoint:Q.endpoint,libraries,raw,decoded:{executor:{maxMessageSize:String(exec[0]),address:exec[1]},send:decode(raw.send),receive:decode(raw.receive)},code};
}
await Promise.all(['sui','bnb'].map(async chain=>{try{evidence[chain]={status:'observed',...await ({sui,bnb}[chain])()};}catch(error){evidence[chain]={status:'unavailable',error:error.message};}}));
evidence.finishedAt=new Date().toISOString();
await writeFile(output,JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({sui:evidence.sui.status,bnb:evidence.bnb.status,output}));
if(evidence.sui.status!=='observed'||evidence.bnb.status!=='observed')process.exitCode=1;
