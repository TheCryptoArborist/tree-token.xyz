// Historical review receipt only. Never renews access or reassesses current backing.
import {createHash} from 'node:crypto';
import {BNB_ORIGIN} from './bnb-game-access-core.mjs';
import {expandedSessionBinding} from './expanded-session-coordinator.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const denied=()=>({available:false,diagnosticOnly:true,reviewOnly:true,gameplayAuthorized:false});
export function createExpandedResultRecovery({pool,binding,lockCredential}){
 const pin=expandedSessionBinding(binding),digest=sha(JSON.stringify(pin));
 if(typeof pool?.connect!=='function'||typeof lockCredential!=='function')throw Error('trusted-recovery-dependencies-required');
 return async({sessionToken,origin,id,revision})=>{
  if(origin!==BNB_ORIGIN||typeof sessionToken!=='string'||!/^bnbtest_[a-f0-9]{64}$/.test(sessionToken)||!Number.isSafeInteger(revision)||revision<2||!/^[0-9a-f-]{36}$/.test(id||''))return denied();
  let db;
  try{
   db=await pool.connect();await db.query('begin');await db.query("set local lock_timeout='2s';set local statement_timeout='3s'");
   const sessionHash=sha(sessionToken),auth=await lockCredential(db,sessionHash);
   const s=(await db.query('select * from expanded_review.sessions where id=$1 and session_hash=$2 and binding_digest=$3 for share',[id,sessionHash,digest])).rows[0];
   const r=(await db.query('select native_run_id,kind,score,revision from expanded_review.game_results where session_id=$1 and revision=$2',[id,revision])).rows[0];
   const now=Number((await db.query('select extract(epoch from clock_timestamp())*1000 as now')).rows[0].now);
   if(!auth||auth.revoked||+auth.expires_at<=now||+auth.expires_at>now+3600000||!s||s.wallet!==auth.wallet||sha(JSON.stringify(expandedSessionBinding(s.binding)))!==digest)throw Error('receipt-denied');
   await db.query('commit');
   return {available:true,recorded:!!r,diagnosticOnly:true,reviewOnly:true,gameplayAuthorized:false,...(r?{id,revision:r.revision,nativeRunId:r.native_run_id,kind:r.kind,score:r.score}:{})};
  }catch{if(db)await db.query('rollback').catch(()=>{});return denied();}
  finally{db?.release();}
 };
}
