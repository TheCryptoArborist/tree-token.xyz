// Diagnostic measurements only, not an isolated or authoritative score executor.
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {performance} from 'node:perf_hooks';

if(process.argv.includes('--worker')){
 const started=performance.now(),cpuStart=process.cpuUsage();
 const compressed=fs.readFileSync('tests/fixtures/canopy-browser/campaign-inputs.json.gz');
 const raw=gunzipSync(compressed,{maxOutputLength:16*1024*1024});
 const records=JSON.parse(raw),inputByTick=new Map();
 for(const {tick,event} of records){if(!inputByTick.has(tick))inputByTick.set(tick,[]);inputByTick.get(tick).push(event);}
 const decoded=performance.now();
 const [{fixture},{createR25InputProbe},{bindR25Terminal},{createFixedScheduler},{BASE_ENGINE}]=await Promise.all([
  import('../../tests/helpers/canopy-combat-fixture.mjs'),
  import('../../treeforce89/frontend/tournament/r25-input-probe.mjs'),
  import('../../treeforce89/frontend/tournament/r25-terminal.mjs'),
  import('../../treeforce89/frontend/tournament/fixed-scheduler.mjs'),import('./game-runtime.mjs')]);
 const input=createR25InputProbe(),{p}=fixture({inputHarness:input});
 const terminal=bindR25Terminal(p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
 const ready=performance.now();
 const scheduler=createFixedScheduler({step(frame){p.stepRecordedFrame(frame,inputByTick.get(frame.tick)||[]);return !p.halted;}});
 try{
  while(!scheduler.stopped&&scheduler.tick<216000)scheduler.replay(Math.min(600,216000-scheduler.tick));
  if(!terminal.report)throw Error('No terminal result within tick budget');
  const finished=performance.now(),cpu=process.cpuUsage(cpuStart);
  console.log(JSON.stringify({decodeMs:decoded-started,setupMs:ready-decoded,replayMs:finished-ready,workerMs:finished-started,cpuMs:(cpu.user+cpu.system)/1000,peakRssKiB:process.resourceUsage().maxRSS,heapUsedBytes:process.memoryUsage().heapUsed,compressedInputBytes:compressed.length,rawInputBytes:raw.length,inputSha256:crypto.createHash('sha256').update(raw).digest('hex'),inputEvents:records.length,maxEventsPerTick:Math.max(...[...inputByTick.values()].map(v=>v.length)),terminalTick:scheduler.tick,result:terminal.report.result}));
 }finally{p.close();}
}else{
 const runsArg=process.argv.find(a=>a.startsWith('--runs='));
 const runs=runsArg?Number(runsArg.slice(7)):3;
 if(!Number.isInteger(runs)||runs<1||runs>10)throw Error('Runs must be 1–10');
 const expected=JSON.parse(fs.readFileSync('docs/canopy-crown/campaign-browser-analysis-20261206.json'));
 const samples=[];
 for(let i=0;i<runs;i++){
  const start=performance.now();
  const sample=JSON.parse(execFileSync(process.execPath,['--max-old-space-size=256',new URL(import.meta.url).pathname,'--worker'],{encoding:'utf8',timeout:15000,maxBuffer:1024*1024}));
  sample.processWallMs=performance.now()-start;
  if(JSON.stringify(sample.result)!==JSON.stringify(expected.result)||sample.terminalTick!==expected.terminalTick||sample.inputSha256!==expected.inputSequenceSha256)throw Error('Benchmark diverged from captured campaign');
  samples.push(sample);
 }
 const range=key=>({min:Math.min(...samples.map(s=>s[key])),max:Math.max(...samples.map(s=>s[key]))});
 const report={date:'2026-12-06',scope:'Cold-process input-only campaign replay using diagnostic fixture services; excludes browser trace decoding and per-tick comparison',host:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length},guards:{workerTimeoutMs:15000,v8OldSpaceMiB:256,maxDecodedInputBytes:16*1024*1024,maxTicks:216000},ranges:Object.fromEntries(['processWallMs','cpuMs','peakRssKiB','decodeMs','setupMs','replayMs'].map(k=>[k,range(k)])),samples,limitations:['Local host measurements, not Netlify capacity or credit estimates','Diagnostic fixture retains presentation logs; production executor not implemented','V8 old-space flag is not a total-process memory limit','Child process is not network/filesystem isolation','Single seed and winning path, not worst-case workload']};
 console.log(JSON.stringify(report,null,2));
}
