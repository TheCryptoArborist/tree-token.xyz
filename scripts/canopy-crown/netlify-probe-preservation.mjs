// Fresh inventory for this draft-only experiment; no historical fixed-count baseline.
import assert from 'node:assert/strict';
import {SITE_ID,ACCOUNT_ID,readOnlyApi,readToken,fingerprint,filesFromRows,runtimeFor,environmentFor} from '../treeforce-local/capture-production-inventory.mjs';
export {SITE_ID,readOnlyApi,readToken};
export async function captureCurrent(api,expectedDeployId,{readEnvironment=true}={}){
 const site=await api('sites/'+SITE_ID);assert.equal(site.account_id,ACCOUNT_ID);assert.equal(site.published_deploy?.id,expectedDeployId);assert.equal(site.published_deploy.locked,true);
 const deploy=await api('deploys/'+expectedDeployId),runtime=runtimeFor(deploy);
 assert(Array.isArray(deploy.available_functions)&&deploy.available_functions.length>0);
 assert.equal(new Set(deploy.available_functions.map(f=>f.n)).size,deploy.available_functions.length);
 for(const f of deploy.available_functions){assert(/^[a-z0-9-]+$/.test(f.n)&&/^[a-f0-9]{64}$/.test(f.d));for(const field of ['id','oid','a','c','r','rg','m','im','s','bd'])assert(f[field]!=null);}
 assert(Array.isArray(deploy.function_schedules));assert.equal(new Set(deploy.function_schedules.map(s=>s.name)).size,deploy.function_schedules.length);
 for(const s of deploy.function_schedules)assert(deploy.available_functions.some(f=>f.n===s.name)&&typeof s.cron==='string');
 const rows=[];let complete=false;
 for(let page=1;page<=100;page++){const batch=await api(`deploys/${expectedDeployId}/files?per_page=100&page=${page}`);assert(Array.isArray(batch));rows.push(...batch);if(batch.length<100){complete=true;break;}}
 assert(complete);const files=filesFromRows(rows);
 const base='accounts/'+ACCOUNT_ID+'/env',query='?site_id='+SITE_ID;
 const snippets=await api(`sites/${SITE_ID}/snippets`);
 let environment={verification:'No environment listing; release performs no existing-variable mutations.'};
 if(readEnvironment){
  const [allSite,siteFunctions,shared,sharedFunctions]=await Promise.all([api(base+query),api(base+query+'&scope=functions'),api(base),api(base+'?scope=functions')]);
  environment=environmentFor({site:allSite,siteFunctions,shared,sharedFunctions,buildSettings:site.build_settings});
 }
 const protectedKeys=['custom_domain','domain_aliases','force_ssl','password','password_context','sso_login','sso_login_context','processing_settings','repo','account_id','managed_dns','ssl','functions_config'];
 const settings=Object.fromEntries(protectedKeys.map(k=>[k,site[k]??null]));
 const end=await api('sites/'+SITE_ID);assert.equal(end.published_deploy?.id,expectedDeployId);assert.equal(end.published_deploy.locked,true);
 return {siteId:SITE_ID,deployId:expectedDeployId,functions:deploy.available_functions,schedules:deploy.function_schedules,runtime,files,environment,settingsHash:fingerprint(settings),snippetsHash:fingerprint(snippets)};
}
export function assertPreserved(actual,expected){assert.equal(fingerprint(actual),fingerprint(expected),'Live inventory/configuration changed');}
export function configurations(b){
 const overrides=new Set((b.runtime.functions_region_overrides||[]).map(x=>x.name));
 const route=r=>Object.fromEntries(Object.entries({pattern:r.p,literal:r.l,expression:r.e,methods:r.m,prefer_static:r.ps}).filter(([,v])=>v!=null));
 return Object.fromEntries(b.functions.map(f=>{const c={};for(const [from,to]of Object.entries({dn:'display_name',g:'generator',bd:'build_data',p:'priority',tr:'traffic_rules',vcpu:'vcpu',es:'event_subscriptions'}))if(f[from]!=null)c[to]=f[from];if(f.vcpu==null&&Object.hasOwn(f,'mo'))c.memory=f.mo;if(overrides.has(f.n))c.region=f.rgo??f.rg;if(f.ro)c.routes=f.ro.map(route);if(f.er)c.excluded_routes=f.er.map(route);return [f.n,c];}));
}
