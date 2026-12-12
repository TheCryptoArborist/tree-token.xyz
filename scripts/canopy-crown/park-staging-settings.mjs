// Only the two unused Canopy staging settings change scope. Shared settings are untouched.
import assert from 'node:assert/strict';
import {SITE_ID,ACCOUNT_ID} from '../treeforce-local/capture-production-inventory.mjs';
const keys=['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY'];
const shape=e=>JSON.stringify({secret:e.is_secret,contexts:e.values.map(v=>[v.context,v.context_parameter??null]).sort()});
export async function parkStagingSettings(token){
 const changed=[];
 async function request(key,body){
  assert(keys.includes(key));
  const r=await fetch(`https://api.netlify.com/api/v1/accounts/${ACCOUNT_ID}/env/${key}?site_id=${SITE_ID}`,{method:body?'PUT':'GET',redirect:'error',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});
  assert(r.ok,'Dedicated setting operation HTTP '+r.status);return r.json();
 }
 async function setScopes(current,scopes){
  const {key,is_secret,values}=current;
  const updated=await request(key,{key,is_secret,values,scopes});
  assert.equal(shape(updated),shape(current),'Setting protection or contexts changed');
  assert.deepEqual([...updated.scopes].sort(),[...scopes].sort());return updated;
 }
 async function restore(){
  const errors=[];
  for(const entry of [...changed].reverse())try{await setScopes(await request(entry.key),entry.scopes);}catch(e){errors.push(e.message);}
  assert.equal(errors.length,0,'Dedicated staging scopes require restoration');
 }
 try{
  for(const key of keys){
   const current=await request(key);
   if(key.endsWith('_URL'))assert(current.values.some(v=>v.context==='production'&&v.value==='https://charuqbsxmrirpxciljn.supabase.co'));
   else assert.equal(current.is_secret,true);
   assert.deepEqual(current.scopes,['functions']);
   changed.push({key,scopes:current.scopes});
   await setScopes(current,['builds']);
  }
 }catch(e){await restore();throw e;}
 return {restore,report:changed.map(({key,scopes})=>({key,previousScopes:scopes,scopes:['builds'],valuesPreserved:true}))};
}
