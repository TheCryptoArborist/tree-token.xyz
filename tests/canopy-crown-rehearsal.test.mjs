import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {createStorageRehearsal} from '../scripts/canopy-crown/netlify-storage-rehearsal.mjs';
import {createHash} from 'node:crypto';
test('isolated rehearsal SQL denies public access and money actions, checks versions and organizer',async()=>{
 const db=new PGlite();try{await db.exec('create schema private;create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema private to service_role;');await db.exec(fs.readFileSync('docs/canopy-crown/rehearsal-schema.sql','utf8'));
 const id='12345678-abcd-4abc-8abc-123456789abc',state={id:'canopy-crown-89-2026-12',version:1};
 await db.exec('set role service_role');const commit=(version,s,actor,action)=>db.query('select public.canopy_rehearsal_commit_v1($1,$2,$3,$4,$5)',[id,version,JSON.stringify(s),actor,action]);
 await commit(0,state,'player','start');await assert.rejects(commit(0,state,'player','start'),/version-conflict/);await assert.rejects(commit(1,{...state,version:2},'player','verify-score'),/organizer-required/);await assert.rejects(commit(1,{...state,version:2},'player','settle'),/action-closed/);
 await commit(1,{...state,version:2},'0x'+'c'.repeat(64),'verify-score');assert.equal((await db.query('select public.canopy_rehearsal_read_v1($1) as s',[id])).rows[0].s.version,2);
 for(const role of ['anon','authenticated']){await db.exec('reset role;set role '+role);await assert.rejects(db.query('select public.canopy_rehearsal_read_v1($1)',[id]),/permission denied/);}
 }finally{await db.close();}
});
test('draft handler refuses production, expiry, unauthorized requests and payment actions before database access',async()=>{
 const token='a'.repeat(64),secretHash=createHash('sha256').update(token).digest('hex');const handler=createStorageRehearsal({secretHash,playerHash:'b'.repeat(64),expiresAt:Date.now()+60000});
 const request=(url,auth=token)=>new Request(url,{headers:{authorization:'Bearer '+auth}});
 assert.equal((await handler(request('https://tree-token.xyz/?action=status'))).status,403);
 const url='https://'+'a'.repeat(24)+'--tree-token.netlify.app/?action=';
 assert.equal((await handler(request(url+'status','wrong'))).status,401);assert.equal((await handler(request(url+'settle'))).status,409);
 assert.equal((await createStorageRehearsal({expiresAt:0})(request(url+'status'))).status,403);
});
