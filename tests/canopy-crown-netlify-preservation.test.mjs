import {test} from 'node:test';import assert from 'node:assert/strict';
import {captureCurrent,assertPreserved,configurations,SITE_ID} from '../scripts/canopy-crown/netlify-probe-preservation.mjs';
const id='6b16ce9f44956f7af5898489';
function makeApi(){
 const functions=Array.from({length:70},(_,i)=>({n:'fn-'+i,d:'a'.repeat(64),id:'id'+i,oid:'o'+i,a:'account',c:'date',r:'nodejs22.x',rg:'us-east-2',m:1024,im:'stream',s:100,bd:{bootstrapVersion:'2.24.0'},ro:[{p:'/api/'+i,m:['GET']}]}));
 const deploy={id,site_id:SITE_ID,state:'ready',locked:true,context:'production',available_functions:functions,function_schedules:[{name:'fn-0',cron:'5 * * * *'}],edge_functions_present:false,server:null,database_migrations:{files:[]}};
 const site={id:SITE_ID,account_id:'69800888d1a3d0483003ae9e',published_deploy:{id,locked:true},build_settings:{}};
 const binding={key:'TREEFORCE89_DEV_DATABASE_URL',scopes:['functions'],is_secret:true,values:[{id:'binding',context:'production',context_parameter:null}]};
 const api=async endpoint=>{if(endpoint==='sites/'+SITE_ID)return structuredClone(site);if(endpoint==='deploys/'+id)return structuredClone(deploy);if(endpoint.includes('/files?'))return [{path:'/index.html',sha:'a'.repeat(40)}];if(endpoint.endsWith('/snippets'))return [];if(endpoint.includes('/env'))return endpoint.includes('site_id=')?[binding]:[];throw Error('Unexpected endpoint');};
 return {api,deploy,site};
}
test('draft inventory captures every current function and detects changes without a historical count',async()=>{
 const f=makeApi(),before=await captureCurrent(f.api,id);assert.equal(before.functions.length,70);assert.equal(Object.keys(configurations(before)).length,70);
 assertPreserved(await captureCurrent(f.api,id),before);
 f.deploy.available_functions[69].d='b'.repeat(64);assert.throws(()=>assertPreserved({...before,functions:f.deploy.available_functions},before));
});
test('draft inventory refuses unlocked publication and incomplete function metadata',async()=>{
 const f=makeApi();f.site.published_deploy.locked=false;await assert.rejects(captureCurrent(f.api,id));
 f.site.published_deploy.locked=true;delete f.deploy.available_functions[69].bd;await assert.rejects(captureCurrent(f.api,id));
});
