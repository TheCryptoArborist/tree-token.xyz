import {CrownError} from './domain.mjs';
export function settlementTestRpc({env=k=>globalThis.Netlify?.env?.get(k)??process.env[k],fetchImpl=fetch}={}){
 const allowed=['arcade_growth_read_session_v1','canopy_crown_organizer_v1','canopy_settlement_test_read_v1','canopy_settlement_test_commit_v1'];
 return async(name,args)=>{
  if(!allowed.includes(name))throw Error('RPC not allowed');
  const url=env('ARCADE_GROWTH_SUPABASE_URL')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL');
  const key=env('ARCADE_GROWTH_SUPABASE_SECRET_KEY')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
  if(url!=='https://lehswszuekjqottolmsf.supabase.co'||!key)throw Error('Rehearsal unavailable');
  const r=await fetchImpl(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
  const text=await r.text();
  const data=text?JSON.parse(text):null;
  if(r.ok&&!text&&name!=='canopy_settlement_test_commit_v1')throw new CrownError('rehearsal-unavailable',503);if(!r.ok){if(/invalid-session|expired-session/.test(data.message||''))throw new CrownError('invalid-session',401);throw new CrownError(data.message?.includes('version-conflict')?'version-conflict':'rehearsal-unavailable',data.message?.includes('version-conflict')?409:503);}return data;
 };
}
