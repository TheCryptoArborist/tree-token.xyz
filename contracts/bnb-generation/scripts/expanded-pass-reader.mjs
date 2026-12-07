// Read-only expanded contract reader. No provider, signing or activation defaults.
import {Interface,AbiCoder,keccak256,sha256,toUtf8Bytes} from 'ethers';
const pi=new Interface([
 'function adapter() view returns(address)','function controller() view returns(address)',
 'function collection() view returns(bytes32)','function paused() view returns(bool)',
 'function allocation(bytes32) view returns(tuple(bytes32 route,bytes32 mediaHash,string image,uint64 generation,uint8 phase,bytes32 request,bytes32 recipient))',
 'function provenance(uint256) view returns(bytes32 original,uint64 generation)',
 'function tokenId(bytes32,uint64) view returns(uint256)','function ownerOf(uint256) view returns(address)']);
const ai=new Interface(['function pass() view returns(address)','function binder() view returns(address)',
 'function endpoint() view returns(address)','function suiPeer() view returns(bytes32)',
 'function registry() view returns(bytes32)','function collectionTypeHash() view returns(bytes32)',
 'function collectionPackage() view returns(bytes32)','function suiEid() view returns(uint32)',
 'function destinationEid() view returns(uint32)','function destinationChain() view returns(uint256)']);
const check=v=>{if(!v)throw Error('expanded-bnb-unavailable');};
const hex=(v,n)=>typeof v==='string'&&new RegExp(`^0x[0-9a-f]{${n}}$`).test(v)&&!/^0x0+$/.test(v);
const same=(a,b)=>String(a).toLowerCase()===String(b).toLowerCase();
export function createExpandedBnbReader({deployment,request,clock=Date.now,timeoutMs=4500}){
 check(typeof request==='function'&&typeof clock==='function'&&Number.isInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=5000);
 const d=Object.freeze({...deployment});
 for(const key of ['pass','adapter','endpoint','controller'])check(hex(d[key],40));
 for(const key of ['passCodeHash','adapterCodeHash','endpointCodeHash','registry','suiPeer','collectionPackage','collectionHash'])check(hex(d[key],64));
 return async function read(args){
  const begin=clock(),controller=new AbortController();let timer;
  const stop=()=>controller.abort();args.signal?.addEventListener('abort',stop,{once:true});
  if(args.signal?.aborted)stop();
  const rpc=async(method,params=[])=>{check(!controller.signal.aborted);const r=await request({method,params,signal:controller.signal});check(!controller.signal.aborted);return r;};
  try{return await Promise.race([(async()=>{
   check(Number.isSafeInteger(begin)&&args.pass===d.pass&&args.adapter===d.adapter&&hex(args.original,64));
   check(typeof args.generation==='string'&&/^[1-9][0-9]*$/.test(args.generation)&&BigInt(args.generation)<=0xffffffffffffffffn);
   check(typeof args.tokenId==='string'&&/^(0|[1-9][0-9]*)$/.test(args.tokenId)&&BigInt(args.tokenId)<2n**256n);
   check(BigInt(await rpc('eth_chainId'))===56n);
   const block=await rpc('eth_blockNumber'),header=await rpc('eth_getBlockByNumber',[block,false]);
   check(header&&BigInt(header.number)===BigInt(block)&&hex(header.hash,64));
   const blockTime=Number(BigInt(header.timestamp))*1000;
   check(Number.isSafeInteger(blockTime)&&blockTime<=begin&&begin-blockTime<=5000);
   for(const [address,hash]of [[d.pass,d.passCodeHash],[d.adapter,d.adapterCodeHash],[d.endpoint,d.endpointCodeHash]]){
    const code=await rpc('eth_getCode',[address,block]);check(code!=='0x'&&keccak256(code)===hash);
   }
   const call=async(to,abi,name,values=[])=>abi.decodeFunctionResult(name,await rpc('eth_call',[{to,data:abi.encodeFunctionData(name,values)},block]));
   const expected=[[d.pass,pi,'adapter',d.adapter],[d.pass,pi,'controller',d.controller],[d.pass,pi,'collection',d.collectionPackage],
    [d.adapter,ai,'pass',d.pass],[d.adapter,ai,'binder',d.controller],[d.adapter,ai,'endpoint',d.endpoint],
    [d.adapter,ai,'suiPeer',d.suiPeer],[d.adapter,ai,'registry',d.registry],[d.adapter,ai,'collectionTypeHash',d.collectionHash],
    [d.adapter,ai,'collectionPackage',d.collectionPackage],[d.adapter,ai,'suiEid',30378],[d.adapter,ai,'destinationEid',30102],[d.adapter,ai,'destinationChain',56]];
   await Promise.all(expected.map(async([to,abi,name,value])=>check(same((await call(to,abi,name))[0],value))));
   const [allocation,provenance,computed,paused]=await Promise.all([
    call(d.pass,pi,'allocation',[args.original]),call(d.pass,pi,'provenance',[args.tokenId]),
    call(d.pass,pi,'tokenId',[args.original,args.generation]),call(d.pass,pi,'paused')]);
   const o=allocation[0];
   const token=BigInt(keccak256(AbiCoder.defaultAbiCoder().encode(['uint256','address','bytes32','uint64'],[56,d.pass,args.original,args.generation]))).toString();
   check(token===args.tokenId&&computed[0].toString()===token&&provenance[0]===args.original&&provenance[1].toString()===args.generation&&o.generation.toString()===args.generation);
   // Burned/nonexistent tokens fail here. Locked tokens return their real phase;
   // the review boundary rejects them, never maps them to legacy state numbers.
   const owner=(await call(d.pass,pi,'ownerOf',[token]))[0].toLowerCase();
   const after=await rpc('eth_getBlockByNumber',[block,false]);check(after?.hash===header.hash);
   const end=clock();check(end>=begin&&end-begin<=timeoutMs&&end-blockTime<=5000&&!controller.signal.aborted);
   return Object.freeze({pass:d.pass,adapter:d.adapter,registry:d.registry,collectionHash:d.collectionHash,
    original:provenance[0],route:o.route,mediaHash:o.mediaHash,imageHash:sha256(toUtf8Bytes(o.image)),
    generation:o.generation.toString(),tokenId:token,observedAt:begin,blockTime,chainId:56,
    blockNumber:BigInt(block).toString(),blockHash:header.hash,phase:Number(o.phase),paused:paused[0],owner,request:o.request,recipient:o.recipient});
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('expanded-bnb-timeout'));},timeoutMs);})]);}
  finally{clearTimeout(timer);controller.abort();args.signal?.removeEventListener('abort',stop);}
 };
}
