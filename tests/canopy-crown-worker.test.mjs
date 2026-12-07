import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {runReplayWorker,replayWorkerProfile} from '../scripts/canopy-crown/replay-worker.mjs';import {ENVELOPE_PROTOCOL} from '../scripts/canopy-crown/replay-envelope.mjs';
const ticket={runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',seed:123,packageSha256:replayWorkerProfile().packageSha256};
const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
const body=(ticks=capture.trace.length,inputs=capture.appliedInputs)=>Buffer.from(JSON.stringify({protocol:ENVELOPE_PROTOCOL,...ticket,ticks,inputs}));
test('restricted worker independently derives captured loss and rejects short/long terminal claims',async()=>{
 const result=await runReplayWorker(body(),{ticket});assert(result.valid,JSON.stringify(result));assert.deepEqual(result.result,capture.result);assert.equal(result.trusted,false);
 assert.equal((await runReplayWorker(body(1,[]),{ticket})).reason,'terminal-not-reached');
 assert.equal((await runReplayWorker(body(capture.trace.length+1),{ticket})).reason,'first-terminal-mismatch');
 const trailing=[...capture.appliedInputs,{tick:capture.trace.length+1,event:{type:'key',key:'Z',down:false}}];
 assert.equal((await runReplayWorker(body(capture.trace.length+1,trailing),{ticket})).reason,'first-terminal-mismatch');
});
test('worker rejects malformed/package-mismatched jobs and respects cancellation',async()=>{
 assert.equal((await runReplayWorker(Buffer.from('{}'),{ticket})).valid,false);
 const other={...ticket,packageSha256:'b'.repeat(64)};const b=JSON.parse(body());b.packageSha256=other.packageSha256;
 assert.equal((await runReplayWorker(Buffer.from(JSON.stringify(b)),{ticket:other})).reason,'worker-package-mismatch');
 const controller=new AbortController();const pending=runReplayWorker(body(),{ticket,signal:controller.signal});controller.abort();
 const result=await pending;assert.equal(result.reason,'worker-aborted');assert.equal(result.infrastructure,true);
});
test('restricted worker reproduces the full earned campaign victory',async()=>{
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/campaign-browser-analysis-20261206.json'));
 const inputs=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/campaign-inputs.json.gz')));
 const result=await runReplayWorker(body(evidence.terminalTick,inputs),{ticket});
 assert(result.valid,JSON.stringify(result));assert.deepEqual(result.result,evidence.result);assert.equal(result.terminalTick,evidence.terminalTick);
});
