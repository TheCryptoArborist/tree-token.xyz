import {createInterruptedBnbCheckpointController} from './browser/interrupted-bnb-checkpoint-controller.mjs';
import {createNativeContinueHost} from './native-continue-host.mjs';
import {createNativeContinueTransport} from './browser/native-continue-transport.mjs';
// Called only by the disposable native PostgreSQL harness.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createNativeCheckpointWriter,readNativeReviewedCheckpoint} from './native-checkpoint.mjs';
import {createNativeSuiSessionAdapter} from './native-sui-session.mjs';
import {createContinuePaymentReservation} from './continue-payment-reservation.mjs';
import {createNativeBnbCheckout} from './native-bnb-checkout.mjs';
export async function checkNativeCheckpoints({pool,owner,fixture,options,tx,checks}){
 const adapter=createNativeSuiSessionAdapter({...options,readReviewedCheckpoint:readNativeReviewedCheckpoint});
 const write=createNativeCheckpointWriter({pool,sessionAdapter:adapter});
 const reserve=createContinuePaymentReservation({pool,sessionAdapter:adapter});
 const snapshot=a=>({runId:a.nativeRunId,seed:1,score:0,wave:1,kills:0,perfect:0,maxStage:1,shotsFired:0,shotsHit:0,start:1,mode:'ARCADE'});
 const input=a=>({...a,continuesUsed:0,lives:0,snapshot:snapshot(a)});
 const fresh=async()=>{const a=await fixture();await owner.query('update public.tree_game_sessions set game_over=false where session_id=$1',[a.id]);return a;};
 const read=async a=>tx(async db=>{const m=await adapter.bind(db,a);return (await adapter.lockSessionAndFlight(db,a.sessionHash,m.runId)).checkpoint;});
 const viaHttp=await fresh(),runtimeDigest='e'.repeat(64),runtime=await options.verifyRuntime();
 const hostOptions={pool,...options,verifyRuntime:async()=>({...runtime,runtimeDigest}),runtimeDigest,databaseIdentity:runtime.databaseIdentity,
  legacyHandler:()=>assert.fail('no legacy fallback'),nativePaidService:{offer:()=>assert.fail('no Sui offer')},readTransaction:()=>assert.fail('no transaction read'),
  readBnbPayment:()=>assert.fail('no BNB payment read'),readMode:async()=> 'shared',readCutover:async()=>({legacyWritersDrained:true,paymentsPaused:true,runtimeDigest,databaseIdentity:runtime.databaseIdentity,checkedAt:Date.now(),expiresAt:Date.now()+30000})};
 const host=createNativeContinueHost({...hostOptions,checkpointEnabled:true});
 const bootstrap=async(actor,body={})=>host(new Request('https://tree-token.xyz/play/treeforce89/api/shared-continue-checkpoint-context',{method:'POST',headers:{origin:'https://tree-token.xyz',authorization:'Bearer '+actor.token,'content-type':'application/json'},body:JSON.stringify(body)}));
 const pristine=await fresh();await owner.query('update public.tree_game_sessions set continuation_number=4 where session_id=$1',[pristine.id]);
 const beforeBootstrap=(await pool.query('select * from public.tree_game_sessions where session_id=$1',[pristine.id])).rows[0];
 const observed=await bootstrap(pristine);assert.equal(observed.status,200);const observation=await observed.json();assert.equal(observation.sequence,5);assert.equal(observation.nativeRunId,pristine.nativeRunId);assert.equal(observation.restoreAuthorized,false);assert.equal(observation.gameplayAuthorized,false);
 assert.deepEqual((await pool.query('select * from public.tree_game_sessions where session_id=$1',[pristine.id])).rows[0],beforeBootstrap);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_native_sui_runs where native_run_id=$1',[pristine.nativeRunId])).rows[0].n,0);
 assert.equal((await bootstrap(pristine,{nativeRunId:viaHttp.nativeRunId})).status,400);
 checks.push('read-only bootstrap returns actual nonzero counter without mapping or native-row writes and rejects body identity');
 for(const mutation of ["expires_at=clock_timestamp()-interval '1 second'",'cleared=true','continue_pending=true']){
  const denied=await fresh();await owner.query(`update public.tree_game_sessions set ${mutation} where session_id=$1`,[denied.id]);assert.equal((await bootstrap(denied)).status,503);
 }
 assert.equal((await bootstrap({token:'0'.repeat(64)})).status,503);
 checks.push('bootstrap denies expired, cleared, native-payment-pending and unknown sessions');
 await owner.query('update public.tree_game_sessions set continuation_number=5 where session_id=$1',[pristine.id]);
 await assert.rejects(write({...input(pristine),continuesUsed:observation.sequence-1}),/checkpoint-ineligible/);
 checks.push('counter advancing after bootstrap cannot save a stale checkpoint');

 const session={sessionToken:viaHttp.token,nativeRunId:viaHttp.nativeRunId,epoch:'http',expiresAt:Date.now()+60000};
 let lose=true,calls=0;
 const transport=createNativeContinueTransport({origin:'https://tree-token.xyz',getSession:()=>session,fetch:async(url,init)=>{
  calls++;const response=await host(new Request(url,{...init,headers:{...init.headers,origin:'https://tree-token.xyz'}}));
  if(lose){lose=false;assert.equal(response.status,200);throw Error('simulated response loss after commit');}return response;
 }});
 const body={nativeRunId:viaHttp.nativeRunId,continuesUsed:0,lives:0,snapshot:snapshot(viaHttp)};
 await assert.rejects(transport.checkpoint(body),/response loss/);assert.equal(calls,1);
 const retried=await transport.checkpoint(body);assert.equal(retried.status,'existing');assert.equal(calls,2);
 const request=()=>new Request('https://tree-token.xyz/play/treeforce89/api/shared-continue-checkpoint',{method:'POST',headers:{origin:'https://tree-token.xyz',authorization:'Bearer '+viaHttp.token,'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await createNativeContinueHost(hostOptions)(request())).status,503);
 assert.throws(()=>createNativeContinueHost({...hostOptions,checkpointEnabled:'true'}),/explicit-checkpoint-policy/);
 const context=await transport['bnb-context']({});assert.equal(context.runId,retried.runId);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_continue_reservations_v2 where run_id=$1',[retried.runId])).rows[0].n,0);
 checks.push('host/HTTP/transport saves once after lost response, explicit retry is existing, default flag denies and BNB context requires no offer');
 const controlled=await fresh(),controlledSession={sessionToken:controlled.token,nativeRunId:controlled.nativeRunId,epoch:'controller',expiresAt:(await pool.query('select expires_at from public.tree_game_sessions where session_id=$1',[controlled.id])).rows[0].expires_at.getTime()};
 const selectedWallet={},controllerCalls=[];let controllerLoss=true,detached=0;
 const controller=createInterruptedBnbCheckpointController({enabled:true,origin:'https://tree-token.xyz',getSession:()=>controlledSession,
  getInterruptedRun:()=>({nativeRunId:controlled.nativeRunId,continuesUsed:0,lives:0,snapshot:snapshot(controlled)}),
  getSui:()=>({wallet:selectedWallet,network:'sui:mainnet',account:{address:controlled.wallet}}),subscribeChanges:()=>()=>{detached++;},
  fetch:async(url,init)=>{controllerCalls.push(url.split('shared-continue-')[1]);const response=await host(new Request(url,{...init,headers:{...init.headers,origin:'https://tree-token.xyz'}}));
   if(controllerLoss){controllerLoss=false;assert.equal(response.status,200);throw Error('lost saved checkpoint');}return response;
  }});
 await assert.rejects(controller.prepare(),/review-required/);assert.deepEqual(controllerCalls,['checkpoint']);
 const prepared=await controller.retry();assert.equal(prepared.phase,'ready');assert.equal(prepared.context.suiWallet,controlled.wallet);
 assert.deepEqual(controllerCalls,['checkpoint','checkpoint','bnb-context']);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_native_checkpoints_v2 where run_id=$1',[prepared.context.runId])).rows[0].n,1);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_continue_reservations_v2 where run_id=$1',[prepared.context.runId])).rows[0].n,0);
 const untouched=(await pool.query('select continuation_number,continue_offer_id,continue_pending from public.tree_game_sessions where session_id=$1',[controlled.id])).rows[0];
 assert.deepEqual(untouched,{continuation_number:0,continue_offer_id:null,continue_pending:false});controller.destroy();assert.equal(detached,1);
 checks.push('interrupted-run controller retries lost committed save explicitly, reaches matching context with one checkpoint and no offer/reservation/consumption');
 const a=await fresh(),start=input(a);
 assert.equal(await read(a),null);
 const saved=await write(start);assert.equal(saved.status,'saved');assert.equal(saved.requiresPayment,false);assert.equal(saved.restoreAuthorized,false);assert.equal(saved.gameplayAuthorized,false);
 const result=await pool.query('select continuation_number,continue_pending,continue_offer_id,continue_snapshot,game_over from public.tree_game_sessions where session_id=$1',[a.id]);
 assert.deepEqual(result.rows[0],{continuation_number:0,continue_pending:false,continue_offer_id:null,continue_snapshot:null,game_over:true});
 const bnb=createNativeBnbCheckout({pool,...options,readReviewedCheckpoint:readNativeReviewedCheckpoint,readPayment:()=>assert.fail('no payment read'),reserve});
 const directContext=await bnb.context({sessionToken:a.token});assert.equal(directContext.runId,saved.runId);assert.equal(directContext.sequence,1);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_continue_reservations_v2 where run_id=$1',[saved.runId])).rows[0].n,0);
 assert.equal((await pool.query('select count(*)::int n from private.arcade_continue_payments_v2')).rows[0].n,0);
 checks.push('checkpoint bootstraps BNB context without Sui offer, payment, reservation or consumption');
 const repeats=await Promise.all(Array.from({length:8},()=>write(start)));assert(repeats.every(r=>r.status==='existing'&&r.checkpointHash===saved.checkpointHash));
 await assert.rejects(write({...start,snapshot:{...start.snapshot,score:1}}),/checkpoint-conflict/);
 checks.push('concurrent exact checkpoint retries are idempotent; changed snapshot rejected');
 const reserveInput={...a,source:'bnb-usdt',requestId:randomUUID()};
 const [admitted,changed]=await Promise.allSettled([reserve(reserveInput),write({...start,snapshot:{...start.snapshot,score:2}})]);
 assert.equal(admitted.status,'fulfilled');assert.equal(changed.status,'rejected');
 assert.equal((await write(start)).status,'existing');
 const record=(await pool.query('select checkpoint_hash from private.arcade_continue_reservations_v2 where run_id=$1',[saved.runId])).rows[0];assert.equal(record.checkpoint_hash,saved.checkpointHash);
 const other=await fixture(a.wallet);await assert.rejects(write(input(other)),/pending-payment-review/);
 checks.push('reservation race preserves hash; a fresh same-wallet run cannot bypass unresolved payment');
 const race=await fresh(),raceInput=input(race);
 const outcomes=await Promise.allSettled([write(raceInput),write({...raceInput,snapshot:{...raceInput.snapshot,score:7}})]);
 assert.equal(outcomes.filter(r=>r.status==='fulfilled').length,1);assert.equal(outcomes.filter(r=>r.status==='rejected').length,1);
 checks.push('competing first snapshots produce exactly one immutable checkpoint');
 for(const change of [{lives:1},{continuesUsed:1},{nativeRunId:'grove-'+'f'.repeat(32)},{snapshot:{...start.snapshot,mode:'REWARD'}}])await assert.rejects(write({...start,...change}));
 await assert.rejects(write({...start,sessionHash:'f'.repeat(64)}));
 checks.push('wrong token, run, sequence, live state and invalid native snapshot rejected');
 const unowned=await fresh(),denied=createNativeCheckpointWriter({pool,sessionAdapter:createNativeSuiSessionAdapter({...options,checkOwnership:async()=>({owned:false,checkedAt:Date.now()}),readReviewedCheckpoint:readNativeReviewedCheckpoint})});
 await assert.rejects(denied(input(unowned)),/checkpoint-ineligible/);
 const stale=createNativeCheckpointWriter({pool,sessionAdapter:createNativeSuiSessionAdapter({...options,checkOwnership:async()=>({owned:true,checkedAt:Date.now()-6000}),readReviewedCheckpoint:readNativeReviewedCheckpoint})});
 await assert.rejects(stale(input(unowned)),/checkpoint-ineligible/);
 checks.push('missing and stale entitlement cannot persist checkpoint');
 for(const mutation of ["cleared=true","expires_at=clock_timestamp()-interval '1 second'","continue_pending=true"]){
  const blocked=await fresh();await owner.query(`update public.tree_game_sessions set ${mutation} where session_id=$1`,[blocked.id]);await assert.rejects(write(input(blocked)));
 }
 checks.push('cleared, expired and existing native-payment sessions cannot save new checkpoints');
 const advance=await fresh(),first=await write(input(advance));
 await tx(async db=>{const m=await adapter.bind(db,advance);const s=await adapter.lockSessionAndFlight(db,advance.sessionHash,m.runId);await adapter.consumeRun(db,s,{sequence:1});});
 assert.equal(await read(advance),null);await assert.rejects(write(input(advance)),/checkpoint-ineligible/);
 const next=await write({...input(advance),continuesUsed:1});assert.equal(next.sequence,2);assert.notEqual(next.checkpointHash,first.checkpointHash);
 checks.push('consumption invalidates prior checkpoint; next sequence gets distinct record');
 const restart=await fresh();await write(input(restart));await owner.query("update public.tree_game_sessions set run_id=$2 where session_id=$1",[restart.id,'grove-'+'d'.repeat(32)]);await assert.rejects(read(restart),/native-run-mismatch/);
 const logout=await fresh();await write(input(logout));await owner.query("update public.tree_game_sessions set expires_at=clock_timestamp()-interval '1 second' where session_id=$1",[logout.id]);await assert.rejects(read(logout),/native-session-required/);
 checks.push('restart and logout prevent old checkpoint reuse');
 await assert.rejects(owner.query("update private.arcade_native_checkpoints_v2 set checkpoint_hash=repeat('0',64) where run_id=$1",[saved.runId]),/immutable/);
 await assert.rejects(owner.query('delete from private.arcade_native_checkpoints_v2 where run_id=$1',[saved.runId]),/immutable/);
 checks.push('database rejects checkpoint update and delete even for owner');
 // Trusted-reader defense against malformed records written outside helper.
 const corrupt=await fixture(),m=await tx(db=>adapter.bind(db,corrupt));
 await owner.query('insert into private.arcade_native_checkpoints_v2(run_id,session_id,sequence,snapshot_text,checkpoint_hash) values($1,$2,1,$3,$4)',[m.runId,corrupt.id,'{}','0'.repeat(64)]);
 assert.equal(await read(corrupt),null);
 checks.push('malformed stored checkpoint fails closed');
}
