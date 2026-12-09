// Server-only, isolated review storage. Never authorizes gameplay or paid continues.
import {createHash,randomUUID} from 'node:crypto';
import {BNB_ORIGIN,BNB_IDENTITY_SCOPE} from './bnb-game-access-core.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const denied=()=>({reviewOnly:true,gameplayAuthorized:false,accepted:false});
const hex=(v,n)=>typeof v==='string'&&new RegExp(`^0x[0-9a-f]{${n}}$`).test(v)&&!/^0x0+$/.test(v);
export function expandedSessionBinding(binding){
 const pin={chainId:56,rules:'expanded-review-session:v1'};
 for(const k of ['pass','adapter','registry','collectionHash','original','route','mediaHash','imageHash']){
  if(!hex(binding?.[k],['pass','adapter'].includes(k)?40:64))throw Error('invalid-binding');
  pin[k]=binding[k];
 }
 for(const [k,max] of [['generation',2n**64n],['tokenId',2n**256n]]){
  const v=binding[k];if(typeof v!=='string'||!/^(0|[1-9][0-9]*)$/.test(v)||BigInt(v)>=max||(k==='generation'&&v==='0'))throw Error('invalid-binding');pin[k]=v;
 }
 return Object.freeze(pin);
}
export function createExpandedSessionCoordinator({pool,review,binding,lockCredential=lockPrototypeCredential,commitEffect}){
 const pin=expandedSessionBinding(binding),digest=hash(JSON.stringify(pin));
 if(typeof review?.review!=='function'||typeof pool?.connect!=='function'||typeof lockCredential!=='function')throw Error('invalid-dependencies');
 return Object.freeze({async operate({sessionToken,origin,action='admit',id,revision}){
  if(origin!==BNB_ORIGIN||typeof sessionToken!=='string'||!/^bnbtest_[a-f0-9]{64}$/.test(sessionToken??'')||!['admit','renew','continue','complete'].includes(action))return denied();
  if(action!=='admit'&&(!/^[0-9a-f-]{36}$/.test(id??'')||!Number.isSafeInteger(revision)||revision<1))return denied();
  const sessionHash=hash(sessionToken);let db;
  try{
   // Snapshot revision BEFORE chain reads. A concurrent committed close/renew wins.
   const before=await pool.query('select id,revision from expanded_review.sessions where session_hash=$1 and binding_digest=$2',[sessionHash,digest]);
   let proof;try{proof=await review.review({sessionToken,origin});}catch{proof=null;}
   db=await pool.connect();await db.query('begin');
   await db.query("set local lock_timeout='2s'; set local statement_timeout='3s'");
   // Every writer locks credential then session. Revocation updates the same credential row.
   const auth=await lockCredential(db,sessionHash);
   let row=(await db.query('select * from expanded_review.sessions where session_hash=$1 and binding_digest=$2 for update',[sessionHash,digest])).rows[0];
   const now=Number((await db.query('select extract(epoch from clock_timestamp())*1000 as now')).rows[0].now);
   const authValid=auth&&!auth.revoked&&+auth.expires_at>now&&+auth.expires_at<=now+3600000&&hex(auth.wallet,40);
   const owned=auth&&(!row||row.wallet===auth.wallet);
   const target=action==='admit'||(row?.id===id);
   const at=Date.parse(proof?.checkedAt);
   let proofValid=false;
   try{proofValid=proof?.backingEligible===true&&proof.reviewOnly===true&&proof.gameplayAuthorized===false&&proof.scope==='expanded-pass-review:v1'&&proof.wallet===auth?.wallet&&hash(JSON.stringify(expandedSessionBinding(proof.binding)))===digest&&Number.isFinite(at)&&at<=now&&now-at<=5000;}catch{}
   const liveLease=row?.lease_until;
   const live=row?.state==='open'&&+row.lease_until>now&&+row.deadline>now;
   // Same credential and exact allocation only. Invalid caller IDs cannot close anything.
   if(owned&&target&&row?.state==='open'&&(!authValid||!proofValid||!live)){
    await db.query("update expanded_review.sessions set state='closed',revision=revision+1,lease_until=least(lease_until,clock_timestamp()) where id=$1",[row.id]);
   }
   let result=denied();
   if(owned&&target&&authValid&&proofValid&&(!row||live)){
    if(!row&&action==='admit'){
     const deadline=Math.min(now+300000,+auth.expires_at),lease=Math.min(now+15000,deadline);
     row=(await db.query("insert into expanded_review.sessions(id,session_hash,wallet,binding_digest,binding,state,created_at,deadline,lease_until) values($1,$2,$3,$4,$5,'open',$6,$7,$8) returning *",[randomUUID(),sessionHash,auth.wallet,digest,pin,new Date(now),new Date(deadline),new Date(lease)])).rows[0];
     result=output(row);
    }else if(row&&action==='admit'){
     // Lost admission response returns the existing record, never extends its lease.
     result=output(row);
    }else if(row&&before.rows[0]?.revision===row.revision&&row.revision===revision){
     const state=action==='complete'?'completed':'open';
     const lease=Math.min(now+(state==='open'?15000:0),+row.deadline,+auth.expires_at);
     row=(await db.query('update expanded_review.sessions set state=$2,revision=revision+1,lease_until=$3 where id=$1 returning *',[row.id,state,new Date(lease)])).rows[0];
     if(commitEffect){
      // Trusted database-only writer. Never execute external side effects here.
      await commitEffect(db,Object.freeze({id:row.id,wallet:row.wallet,binding:pin,bindingDigest:digest,revision:row.revision,createdAt:row.created_at.toISOString(),action}));
      const end=Number((await db.query('select extract(epoch from clock_timestamp())*1000 as now')).rows[0].now);
      // Slow writes must not commit after the pre-write authorization has expired.
      if(end>=+auth.expires_at||end>=+row.deadline||end>=+new Date(liveLease)||end-at>5000||end<now)throw Error('authorization-expired');
     }
     result=output(row);
    }
   }
   await db.query('commit');return result;
  }catch{if(db)await db.query('rollback').catch(()=>{});return denied();}
  finally{db?.release();}
 }});
}
function output(row){return {reviewOnly:true,gameplayAuthorized:false,accepted:true,id:row.id,revision:row.revision,state:row.state,leaseUntil:row.lease_until.toISOString()};}

// These credentials are populated only by a future trusted authentication host.
// A browser cannot import credentials or mark itself authenticated.
export function createExpandedSessionReader(pool){
 return async sessionHash=>{
  if(!/^[0-9a-f]{64}$/.test(sessionHash))return null;
  const s=(await pool.query('select * from expanded_review.credentials where session_hash=$1',[sessionHash])).rows[0];
  return s?{authenticated:true,revoked:s.revoked,wallet:s.wallet,expiresAt:s.expires_at.toISOString(),chainId:56,origin:BNB_ORIGIN,scope:BNB_IDENTITY_SCOPE}:null;
 };
}

async function lockPrototypeCredential(db,hash){return (await db.query('select * from expanded_review.credentials where session_hash=$1 for update',[hash])).rows[0];}
