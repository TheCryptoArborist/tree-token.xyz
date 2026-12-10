// Unpublished, upload-free probe. Dedicated staging scopes are restored in finally.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
import {ACCOUNT_ID} from '../treeforce-local/capture-production-inventory.mjs';
const token=readToken(),get=readOnlyApi(token);
const dir='.netlify/canopy-retention-probe';fs.mkdirSync(dir,{recursive:true});
const site=await get('sites/'+SITE_ID);
const baseline=await captureCurrent(get,site.published_deploy.id,{readEnvironment:false});
const report={baseline:baseline.deployId,productionChanged:false,siteSettingsChanged:false,uploads:0};
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
const changed=[];
const endpoint=key=>`accounts/${ACCOUNT_ID}/env/${key}?site_id=${SITE_ID}`;
const ordered=values=>values.toSorted((a,b)=>JSON.stringify([a.context,a.context_parameter]).localeCompare(JSON.stringify([b.context,b.context_parameter])));
const metadata=e=>({key:e.key,is_secret:e.is_secret,values:ordered(e.values.map(v=>({context:v.context,context_parameter:v.context_parameter})))});
const withoutIds=values=>ordered(values.map(({id,...v})=>v));
async function scopeOnly(existing,scopes){
 // Follow Netlify CLI env-set.ts's scope-only path: preserve the returned
 // value records and is_secret flag. Never log or interpolate their values.
 const {key,is_secret,values}=existing;
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint(key),{method:'PUT',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({key,is_secret,scopes,values}),signal:AbortSignal.timeout(30000)});
 if(!r.ok){const data=await r.json();throw Error('Scope-only update HTTP '+r.status+': '+String(data.message||data.error||'rejected').slice(0,200));}return r.json();
}
async function settingMetadata(key){
 assert(['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY'].includes(key));
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint(key),{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
 assert(r.ok,'Dedicated setting metadata HTTP '+r.status);return r.json();
}
try{
 // Finish restoration from the prior metadata-order assertion before probing.
 const urlSetting=await settingMetadata('CROWN_STAGING_SUPABASE_URL');
 if(JSON.stringify(urlSetting.scopes)==='["builds"]'){
  assert(urlSetting.values.some(v=>v.context==='production'&&v.value==='https://charuqbsxmrirpxciljn.supabase.co'));
  const repaired=await scopeOnly(urlSetting,['functions']);assert.deepEqual(repaired.scopes,['functions']);
  report.priorUrlScopeRestored=true;
 }
 for(const key of ['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY']){
  const before=await settingMetadata(key);assert(before.scopes.includes('functions'));
  const after=await scopeOnly(before,['builds']);
  changed.push({before,metadata:metadata(before)});
  assert.deepEqual(metadata(after),metadata(before),'Value metadata changed during scope-only update');
  if(key.endsWith('_URL'))assert.deepEqual(withoutIds(after.values),withoutIds(before.values),'URL value not preserved; secret scope change forbidden');
 }
 report.scopeOnlyValuesPreserved=true;
 const r=await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}/deploys?title=Canopy-unpublished-function-retention-probe`,{
  method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({draft:false,async:false,branch:baseline.runtime.branch,files:baseline.files,functions:Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),functions_config:configurations(baseline),function_schedules:baseline.schedules}),signal:AbortSignal.timeout(60000)
 });
 assert(r.ok,'Candidate creation HTTP '+r.status);
 let d=await r.json();assert(d.id!==baseline.deployId&&d.site_id===SITE_ID);
 report.candidate=d.id;report.requiredFunctions=d.required_functions;report.requiredFiles=d.required.length;report.state=d.state;
 if(!d.required_functions.length&&!d.required.length){
  for(let i=0;i<30&&d.state!=='ready';i++){await new Promise(r=>setTimeout(r,1000));d=await get('deploys/'+d.id);}
  report.state=d.state;report.availableFunctions=d.available_functions.length;
  report.exactFunctionsPreserved=JSON.stringify(d.available_functions)===JSON.stringify(baseline.functions);
 }
}catch(e){report.error=e.message;throw e;}
finally{
 const restorationErrors=[];
 for(const entry of changed.reverse()){
  try{
   const restored=await scopeOnly(await settingMetadata(entry.before.key),entry.before.scopes);
   assert.deepEqual(restored.scopes,entry.before.scopes);assert.deepEqual(metadata(restored),entry.metadata);
  }catch(e){restorationErrors.push({key:entry.before.key,error:e.message});}
 }
 report.stagingScopesRestored=!restorationErrors.length;report.restorationErrors=restorationErrors;
 assertPreserved(await captureCurrent(get,baseline.deployId,{readEnvironment:false}),baseline);
 report.liveInventoryPreserved=true;save();console.log(JSON.stringify(report));
 assert.equal(restorationErrors.length,0,'Staging scopes require restoration');
}
