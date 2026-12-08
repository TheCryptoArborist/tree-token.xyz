// Read-only GraphQL adapter. No endpoint/deployment defaults, transactions or grants.
import {createHash} from 'node:crypto';
const CHAIN='4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const NFT='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT';
const check=v=>{if(!v)throw Error('expanded-sui-unavailable');};
const address=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v)&&!/^0x0+$/.test(v);
const u64=v=>typeof v==='string'&&/^(0|[1-9][0-9]*)$/.test(v)&&BigInt(v)<=0xffffffffffffffffn;
const bytes=v=>{check(typeof v==='string');const b=Buffer.from(v,'base64');check(b.toString('base64')===v);return b;};
const hash=v=>'0x'+createHash('sha256').update(v).digest('hex');
const type=t=>t?.replace(/^0x/,'');
export function createExpandedSuiReader({deployment,query,clock=Date.now,timeoutMs=4500}){
 const d=Object.freeze({...deployment});
 for(const key of ['package','registry','originalsTable'])check(address(d[key]));
 check(typeof query==='function'&&typeof clock==='function'&&Number.isInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=5000);
 return async args=>{
  check(args.registry===d.registry&&address(args.original));
  const begin=clock(),abort=new AbortController();let timer;
  const cancel=()=>abort.abort();args.signal?.addEventListener('abort',cancel,{once:true});if(args.signal?.aborted)cancel();
  const key=Buffer.from(args.original.slice(2),'hex').toString('base64');
  const request=`query { chainIdentifier checkpoint { sequenceNumber timestamp }
   registry:object(address:"${d.registry}"){address owner{__typename} asMoveObject{contents{type{repr} json}}}
   allocation:address(address:"${d.originalsTable}"){dynamicField(name:{type:"0x2::object::ID",bcs:"${key}"}){value{... on MoveValue{type{repr} json}}}}
   held:address(address:"${d.registry}"){dynamicObjectField(name:{type:"0x2::object::ID",bcs:"${key}"}){value{... on MoveObject{address contents{type{repr} json}}}}}
  }`;
  try{return await Promise.race([(async()=>{
   check(Number.isSafeInteger(begin)&&!abort.signal.aborted);
   const response=await query({query:request,signal:abort.signal});
   check(!abort.signal.aborted&&!response.errors&&response.data);const s=response.data;
   check(s.chainIdentifier===CHAIN);
   const now=clock(),at=Date.parse(s.checkpoint?.timestamp),seq=String(s.checkpoint?.sequenceNumber);
   check(Number.isSafeInteger(now)&&now>=begin&&now-begin<=timeoutMs&&Number.isFinite(at)&&at<=now&&now-at<=5000&&u64(seq)&&BigInt(seq)>0n);
   const r=s.registry,rv=r?.asMoveObject?.contents;
   check(r?.address===d.registry&&r.owner?.__typename==='Shared'&&type(rv?.type?.repr)===type(d.package+'::custody::Registry'));
   check(rv.json?.id===d.registry&&rv.json.originals?.id===d.originalsTable&&typeof rv.json.paused==='boolean');
   const collection=bytes(rv.json.collection);check(collection.toString('utf8')===NFT.slice(2));
   const av=s.allocation?.dynamicField?.value;
   check(type(av?.type?.repr)===type(d.package+'::custody::Allocation'));
   const a=av.json;check(a&&u64(a.generation)&&a.generation!=='0'&&Number.isInteger(a.phase)&&a.phase>=0&&a.phase<=3);
   for(const k of ['announced','ack_sent'])check(typeof a[k]==='boolean');
   for(const k of ['route','peer','image_hash','request','recipient'])check(typeof a[k]==='string'&&/^0x[0-9a-f]{64}$/.test(a[k]));
   check(Number.isInteger(a.destination)&&a.destination>0&&a.destination<=0xffffffff);
   const media=bytes(a.media_hash);check(media.length===32);
   const nft=s.held?.dynamicObjectField?.value;
   // Missing custody is a denial even when allocation state incorrectly says Held.
   check(nft?.address===args.original&&type(nft.contents?.type?.repr)===type(NFT)&&nft.contents.json?.id===args.original);
   return Object.freeze({pass:args.pass,adapter:args.adapter,registry:d.registry,collectionHash:hash(collection),original:nft.address,
    route:a.route,mediaHash:'0x'+media.toString('hex'),imageHash:a.image_hash,generation:a.generation,tokenId:args.tokenId,
    observedAt:begin,checkpointTime:at,chain:'sui:mainnet',checkpoint:seq,phase:a.phase,paused:rv.json.paused,
    nftHeld:true,announced:a.announced,ackSent:a.ack_sent,request:a.request,recipient:a.recipient,destinationEid:a.destination,peer:a.peer});
  })(),new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('expanded-sui-timeout'));},timeoutMs);})]);}
  finally{clearTimeout(timer);abort.abort();args.signal?.removeEventListener('abort',cancel);}
 };
}
