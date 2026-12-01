import {readNativePaymentCompletion} from './native-payment-completion.mjs';
// Completion-only resolution. No cancellation, expiry release, payment or game write.
export function createContinueReservationResolver({pool,sessionAdapter,verifyRuntime}){
 if(!pool?.connect||!sessionAdapter?.bind||typeof verifyRuntime!=='function')throw Error('resolution-adapters-required');
 return async({sessionHash,requestId,paymentId})=>{
  const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
  if(!/^[a-f0-9]{64}$/.test(sessionHash||'')||(requestId!==undefined&&!uuid(requestId))||!uuid(paymentId))throw Error('resolution-reference-required');
  const db=await pool.connect();try{
   await db.query('begin');await db.query("set local lock_timeout='5s'");await db.query("set local statement_timeout='15s'");
   const auth=(await db.query('select run_id from public.tree_game_sessions where session_token_hash=$1',[sessionHash])).rows[0];
   if(!auth)throw Error('resolution-session-required');
   const mapping=await sessionAdapter.bind(db,{sessionHash,nativeRunId:auth.run_id});
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['continue-reservation:'+mapping.accountId]);
   const completed=await readNativePaymentCompletion(db,{sessionHash,paymentId},verifyRuntime);
   if(completed.archiveAllowed!==true)throw Error('resolution-evidence-required');
   const matches=await db.query(`select r.account_id,r.request_id from private.arcade_continue_reservations_v2 r
    join private.arcade_continue_claims_v2 c on c.account_id=r.account_id and c.run_id=r.run_id and c.sequence=r.sequence and c.checkpoint_hash=r.checkpoint_hash and c.state='started' and c.payment_id=$3
    where r.account_id=$1 and ($2::uuid is null or r.request_id=$2) and r.run_id=$4 and r.source=$5 and r.sequence=$6`,[mapping.accountId,requestId,paymentId,completed.runId,completed.source,completed.sequence]);
   if(matches.rows.length!==1)throw Error('resolution-reservation-mismatch');
   requestId=matches.rows[0].request_id;
   await db.query(`insert into private.arcade_continue_resolutions_v2(account_id,request_id,payment_id) values($1,$2,$3) on conflict(account_id,request_id) do nothing`,[mapping.accountId,requestId,paymentId]);
   const resolution=(await db.query('select payment_id from private.arcade_continue_resolutions_v2 where account_id=$1 and request_id=$2',[mapping.accountId,requestId])).rows[0];
   if(resolution?.payment_id!==paymentId)throw Error('resolution-payment-mismatch');
   await db.query('commit');return {status:'resolved',requestId,paymentId,requiresPayment:false,restoreAuthorized:false};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
