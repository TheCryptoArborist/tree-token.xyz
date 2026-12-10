// Copy only the existing preview database pair into new tournament-only settings.
// Never lists secrets or edits an existing shared variable. No database writes.
import assert from 'node:assert/strict';
import {SITE_ID,ACCOUNT_ID,readToken} from '../treeforce-local/capture-production-inventory.mjs';
const token=readToken(),base=`https://api.netlify.com/api/v1/accounts/${ACCOUNT_ID}/env`,query=`?site_id=${SITE_ID}`;
const read=async key=>{const r=await fetch(base+'/'+key+query,{headers:{Authorization:'Bearer '+token}});if(r.status===404)return null;assert(r.ok,'Exact setting unavailable');return r.json();};
const urlSetting=await read('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL');
const keySetting=await read('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
console.log(JSON.stringify({keySettingPresent:!!keySetting,keyContexts:keySetting?.values?.map(v=>({context:v.context,hasValue:typeof v.value==='string',nonempty:!!v.value})),urlContexts:urlSetting?.values?.map(v=>v.context)}));
const value=item=>(item?.values.find(v=>v.context==='deploy-preview')||item?.values.find(v=>v.context==='all'))?.value;
const url=value(urlSetting),key=value(keySetting);assert(url==='https://charuqbsxmrirpxciljn.supabase.co'&&typeof key==='string'&&key.length>20,'Existing staging pair unavailable');
const response=await fetch(url+'/rest/v1/rpc/canopy_crown_read_v1',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:'{}'});
assert(response.ok,'Existing staging read HTTP '+response.status);const saved=await response.json();assert(saved===null||saved?.id==='canopy-crown-89-2026-12','Unexpected staging data');
for(const [name,setting,secret] of [['CROWN_STAGING_SUPABASE_URL',url,false],['CROWN_STAGING_SUPABASE_SECRET_KEY',key,true]]){
 const existing=await read(name);
 if(existing){assert(existing.scopes.includes('functions')&&existing.values.some(v=>v.context==='production'&&v.value===setting),'Dedicated setting differs; refusing overwrite');continue;}
 const r=await fetch(base+query,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify([{key:name,scopes:['functions'],is_secret:secret,values:[{context:'production',value:setting}]}])});assert(r.ok,'Create dedicated setting HTTP '+r.status);
}
console.log(JSON.stringify({stagingReadPassed:true,stagingEmpty:saved===null,dedicatedProductionSettings:true,existingSharedSettingsUnchanged:true,credentialsLogged:false,databaseWrites:false}));
