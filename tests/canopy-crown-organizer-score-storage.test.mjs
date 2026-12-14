import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {initialState} from '../scripts/canopy-crown/domain.mjs';
import {organizerScoreStores} from '../scripts/canopy-crown/organizer-score-storage.mjs';
test('isolated SQL ledger denies browsers, persists versions and refuses money writes',async()=>{
 const db=new PGlite();try{
 await db.exec('create schema private; create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema private to service_role;');
 await db.exec(fs.readFileSync('docs/canopy-crown/organizer-score-ledger.sql','utf8'));await db.exec(fs.readFileSync('docs/canopy-crown/organizer-test-review.sql','utf8'));
 const owner='0x'+'a'.repeat(64),expiry=Date.now()+3600000;
 const rpc=async(name,a)=>{const result=await db.query(name.endsWith('read_v1')?'select public.canopy_crown_owner_rehearsal_read_v1($1,$2) as value':'select public.canopy_crown_owner_rehearsal_commit_v2($1,$2,$3,$4,$5) as value',name.endsWith('read_v1')?[a.p_owner,a.p_expires_at]:[a.p_owner,a.p_expires_at,a.p_expected_version,JSON.stringify(a.p_state),a.p_action]);return result.rows[0].value;};
 const store=organizerScoreStores(rpc,expiry)(owner),s=initialState();s.rehearsal={owner,expiresAt:expiry};s.version=1;
 assert.equal(await store.read(),null);await store.commit({version:0},s,[],owner,'start');assert.deepEqual(await store.read(),s);
 await assert.rejects(store.commit({version:0},s,[],owner,'start'),/version-conflict/);
 const money={...s,version:2,grants:[{wallet:owner}]};await assert.rejects(store.commit(s,money,[],owner,'evidence'),/invalid-rehearsal-state/);
 await assert.rejects(store.commit(s,{...s,version:2},[],owner,'finalize'),/action-closed/);
 assert.equal((await store.read()).version,1);assert.equal(await organizerScoreStores(rpc,expiry)('0x'+'b'.repeat(64)).read(),null);
 for(const role of ['anon','authenticated']){await db.exec('set role '+role);await assert.rejects(store.read(),/permission denied/);await db.exec('reset role');}
 const grants=await db.query("select has_table_privilege('service_role','private.canopy_crown_owner_rehearsals','DELETE') as can_delete");assert.equal(grants.rows[0].can_delete,false);
 }finally{await db.close();}
});
