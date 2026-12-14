import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {createScoreProbe} from '../scripts/canopy-crown/netlify-score-probe.mjs';
const token='a'.repeat(64),secretHash=createHash('sha256').update(token).digest('hex');
const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
const sample={inputs:capture.appliedInputs,ticks:capture.trace.length,claimedScore:11945};
const handler=createScoreProbe({secretHash,cases:{loss:sample,tampered:{...sample,claimedScore:999999},early:{inputs:[],ticks:1,claimedScore:0},late:{...sample,ticks:sample.ticks+1}}});
const req=(scenario,auth=true)=>new Request('https://example.test/probe',{method:'POST',headers:auth?{authorization:'Bearer '+token}:{},body:JSON.stringify({scenario})});
test('Netlify feasibility handler requires authorization and rejects production/arbitrary submissions',async()=>{
 assert.equal((await handler(req('loss',false))).status,401);assert.equal((await handler(req('loss'),{deploy:{published:true}})).status,403);
 assert.equal((await handler(req('unknown'))).status,400);assert.equal((await handler(new Request('https://example.test'))).status,405);
 const request=req('loss');assert.equal((await handler(new Request(request,{body:JSON.stringify({scenario:'loss',score:999})}))).status,400);
});
test('function handler derives score and rejects forged and incorrectly ended fixed cases',async()=>{
 const loss=await (await handler(req('loss'))).json();assert.deepEqual(loss.result,capture.result);assert.equal(loss.verifiedFixture,true);assert.equal(loss.officialScoringEnabled,false);
 for(const [scenario,reason] of [['tampered','score-mismatch'],['early','terminal-not-reached'],['late','first-terminal-mismatch']]){const result=await (await handler(req(scenario))).json();assert.equal(result.reason,reason);assert.equal(result.verifiedFixture,false);}
});
