// Local service rehearsal; never imported by a production handler.
import assert from 'node:assert/strict';
import {createService} from './service.mjs';
import {initialState,BUILD} from './domain.mjs';
import {createWinnerVerifier} from './winner-verification.mjs';
import {replayWorkerProfile} from './replay-worker-package.mjs';
export async function recordingRehearsal(){
 let state=initialState();const wallet='0x'+'a'.repeat(64),organizer='0x'+'c'.repeat(64),origin='http://recording.local';
 state.entries.push({wallet,disqualified:false});
 const profile={protocol:'canopy-ordered-input-candidate-1',engineSha256:BUILD.engine,packageSha256:replayWorkerProfile().packageSha256};
 const service=createService({origins:[origin],clock:()=>Date.parse('2026-12-07T18:00:00Z'),preview:true,capabilities:{scoring:true,winnerVerification:true,payments:false,awards:false},replayProfile:profile,winnerVerifier:createWinnerVerifier(profile),eligibility:async()=>true,authenticate:async req=>({wallet:req.headers.get('authorization')==='Bearer organizer'?organizer:wallet}),isOrganizer:async a=>a.wallet===organizer,store:{read:async()=>structuredClone(state),commit:async(old,next)=>{assert.equal(old.version,state.version);state=structuredClone(next);}}});
 async function call(action,body,role='player'){const response=await service(new Request(origin+'/?action='+action,{method:'POST',headers:{origin,authorization:'Bearer '+role,'content-type':'application/json'},body:JSON.stringify(body)}));const data=await response.json();assert.equal(response.status,200,JSON.stringify(data));return data;}
 const started=await call('start',{build:BUILD.engine});
 return {ticket:{runId:started.runId,eventId:state.id,build:BUILD.engine,...started.replay},async check(evidence){await call('evidence',{runId:started.runId,capability:started.capability,evidence});await call('verify-score',{runId:started.runId,expectedVersion:state.version},'organizer');const check=state.runs[0].winnerCheck;assert.equal(check.status,'matched',JSON.stringify(check));assert.equal(state.runs[0].review,'pending');assert.equal(state.grants.length,0);return {status:check.status,computedScore:check.computedScore,terminalTick:check.terminalTick,reviewOnly:true,approval:'pending',compressedBytes:Buffer.from(evidence.payload,'base64').length};}};
}
