// Read-only adapter pinned to the existing preview database. No production fallback.
export function createStagingRecordReader({env=k=>globalThis.Netlify?.env?.get(k)??process.env[k],fetchImpl=fetch}={}){
 return async()=>{
  const url=env('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL'),key=env('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
  if(url!=='https://charuqbsxmrirpxciljn.supabase.co'||!key)throw Error('staging-records-unavailable');
  const r=await fetchImpl(url+'/rest/v1/rpc/canopy_crown_read_v1',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('staging-records-unavailable');return r.json();
 };
}
