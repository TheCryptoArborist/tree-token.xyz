// Add the player identity to the separately hosted game. Preserve all game code.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {canonical} from './release-preserved-production.mjs';
import {ACCOUNT_ID} from './release-arcade-cutoff.mjs';
const siteId='f054a440-1ff7-4fac-85da-3b8b9afcf8b0',baseline='6af476c7b4ee6dbea04b65a7';
const game='/play/canopy-breaker/',page=game+'index.html',root='production/tree-community-static';
const hash=b=>createHash('sha1').update(b).digest('hex');
const same=(a,b,key)=>assert(canonical(a)===canonical(b),key+' mismatch');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const site='sites/'+siteId;
let id;
const token=process.env.NETLIFY_AUTH_TOKEN;
assert(token&&/^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA));
async function api(path,method='GET',body){
 const binary=method==='PUT';
 assert(method==='GET'||(method==='POST'&&(path===site+'/deploys'||(id&&path==='deploys/'+id+'/lock')))||(id&&binary&&path.startsWith('deploys/'+id+'/files/')));
 const r=await fetch('https://api.netlify.com/api/v1/'+path,{method,redirect:'error',signal:AbortSignal.timeout(45000),
  headers:{Authorization:'Bearer '+token,'content-type':binary?'application/octet-stream':'application/json'},
  body:binary?body:JSON.stringify(body)});
 assert(r.ok,'Netlify HTTP '+r.status+' for '+method);
 return r.json();
}
async function files(deploy){
 const rows=await api('deploys/'+deploy+'/files?per_page=100');
 assert(rows.length<100&&rows.every(f=>f.path.startsWith('/')&&/^[a-f0-9]{40}$/.test(f.sha)));
 return Object.fromEntries(rows.map(f=>[f.path,f.sha]));
}
async function current(expected){
 const s=await api(site);
 assert(s.account_id===ACCOUNT_ID&&s.published_deploy.id===expected&&s.published_deploy.locked&&!s.build_settings?.repo_url);
 const history=await api(site+'/deploys?per_page=100');
 assert(history.every(d=>['ready','error','rejected','canceled'].includes(d.state)),'Concurrent deploy or pending game upload');
}
export function functionsConfig(deploy) {
  const regionOverrides = new Set((deploy.functions_region_overrides || []).map(row => row.name));
  const route = r => Object.fromEntries(Object.entries({ pattern: r.p, literal: r.l, expression: r.e,
    methods: r.m, prefer_static: r.ps }).filter(([, value]) => value != null));
  return Object.fromEntries(deploy.available_functions.map(f => {
    const config = {};
    for (const [from, to] of Object.entries({ dn: 'display_name', g: 'generator', bd: 'build_data',
      p: 'priority', tr: 'traffic_rules', vcpu: 'vcpu', es: 'event_subscriptions' })) if (f[from] != null) config[to] = f[from];
    if (f.vcpu == null && Object.hasOwn(f, 'mo')) config.memory = f.mo;
    if (regionOverrides.has(f.n)) config.region = f.rgo ?? f.rg;
    if (f.ro) config.routes = f.ro.map(route);
    if (f.er) config.excluded_routes = f.er.map(route);
    return [f.n, config];
  }));
}
const original=await api('deploys/'+baseline);
assert(original.site_id===siteId&&original.locked&&original.state==='ready'&&!original.edge_functions_present);
const [fn]=original.available_functions;
assert(original.available_functions.length===1&&fn.n==='breaker-access'&&fn.d&&original.function_schedules.length===0);
const before=await files(baseline);
console.log('Static inventory',Object.keys(before));
assert.equal(Object.keys(before).length,13);
assert.equal(before[page],'ed99db4f03d7a752ca280b345cd117ebcba30d6e');
const changes={[page]:await readFile(root+page)};
const html=changes[page].toString(),script='<script type="module" src="/scripts/breaker-player.js"></script>';
assert.equal(hash(html.replace(script,'')),before[page]);
for(const p of ['/scripts/breaker-player.js','/play/grove-chess/tree-player.js','/scripts/tree-avatar.js']){
 assert(!Object.hasOwn(before,p));
 changes[p]=await readFile(p.startsWith('/play/')?p.slice(1):root+p);
}
const after={...before,...Object.fromEntries(Object.entries(changes).map(([k,b])=>[k,hash(b)]))};
async function delivery(origin,paths){
 for(const path of paths){
  const response=await fetch(origin+(path===page?game:path),{redirect:'error',signal:AbortSignal.timeout(20000)});
  assert(response.ok&&hash(Buffer.from(await response.arrayBuffer()))===after[path],'Unexpected public bytes '+path);
 }
}
const tree='https://tree-token.xyz';
await delivery(tree,Object.keys(changes).slice(1));
await current(baseline);
const candidate=await api(site+'/deploys','POST',{files:after,functions:{[fn.n]:fn.d},functions_config:functionsConfig(original),
 function_schedules:[],branch:original.branch,draft:false,async:false,commit_ref:process.env.GITHUB_SHA});
assert(candidate.site_id===siteId&&candidate.id!==baseline&&/^[0-9a-f]{24}$/.test(candidate.id)&&!candidate.published_at);
id=candidate.id;
console.log('Game candidate',id);
assert.equal(candidate.required_functions?.length||0,0);
for(const digest of candidate.required||[]){
 const p=Object.keys(changes).find(k=>after[k]===digest);
 assert(p);await api('deploys/'+id+'/files'+p,'PUT',changes[p]);
}
async function verify(published){
 const d=await api('deploys/'+id);
 assert(d.site_id===siteId&&d.state==='ready'&&!!d.published_at===published);
 assert.equal(d.available_functions.length,1);
 const record={...d.available_functions[0]};
 for(const [a,b] of [['mo','m'],['rgo','rg']])if(!Object.hasOwn(fn,a)&&record[a]===fn[b])delete record[a];
 same(record,fn,'Complete access function');
 for(const k of ['branch','context','functions_region','functions_region_overrides','database_branch_id','blobs_region','framework','edge_functions_present','server','database_migrations','function_schedules'])
  same(d[k]??null,original[k]??null,k);
 same(await files(id),after,'Full game inventory');
 await current(published?id:baseline);
}
for(let i=0;i<60;i++){
 const d=await api('deploys/'+id);
 if(d.state==='ready')break;
 assert(d.state!=='error');await sleep(1000);
}
await verify(false);
await delivery('https://'+id+'--canopy-breaker.netlify.app',Object.keys(changes));
await verify(false);
await api('deploys/'+id+'/lock','POST');
await verify(true);
await delivery(tree,Object.keys(changes));
console.log('Verified live Canopy Breaker',JSON.stringify({baseline,id,files:after,accessFunctionPreserved:true,locked:true,source:process.env.GITHUB_SHA}));
