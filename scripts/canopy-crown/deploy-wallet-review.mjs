// Creates only a draft on the existing site. No publication, settings or database mutation API.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
const dir='.netlify/canopy-wallet-review',pkg=JSON.parse(fs.readFileSync(dir+'/package.json'));
const token=readToken(),get=readOnlyApi(token),site=await get('sites/'+SITE_ID),baseline=await captureCurrent(get,site.published_deploy.id);
const files={...baseline.files},changes={};
function walk(local,remote){for(const entry of fs.readdirSync(local,{withFileTypes:true})){const p=local+'/'+entry.name,r=remote+'/'+entry.name;if(entry.isDirectory())walk(p,r);else{assert(!Object.hasOwn(files,r),'Review path already exists; inspect before replacing');const bytes=fs.readFileSync(p);changes[r]=bytes;files[r]=createHash('sha1').update(bytes).digest('hex');}}}
walk('release/canopy-wallet-hosted','/canopy-wallet-review');
assert(baseline.files['/assets/arcade/arcade-growth-wallet.js'],'Existing Arcade bridge required');
assert(!baseline.functions.some(f=>f.n===pkg.name));
const zip=fs.readFileSync(pkg.path);assert.equal(createHash('sha256').update(zip).digest('hex'),pkg.sha256);
let candidateId;
async function write(endpoint,method,body){
 const create=`sites/${SITE_ID}/deploys?title=Canopy-wallet-read-only-review`;
 const upload=`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`;
 const file=endpoint.startsWith(`deploys/${candidateId}/files/`)?'/'+endpoint.split('/files/')[1]:null;
 assert((method==='POST'&&endpoint===create&&!candidateId)||(method==='PUT'&&candidateId&&(endpoint===upload||Object.hasOwn(changes,file))));
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':method==='POST'?'application/json':'application/octet-stream'},body:method==='POST'?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});assert(r.ok,'Draft operation HTTP '+r.status);return r.json();
}
const report={date:'2026-12-09',sourceCommit:process.env.GITHUB_SHA||null,scope:'Read-only wallet review draft; real shared-session acceptance requires the canonical domain. No tournament database or organizer acceptance.',baselineId:baseline.deployId,baselinePaths:Object.keys(baseline.files).length,baselineFunctions:baseline.functions.length,baselineSchedules:baseline.schedules.length,productionChanged:false,packageSha256:pkg.sha256};
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
try{
 let d=await write(`sites/${SITE_ID}/deploys?title=Canopy-wallet-read-only-review`,'POST',{draft:true,async:false,branch:'canopy-wallet-read-review',files,functions:{...Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),[pkg.name]:pkg.sha256},functions_config:{...configurations(baseline),[pkg.name]:{build_data:pkg.buildData}},function_schedules:baseline.schedules});
 assert(/^[a-f0-9]{24}$/.test(d.id)&&d.id!==baseline.deployId&&d.site_id===SITE_ID);candidateId=d.id;report.candidateId=d.id;save();
 assert.equal(d.required_edge_functions.length,0);assert.equal(d.required_server.length,0);
 assert(d.required_functions.every(hash=>hash===pkg.sha256),'Existing function upload forbidden');
 for(const hash of d.required){const file=Object.keys(changes).find(p=>files[p]===hash);assert(file,'Existing static upload forbidden');await write(`deploys/${candidateId}/files/${file.slice(1)}`,'PUT',changes[file]);}
 if(d.required_functions.length)await write(`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`,'PUT',zip);
 for(let i=0;i<120;i++){d=await get('deploys/'+candidateId);if(d.state==='ready')break;assert(!['error','rejected','canceled'].includes(d.state));await new Promise(r=>setTimeout(r,1000));}
 assert.equal(d.state,'ready');assert.notEqual(d.context,'production');assert.equal(d.available_functions.length,baseline.functions.length+1);assert.deepEqual(d.function_schedules,baseline.schedules);
 for(const old of baseline.functions){const next=d.available_functions.find(f=>f.n===old.n);assert(next);for(const key of Object.keys(old))assert.deepEqual(next[key],old[key],'Backend field changed: '+old.n+'.'+key);}
 const actualFiles={};for(let page=1;page<100;page++){const rows=await get(`deploys/${candidateId}/files?per_page=100&page=${page}`);for(const row of rows)actualFiles[row.path]=row.sha;if(rows.length<100)break;}assert.deepEqual(actualFiles,files);
 const origin=`https://${candidateId}--tree-token.netlify.app`;report.url=origin+'/canopy-wallet-review/';
 const response=await fetch(origin+'/.netlify/functions/'+pkg.name+'?action=status');assert.equal(response.status,200);const view=await response.json();assert.equal(view.review.readOnly,true);assert.equal(view.review.sessionVerified,false);assert.equal(view.review.canonicalLoginRequired,true);assert(Object.values(view.capabilities).every(v=>v===false));
 assert.equal((await fetch(origin+'/.netlify/functions/'+pkg.name,{method:'POST'})).status,405);
 const html=await fetch(report.url);assert.equal(html.status,200);assert((await html.text()).includes('READ-ONLY REVIEW'));
 for(const file of Object.keys(changes)){const r=await fetch(origin+file);assert.equal(r.status,200,file);const bytes=Buffer.from(await r.arrayBuffer());if(!file.endsWith('.html'))assert.equal(createHash('sha1').update(bytes).digest('hex'),files[file],file);}
 report.staticAssetsVerified=Object.keys(changes).length;report.existingBackendRecordsPreserved=true;report.mutationsBlocked=true;report.signedOutStatusPassed=true;report.realWalletSignInTested=false;save();
}finally{assertPreserved(await captureCurrent(get,baseline.deployId),baseline);report.productionPreserved=true;save();}
console.log(JSON.stringify(report));
