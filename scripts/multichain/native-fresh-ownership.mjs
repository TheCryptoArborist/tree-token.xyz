// Source-only adapter for the reviewed native direct-ownership reader.
// The host supplies an uncached mainnet SDK client and the pinned reader. No SDK
// construction, credential lookup, global cache, chain write or default activation.
export const ORIGINAL_NFTREE_TYPE='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT';
export function createFreshNativeOwnership({client,checkDirectOwnership,clock=Date.now,timeoutMs=4500}){
 if(client?.network!=='mainnet'||typeof client?.core?.listOwnedObjects!=='function'||typeof checkDirectOwnership!=='function'||typeof clock!=='function'||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>5000)throw Error('fresh-ownership-adapters-required');
 return async({wallet,network})=>{
  if(network!=='sui:mainnet'||!/^0x[a-f0-9]{64}$/.test(wallet||'')||client.network!=='mainnet')throw Error('ownership-mainnet-wallet-required');
  const checkedAt=clock();if(!Number.isSafeInteger(checkedAt)||checkedAt<0)throw Error('ownership-clock-invalid');
  const abort=new AbortController();let calls=0,timer;
  const scoped={network:'mainnet',core:{listOwnedObjects:async args=>{
   abort.signal.throwIfAborted();
   if(args?.owner!==wallet||args?.type!==ORIGINAL_NFTREE_TYPE)throw Error('ownership-query-mismatch');
   calls++;
   const result=await client.core.listOwnedObjects({...args,signal:abort.signal});
   abort.signal.throwIfAborted();return result;
  }}};
  try{
   const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{abort.abort();reject(Error('ownership-read-timeout'));},timeoutMs);});
   const owned=await Promise.race([Promise.resolve().then(()=>checkDirectOwnership({client:scoped,wallet,network:'mainnet',signal:abort.signal})),timeout]);
   const finishedAt=clock();
   if(!calls||typeof owned!=='boolean')throw Error('fresh-ownership-observation-required');
   if(!Number.isSafeInteger(finishedAt)||finishedAt<checkedAt||finishedAt-checkedAt>timeoutMs)throw Error('ownership-observation-stale');
   // Preserve earliest request time; completion never makes an older read fresh.
   return Object.freeze({owned,checkedAt});
  }finally{clearTimeout(timer);abort.abort();}
 };
}
