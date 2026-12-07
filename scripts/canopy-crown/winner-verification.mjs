// Organizer-requested candidate verifier; never grants official score authority.
import {createHash} from 'node:crypto';
import {inspectInputSequence} from './replay-input-sequence.mjs';
import {ENVELOPE_PROTOCOL,ENVELOPE_LIMITS} from './replay-envelope.mjs';
import {fixture} from '../../tests/helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {applyOrderedInputProbe} from '../../treeforce89/frontend/tournament/ordered-input-probe.mjs';
import {bindR25Terminal} from '../../treeforce89/frontend/tournament/r25-terminal.mjs';
import {createFixedScheduler} from '../../treeforce89/frontend/tournament/fixed-scheduler.mjs';
import {BASE_ENGINE} from './game-runtime.mjs';
export const WINNER_VERIFIER_VERSION='canopy-winner-check-1';
// Stable across PostgreSQL jsonb object-key ordering; all permitted fields are scalars.
export const winnerEvidenceHash=value=>createHash('sha256').update(JSON.stringify(value && typeof value==='object' && !Array.isArray(value) ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])) : value)).digest('hex');
export function createWinnerVerifier(profile){
 if(profile?.protocol!==ENVELOPE_PROTOCOL||profile.engineSha256!==BASE_ENGINE||!/^[a-f0-9]{64}$/.test(profile.packageSha256))throw Error('Winner verifier profile required');
 const pinned=Object.freeze({...profile});
 function inspect(run,evidence,evidenceHash){
  if(run.build!==BASE_ENGINE||run.eventId!=='canopy-crown-89-2026-12'||run.replay?.protocol!==pinned.protocol||run.replay?.packageSha256!==pinned.packageSha256||run.replay?.engineSha256!==pinned.engineSha256)return {valid:false,reason:'attempt-profile-mismatch'};
  if(winnerEvidenceHash(evidence)!==evidenceHash)return {valid:false,reason:'evidence-hash-mismatch'};
  if(!evidence||Object.keys(evidence).sort().join(',')!=='claimedScore,encoding,payload'||evidence.encoding!=='gzip-base64'||!Number.isSafeInteger(evidence.claimedScore)||evidence.claimedScore<0||typeof evidence.payload!=='string'||evidence.payload.length>4*Math.ceil(ENVELOPE_LIMITS.compressedBytes/3))return {valid:false,reason:'stored-evidence-format'};
  const bytes=Buffer.from(evidence.payload,'base64');if(bytes.toString('base64')!==evidence.payload)return {valid:false,reason:'stored-evidence-encoding'};
  return inspectInputSequence(bytes,{encoding:'gzip',ticket:{runId:run.id,eventId:run.eventId,packageSha256:pinned.packageSha256,seed:run.replay.seed}});
 }
 return Object.freeze({profile:pinned,version:WINNER_VERIFIER_VERSION,
  inspect,evidenceHash:winnerEvidenceHash,
  async verify(run){
   const base={version:WINNER_VERIFIER_VERSION,evidenceHash:run.evidenceHash,packageSha256:pinned.packageSha256,reviewOnly:true};
   const parsed=inspect(run,run.evidence,run.evidenceHash);
   if(!parsed.valid)return {...base,status:'rejected',reason:parsed.reason};
   let f;
   try{
    const input=createR25InputProbe();f=fixture({seed:run.replay.seed,inputHarness:{...input,dispatch:events=>applyOrderedInputProbe(f.s,input.dispatch,events)}});
    const terminal=bindR25Terminal(f.p,{runId:run.id,eventId:run.eventId,build:BASE_ENGINE,seed:run.replay.seed});
    const e=parsed.envelope;let index=0;const started=performance.now();
    const scheduler=createFixedScheduler({step(frame){if(performance.now()-started>15000)throw Error('budget');const events=[];while(index<e.inputs.length&&e.inputs[index].tick===frame.tick)events.push(e.inputs[index++].event);f.p.stepRecordedFrame(frame,events);return !f.p.halted;}});
    while(!scheduler.stopped&&scheduler.tick<e.ticks)scheduler.replay(Math.min(600,e.ticks-scheduler.tick));
    const result=terminal.report?.result;
    const reason=!result?'terminal-not-reached':scheduler.tick!==e.ticks||index!==e.inputs.length?'first-terminal-mismatch':result.score!==run.evidence.claimedScore?'score-mismatch':null;
    return {...base,status:reason?'rejected':'matched',reason,computedScore:result?.score??null,terminal:result?.terminal??null,terminalTick:scheduler.tick};
   }catch{return {...base,status:'pending',reason:'verification-unavailable'};}finally{f?.p.close();}
  }
 });
}
