// Fixed-fixture feasibility test only. No player input, storage, payments or awards.
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {applyOrderedInputProbe} from '../../treeforce89/frontend/tournament/ordered-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {createFixedScheduler} from '../../treeforce89/frontend/tournament/fixed-scheduler.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
export function createScoreProbe({secretHash,cases}){
 return async (request,context={})=>{
  const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
  if(context.deploy?.published)return json({error:'review-only'},403);
  if(request.method!=='POST')return json({error:'method'},405);
  const auth=request.headers.get('authorization')||'';
  if(!/^Bearer [a-f0-9]{64}$/.test(auth)||createHash('sha256').update(auth.slice(7)).digest('hex')!==secretHash)return json({error:'unauthorized'},401);
  let body;try{const reader=request.body?.getReader();if(!reader)throw Error();let bytes=0,chunks=[];for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>256){await reader.cancel();throw Error();}chunks.push(value);}body=JSON.parse(Buffer.concat(chunks));}catch{return json({error:'request'},400);}
  if(!body||Object.keys(body).length!==1||!Object.hasOwn(cases,body.scenario))return json({error:'scenario'},400);
  const sample=cases[body.scenario],start=performance.now(),cpuStart=process.cpuUsage();
  const input=createR25InputProbe();let f;
  f=fixture({seed:123,inputHarness:{...input,dispatch:events=>applyOrderedInputProbe(f.s,input.dispatch,events)}});
  const terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',seed:123,build:BASE_ENGINE});
  let index=0;
  const scheduler=createFixedScheduler({step(frame){if(performance.now()-start>15000)throw Error('budget');const events=[];while(index<sample.inputs.length&&sample.inputs[index].tick===frame.tick)events.push(sample.inputs[index++].event);f.p.stepRecordedFrame(frame,events);return !f.p.halted;}});
  try{
   while(!scheduler.stopped&&scheduler.tick<sample.ticks)scheduler.replay(Math.min(600,sample.ticks-scheduler.tick));
   const result=terminal.report?.result??null;
   const reason=!result?'terminal-not-reached':scheduler.tick!==sample.ticks||index!==sample.inputs.length?'first-terminal-mismatch':result.score!==sample.claimedScore?'score-mismatch':null;
   const cpu=process.cpuUsage(cpuStart);
   return json({scenario:body.scenario,verifiedFixture:reason===null,reason,result,terminalTick:scheduler.tick,wallMs:performance.now()-start,cpuMs:(cpu.user+cpu.system)/1000,peakRssKiB:process.resourceUsage().maxRSS,node:process.version,reviewOnly:true,officialScoringEnabled:false});
  }catch{return json({error:'verification-failed',reviewOnly:true},503);}finally{f.p.close();}
 };
}
