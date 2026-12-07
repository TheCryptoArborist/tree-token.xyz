// Creates one unpublished deploy on the EXISTING project. No publish/settings API.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved,configurations} from './netlify-probe-preservation.mjs';
const root='.netlify/canopy-netlify-score-probe',pkg=JSON.parse(fs.readFileSync(root+'/package.json'));
const token=readToken(),get=readOnlyApi(token),site=await get('sites/'+SITE_ID);
const baseline=await captureCurrent(get,site.published_deploy.id);
const zip=fs.readFileSync(pkg.path);assert.equal(createHash('sha256').update(zip).digest('hex'),pkg.sha256);
assert.equal(pkg.name,'canopy-score-feasibility');assert(!baseline.functions.some(f=>f.n===pkg.name));
let candidateId;
async function write(endpoint,method,body){
 const create=`sites/${SITE_ID}/deploys?title=Canopy-score-feasibility-unpublished`;
 const upload=`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`;
 assert((method==='POST'&&endpoint===create&&!candidateId)||(method==='PUT'&&candidateId&&endpoint===upload));
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':method==='POST'?'application/json':'application/octet-stream'},body:method==='POST'?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});
 assert(r.ok,'Draft operation HTTP '+r.status);return r.json();
}
const report={date:'2026-12-07',siteId:SITE_ID,baselineId:baseline.deployId,sourceCommit:process.env.GITHUB_SHA??null,packageSha256:pkg.sha256,packageBytes:pkg.bytes,productionChanged:false,baselineStaticPaths:Object.keys(baseline.files).length,baselineFunctions:baseline.functions.length,baselineSchedules:baseline.schedules.length,tests:[]};
function save(){fs.writeFileSync(root+'/report.json',JSON.stringify(report,null,2)+'\n');}
try{
 let d=await write(`sites/${SITE_ID}/deploys?title=Canopy-score-feasibility-unpublished`,'POST',{draft:true,async:false,branch:'canopy-score-feasibility',files:baseline.files,functions:{...Object.fromEntries(baseline.functions.map(f=>[f.n,f.d])),[pkg.name]:pkg.sha256},functions_config:{...configurations(baseline),[pkg.name]:{build_data:pkg.buildData}},function_schedules:baseline.schedules});
 assert(/^[a-f0-9]{24}$/.test(d.id)&&d.id!==baseline.deployId&&d.site_id===SITE_ID);candidateId=d.id;report.candidateId=d.id;save();
 for(const field of ['required','required_functions','required_edge_functions','required_server'])assert(Array.isArray(d[field]));
 assert.equal(d.required.length,0);assert.equal(d.required_edge_functions.length,0);assert.equal(d.required_server.length,0);
 assert(d.required_functions.every(hash=>hash===pkg.sha256));
 if(d.required_functions.length)await write(`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`,'PUT',zip);
 for(let i=0;i<90;i++){d=await get('deploys/'+candidateId);if(d.state==='ready')break;assert(!['error','rejected','canceled'].includes(d.state),'Draft failed');await new Promise(r=>setTimeout(r,1000));}
 assert.equal(d.state,'ready');assert.notEqual(d.context,'production');
 for(const f of baseline.functions){const actual=d.available_functions.find(v=>v.n===f.n);assert(actual&&actual.d===f.d,'Existing function changed');}
 const added=d.available_functions.find(f=>f.n===pkg.name);assert(added&&added.d===pkg.sha256);report.function=added;
 const url=`https://${candidateId}--tree-token.netlify.app/.netlify/functions/${pkg.name}`;report.url=url;
 const invoke=async(scenario,auth=true)=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+fs.readFileSync(root+'/test-token','utf8')}:{})},body:JSON.stringify({scenario}),signal:AbortSignal.timeout(60000)});return {status:r.status,body:await r.json()};};
 const unauthorized=await invoke('campaign',false);assert.equal(unauthorized.status,401);report.unauthorizedRejected=true;
 for(const scenario of ['campaign','campaign','loss','tampered','early','late']){
  const result=await invoke(scenario);assert.equal(result.status,200,JSON.stringify(result));const b=result.body;
  assert.equal(b.reviewOnly,true);assert.equal(b.officialScoringEnabled,false);
  assert.equal(b.verifiedFixture,['campaign','loss'].includes(scenario));
  const expected={tampered:'score-mismatch',early:'terminal-not-reached',late:'first-terminal-mismatch'}[scenario];if(expected)assert.equal(b.reason,expected);
  if(scenario==='campaign'){assert.equal(b.result.score,110696);assert.equal(b.result.terminal,'campaign-complete');assert.equal(b.terminalTick,18418);}
  if(scenario==='loss'){assert.equal(b.result.score,11945);assert.equal(b.terminalTick,5043);}
  report.tests.push(b);save();
 }
 report.verdict='Netlify feasibility passed for fixed saved cases; not official scoring acceptance';
}finally{
 assertPreserved(await captureCurrent(get,baseline.deployId),baseline);report.productionPreserved=true;save();
}
console.log(JSON.stringify(report));
