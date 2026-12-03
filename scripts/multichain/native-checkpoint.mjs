// Disabled source adapter: authenticated client-reported, non-reward checkpoints.
// No route, payment offer, signature, release policy or gameplay grant.
import {createHash} from 'node:crypto';
import {validateSnapshot} from '../../docs/multichain/generation-milestone/native-sui-payments/upstream/contract.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const encode=(snapshot,nativeRunId,runId,continuesUsed)=>JSON.stringify({
 format:'treeforce89.checkpoint.v1',ruleset:'treeforce89.v1',runId,lives:0,
 continuesUsed,nativeSnapshot:validateSnapshot(snapshot,nativeRunId),
});
// Caller already authenticated/locked the native row; use that same transaction.
export async function readNativeReviewedCheckpoint(db,{nativeRunId,runId,accountId,sessionId}){
 const row=(await db.query(`select c.snapshot_text,c.checkpoint_hash,s.continuation_number
  from private.arcade_native_checkpoints_v2 c
  join private.arcade_native_sui_runs m on m.id=c.run_id
  join private.arcade_native_sui_accounts a on a.id=m.account_id and a.database_identity=m.database_identity
  join public.tree_game_sessions s on s.session_id=c.session_id and s.run_id=m.native_run_id and s.wallet=a.wallet
  where c.run_id=$1 and m.account_id=$2 and c.session_id=$3 and m.native_run_id=$4
   and c.sequence=s.continuation_number+1 and s.expires_at>clock_timestamp()
   and s.game_over=true and s.cleared=false`,[runId,accountId,sessionId,nativeRunId])).rows[0];
 if(!row)return null;
 try{
  const parsed=JSON.parse(row.snapshot_text);
  if(encode(parsed.nativeSnapshot,nativeRunId,runId,row.continuation_number)!==row.snapshot_text||sha(row.snapshot_text)!==row.checkpoint_hash)return null;
  return {validated:true,snapshotText:row.snapshot_text,hash:row.checkpoint_hash};
 }catch{return null;}
}
export function createNativeCheckpointWriter({pool,sessionAdapter}){
 if(typeof pool?.connect!=='function'||typeof sessionAdapter?.bind!=='function'||typeof sessionAdapter?.lockSessionAndFlight!=='function')throw Error('checkpoint-adapters-required');
 return async({sessionHash,nativeRunId,continuesUsed,lives,snapshot})=>{
  if(!/^[a-f0-9]{64}$/.test(sessionHash||'')||!/^grove-[a-f0-9]{32}$/.test(nativeRunId||'')||lives!==0||!Number.isSafeInteger(continuesUsed)||continuesUsed<0||continuesUsed>=2147483647)throw Error('invalid-checkpoint-input');
  const nativeSnapshot=validateSnapshot(snapshot,nativeRunId),db=await pool.connect();
  try{
   await db.query('begin');await db.query("set local lock_timeout='5s'");await db.query("set local statement_timeout='15s'");
   const mapping=await sessionAdapter.bind(db,{sessionHash,nativeRunId});
   const actor=await sessionAdapter.lockSessionAndFlight(db,sessionHash,mapping.runId);
   if(actor.entitled!==true||actor.nativeContinuationNumber!==continuesUsed)throw Error('checkpoint-ineligible');
   // Same native-row -> wallet -> reservation lock order as payment admission.
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['continue-reservation:'+mapping.accountId]);
   const row=(await db.query('select * from public.tree_game_sessions where session_token_hash=$1',[sessionHash])).rows[0];
   if(!row||row.cleared||row.run_id!==nativeRunId)throw Error('checkpoint-ineligible');
   const snapshotText=encode(nativeSnapshot,nativeRunId,mapping.runId,continuesUsed),checkpointHash=sha(snapshotText),sequence=continuesUsed+1;
   const previous=(await db.query('select * from private.arcade_native_checkpoints_v2 where run_id=$1 and sequence=$2',[mapping.runId,sequence])).rows[0];
   if(previous){
    if(previous.session_id!==row.session_id||previous.snapshot_text!==snapshotText||previous.checkpoint_hash!==checkpointHash||!row.game_over)throw Error('checkpoint-conflict');
   }else{
    if(row.continue_pending)throw Error('pending-payment-review-required');
    const active=await db.query(`select 1 from private.arcade_continue_reservations_v2 r where r.account_id=$1
     and not exists(select 1 from private.arcade_continue_resolutions_v2 x where x.account_id=r.account_id and x.request_id=r.request_id)`,[mapping.accountId]);
    if(active.rows.length)throw Error('pending-payment-review-required');
    await db.query('insert into private.arcade_native_checkpoints_v2(run_id,session_id,sequence,snapshot_text,checkpoint_hash) values($1,$2,$3,$4,$5)',[mapping.runId,row.session_id,sequence,snapshotText,checkpointHash]);
   }
   // Recheck expiry after potentially waiting for the account lock, including retries.
   const valid=await db.query(`update public.tree_game_sessions set game_over=true
    where session_id=$1 and run_id=$2 and continuation_number=$3 and cleared=false
    and expires_at>clock_timestamp() returning session_id`,[row.session_id,nativeRunId,continuesUsed]);
   if(valid.rowCount!==1)throw Error('checkpoint-ineligible');
   await db.query('commit');
   return {status:previous?'existing':'saved',runId:mapping.runId,sequence,checkpointHash,
    requiresPayment:false,restoreAuthorized:false,gameplayAuthorized:false};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
