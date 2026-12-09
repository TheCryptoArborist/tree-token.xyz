// Source-only verified game-result ledger. Does not write native scores or prizes.
import {createHash} from 'node:crypto';
import {createExpandedSessionCoordinator,expandedSessionBinding} from './expanded-session-coordinator.mjs';
const digest=b=>createHash('sha256').update(JSON.stringify(b)).digest('hex');
const denied=()=>({accepted:false,reviewOnly:true,gameplayAuthorized:false});
export function createExpandedGameBoundary({pool,review,binding,lockCredential,verifyAction=async()=>null}){
 const pin=expandedSessionBinding(binding),bindingDigest=digest(pin);
 return Object.freeze({async submit(input){
  try{
   if(!['checkpoint','finish'].includes(input?.kind)||!Number.isSafeInteger(input.revision)||input.revision<1||!/^grove-[a-f0-9]{32}$/.test(input.nativeRunId||''))return denied();
   // Verifier must own the run-to-session mapping and derive the result from
   // authoritative game evidence. Client snapshots/signatures are insufficient.
   const proof=await verifyAction({sessionId:input.id,revision:input.revision,nativeRunId:input.nativeRunId,kind:input.kind,binding:pin,evidence:input.evidence});
   if(proof?.verified!==true||proof.sessionId!==input.id||proof.revision!==input.revision||proof.nativeRunId!==input.nativeRunId||proof.kind!==input.kind||proof.bindingDigest!==bindingDigest||proof.rules!=='treeforce89.v1'||!/^[a-f0-9]{64}$/.test(proof.evidenceHash||'')||!Number.isSafeInteger(proof.score)||proof.score<0||proof.score>2147483647)return denied();
   // Snapshot primitive verifier output before awaiting database/network operations.
   const result=Object.freeze({nativeRunId:proof.nativeRunId,kind:proof.kind,score:proof.score,evidenceHash:proof.evidenceHash});
   const coordinator=createExpandedSessionCoordinator({pool,review,binding:pin,lockCredential,commitEffect:async(db,row)=>{
    // One native run may never be relabeled as another session/allocation.
    await db.query('insert into expanded_review.game_runs(native_run_id,session_id) values($1,$2) on conflict do nothing',[result.nativeRunId,row.id]);
    const run=(await db.query('select session_id from expanded_review.game_runs where native_run_id=$1',[result.nativeRunId])).rows[0];
    if(run?.session_id!==row.id)throw Error('run-mismatch');
    await db.query('insert into expanded_review.game_results(session_id,revision,native_run_id,kind,score,evidence_hash) values($1,$2,$3,$4,$5,$6)',[row.id,row.revision,result.nativeRunId,result.kind,result.score,result.evidenceHash]);
   }});
   return await coordinator.operate({sessionToken:input.sessionToken,origin:input.origin,id:input.id,revision:input.revision,action:input.kind==='finish'?'complete':'continue'});
  }catch{return denied();}
 }});
}
