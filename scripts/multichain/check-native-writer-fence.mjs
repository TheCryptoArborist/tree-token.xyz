// Called only inside the disposable PG18 harness after normal payment tests.
import fs from 'node:fs';import assert from 'node:assert/strict';
export async function checkNativeWriterFence({owner,checks}){
 await owner.query(fs.readFileSync('docs/multichain/generation-milestone/writer-fence/prototype.sql','utf8'));
 const a=await owner.connect(),b=await owner.connect(),observer=await owner.connect();
 const write="update public.tree_game_sessions set continuation_number=continuation_number+1 where session_id='fence-fixture'";
 const close='update private.native_financial_fence_prototype set closed=true where singleton=true';
 const open='update private.native_financial_fence_prototype set closed=false where singleton=true';
 const waitForBlock=async pid=>{
  for(let i=0;i<100;i++){
   if((await observer.query('select cardinality(pg_blocking_pids($1))>0 as blocked',[pid])).rows[0].blocked)return;
   await new Promise(resolve=>setTimeout(resolve,10));
  }throw Error('expected-database-lock-not-observed');
 };
 try{
  await observer.query("insert into public.tree_game_sessions(session_id,wallet,run_id) values('fence-fixture','synthetic-wallet','fence-run')");
  await a.query('begin');await a.query(write);
  await b.query('begin');const pid=(await b.query('select pg_backend_pid() pid')).rows[0].pid;
  const closure=b.query(close);await waitForBlock(pid);
  await a.query('commit');await closure;await b.query('commit');
  await assert.rejects(a.query(write),/native-financial-fenced/);
  checks.push('closure waits for an admitted financial transaction to commit; later native counter write is denied');
  await observer.query(open);
  await a.query('begin');await a.query("select session_id from public.tree_game_sessions where session_id='fence-fixture'");
  await b.query(close);await assert.rejects(a.query(write),/native-financial-fenced/);await a.query('rollback');
  checks.push('request begun before closure but not yet writing cannot commit a financial change after closure');
  await observer.query(open);
  await a.query('begin isolation level repeatable read');await a.query('select * from private.native_financial_fence_prototype');
  await b.query(close);await assert.rejects(a.query(write),e=>e.code==='40001');await a.query('rollback');
  checks.push('old repeatable-read snapshot aborts serialization instead of bypassing a committed fence');
  await observer.query(open);
  await b.query('begin');await b.query(close);
  const aPid=(await a.query('select pg_backend_pid() pid')).rows[0].pid;
  const writer=a.query(write);await waitForBlock(aPid);await b.query('rollback');await writer;
  checks.push('aborted closure releases waiting writer and does not claim a committed pause');
  await b.query(close);
  for(const sql of ["update public.tree_game_sessions set continue_offer_id='blocked' where session_id='fence-fixture'",'delete from public.tree_continue_redemptions where false','truncate public.tree_continue_redemptions',"insert into public.tree_continue_redemptions(digest,session_id,continuation_number,wallet,run_id) values('fence-digest','fence-fixture',1,'synthetic-wallet','fence-run')"]){await assert.rejects(a.query(sql),/native-financial-fenced/);}
  await a.query("update public.tree_game_sessions set expires_at=expires_at where session_id='fence-fixture'");
  checks.push('closed prototype denies offer and redemption writes while unrelated credential-expiry update remains possible');
  await observer.query('delete from private.native_financial_fence_prototype');
  await assert.rejects(a.query(write),/native-financial-fenced/);
  assert.equal((await observer.query("select continuation_number from public.tree_game_sessions where session_id='fence-fixture'")).rows[0].continuation_number,2);
  assert.equal((await observer.query("select count(*)::int n from public.tree_continue_redemptions where digest='fence-digest'")).rows[0].n,0);
  checks.push('missing fence row fails closed; only two permitted counter increments persist and rejected redemption is absent');
 }finally{await a.query('rollback');await b.query('rollback');a.release();b.release();observer.release();}
}
