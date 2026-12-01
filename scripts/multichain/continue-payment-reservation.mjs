import {createHash} from 'node:crypto';
// Source-only admission primitive. No wallet request, offer call, release or consumption.
export function createContinuePaymentReservation({pool,sessionAdapter}){
 if(typeof pool?.connect!=='function'||typeof sessionAdapter?.bind!=='function'||typeof sessionAdapter?.lockSessionAndFlight!=='function')throw Error('reservation-adapters-required');
 return async({sessionHash,nativeRunId,source,requestId})=>{
  if(!/^[a-f0-9]{64}$/.test(sessionHash||'')||!/^grove-[a-f0-9]{32}$/.test(nativeRunId||'')||!['sui-native-tree','bnb-usdt'].includes(source)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(requestId||''))throw Error('reservation-reference-required');
  const db=await pool.connect();
  try{
   await db.query('begin');await db.query("set local lock_timeout='5s'");await db.query("set local statement_timeout='15s'");
   const mapping=await sessionAdapter.bind(db,{sessionHash,nativeRunId});
   const actor=await sessionAdapter.lockSessionAndFlight(db,sessionHash,mapping.runId);
   const c=actor.checkpoint;
   if(actor.entitled!==true||!c||c.validated!==true||typeof c.snapshotText!=='string'||createHash('sha256').update(c.snapshotText).digest('hex')!==c.hash)throw Error('reservation-checkpoint-required');
   const snapshot=JSON.parse(c.snapshotText),sequence=actor.nativeContinuationNumber+1;
   if(snapshot.format!=='treeforce89.checkpoint.v1'||snapshot.ruleset!=='treeforce89.v1'||snapshot.runId!==mapping.runId||snapshot.lives!==0||snapshot.finished===true||snapshot.continuesUsed!==actor.nativeContinuationNumber||!Number.isSafeInteger(sequence)||sequence<1)throw Error('reservation-checkpoint-required');
   await db.query('select pg_advisory_xact_lock(hashtextextended($1,0))',['continue-reservation:'+mapping.accountId]);
   const previous=(await db.query('select * from private.arcade_continue_reservations_v2 where account_id=$1 and request_id=$2',[mapping.accountId,requestId])).rows[0];
   let inserted=false;
   if(!previous){
    const active=await db.query(`select 1 from private.arcade_continue_reservations_v2 r where r.account_id=$1
     and not exists(select 1 from private.arcade_continue_resolutions_v2 x where x.account_id=r.account_id and x.request_id=r.request_id)`,[mapping.accountId]);
    if(active.rows.length)throw Error('pending-payment-review-required');
    await db.query(`insert into private.arcade_continue_reservations_v2(account_id,run_id,sequence,source,request_id,checkpoint_hash) values($1,$2,$3,$4,$5,$6)`,[mapping.accountId,mapping.runId,sequence,source,requestId,c.hash]);inserted=true;
   }
   const row=previous||{run_id:mapping.runId,sequence,source,request_id:requestId,checkpoint_hash:c.hash};
   if(row.run_id!==mapping.runId||row.sequence!==sequence||row.source!==source||row.checkpoint_hash!==c.hash)throw Error('pending-payment-review-required');
   await db.query('commit');
   return {status:inserted?'reserved':'existing',source,requestId,runId:mapping.runId,sequence,requiresPayment:false,restoreAuthorized:false};
  }catch(error){await db.query('rollback').catch(()=>{});throw error;}finally{db.release();}
 };
}
// Trusted host supplies both callbacks and the already authenticated reservation input.
// Commit the reservation before calling a service that owns a separate transaction.
export function createReservedContinueAttempt({reserve,openOffer}){
 if(typeof reserve!=='function'||typeof openOffer!=='function')throw Error('reserved-attempt-adapters-required');
 return async(reservationInput,offerInput)=>{
  const result=await reserve(reservationInput);
  if(result.status!=='reserved')throw Error('pending-payment-review-required');
  // Never delete/release on an exception: the downstream transaction may have committed.
  return openOffer(offerInput);
 };
}
