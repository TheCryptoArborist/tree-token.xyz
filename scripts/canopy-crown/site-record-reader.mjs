// Read-only tournament storage on the same existing database as Arcade sign-in.
export function createSiteRecordReader({env=k=>globalThis.Netlify?.env?.get(k)??process.env[k],fetchImpl=fetch}={}){
 return async()=>{
  const url=env('ARCADE_GROWTH_SUPABASE_URL')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL');
  const key=env('ARCADE_GROWTH_SUPABASE_SECRET_KEY')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
  if(url!=='https://lehswszuekjqottolmsf.supabase.co'||!key)throw Error('tournament-records-unavailable');
  const r=await fetchImpl(url+'/rest/v1/rpc/canopy_crown_site_review_read_v1',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('tournament-records-unavailable');return r.json();
 };
}
