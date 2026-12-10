import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import { SITE_ID, ACCOUNT_ID, functionsConfig, validateBackend, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { compareCompleteBackend, waitForReleaseBuilds } from './release-tree-earn-v2-add.mjs';

const baselineID='6b1976498d9c922714abee89';
const approvedHead='c59b4f64316c1ea4437bec4999bce762ae438468';
const tag='Arboretum Coming Soon PR 382 '+approvedHead;
const sitePath='sites/'+SITE_ID;
const token=process.env.NETLIFY_AUTH_TOKEN;
assert(token,'Existing Netlify release credential is unavailable.');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>createHash('sha1').update(b).digest('hex');
const root='production/arboretum-approved-overlay';
const paths=['/index.html','/play/index.html','/scripts/homepage-refresh.js','/styles/homepage-refresh.css', ...['boom','emblem','seedling','victory'].map(s=>'/assets/arboretum-home/'+s+'.webp')];
const rows=JSON.parse(fs.readFileSync(root+'/overlay-manifest.json','utf8')).files;
assert.deepEqual(rows.map(x=>x.path).sort(),paths.sort());
for(const row of rows){row.bytes=fs.readFileSync(root+row.path);assert.equal(sha(row.bytes),row.afterSha1,row.path)}
assert(rows.find(x=>x.path==='/scripts/homepage-refresh.js').bytes.includes("state: 'coming', startsAt: null, entryUrl: null"));
async function api(p,method='GET',body){
 const binary=Buffer.isBuffer(body);
 const res=await fetch('https://api.netlify.com/api/v1/'+p,{method,redirect:'error',signal:AbortSignal.timeout(60000),headers:{Authorization:'Bearer '+token,'Content-Type':binary?'application/octet-stream':'application/json'},body:body===undefined?undefined:binary?body:JSON.stringify(body)});
 assert(res.ok,'Netlify '+method+' '+p.split('?')[0]+' returned '+res.status);
 const t=await res.text();return t?JSON.parse(t):null;
}
async function siteIs(id){
 const s=await api(sitePath);assert.equal(s.id,SITE_ID);assert.equal(s.account_id,ACCOUNT_ID);assert.equal(s.custom_domain,'tree-token.xyz');
 assert.equal(s.published_deploy.id,id,'Published deploy changed');assert.equal(s.published_deploy.locked,true,'Published deploy is not locked');
}
async function inventory(id){
 const out={};for(let n=1;n<=100;n++){
 const list=await api('deploys/'+id+'/files?per_page=100&page='+n); assert(Array.isArray(list));
 for(const x of list){assert(x.path.startsWith('/')&&!Object.hasOwn(out,x.path));assert.match(x.sha,/^[a-f0-9]{40}$/);out[x.path]=x.sha}
 if(list.length<100){assert(Object.keys(out).length>8);return out}
 }throw Error('Truncated static inventory');
}
const readDeploy=id=>api(sitePath+'/deploys/'+id);
const mode=process.argv[2];
assert(['stage','publish'].includes(mode));
await siteIs(baselineID);
const before=await readDeploy(baselineID);assert.equal(before.state,'ready');validateBackend(before);
assert.equal(before.available_functions.length,64);assert.equal(before.function_schedules.length,5);
const baseFiles=await inventory(baselineID);
// The approved capture was of HTTP-served bytes. Keep both independent
// hash pins. Only the repository's exact, terminal delivery snippet may differ.
const storedHTMLBefore={
 '/index.html':'b25042794e15d443028959f993edab4e059fac64',
 '/play/index.html':'9348e927c9f3458c2c25960979256a573eace283',
};
const files={...baseFiles};
for(const row of rows){assert.equal(files[row.path]??null,storedHTMLBefore[row.path]??row.beforeSha1,'Unexpected live inventory digest '+row.path);files[row.path]=row.afterSha1}
const aid=id=>'https://'+id+'--tree-token.netlify.app';
async function verifyCandidate(id,published=false){
 const d=await readDeploy(id);assert.equal(d.id,id);assert.equal(d.title,tag);assert.equal(d.state,'ready');
 if(!published) assert(!d.published_at);
 else assert(d.published_at&&d.locked);
 compareCompleteBackend(d,before);
 assert.deepEqual(await inventory(id),files,'Candidate differs from base plus 8 paths');
}
async function deliveryRead(url) {
 for(let i=0;i<3;i++){
   try{return await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000)})}
   catch(e){if(i===2)throw new Error('Could not fetch reviewed delivery URL '+url,{cause:e});await sleep(800*(i+1));}
 }
}
async function delivery(origin,expected){
 await Promise.all(rows.map(async row=>{
 const p=row.path.replace(/index\.html$/,'');
 const response=await deliveryRead(origin+p);
 const digest=expected?row.afterSha1:row.beforeSha1;
 if(digest===null){assert.equal(response.status,404,p);return}
 assert.equal(response.status,200,p);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(storedHTMLBefore[row.path]) {
   if(!expected) assert.equal(sha(bytes),digest,'Captured HTTP delivery changed: '+p);
   const stored=expected?digest:storedHTMLBefore[row.path];
   assert.equal(sha(storedPlayHTML(bytes,stored)),stored,'Unexpected stored HTML: '+p);
 } else assert.equal(sha(bytes),digest,'Unexpected HTTP delivery bytes: '+p);
 }));
}
console.log('Stored inventory matches all eight approved path expectations.');
await delivery('https://tree-token.xyz',false);
if(mode==='stage'){
 await waitForReleaseBuilds(api,undefined,{attempts:19});await siteIs(baselineID);
 assert.deepEqual(await inventory(baselineID),baseFiles);
 const recent=await api(sitePath+'/deploys?per_page=100');
 assert(Array.isArray(recent));
 assert(!recent.some(d=>d.title===tag),'A candidate from a previous attempt exists; inspect it before retrying.');
 const d=await api(sitePath+'/deploys?title='+encodeURIComponent(tag),'POST',{
  files,functions:Object.fromEntries(before.available_functions.map(f=>[f.n,f.d])),
  functions_config:functionsConfig(before),function_schedules:before.function_schedules,draft:false,async:false,branch:before.branch,commit_ref:approvedHead,
 });
 assert.match(d.id,/^[a-f0-9]{24}$/);assert.notEqual(d.id,baselineID);assert(!d.published_at);
 for(const k of ['required_functions','required_edge_functions','required_server'])assert.deepEqual(d[k],[],k);
 assert(Array.isArray(d.required));assert.equal(new Set(d.required).size,d.required.length);
 for(const digest of d.required)assert(rows.some(f=>f.afterSha1===digest),'Upload required for an unrelated file');
 for(const digest of d.required){const f=rows.find(f=>f.afterSha1===digest);await api('deploys/'+d.id+'/files'+f.path,'PUT',f.bytes)}
 for(let i=0;i<100;i++){const status=await readDeploy(d.id);if(status.state==='ready')break;assert(!['error','rejected','canceled'].includes(status.state));await sleep(2000)}
 await verifyCandidate(d.id);await delivery(aid(d.id),true);await siteIs(baselineID);
 fs.appendFileSync(process.env.GITHUB_OUTPUT,'candidate='+d.id+'\n');
 console.log('Checked candidate '+d.id+' — '+Object.keys(baseFiles).length+' base files; 64 exact function records and five schedules.');
}else{
 const id=process.env.ARB382_CANDIDATE;assert.match(id,/^[a-f0-9]{24}$/);assert.notEqual(id,baselineID);
 await waitForReleaseBuilds(api,id,{attempts:19});await verifyCandidate(id);await delivery(aid(id),true);await siteIs(baselineID);
 assert.deepEqual(await inventory(baselineID),baseFiles);await siteIs(baselineID);
 await api('deploys/'+id+'/lock','POST');
 await siteIs(id);await verifyCandidate(id,true);await delivery('https://tree-token.xyz',true);
 console.log('Verified published deploy '+id);
}
