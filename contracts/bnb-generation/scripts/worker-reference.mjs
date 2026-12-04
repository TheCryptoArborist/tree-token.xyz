// Read-only identity/destination evidence. Never produces an approved policy.
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Interface} from 'ethers';
import C from '../../nftree-generation/scripts/configuration-identities.json' with {type:'json'};
import Q from '../browser/configuration-pinned.json' with {type:'json'};
import reference from '../../../docs/multichain/generation-milestone/pass-expansion/security-reference/2026-12-04.json' with {type:'json'};
const output=process.argv[2];if(!output)throw Error('Provide output filename');
const result={schema:1,startedAt:new Date().toISOString(),policyApproved:false,workerLivenessVerified:false,transactionsSubmitted:false};
const fetchJson=async(url,body)=>{const r=await fetch(url,{...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(`HTTP ${r.status}: ${url}`);const text=await r.text();const json=JSON.parse(text);if(json.error||json.errors)throw Error(JSON.stringify(json.error??json.errors));return {text,json};};
const source='https://metadata.layerzero-api.com/v1/metadata/deployments';
const {text,json}=await fetchJson(source);
result.metadata={source,sha256:createHash('sha256').update(text).digest('hex'),chains:Object.fromEntries(['sui-mainnet','bsc-mainnet'].map(k=>[k,json[k]]))};
const selected={sui:C.dvns,bnb:reference.bnb.decoded.send.required};
const rows=[];
for(const [chain,key]of [['sui','sui-mainnet'],['bnb','bsc-mainnet']]){
 const data=json[key];if(data.chainDetails.chainStatus!=='ACTIVE')throw Error(`${key} not ACTIVE`);
 const seen=new Set();for(const address of selected[chain]){
  const record=data.dvns[address.toLowerCase()];if(!record||record.deprecated||record.version!==2||!record.id||seen.has(record.id))throw Error('Missing, deprecated or duplicate operator');
  seen.add(record.id);rows.push({chain,address,...record});
 }
}
const ids=chain=>rows.filter(r=>r.chain===chain).map(r=>r.id).sort().join(',');if(ids('sui')!==ids('bnb'))throw Error('Different operator sets');
result.operators=rows;
const suiDeploy=json['sui-mainnet'].deployments.find(d=>d.eid==='30378');
const bnbDeploy=json['bsc-mainnet'].deployments.find(d=>d.eid==='30102');
result.deploymentMatches={suiEndpoint:suiDeploy.endpointV2.address===C.endpointPackage,suiSend:suiDeploy.sendUln302.address===C.ulnPackage,suiReceive:suiDeploy.receiveUln302.address===C.ulnPackage,suiExecutor:suiDeploy.executor.address===C.executor,bnbEndpoint:bnbDeploy.endpointV2.address.toLowerCase()===Q.endpoint.toLowerCase(),bnbSend:bnbDeploy.sendUln302.address.toLowerCase()===Q.sendLibrary.toLowerCase(),bnbReceive:bnbDeploy.receiveUln302.address.toLowerCase()===Q.receiveLibrary.toLowerCase(),bnbExecutor:bnbDeploy.executor.address.toLowerCase()===reference.bnb.decoded.executor.address.toLowerCase()};
async function bnb(){
 const url='https://bsc-rpc.publicnode.com';let id=0;
 const rpc=async(method,params=[])=>{if(!['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_call'].includes(method))throw Error('Read-only RPC required');return (await fetchJson(url,{jsonrpc:'2.0',id:++id,method,params})).json.result;};
 if(BigInt(await rpc('eth_chainId'))!==56n)throw Error('Wrong chain');
 const block=await rpc('eth_blockNumber'),header=await rpc('eth_getBlockByNumber',[block,false]);
 const workers=[];
 for(const address of [...selected.bnb,reference.bnb.decoded.executor.address]){
  const executor=address===reference.bnb.decoded.executor.address;
  const abi=new Interface([`function dstConfig(uint32) view returns (${executor?'uint64,uint16,uint128,uint128,uint64':'uint64,uint16,uint128'})`]);
  try{const data=abi.encodeFunctionData('dstConfig',[30378]);const raw=await rpc('eth_call',[{to:address,data},block]);const decoded=Array.from(abi.decodeFunctionResult('dstConfig',raw),String);workers.push({address,kind:executor?'executor':'dvn',destinationEid:30378,raw,decoded,status:'observed'});}catch(error){workers.push({address,status:'unavailable',error:error.message});}
 }
 if((await rpc('eth_getBlockByNumber',[block,false])).hash!==header.hash)throw Error('Block changed');
 return {url,block,hash:header.hash,workers};
}
try{result.bnb=await bnb();}catch(error){result.bnb={status:'unavailable',error:error.message};}
// These Sui identities are packages. Do not interpret asMoveObject=null as missing workers.
const query='query { chainIdentifier checkpoint{sequenceNumber timestamp} '+[...C.dvns,C.executor].map((a,i)=>`worker${i}:object(address:"${a}"){address version asMovePackage{modules{nodes{name}}}}`).join(' ')+'}';
try{const response=(await fetchJson(C.graphql,{query})).json;if(response.data?.chainIdentifier!==C.chain)throw Error('Wrong Sui chain');for(let i=0;i<4;i++)if(!response.data['worker'+i]?.asMovePackage?.modules?.nodes?.length)throw Error('Missing Sui worker package');result.sui={url:C.graphql,query,response,remoteConfigurationVerified:false};}catch(error){result.sui={status:'unavailable',error:error.message};}
result.finishedAt=new Date().toISOString();await writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({output,operators:rows.length,deploymentMatches:result.deploymentMatches,bnb:result.bnb.workers?.map(w=>({address:w.address,status:w.status,decoded:w.decoded})),sui:result.sui.status??'observed'}));

if(!Object.values(result.deploymentMatches).every(Boolean)||result.sui.status==='unavailable'||result.bnb.workers?.length!==4||result.bnb.workers.some(w=>w.status!=='observed'))process.exitCode=1;
