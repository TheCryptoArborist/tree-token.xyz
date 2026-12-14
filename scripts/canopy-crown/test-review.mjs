import {CrownError,publicView} from './domain.mjs';
export function decideTestReview(state,body,{wallet,now}){
 const fail=(code,status=400)=>{throw new CrownError(code,status);};
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['runId','decision','reason','expectedVersion'].includes(k)))fail('unsupported-fields');
 if(body.expectedVersion!==state.version)fail('version-conflict',409);
 if(!['approved','rejected'].includes(body.decision))fail('invalid-decision');
 if(typeof body.reason!=='string'||body.reason.trim().length<5||body.reason.length>1000)fail('review-reason-required');
 if(state.rehearsal?.owner!==wallet)fail('organizer-required',403);
 const next=structuredClone(state),run=next.runs.find(r=>r.id===body.runId&&r.wallet===wallet);
 if(run?.status!=='received')fail('saved-attempt-required',409);
 if(body.decision==='approved'){
  const check=run.winnerCheck;
  if(check?.status!=='matched'||check.evidenceHash!==run.evidenceHash||check.packageSha256!==run.replay?.packageSha256||!Number.isSafeInteger(check.computedScore)||check.computedScore!==run.evidence?.claimedScore)fail('matched-score-required',409);
 }
 const decision={decision:body.decision,reason:body.reason.trim(),reviewedAt:new Date(now).toISOString(),reviewedBy:wallet,testOnly:true};
 run.testReview=decision;run.testReviewHistory=[...(run.testReviewHistory||[]),decision];next.version++;
 return {state:next,view:publicView(next,now,wallet,true)};
}
