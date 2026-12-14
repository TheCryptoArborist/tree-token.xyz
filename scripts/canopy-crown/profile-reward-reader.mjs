import {createSessionAccess} from './session-access.mjs';
import {REWARDS,initialState} from './domain.mjs';
// Official ownership only. Never read site-review or owner-rehearsal ledgers.
export function createProfileRewardReader({rpc,clock=Date.now}) {
 const access=createSessionAccess({rpc,clock});
 return async req=>{
  const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  try {
   const url=new URL(req.url), origin=req.headers.get('origin')||url.origin;
   if(!['https://tree-token.xyz','https://www.tree-token.xyz'].includes(origin)||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'origin-not-allowed'},403);
   if(req.method!=='GET'||url.search)return json({error:'read-only-rewards'},405);
   const auth=await access.authenticate(req,origin);
   const state=await rpc('canopy_crown_read_v1',{});
   const latest=await access.authenticate(req,origin);
   if(latest.wallet!==auth.wallet)return json({error:'invalid-session'},401);
   const id=initialState().id;
   if(state!==null&&(state?.id!==id||state.rehearsal||!Array.isArray(state.grants)||!Number.isSafeInteger(state.version)))throw Error('invalid-official-ledger');
   const rewards=(state?.grants||[]).filter(g=>g.wallet===auth.wallet&&g.eventId===id&&REWARDS[g.key]&&g.id===`${id}:${g.key}:${auth.wallet}`&&['pending','granted'].includes(g.status)&&Number.isFinite(Date.parse(g.earnedAt))&&Date.parse(g.earnedAt)<=clock()).map(g=>({id:g.id,key:g.key,eventId:id,wallet:auth.wallet,...REWARDS[g.key],earnedAt:g.earnedAt,status:g.status}));
   return json({id,me:{wallet:auth.wallet,rewards}});
  }catch(e){return json({error:e.status===401?'invalid-session':'rewards-unavailable'},e.status===401?401:503);}
 };
}
