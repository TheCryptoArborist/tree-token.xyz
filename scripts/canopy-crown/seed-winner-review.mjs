// Local review fixture only. Never imported by production adapters.
import fs from 'node:fs';import {gunzipSync,gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {winnerEvidenceHash} from './winner-verification.mjs';
import {initialState,transition,BUILD} from './domain.mjs';
export async function seedWinnerReview({store,profile,wallet,origin,now}){
 const previous=await store.read();if(previous){if(previous.runs?.[0]?.replay?.packageSha256!==profile.packageSha256)throw Error('Use a fresh CROWN_DATABASE for this winner-review package');return;}
 const capture=JSON.parse(gunzipSync(fs.readFileSync(new URL('../../tests/fixtures/canopy-browser/fixed-earned-run.json.gz',import.meta.url))));
 const id='12345678-abcd-4abc-8abc-123456789abc',sha=v=>createHash('sha256').update(v).digest('hex');
 const initial=initialState();initial.entries.push({wallet,disqualified:false,confirmedAt:new Date(now).toISOString()});
 const started=transition(initial,'start',{build:BUILD.engine},{wallet,now,id,eligible:true,origin,capabilityHash:sha('local-winner-review'),replay:{...profile,seed:123}});
 await store.commit(initial,started.state,[],wallet,'start');
 const evidence={encoding:'gzip-base64',claimedScore:capture.result.score,payload:gzipSync(JSON.stringify({protocol:profile.protocol,runId:id,eventId:initial.id,packageSha256:profile.packageSha256,seed:123,ticks:capture.trace.length,inputs:capture.appliedInputs})).toString('base64')};
 const received=transition(started.state,'evidence',{runId:id,evidence},{wallet,now:now+1000,id:'fixture-evidence',capabilityHash:sha('local-winner-review'),evidenceHash:winnerEvidenceHash(evidence),validation:{valid:false,reason:'organizer-verification-pending'}});
 await store.commit(started.state,received.state,[],wallet,'evidence');
}
