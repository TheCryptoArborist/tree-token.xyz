// Unpublished, upload-free probe. No site settings or saved secrets are changed.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
const token=readToken(),get=readOnlyApi(token);
const dir='.netlify/canopy-retention-probe';fs.mkdirSync(dir,{recursive:true});
const site=await get('sites/'+SITE_ID);
const baseline=await captureCurrent(get,site.published_deploy.id,{readEnvironment:false});
const report={baseline:baseline.deployId,productionChanged:false,siteSettingsChanged:false,uploads:0};
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
try{
 // The overrides apply only to this candidate, not to saved site credentials.
 const environment=['CROWN_STAGING_SUPABASE_URL','CROWN_STAGING_SUPABASE_SECRET_KEY'].map(key=>({key,value:'',scopes:['builds'],is_secret:true}));
 const r=await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}/deploys?title=Canopy-unpublished-function-retention-probe`,{
  method:'POST',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({draft:false,async:false,branch:baseline.runtime.branch,files:baseline.files,functions:Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),functions_config:configurations(baseline),function_schedules:baseline.schedules,environment}),signal:AbortSignal.timeout(60000)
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
 assertPreserved(await captureCurrent(get,baseline.deployId,{readEnvironment:false}),baseline);
 report.liveInventoryPreserved=true;save();console.log(JSON.stringify(report));
}
