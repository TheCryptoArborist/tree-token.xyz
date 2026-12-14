// Owner-authorized isolated score rehearsal. Fresh full-site preservation release.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
assert.equal(process.env.CANOPY_PUBLISH_SETTLEMENT_TEST,'approved');
const dir='.netlify/canopy-settlement-test',pkg=JSON.parse(fs.readFileSync(dir+'/package.json')),zip=fs.readFileSync(pkg.path);assert.equal(createHash('sha256').update(zip).digest('hex'),pkg.sha256);
const fetchTimed=(url,options={})=>fetch(url,{...options,signal:options.signal??AbortSignal.timeout(20000)});
const token=readToken(),get=readOnlyApi(token);
async function waitForGitBuilds(){
 for(let attempt=0;attempt<60;attempt++){
  const active=[];let exhausted=false;
  for(let page=1;page<=1000;page++){
   const response=await fetchTimed(`https://api.netlify.com/api/v1/sites/${SITE_ID}/deploys?per_page=100&page=${page}`,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});assert(response.ok,'Cannot inspect queued builds');const rows=await response.json();assert(Array.isArray(rows));
   for(const d of rows)if(d.id!==candidateId&&d.build_id&&!['ready','error','rejected','canceled','cancelled','skipped'].includes(d.state))active.push({id:d.id,state:d.state});
   if(rows.length<100){exhausted=true;break;}
  }
  assert(exhausted,'Deployment listing did not exhaust');
  if(!active.length)return;
  console.log('Waiting for Git builds',active);await new Promise(r=>setTimeout(r,10000));
 }
 throw Error('Git builds remain active; publication refused');
}
let candidateId;
await waitForGitBuilds();
const site=await get('sites/'+SITE_ID),baseline=await captureCurrent(get,site.published_deploy.id,{readEnvironment:false});
fs.writeFileSync(dir+'/baseline.json',JSON.stringify(baseline,null,2));
const files={...baseline.files},changes={};
assert.equal(baseline.files['/assets/arborwing-r23/proportions-hd.png'],JSON.parse(fs.readFileSync('docs/canopy-crown/profile-live-inventory-20261210.json')).files['/assets/arborwing-r23/proportions-hd.png'],'Published emblem changed');

const {build}=await import('../../vendor/arcade-monthly/node_modules/esbuild/lib/main.js');
await build({entryPoints:['production/canopy-settlement-test/app.mjs'],outfile:dir+'/app.mjs',bundle:true,format:'esm',platform:'browser',external:['/assets/*','/scripts/*']});
const sources=Object.fromEntries(['index.html','app.mjs','style.css'].map(n=>['/canopy-settlement-test/'+n,'production/canopy-settlement-test/'+n]));
sources['/canopy-settlement-test/app.mjs']=dir+'/app.mjs';
assert.equal(baseline.functions.find(f=>f.n===pkg.name)?.d,JSON.parse(fs.readFileSync('docs/canopy-crown/settlement-test-inventory-20261211.json')).functions.find(f=>f.n===pkg.name).d,'Expected test backend');
for(const [target,source] of Object.entries(sources)){
 const expected=JSON.parse(fs.readFileSync('docs/canopy-crown/profile-live-inventory-20261210.json'));
 assert.equal(baseline.files[target],JSON.parse(fs.readFileSync('docs/canopy-crown/settlement-test-inventory-20261211.json')).files[target],'Unexpected test page baseline');
 const bytes=fs.readFileSync(source);changes[target]=bytes;files[target]=createHash('sha1').update(bytes).digest('hex');
}
for(const source of ['scripts/canopy-crown/profile-studio-access.mjs','scripts/canopy-crown/profile-entitlements.mjs','scripts/canopy-crown/domain.mjs'])assert.equal(createHash('sha1').update(fs.readFileSync(source)).digest('hex'),baseline.files['/'+source],'Existing reward dependency differs');
for(const target of ['/scripts/arcade-events/core.mjs','/scripts/profile-studio-access-v4.js'])assert.equal(createHash('sha1').update(fs.readFileSync(target.includes('profile-studio-access')?'production/canopy-profile-baseline/access.mjs':target.slice(1))).digest('hex'),baseline.files[target],'Existing dependency differs');
for(const target of ['/play/profile-studio/index.html','/scripts/tree-profile-studio-v21.js'])assert.equal(baseline.files[target],JSON.parse(fs.readFileSync('docs/canopy-crown/profile-live-inventory-20261210.json')).files[target],'Profile Studio changed');

