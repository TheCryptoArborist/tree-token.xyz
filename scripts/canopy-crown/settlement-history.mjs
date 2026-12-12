// Settlement-only historical lookup. Entry verification still requires transaction memo inputs.
import {CrownError} from './domain.mjs';
export const HISTORY_ENDPOINT='https://graphql.mainnet.sui.io/graphql';
export const MAINNET_CHAIN='4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
export const HISTORY_QUERY=`query SettlementHistory($digest: String!) {
 chainIdentifier
 transaction(digest: $digest) {
  digest sender { address }
  effects { status timestamp checkpoint { sequenceNumber }
   balanceChanges(first: 50) {
    pageInfo { hasNextPage }
    nodes { amount coinType { repr } owner { __typename ... on Address { address } } }
   }
  }
 }
}`;
const unavailable=()=>new CrownError('payment-history-unavailable',503);
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/.test(x);
export function parseSettlementHistory(body,digest){
 if(body?.errors?.length||body?.data?.chainIdentifier!==MAINNET_CHAIN)throw unavailable();
 const t=body.data.transaction,e=t?.effects,b=e?.balanceChanges;
 if(!t||t.digest!==digest||!address(t.sender?.address)||!e)throw unavailable();
 if(e.status==='FAILURE')throw new CrownError('payment-not-verified',400);
 if(e.status!=='SUCCESS'||!/^\d+$/.test(String(e.checkpoint?.sequenceNumber))||BigInt(e.checkpoint.sequenceNumber)<=0n||!Number.isSafeInteger(Number(e.checkpoint.sequenceNumber)))throw unavailable();
 if(typeof e.timestamp!=='string'||!/^\d{4}-\d{2}-\d{2}T.*Z$/.test(e.timestamp)||!Number.isSafeInteger(Date.parse(e.timestamp))||Date.parse(e.timestamp)<=0)throw unavailable();
 if(b?.pageInfo?.hasNextPage!==false||!Array.isArray(b.nodes)||b.nodes.length>50)throw unavailable();
 const balanceChanges=b.nodes.map(c=>{if(c?.owner?.__typename!=='Address'||!address(c.owner.address)||typeof c.coinType?.repr!=='string'||typeof c.amount!=='string'||! /^-?\d+$/.test(c.amount))throw unavailable();return {address:c.owner.address,coinType:c.coinType.repr,amount:c.amount};});
 return {$kind:'Transaction',Transaction:{digest,status:{success:true},transaction:{sender:t.sender.address},balanceChanges,timestampMs:Date.parse(e.timestamp),checkpoint:String(e.checkpoint.sequenceNumber)}};
}
export async function readSettlementHistory(digest,{fetchImpl=fetch,signal=AbortSignal.timeout(12000)}={}){
 if(typeof digest!=='string'||!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(digest))throw new CrownError('invalid-digest',400);
 try{
 const r=await fetchImpl(HISTORY_ENDPOINT,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({query:HISTORY_QUERY,variables:{digest}})});
 if(!r.ok)throw unavailable();
 const reader=r.body?.getReader();if(!reader)throw unavailable();let size=0,parts=[];
 for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();throw unavailable();}parts.push(value);}
 const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
 return parseSettlementHistory(JSON.parse(new TextDecoder().decode(bytes)),digest);
 }catch(e){if(e instanceof CrownError)throw e;throw unavailable();}
}
export async function readSettlementTransaction(client,digest,{readPrimary,fetchImpl=fetch}={}){
 if(typeof readPrimary!=='function')throw unavailable();
 try{return await readPrimary(client,digest);}catch(e){
 // Only explicit unavailable history triggers the fallback, never failed verification.
 if(e?.reason!=='notFound')throw e;
 return readSettlementHistory(digest,{fetchImpl});
 }
}
