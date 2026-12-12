// Owner-authorized publication of the read-only review only. Fresh full-site preservation release.
import {addArcadeSignIn} from './add-arcade-signin-entry.mjs';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
assert.equal(process.env.CANOPY_PUBLISH_SIGNIN_FIX,'approved');
const dir='.netlify/canopy-signin-fix';fs.mkdirSync(dir,{recursive:true});
const token=readToken(),get=readOnlyApi(token);
async function waitForGitBuilds(){
 for(let attempt=0;attempt<60;attempt++){
  const active=[];let exhausted=false;
  for(let page=1;page<=1000;page++){
   const response=await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}/deploys?per_page=100&page=${page}`,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(30000)});assert(response.ok,'Cannot inspect queued builds');const rows=await response.json();assert(Array.isArray(rows));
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
const site=await get('sites/'+SITE_ID),baseline=await captureCurrent(get,site.published_deploy.id);
fs.writeFileSync(dir+'/baseline.json',JSON.stringify(baseline,null,2));
const files={...baseline.files},changes={};
const expectedAssets={"/canopy-wallet-review/app.mjs": "2a66d222ffa0cb1c998a8b1afcd5138c81343b2e", "/canopy-wallet-review/style.css": "3b8ab96d62609e61016446db74b33f10cadd523d"};
for(const [target,oldHash] of Object.entries(expectedAssets)){
 assert.equal(baseline.files[target],oldHash,'Review asset changed; inspect drift');
 changes[target]=fs.readFileSync('release/canopy-wallet-hosted/'+target.split('/').at(-1));
}
const pageResponse=await fetch('https://tree-token.xyz/play/',{signal:AbortSignal.timeout(30000)});assert(pageResponse.ok);
const served=await pageResponse.text();
const withoutSnippet=served.replace(/<script id="tree-arcade-arboretum-link">[\s\S]*?<\/script>/g,'');
const original=[served,withoutSnippet].find(html=>createHash('sha1').update(html).digest('hex')===baseline.files['/play/index.html']);
assert(original,'Live Arcade HTML does not match captured static inventory; inspect before release');
changes['/play/index.html']=Buffer.from(addArcadeSignIn(original));
for(const file of ['/scripts/arcade-signin-entry.mjs','/styles/arcade-signin-entry.css']){assert(!baseline.files[file],'Navigation asset already exists');changes[file]=fs.readFileSync(file.slice(1));}
for(const [file,bytes] of Object.entries(changes))files[file]=createHash('sha1').update(bytes).digest('hex');
async function write(endpoint,method,body){
 const create=`sites/${SITE_ID}/deploys?title=Arcade-and-Canopy-clear-sign-in`;
 const file=endpoint.startsWith(`deploys/${candidateId}/files/`)?'/'+endpoint.split('/files/')[1]:null;
 assert((method==='POST'&&endpoint===create&&!candidateId)||(method==='PUT'&&candidateId&&Object.hasOwn(changes,file))||(method==='POST'&&candidateId&&endpoint===`deploys/${candidateId}/lock`));
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':method==='POST'?'application/json':'application/octet-stream'},body:method==='POST'?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});assert(r.ok,'Draft operation HTTP '+r.status);return r.json();
}
const report={date:'2026-12-10',sourceCommit:process.env.GITHUB_SHA||null,scope:'Clear shared sign-in navigation on Arcade and Canopy; existing wallet and backend code preserved.',baselineId:baseline.deployId,baselinePaths:Object.keys(baseline.files).length,baselineFunctions:baseline.functions.length,baselineSchedules:baseline.schedules.length,productionChanged:false};
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
try{
 let d=await write(`sites/${SITE_ID}/deploys?title=Arcade-and-Canopy-clear-sign-in`,'POST',{draft:false,async:false,branch:baseline.runtime.branch,commit_ref:process.env.GITHUB_SHA,files,functions:Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),functions_config:configurations(baseline),function_schedules:baseline.schedules});
 assert(/^[a-f0-9]{24}$/.test(d.id)&&d.id!==baseline.deployId&&d.site_id===SITE_ID);candidateId=d.id;report.candidateId=d.id;save();
 assert.equal(d.required_edge_functions.length,0);assert.equal(d.required_server.length,0);
 assert.equal(d.required_functions.length,0,'All backend uploads forbidden');
 for(const hash of d.required){const file=Object.keys(changes).find(p=>files[p]===hash);assert(file,'Existing static upload forbidden');await write(`deploys/${candidateId}/files/${file.slice(1)}`,'PUT',changes[file]);}
 for(let i=0;i<120;i++){d=await get('deploys/'+candidateId);if(d.state==='ready')break;assert(!['error','rejected','canceled'].includes(d.state));await new Promise(r=>setTimeout(r,1000));}
 assert.equal(d.state,'ready');assert.equal(d.context,'production');assert.equal(d.available_functions.length,baseline.functions.length);assert.deepEqual(d.function_schedules,baseline.schedules);
 for(const old of baseline.functions){const f={...d.available_functions.find(f=>f.n===old.n)};for(const [override,effective] of [['mo','m'],['rgo','rg']])if(!Object.hasOwn(old,override)&&f[override]===old[effective])delete f[override];assert.deepEqual(f,old,'Existing backend changed: '+old.n);}
 for(const [key,value] of Object.entries(baseline.runtime))assert.deepEqual(d[key],value,'Runtime changed: '+key);
 const actualFiles={};for(let page=1;page<100;page++){const rows=await get(`deploys/${candidateId}/files?per_page=100&page=${page}`);for(const row of rows)actualFiles[row.path]=row.sha;if(rows.length<100)break;}assert.deepEqual(actualFiles,files);
 const origin=`https://${candidateId}--tree-token.netlify.app`;report.url=origin+'/canopy-wallet-review/';
 const response=await fetch(origin+'/.netlify/functions/'+'canopy-wallet-review'+'?action=status');assert.equal(response.status,200);const view=await response.json();assert.equal(view.review.readOnly,true);assert.equal(view.review.sessionVerified,false);assert.equal(view.review.canonicalLoginRequired,true);assert(Object.values(view.capabilities).every(v=>v===false));
 assert.equal((await fetch(origin+'/.netlify/functions/'+'canopy-wallet-review',{method:'POST'})).status,405);
 const html=await fetch(report.url);assert.equal(html.status,200);assert((await html.text()).includes('READ-ONLY REVIEW'));
 for(const file of Object.keys(changes)){const r=await fetch(origin+file);assert.equal(r.status,200,file);const bytes=Buffer.from(await r.arrayBuffer());if(!file.endsWith('.html'))assert.equal(createHash('sha1').update(bytes).digest('hex'),files[file],file);}
 report.staticAssetsVerified=Object.keys(changes).length;report.existingFunctionsPreserved=baseline.functions.length;report.schedulesPreserved=baseline.schedules.length;report.mutationsBlocked=true;report.signedOutStatusPassed=true;report.realWalletSignInTested=false;save();
 // Verify server credentials and the existing lookup reject an unknown session.
 const invalid=await fetch(origin+'/.netlify/functions/'+'canopy-wallet-review',{headers:{Origin:'https://tree-token.xyz',Authorization:'Bearer '+'0'.repeat(64)}});assert.equal(invalid.status,401,'Existing server session lookup unavailable');
 await waitForGitBuilds();assertPreserved(await captureCurrent(get,baseline.deployId),baseline);
 await write(`deploys/${candidateId}/lock`,'POST',{});
 report.productionChanged=true;save();
 const live=await captureCurrent(get,candidateId);
 assert.deepEqual(live.files,files);assert.deepEqual(live.functions,d.available_functions);assert.deepEqual(live.schedules,baseline.schedules);assert.deepEqual(live.runtime,baseline.runtime);
 for(const key of ['environment','settingsHash','snippetsHash'])assert.deepEqual(live[key],baseline[key],key+' changed');
 fs.writeFileSync(dir+'/published-inventory.json',JSON.stringify(live,null,2));
 report.url='https://tree-token.xyz/canopy-wallet-review/';
 const page=await fetch(report.url);assert.equal(page.status,200);assert((await page.text()).includes('READ-ONLY REVIEW'));
 const status=await fetch('https://tree-token.xyz/.netlify/functions/'+'canopy-wallet-review');assert.equal(status.status,200);const publicView=await status.json();assert.equal(publicView.review.canonicalLoginRequired,false);assert.equal(publicView.review.sessionVerified,false);assert(Object.values(publicView.capabilities).every(v=>v===false));
 assert.equal((await fetch('https://tree-token.xyz/.netlify/functions/'+'canopy-wallet-review',{method:'POST'})).status,405);
 assert.equal((await fetch('https://tree-token.xyz/.netlify/functions/'+'canopy-wallet-review',{headers:{Authorization:'Bearer '+'0'.repeat(64)}})).status,401);
 report.publishedLocked=true;report.liveSignedOutCheckPassed=true;report.changedPaths=Object.keys(changes).filter(p=>baseline.files[p]);report.addedPaths=Object.keys(changes).filter(p=>!baseline.files[p]);report.existingSitePreserved=true;save();
}catch(error){
 if(!report.productionChanged){assertPreserved(await captureCurrent(get,baseline.deployId),baseline);report.productionPreserved=true;}
 report.failure=error.message;save();throw error;
}
console.log(JSON.stringify(report));
