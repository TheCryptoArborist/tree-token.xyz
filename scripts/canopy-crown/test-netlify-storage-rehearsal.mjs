// Uses the existing preview database; creates one unpublished deploy on the EXISTING project. No publish/settings API.
import {gunzipSync,gzipSync} from 'node:zlib';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {SITE_ID,readToken,readOnlyApi,captureCurrent,assertPreserved} from './netlify-probe-preservation.mjs';
const root='.netlify/canopy-netlify-storage-rehearsal',pkg=JSON.parse(fs.readFileSync(root+'/package.json'));
const token=readToken(),get=readOnlyApi(token),site=await get('sites/'+SITE_ID);
const baseline=await captureCurrent(get,site.published_deploy.id);
const zip=fs.readFileSync(pkg.path);assert.equal(createHash('sha256').update(zip).digest('hex'),pkg.sha256);
assert.equal(pkg.name,'canopy-storage-rehearsal');assert(!baseline.functions.some(f=>f.n===pkg.name));
let candidateId;
async function write(endpoint,method,body){
 const create=`sites/${SITE_ID}/deploys?title=Canopy-storage-rehearsal-unpublished`;
 const upload=`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`;
 assert((method==='POST'&&endpoint===create&&!candidateId)||(method==='PUT'&&candidateId&&endpoint===upload));
 const r=await fetch('https://api.netlify.com/api/v1/'+endpoint,{method,redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':method==='POST'?'application/json':'application/octet-stream'},body:method==='POST'?JSON.stringify(body):body,signal:AbortSignal.timeout(60000)});
 assert(r.ok,'Draft operation HTTP '+r.status);return r.json();
}
const report={date:'2026-12-07',siteId:SITE_ID,baselineId:baseline.deployId,sourceCommit:process.env.GITHUB_SHA??null,packageSha256:pkg.sha256,packageBytes:pkg.bytes,productionChanged:false,scope:'Isolated unpublished function test, not a full-site preview or release candidate',baselineStaticPaths:Object.keys(baseline.files).length,baselineFunctions:baseline.functions.length,baselineSchedules:baseline.schedules.length,tests:[]};
function save(){fs.writeFileSync(root+'/report.json',JSON.stringify(report,null,2)+'\n');}
try{
 let d=await write(`sites/${SITE_ID}/deploys?title=Canopy-storage-rehearsal-unpublished`,'POST',{draft:true,async:false,branch:'canopy-storage-rehearsal',files:baseline.files,functions:{[pkg.name]:pkg.sha256},functions_config:{[pkg.name]:{build_data:pkg.buildData}},function_schedules:[]});
 assert(/^[a-f0-9]{24}$/.test(d.id)&&d.id!==baseline.deployId&&d.site_id===SITE_ID);candidateId=d.id;report.candidateId=d.id;save();
 for(const field of ['required','required_functions','required_edge_functions','required_server'])assert(Array.isArray(d[field]));
 assert.equal(d.required.length,0);assert.equal(d.required_edge_functions.length,0);assert.equal(d.required_server.length,0);
 assert(d.required_functions.every(hash=>hash===pkg.sha256));
 if(d.required_functions.length)await write(`deploys/${candidateId}/functions/${pkg.name}?runtime=${pkg.runtimeVersion}&invocation_mode=${pkg.invocationMode}`,'PUT',zip);
 for(let i=0;i<90;i++){d=await get('deploys/'+candidateId);if(d.state==='ready')break;assert(!['error','rejected','canceled'].includes(d.state),'Draft failed');await new Promise(r=>setTimeout(r,1000));}
 assert.equal(d.state,'ready');assert.notEqual(d.context,'production');
 assert.equal(d.available_functions.length,1,'Isolated test deploy must contain only the probe');
 assert.equal(d.function_schedules.length,0,'Test deploy must not schedule jobs');
 const added=d.available_functions.find(f=>f.n===pkg.name);assert(added&&added.d===pkg.sha256);report.function=added;
 const url=`https://${candidateId}--tree-token.netlify.app/.netlify/functions/${pkg.name}`;report.url=url;
 const admin=fs.readFileSync(root+'/test-token','utf8'),player=fs.readFileSync(root+'/player-token','utf8');
 const invoke=async(action,body,token=admin)=>{const r=await fetch(url+'?action='+action,{method:action==='status'?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(action==='status'?{}:{body:JSON.stringify(body||{})}),signal:AbortSignal.timeout(60000)});return {status:r.status,body:await r.json()};};
 assert.equal((await invoke('status',null,null)).status,401);report.unauthorizedRejected=true;
 const setup=await invoke('setup');assert.equal(setup.status,200,JSON.stringify(setup));report.rehearsalId=setup.body.runId;
 const loss=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
 const evidence={encoding:'gzip-base64',claimedScore:loss.result.score,payload:gzipSync(JSON.stringify({protocol:setup.body.profile.protocol,runId:setup.body.runId,eventId:setup.body.eventId,packageSha256:setup.body.profile.packageSha256,seed:123,ticks:loss.trace.length,inputs:loss.appliedInputs})).toString('base64')};
 const receipt=await invoke('evidence',{runId:setup.body.runId,capability:player,evidence},player);assert.equal(receipt.status,200,JSON.stringify(receipt));
 const body={runId:setup.body.runId,expectedVersion:receipt.body.view.version};
 assert.equal((await invoke('verify-score',body,player)).status,403);report.nonOrganizerRejected=true;
 const checked=await invoke('verify-score',body);assert.equal(checked.status,200,JSON.stringify(checked));
 const run=checked.body.view.organizer.runs[0];assert.equal(run.winnerCheck.status,'matched');assert.equal(run.winnerCheck.computedScore,11945);assert.equal(run.validation.valid,false);assert.equal(run.review,'pending');assert(!('evidence' in run));report.check=run.winnerCheck;
 const reread=await invoke('status');assert.equal(reread.status,200);assert.deepEqual(reread.body.organizer.runs[0].winnerCheck,run.winnerCheck);report.persistedAcrossRequests=true;
 const cached=await invoke('verify-score',{...body,expectedVersion:reread.body.version});assert.equal(cached.body.cached,true);report.cached=true;
 assert.equal((await invoke('evidence',{runId:setup.body.runId,capability:player,evidence:{...evidence,claimedScore:999999}},player)).status,409);report.replacementRejected=true;
 assert.equal((await invoke('settle',{})).status,409);report.moneyActionsClosed=true;
 report.verdict='Existing Netlify and Supabase stored-attempt verification passed; fixture authentication, not launch acceptance';save();

}finally{
 assertPreserved(await captureCurrent(get,baseline.deployId),baseline);report.productionPreserved=true;save();
}
console.log(JSON.stringify(report));
