// Organizer-only durable rehearsal. No chain client, official store or award delivery.
import {initialState,transition,BUILD} from './domain.mjs';
import {verifyTransfer} from './payments.mjs';
import {createSessionAccess} from './session-access.mjs';
export function seedSettlementTest(){
 const s=initialState(),hash='f'.repeat(64);s.testOnly=true;s.version=0;s.grants=[];
 for(let n=1;n<=25;n++)s.entries.push({wallet:'0x'+n.toString(16).padStart(64,'0'),paidAt:s.startsAt,disqualified:false});
 s.runs=[1,2,3].map(n=>{const r={id:'sample-'+n,eventId:s.id,wallet:s.entries[n-1].wallet,build:BUILD.engine,status:'received',review:'pending',evidenceHash:hash,startedAt:s.startsAt,completedAt:new Date(Date.parse(s.startsAt)+n*1000).toISOString()};r.validation=n===3?{valid:false}:{valid:true,eventId:s.id,runId:r.id,wallet:r.wallet,build:r.build,evidenceHash:hash,startingLives:3,continues:0,debug:false,terminal:'game-over',score:12500};return r;});return s;
}
export function createSettlementTest({rpc,clock=Date.now}){
 const access=createSessionAccess({rpc,clock});
 return async req=>{
 const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 try{
 const u=new URL(req.url),origin=req.headers.get('origin')||u.origin,action=u.searchParams.get('action')||'status';
 if(!['https://tree-token.xyz','https://www.tree-token.xyz'].includes(u.origin)||origin!==u.origin||req.headers.get('sec-fetch-site')==='cross-site')return reply(403,{error:'origin-not-allowed'});
 if(!['status','review','finalize','settle'].includes(action))return reply(409,{error:'action-closed'});
 if(req.method!==(action==='status'?'GET':'POST'))return reply(405,{error:'method-not-allowed'});
 const auth=await access.authenticate(req,origin);if(!await access.isOrganizer(auth,origin))return reply(403,{error:'organizer-required'});
 const args={p_owner:auth.wallet};
 let saved=await rpc('canopy_settlement_test_read_v1',args),state=saved?.state||seedSettlementTest();
 if(action==='status')return reply(200,{state,history:saved?.history||[],savedAt:saved?.savedAt||null,testOnly:true});
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(400,{error:'json-required'});
 const reader=req.body?.getReader();if(!reader)return reply(400,{error:'invalid-json'});let bytes=0,chunks=[];
 for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>4096){await reader.cancel();return reply(413,{error:'request-too-large'});}chunks.push(value);}
 let b;try{b=JSON.parse(Buffer.concat(chunks).toString())}catch{return reply(400,{error:'invalid-json'})}
 if(!b||!Number.isInteger(b.expectedVersion)||b.expectedVersion!==state.version)return reply(409,{error:'version-conflict'});
 const now=Date.parse(state.endsAt)+60000+state.version*1000,ctx={wallet:auth.wallet,organizer:true,now,id:'test-'+state.version};
 let body={expectedVersion:b.expectedVersion};
 if(action==='review')Object.assign(body,{runId:b.runId,decision:b.decision,reason:b.reason});
 if(action==='finalize')body.reconciled=true;
 if(action==='settle'){
 const p=state.settlements.find(p=>p.id===b.obligationId);if(!p)return reply(400,{error:'obligation-required'});
 if(!['wrong','valid','duplicate'].includes(b.scenario))return reply(400,{error:'scenario-required'});
 const digest=b.scenario==='duplicate'?state.settlements.find(x=>x.digest)?.digest:('test-'+p.id).slice(-60).padStart(32,'0');
 if(!digest)return reply(409,{error:'record-a-payout-first'});
 const amount=b.scenario==='wrong'?'1':p.amountUnits;
 const tx={$kind:'Transaction',Transaction:{digest,status:{success:true},checkpoint:'123',timestampMs:now,transaction:{sender:state.recipient},balanceChanges:[{address:state.recipient,coinType:state.terms.coinType,amount:'-'+amount},{address:p.wallet,coinType:state.terms.coinType,amount}]}};
 const paidAt=verifyTransfer(tx,{digest,sender:state.recipient,recipient:p.wallet,amountUnits:p.amountUnits,notBefore:Date.parse(state.final.finalizedAt),notAfter:now+1,now},x=>x);
 Object.assign(body,{obligationId:p.id,digest});ctx.settlement={digest,wallet:p.wallet,amountUnits:p.amountUnits,paidAt};
 }
 const result=transition(state,action,body,ctx);result.state.testOnly=true;result.state.grants=[];
 const current=await access.authenticate(req,origin);if(current.wallet!==auth.wallet||!await access.isOrganizer(current,origin))return reply(403,{error:'organizer-required'});
 if(result.state.version!==state.version)await rpc('canopy_settlement_test_commit_v1',{...args,p_expected_version:state.version,p_state:result.state,p_receipts:result.receipts,p_action:action,p_reason:action==='review'?body.reason:'Simulated '+action});
 saved=await rpc('canopy_settlement_test_read_v1',args);
 return reply(200,{...saved,testOnly:true});
 }catch(e){return reply([400,401,403,409,413].includes(e.status)?e.status:503,{error:e.code||'test-unavailable'});}
 };
}
