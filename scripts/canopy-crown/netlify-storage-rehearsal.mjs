// Expiring draft-only fixture adapter. No production event RPCs or money actions.
import {createHash} from 'node:crypto';
import {createService} from './service.mjs';
import {createWinnerVerifier} from './winner-verification.mjs';
import {initialState,transition,BUILD,CrownError} from './domain.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function createStorageRehearsal({secretHash,playerHash,rehearsalId,profile,expiresAt,env=k=>globalThis.Netlify?.env?.get(k)??process.env[k]}){
 const wallet='0x'+'a'.repeat(64),organizer='0x'+'c'.repeat(64),runId=rehearsalId,now=Date.parse('2026-12-07T18:00:00Z');
 async function rpc(name,args){
  const url=env('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL'),key=env('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
  if(url!=='https://charuqbsxmrirpxciljn.supabase.co'||!key)throw new CrownError('test-database-unavailable',503);
  const response=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({p_rehearsal_id:rehearsalId,...args}),signal:AbortSignal.timeout(12000)});
  const data=await response.json();if(!response.ok)throw new CrownError(data.message?.includes('version-conflict')?'version-conflict':'test-storage-unavailable',response.status===409?409:503);return data;
 }
 const store={read:()=>rpc('canopy_rehearsal_read_v1',{}),commit:(old,next,receipts,actor,action)=>rpc('canopy_rehearsal_commit_v1',{p_expected_version:old.version,p_state:next,p_actor:actor,p_action:action})};
 return async req=>{
  const url=new URL(req.url),raw=req.headers.get('authorization')?.replace(/^Bearer /,'')||'',hash=sha(raw),isOrganizer=hash===secretHash;
  const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
  if(Date.now()>expiresAt||!/^([a-f0-9]{24})--tree-token\.netlify\.app$/.test(url.hostname))return reply(403,{error:'draft-test-closed'});
  if(!isOrganizer&&hash!==playerHash)return reply(401,{error:'invalid-test-session'});
  const action=url.searchParams.get('action');if(!['setup','status','evidence','verify-score'].includes(action))return reply(409,{error:'action-closed'});
  if(action==='setup'){
   if(!isOrganizer)return reply(403,{error:'organizer-required'});
   try{if(await store.read())return reply(409,{error:'already-initialized'});
    const initial=initialState();initial.entries.push({wallet,disqualified:false});
    const next=transition(initial,'start',{build:BUILD.engine},{wallet,now,id:runId,eligible:true,origin:url.origin,capabilityHash:playerHash,replay:{...profile,seed:123}});
    await store.commit(initial,next.state,[],wallet,'start');return reply(200,{runId,eventId:initial.id,profile,seed:123});
   }catch{return reply(503,{error:'test-storage-unavailable'});}
  }
  const service=createService({origins:[url.origin],clock:()=>now+1000,preview:true,capabilities:{payments:false,scoring:true,awards:false,winnerVerification:true},winnerVerifier:createWinnerVerifier(profile),store,authenticate:async()=>({wallet:isOrganizer?organizer:wallet}),isOrganizer:async()=>isOrganizer});
  return service(req);
 };
}
