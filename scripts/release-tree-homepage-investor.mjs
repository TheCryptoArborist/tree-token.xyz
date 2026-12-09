import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {SITE_ID, ACCOUNT_ID, functionsConfig, validateBackend} from './release-arcade-cutoff.mjs';
import {compareCompleteBackend, waitForReleaseBuilds} from './release-tree-earn-v2-add.mjs';

const baseline = '6b196f2cb97adf29ec7090aa';
const source = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const sha = value => createHash('sha1').update(value).digest('hex');
const previous = {
  '/scripts/homepage-refresh.js': 'c1f97ccf73f8524a6ffb1bdc718b96ac2727b0e1',
};
const entries = Object.entries(previous).map(([pathname, digest]) => {
  const bytes = fs.readFileSync('.' + pathname);
  const updated = 'Liquidity fees &amp; VICTORY reward tokens</small>';
  const current = bytes.toString('utf8');
  assert.equal(current.split(updated).length, 2, 'Expected exactly one amended subtitle');
  assert.equal(sha(current.replace(updated, 'Liquidity fees &amp; VICTORY</small>')), digest,
    'The homepage asset contains a change other than the approved subtitle');

  return {path: pathname, bytes, previous: digest, next: sha(bytes)};
});
const mode = process.argv[2];
assert(['prepare','publish'].includes(mode));
const statePath = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'tree-homepage-investor-candidate.json');
const sitePath = 'sites/' + SITE_ID;
const title = 'TREE Earn Rewards subtitle ' + source;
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
assert.equal(original.available_functions.length,64);
assert.equal(original.function_schedules.length,5);
const files = await inventory(baseline);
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
    assert.equal(sha(bytes),next,p);
  }
}

let id;
if(mode==='prepare'){
  await waitForReleaseBuilds(api);
  await current(baseline);
  assert(!fs.existsSync(statePath),'Existing candidate record requires review.');
  const functions=Object.fromEntries(original.available_functions.map(f=>[f.n,f.d]));
  const config=functionsConfig(original);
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
  assert.deepEqual(candidate.required_functions,[]);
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
  compareCompleteBackend(d,original);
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