async function write(endpoint,method,body){
 const create=`sites/${SITE_ID}/deploys?title=Canopy-settlement-test`;

 const upload=`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`;
 const file=endpoint.startsWith(`deploys/${candidateId}/files/`)?'/'+endpoint.split('/files/')[1]:null;
 assert((method==='POST'&&endpoint===create&&!candidateId)||(method==='PUT'&&candidateId&&(endpoint===upload||Object.hasOwn(changes,file)))||(method==='POST'&&candidateId&&endpoint===`deploys/${candidateId}/lock`));
 const r=await fetchTimed('https://api.netlify.com/api/v1/'+endpoint,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':method==='POST'?'application/json':'application/octet-stream'},body:method==='POST'?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});assert(r.ok,'Draft operation HTTP '+r.status);return r.json();
}
const report={date:'2026-12-11',sourceCommit:process.env.GITHUB_SHA||null,scope:'Organizer-only database test using isolated tables and synthetic records; no transfers or grants.',environmentVerification:'No environment changes or secret reads.',baselineId:baseline.deployId,baselinePaths:Object.keys(baseline.files).length,baselineFunctions:baseline.functions.length,baselineSchedules:baseline.schedules.length,productionChanged:false};
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
try{
 let d=await write(`sites/${SITE_ID}/deploys?title=Canopy-settlement-test`,'POST',{draft:false,async:false,branch:baseline.runtime.branch,commit_ref:process.env.GITHUB_SHA,files,functions:{...Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),[pkg.name]:pkg.sha256},functions_config:{...configurations(baseline),[pkg.name]:{...configurations(baseline)[pkg.name],build_data:pkg.buildData}},function_schedules:baseline.schedules});
 assert(/^[a-f0-9]{24}$/.test(d.id)&&d.id!==baseline.deployId&&d.site_id===SITE_ID);candidateId=d.id;report.candidateId=d.id;save();
 assert.equal(d.required_edge_functions.length,0);assert.equal(d.required_server.length,0);
 assert(d.required_functions.every(hash=>hash===pkg.sha256),'Existing function upload forbidden');
 if(d.required_functions.length)await write(`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`,'PUT',zip);
 for(const hash of d.required){const file=Object.keys(changes).find(p=>files[p]===hash);assert(file,'Existing static upload forbidden');await write(`deploys/${candidateId}/files/${file.slice(1)}`,'PUT',changes[file]);}
 for(let i=0;i<120;i++){d=await get('deploys/'+candidateId);if(d.state==='ready')break;assert(!['error','rejected','canceled'].includes(d.state));await new Promise(r=>setTimeout(r,1000));}
 assert.equal(d.state,'ready');assert.equal(d.context,'production');assert.equal(d.available_functions.length,baseline.functions.length);assert.deepEqual(d.function_schedules,baseline.schedules);
 for(const old of baseline.functions.filter(f=>f.n!==pkg.name)){const f={...d.available_functions.find(f=>f.n===old.n)};for(const [override,effective] of [['mo','m'],['rgo','rg']])if(!Object.hasOwn(old,override)&&f[override]===old[effective])delete f[override];assert.deepEqual(f,old,'Existing backend changed: '+old.n);}
 for(const [key,value] of Object.entries(baseline.runtime))assert.deepEqual(d[key],value,'Runtime changed: '+key);
 const actualFiles={};for(let page=1;page<100;page++){const rows=await get(`deploys/${candidateId}/files?per_page=100&page=${page}`);for(const row of rows)actualFiles[row.path]=row.sha;if(rows.length<100)break;}assert.deepEqual(actualFiles,files);
 const origin=`https://${candidateId}--tree-token.netlify.app`;report.url=origin+'/canopy-settlement-test/';
 const html=await fetchTimed(report.url);assert.equal(html.status,200);assert((await html.text()).includes('Organizer database test'));
 for(const file of Object.keys(changes)){const r=await fetchTimed(origin+file);assert.equal(r.status,200,file);const bytes=Buffer.from(await r.arrayBuffer());if(!file.endsWith('.html'))assert.equal(createHash('sha1').update(bytes).digest('hex'),files[file],file);}
 report.staticAssetsVerified=Object.keys(changes).length;report.existingFunctionsPreserved=baseline.functions.length;report.schedulesPreserved=baseline.schedules.length;report.addedFunction=pkg.name;assert.equal(d.available_functions.find(f=>f.n===pkg.name).d,pkg.sha256);save();
 await waitForGitBuilds();assertPreserved(await captureCurrent(get,baseline.deployId,{readEnvironment:false}),baseline);
 await write(`deploys/${candidateId}/lock`,'POST',{});
 report.productionChanged=true;save();
 const live=await captureCurrent(get,candidateId,{readEnvironment:false});
 assert.deepEqual(live.files,files);assert.deepEqual(live.functions,d.available_functions);assert.deepEqual(live.schedules,baseline.schedules);assert.deepEqual(live.runtime,baseline.runtime);
 for(const key of ['environment','settingsHash','snippetsHash'])assert.deepEqual(live[key],baseline[key],key+' changed');
 fs.writeFileSync(dir+'/published-inventory.json',JSON.stringify(live,null,2));
 report.url='https://tree-token.xyz/canopy-settlement-test/';
 const page=await fetchTimed(report.url);assert.equal(page.status,200);assert((await page.text()).includes('Organizer database test'));
 const status=await fetchTimed('https://tree-token.xyz/.netlify/functions/canopy-settlement-test?action=status');assert.equal(status.status,401);report.signedOutDenied=true;
 report.changedPaths=Object.keys(changes);report.publishedLocked=true;report.existingSitePreserved=true;save();
}catch(error){
 if(!report.productionChanged){assertPreserved(await captureCurrent(get,baseline.deployId,{readEnvironment:false}),baseline);report.productionPreserved=true;}
 report.failure=error.message;save();throw error;
}
console.log(JSON.stringify(report));
