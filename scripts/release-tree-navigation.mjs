import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as navigation from './tree-navigation-delivery.mjs';
import {SITE_ID, ACCOUNT_ID, functionsConfig, storedPlayHTML, validateBackend} from './release-arcade-cutoff.mjs';
import {compareCompleteBackend, waitForReleaseBuilds} from './release-tree-earn-v2-add.mjs';

const profile = process.argv[3] || 'navigation';
assert(['navigation', 'victory-rewards', 'native-victory-buy', 'canopy-dash', 'win-crypto'].includes(profile));
const isRewards = profile === 'victory-rewards';
const isNativeBuy = profile === 'native-victory-buy';
const isDash = profile === 'canopy-dash';
const dash = isDash ? await import('./canopy-dash-delivery.mjs') : null;
const pack = dash?.functionPackage();
const isWinCrypto = profile === 'win-crypto';
const { baseline, delivery, source } = isWinCrypto ? await import('./win-crypto-delivery.mjs') : isDash ? dash : isNativeBuy
  ? await import('./tree-native-victory-buy-delivery.mjs') : isRewards
  ? await import('./tree-victory-rewards-delivery.mjs') : navigation;
const entries = delivery();
const mode = process.argv[2];
assert(['prepare','publish'].includes(mode));
const statePath = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'tree-' + profile + '-candidate.json');
const sitePath = 'sites/' + SITE_ID;
const title = (isWinCrypto ? 'Win Crypto Command Center ' : isDash ? 'Canopy Dash Challenge ' : isNativeBuy ? 'Native TREE VICTORY purchases PR 369 ' : isRewards ? 'TREE Earn and VICTORY PRs 367 and 368 ' : 'TREE homepage and Command Center PR 366 ') + source;
const sha = value => createHash('sha1').update(value).digest('hex');
const token = process.env.NETLIFY_AUTH_TOKEN;
assert(token);
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function api(endpoint, method='GET', body) {
  const binary = Buffer.isBuffer(body);
  const response = await fetch('https://api.netlify.com/api/v1/' + endpoint, {
    method, redirect:'error', signal:AbortSignal.timeout(60000),
    headers:{Authorization:'Bearer ' + token, 'Content-Type':binary?'application/octet-stream':'application/json'},
    body:binary?body:JSON.stringify(body)
  });
  assert(response.ok, 'Netlify ' + method + ' ' + endpoint.split('?')[0] + ' returned ' + response.status);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function current(id) {
  const site = await api(sitePath);
  assert.equal(site.id,SITE_ID);
  assert.equal(site.account_id,ACCOUNT_ID);
  assert.equal(site.custom_domain,'tree-token.xyz');
  assert.equal(site.published_deploy.id,id,'The live deployment changed.');
  assert.equal(site.published_deploy.locked,true);
}

async function inventory(id) {
  const files = {};
  for(let page=1;page<=100;page++){
    const batch=await api('deploys/' + id + '/files?per_page=100&page=' + page);
    assert(Array.isArray(batch));
    for (const row of batch) {
      assert(typeof row.path === 'string' && row.path.startsWith('/') && !Object.hasOwn(files,row.path));
      assert.match(row.sha,/^[a-f0-9]{40}$/);
      files[row.path] = row.sha;
    }
    if(batch.length<100) return files;
  }
  throw Error('Incomplete Netlify inventory');
}
const readDeploy = id => api(sitePath + '/deploys/' + id);
await current(baseline);
const original = await readDeploy(baseline);
assert.equal(original.state,'ready');
validateBackend(original);
if (isWinCrypto) assert(original.available_functions.some(f => f.n === 'canopy-dash'));
else assert.equal(original.available_functions.length,isDash ? 64 : 63);
assert.equal(original.function_schedules.length,5);
if(isDash)assert.equal(original.available_functions.find(f=>f.n===pack.name)?.d,dash.previousPackage);
const files = await inventory(baseline);
const baselineCount = Object.keys(files).length;
if (profile === 'navigation') assert.equal(baselineCount,903);
if (isNativeBuy) assert.equal(baselineCount,907);
for(const entry of entries){
  assert.equal(files[entry.path],entry.previous,'Live file diverged: '+entry.path);
  files[entry.path] = entry.next;
}

async function verifyDelivery(origin) {
  for(const {path:p,next} of entries){
    const publicPath=p.replace(/index\.html$/,'');
    const response=await fetch(origin+publicPath,{redirect:'error',signal:AbortSignal.timeout(30000)});
    assert.equal(response.status,200,p);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(sha(p.endsWith('.html') ? storedPlayHTML(bytes,next) : bytes),next,p);
  }
}

let id;
if(mode==='prepare'){
  await waitForReleaseBuilds(api);
  await current(baseline);
  assert(!fs.existsSync(statePath),'Existing candidate record requires review.');
  const functions=Object.fromEntries(original.available_functions.map(f=>[f.n,f.d]));
  const config=functionsConfig(original);
  if(isDash){functions[pack.name]=pack.sha;config[pack.name]=pack.config;}
  const candidate=await api(sitePath+'/deploys?title='+encodeURIComponent(title),'POST',{
    files, functions,
    functions_config:config, function_schedules:original.function_schedules,
    draft:false,async:false,branch:original.branch,commit_ref:source
  });
  id=candidate.id;
  assert.match(id,/^[a-f0-9]{24}$/);
  assert.notEqual(id,baseline);
  assert(!candidate.published_at);
  fs.writeFileSync(statePath,JSON.stringify({id,baseline,source}),{flag:'wx'});
  console.log('Candidate '+id);
  for(const key of ['required_edge_functions','required_server']) assert.deepEqual(candidate[key],[]);
  for(const hash of candidate.required_functions){
    assert(isDash && hash===pack.sha);
    const url='deploys/'+id+'/functions/'+pack.name+'?runtime='+pack.runtimeVersion+'&invocation_mode='+pack.invocationMode;
    await api(url,'PUT',pack.bytes);
  }
  assert(Array.isArray(candidate.required));
  for(const hash of candidate.required){
    const entry=entries.find(e=>e.next===hash);
    assert(entry,'A preserved file was requested for upload.');
    await api('deploys/'+id+'/files'+entry.path,'PUT',entry.bytes);
  }
} else {
  const saved=JSON.parse(fs.readFileSync(statePath));
  assert.equal(saved.baseline,baseline);
  assert.equal(saved.source,source);
  id=saved.id;
  assert.match(id,/^[a-f0-9]{24}$/);
  assert.notEqual(id,baseline);
}
async function verifyCandidate() {
  const d=await readDeploy(id);
  assert.equal(d.id,id); assert.equal(d.site_id,SITE_ID); assert.equal(d.state,'ready');
  assert.equal(d.title,title); if(d.commit_ref)assert.equal(d.commit_ref,source);
  if(isDash){
    const added=d.available_functions.filter(f=>f.n===pack.name);
    assert.equal(added.length,1);const [f]=added;
    assert.equal(f.d,pack.sha);assert.equal(f.r,pack.runtimeVersion);assert.equal(f.im,pack.invocationMode);
    assert.deepEqual(f.bd,pack.config.build_data);assert.deepEqual(f.tr,pack.config.traffic_rules);
    assert.deepEqual(f.ro.map(r=>({pattern:r.p,literal:r.l,methods:r.m})),pack.config.routes);
    const old=original.available_functions.find(item=>item.n===pack.name);
    // Netlify issues new artifact and provider identities when a function is rebuilt.
    const runtime = ({d,id,oid,a,c,s,...rest}) => rest;
    assert.deepEqual(runtime(f),runtime(old));
    assert.equal(f.s,pack.bytes.length);
    const otherFunctions = deployment => ({...deployment,available_functions:deployment.available_functions.filter(item=>item.n!==pack.name)});
    compareCompleteBackend(otherFunctions(d),otherFunctions(original));
  }else compareCompleteBackend(d,original);
  assert.deepEqual(await inventory(id),files);
  return d;
}
if(mode==='prepare'){
  for(let i=0;i<90;i++){const d=await readDeploy(id); if(d.state==='ready')break;
    assert(!['error','rejected','canceled'].includes(d.state));await sleep(2000);}
}
const d=await verifyCandidate();
assert(!d.published_at);
await verifyDelivery('https://'+id+'--tree-token.netlify.app');
await current(baseline);
if(mode==='publish'){
  assert.equal(process.env.REVIEWED_NAV_CANDIDATE,id,'Browser-reviewed candidate required.');
  await waitForReleaseBuilds(api,id);
  await verifyCandidate();
  await current(baseline);
  await api('deploys/'+id+'/lock','POST');
  await current(id);
  await verifyCandidate();
  await verifyDelivery('https://tree-token.xyz');
  console.log('Published '+id+' with '+Object.keys(files).length+' static paths, '+d.available_functions.length+' backend functions and '+original.function_schedules.length+' schedules.');
} else {
  fs.appendFileSync(process.env.GITHUB_OUTPUT,'id='+id+'\n');
}
