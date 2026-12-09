// Client-recorded community scores only. No authoritative/prize qualification.
import {createExpandedResultRecovery} from './expanded-result-recovery.mjs';
import {validateRun,earnedBadges} from '../../docs/multichain/generation-milestone/pass-expansion/community-score/upstream/rules.mjs';
import {createExpandedSessionCoordinator} from './expanded-session-coordinator.mjs';
export const COMMUNITY_SCORE_TYPE='Community scores · recorded by the game client';
const denied=()=>({accepted:false,reviewOnly:true,gameplayAuthorized:false,prizeEligible:false,scoreType:COMMUNITY_SCORE_TYPE});
// Separate expanded run namespace: no existing native run can be claimed by input.
export function expandedCommunityRunId(id){
 if(typeof id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))throw Error('invalid-session-id');
 return 'grove-'+id.replaceAll('-','');
}
export function createExpandedCommunityScore({pool,review,binding,lockCredential}){
 return Object.freeze({recover:createExpandedResultRecovery({pool,binding,lockCredential,source:'community'}),async finish(input){
  try{
   const run=validateRun(input.run);
   if(run.runId!==expandedCommunityRunId(input.id))return denied();
   const badges=earnedBadges(run);
   const coordinator=createExpandedSessionCoordinator({pool,review,binding,lockCredential,commitEffect:async(db,row)=>{
    // Preserve the native elapsed-time plausibility checks, using a server timestamp.
    const now=Number((await db.query('select extract(epoch from clock_timestamp())*1000 as now')).rows[0].now);
    const elapsed=Math.max(1,now-Date.parse(row.createdAt));
    if(run.score>elapsed*20||run.kills>elapsed/20)throw Error('statistics-exceed-limits');
    await db.query('insert into expanded_review.community_results(session_id,native_run_id,score,stats,badges) values($1,$2,$3,$4,$5)',[row.id,run.runId,run.score,run,JSON.stringify(badges)]);
   }});
   const result=await coordinator.operate({sessionToken:input.sessionToken,origin:input.origin,id:input.id,revision:input.revision,action:'complete'});
   return {...result,prizeEligible:false,scoreType:COMMUNITY_SCORE_TYPE,...(result.accepted?{score:run.score,badges}: {})};
  }catch{return denied();}
 }});
}
