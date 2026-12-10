// Local integration rehearsal. Synthetic sessions; no wallet signature or hosted writes.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {CrownStore} from '../scripts/canopy-crown/store.mjs';
import {createSessionAccess} from '../scripts/canopy-crown/session-access.mjs';
import {createService} from '../scripts/canopy-crown/service.mjs';
import {initialState, transition, BUILD} from '../scripts/canopy-crown/domain.mjs';
import {createWinnerVerifier} from '../scripts/canopy-crown/winner-verification.mjs';
import {ENVELOPE_PROTOCOL} from '../scripts/canopy-crown/replay-envelope.mjs';

const origin='https://tree-token.xyz', player='0x'+'a'.repeat(64), organizer='0x'+'c'.repeat(64);
const playerToken='1'.repeat(64), organizerToken='2'.repeat(64), capability='3'.repeat(64);
const sha=value=>createHash('sha256').update(value).digest('hex');
const eventNow=Date.parse('2026-12-07T18:00:00Z');
const profile={protocol:ENVELOPE_PROTOCOL,engineSha256:BUILD.engine,packageSha256:'a'.repeat(64)};

test('shared SQL sessions bind saved evidence and persisted organizer verification; revoked sessions cannot commit',async()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'crown-session-ledger-'));
 let db=new PGlite(directory);
 try {
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
  for(const file of ['tests/fixtures/arcade-monthly/growth.sql','docs/canopy-crown/staging-prerequisites.sql','docs/canopy-crown/schema-candidate.sql']) await db.exec(fs.readFileSync(file,'utf8'));
  for(const [wallet,token] of [[player,playerToken],[organizer,organizerToken]]){
   const id=randomUUID();
   await db.query(`insert into private.arcade_growth_wallet_challenges(challenge_id,wallet,origin,date_key,nonce_sha256,message,request_fingerprint,expires_at) values($1,$2,$3,current_date,$4,$5,$4,clock_timestamp()+interval '5 minutes')`,[id,wallet,origin,sha(token),'LOCAL SYNTHETIC SESSION FIXTURE ONLY. '.repeat(4)]);
   await db.query(`insert into private.arcade_growth_sessions(token_sha256,wallet,origin,auth_challenge_id,expires_at) values($1,$2,$3,$4,clock_timestamp()+interval '1 hour')`,[sha(token),wallet,origin,id]);
  }
  await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[organizer]);
  await db.exec('set role service_role');
  const rpc=async(name,args)=>{
   const specs={
    arcade_growth_read_session_v1:['p_token_sha256','p_origin'],canopy_crown_organizer_v1:['p_token_sha256','p_origin'],
    canopy_crown_read_v1:[],canopy_crown_commit_v1:['p_expected_version','p_state','p_receipts','p_actor','p_action'],
   };
   assert(Object.hasOwn(specs,name));const keys=specs[name];
   return (await db.query(`select public.${name}(${keys.map((_,i)=>'$'+(i+1)).join(',')}) as value`,keys.map(key=>typeof args[key]==='object'?JSON.stringify(args[key]):args[key]))).rows[0].value;
  };
  const store=new CrownStore(rpc), access=createSessionAccess({rpc});
  const verifier=createWinnerVerifier(profile);let revokeDuringVerify=false,checks=0;
  const service=createService({origins:[origin],clock:()=>eventNow+1000,preview:true,
   capabilities:{scoring:true,winnerVerification:true,payments:false,awards:false},...access,store,
   eligibility:async()=>true,replayProfile:profile,
   winnerVerifier:{...verifier,verify:async run=>{checks++;const result=await verifier.verify(run);if(revokeDuringVerify)await db.query('update private.arcade_growth_sessions set revoked_at=clock_timestamp() where token_sha256=$1',[sha(organizerToken)]);return result;}},
  });
  const call=async(action,body,token,requestOrigin=origin)=>service(new Request(origin+'/api/canopy-crown?action='+action,{method:action==='status'?'GET':'POST',headers:{origin:requestOrigin,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},...(action==='status'?{}:{body:JSON.stringify(body)})}));
  // Seed an already-admitted synthetic player and deterministic started run, so the
  // known recorded input can be checked without claiming a new physical gameplay run.
  const initial=initialState();initial.entries.push({wallet:player,disqualified:false});
  const runId=randomUUID();
  const started=transition(initial,'start',{build:BUILD.engine},{wallet:player,now:eventNow,id:runId,eligible:true,origin,capabilityHash:sha(capability),replay:{...profile,seed:123}}).state;
  await store.commit(initial,started,[],player,'start');
  const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
  const evidence={encoding:'gzip-base64',claimedScore:capture.result.score,payload:gzipSync(JSON.stringify({protocol:profile.protocol,runId,eventId:initial.id,packageSha256:profile.packageSha256,seed:123,ticks:capture.trace.length,inputs:capture.appliedInputs})).toString('base64')};
  assert.equal((await call('status',null,playerToken)).status,200);
  assert.notEqual((await call('start',{build:BUILD.engine},'f'.repeat(64))).status,200);
  // Expiry blocks new actions, but an issued run capability can still save its run.
  await db.query("update private.arcade_growth_sessions set issued_at=clock_timestamp()-interval '1 hour',expires_at=clock_timestamp()-interval '1 second' where token_sha256=$1",[sha(playerToken)]);
  assert.notEqual((await call('start',{build:BUILD.engine},playerToken)).status,200);
  assert.equal((await call('evidence',{runId,capability,evidence},null,'https://attacker.invalid')).status,403);
  assert.equal((await call('evidence',{runId,capability:'4'.repeat(64),evidence})).status,403);
  assert.equal((await call('evidence',{runId,capability,evidence})).status,200);
  const received=await store.read();
  assert.equal((await call('evidence',{runId,capability,evidence})).status,200);
  assert.equal((await store.read()).version,received.version);
  assert.equal((await call('verify-score',{runId,expectedVersion:received.version})).status,401);
  // Restore the player session to prove a valid non-organizer is denied too.
  await db.query("update private.arcade_growth_sessions set issued_at=clock_timestamp(),expires_at=clock_timestamp()+interval '1 hour' where token_sha256=$1",[sha(playerToken)]);
  assert.equal((await call('verify-score',{runId,expectedVersion:received.version},playerToken)).status,403);
  revokeDuringVerify=true;
  assert.notEqual((await call('verify-score',{runId,expectedVersion:received.version},organizerToken)).status,200,'revocation during replay must prevent saving the result');
  assert.equal((await store.read()).version,received.version);
  await db.query('update private.arcade_growth_sessions set revoked_at=null where token_sha256=$1',[sha(organizerToken)]);
  revokeDuringVerify=false;
  const verified=await call('verify-score',{runId,expectedVersion:received.version},organizerToken);
  assert.equal(verified.status,200);const reply=await verified.text();
  for(const secret of [evidence.payload,capability,playerToken,organizerToken])assert(!reply.includes(secret));
  await db.close();db=new PGlite(directory);await db.exec('set role service_role');
  const saved=await store.read();assert.equal(saved.runs[0].winnerCheck.computedScore,11945);assert.equal(saved.runs[0].winnerCheck.status,'matched');
  assert.equal(saved.runs[0].review,'pending');assert.equal(saved.runs[0].validation.valid,false);assert.equal(saved.grants.length,0);assert.equal(saved.settlements.length,0);
  const count=checks;assert.equal((await call('verify-score',{runId,expectedVersion:saved.version},organizerToken)).status,200);assert.equal(checks,count);
  assert.equal((await call('intent',{},playerToken)).status,409);
  assert.equal((await call('retry-awards',{expectedVersion:saved.version},organizerToken)).status,409);
  assert.equal((await store.read()).version,saved.version);
  assert.equal((await db.query('select count(*)::int n from private.canopy_crown_audit')).rows[0].n,3);
 }finally{await db.close();fs.rmSync(directory,{recursive:true,force:true});}
});
