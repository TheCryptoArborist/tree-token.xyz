// Always creates its own Unix-socket PostgreSQL cluster; never reads DATABASE_URL.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import pg from '../../vendor/bnb-continue-store/node_modules/pg/lib/index.js';
import {createExpandedSessionCoordinator} from './expanded-session-coordinator.mjs';
import {BNB_ORIGIN} from './bnb-game-access-core.mjs';
const bin=process.env.BNB_PG_BIN;if(!bin)throw Error('Set BNB_PG_BIN');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'expanded-session-pg-')),data=path.join(dir,'data');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('PG')));
const run=(name,args)=>execFileSync(path.join(bin,name),args,{env,stdio:'pipe'});
const h=n=>'0x'+n.toString(16).padStart(64,'0'),wallet='0x'+'1'.repeat(40),token='bnbtest_'+'a'.repeat(64),sha=s=>createHash('sha256').update(s).digest('hex');
const binding={pass:'0x'+'2'.repeat(40),adapter:'0x'+'3'.repeat(40),registry:h(4),collectionHash:h(5),original:h(6),route:h(7),mediaHash:h(8),imageHash:h(9),generation:'1',tokenId:'10'};
import {createExpandedExistingAuth} from './expanded-existing-auth.mjs';
import {createExpandedCommunityScore} from './expanded-community-score.mjs';
const sql=fs.readFileSync('docs/multichain/generation-milestone/pass-expansion/minimal-migration/proposal.sql','utf8');
const checks=[];let owner,pool,started=false;
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS '+name);};
try {
 const args=['-D',data,'-A','trust','--no-locale','--encoding=UTF8'];if(process.env.BNB_PG_SHARE)args.push('-L',process.env.BNB_PG_SHARE);
 run('initdb',args);run('pg_ctl',['-D',data,'-l',path.join(dir,'log'),'-o',`-k "${dir}" -h "" -p 5432`,'-w','start']);started=true;
 const connection={host:dir,port:5432,database:'postgres',max:5,connectionTimeoutMillis:2000,query_timeout:5000};
 owner=new pg.Pool({...connection,user:os.userInfo().username});
 await owner.query('create role anon; create role authenticated; create role service_role bypassrls; create schema private');
 await owner.query(fs.readFileSync('supabase/migrations/20261120193912_arcade_bnb_test_auth.sql','utf8'));
 await owner.query('create table public.native_game_sentinel(id integer primary key,score integer); insert into public.native_game_sentinel values(1,123); revoke all on public.native_game_sentinel from public');
 const fingerprint=async()=>JSON.stringify((await owner.query("select proname,pg_get_functiondef(oid),proacl::text from pg_proc where proname like 'arcade_bnb_test_%' order by proname")).rows);
 const original=await fingerprint();
 const failed=async text=>{const c=await owner.connect();try{await assert.rejects(c.query(text));await c.query('rollback');}finally{c.release();}};
 const absent=async()=>{assert.equal((await owner.query("select to_regnamespace('expanded_review') n,exists(select 1 from pg_roles where rolname='expanded_community_runtime') r")).rows[0].n,null);assert.equal((await owner.query("select count(*)::int n from pg_roles where rolname='expanded_community_runtime'")).rows[0].n,0);};
 await check('late DDL failure rolls back tables, role, auth grants and policies',async()=>{
  const before=JSON.stringify((await owner.query("select relacl::text,relname from pg_class where oid='private.arcade_bnb_test_sessions'::regclass")).rows);
  await failed(sql.replace(/commit;\s*$/,"select 1/0; commit;"));await absent();
  assert.equal(JSON.stringify((await owner.query("select relacl::text,relname from pg_class where oid='private.arcade_bnb_test_sessions'::regclass")).rows),before);
  assert.equal((await owner.query("select count(*)::int n from pg_policy where polname like 'expanded_%'")).rows[0].n,0);
 });
 await check('existing namespace is preserved and installation fails atomically',async()=>{await owner.query('create schema expanded_review;create table expanded_review.keep_me(id int)');await failed(sql);assert((await owner.query("select to_regclass('expanded_review.keep_me') t")).rows[0].t);await owner.query('drop schema expanded_review cascade');await absent();});
 await check('unknown default grantee aborts entire migration',async()=>{await owner.query('create role unexpected_reader;alter default privileges grant select on tables to unexpected_reader');await failed(sql);await absent();await owner.query('alter default privileges revoke select on tables from unexpected_reader');});
 await check('known broad defaults are removed from new tables',async()=>{await owner.query('alter default privileges grant all on tables to public,anon,authenticated,service_role');await owner.query(sql);for(const role of ['anon','authenticated','service_role'])assert.equal((await owner.query("select has_table_privilege($1,'expanded_review.sessions','select') v",[role])).rows[0].v,false);});
 await check('repeat installation refuses existing objects without changes',async()=>{await failed(sql);assert.equal((await owner.query("select count(*)::int n from information_schema.tables where table_schema='expanded_review'")).rows[0].n,2);});
 // Real login has no owner/service memberships and cannot SET ROLE to either.
 await owner.query('create role expanded_test_login login inherit;grant expanded_community_runtime to expanded_test_login');
 pool=new pg.Pool({...connection,user:'expanded_test_login'});
 await check('runtime is neither owner nor RLS bypass and cannot escalate',async()=>{const r=(await pool.query('select current_user u,rolsuper,rolbypassrls,rolcreaterole from pg_roles where rolname=current_user')).rows[0];assert.equal(r.u,'expanded_test_login');assert(!r.rolsuper&&!r.rolbypassrls&&!r.rolcreaterole);await assert.rejects(pool.query('set role service_role'));await assert.rejects(pool.query('alter role expanded_test_login superuser'));await assert.rejects(pool.query('create table expanded_review.evil(id int)'));});
 const reset=async()=>{await owner.query('truncate expanded_review.community_results,expanded_review.sessions,private.arcade_bnb_test_sessions,private.arcade_bnb_test_challenges');await owner.query("select public.arcade_bnb_test_create_challenge_v1($1,$2,$2,clock_timestamp(),clock_timestamp()+interval '4 minutes',$1)",[sha(token),wallet]);await owner.query("select public.arcade_bnb_test_consume_session_v1($1,$2,$1,$1,clock_timestamp()+interval '50 minutes')",[sha(token),wallet]);};
 await reset();
 await check('auth lock succeeds but all auth mutations fail',async()=>{const c=await pool.connect();try{await c.query('begin');assert.equal((await c.query('select * from private.arcade_bnb_test_sessions for update')).rowCount,1);await c.query('rollback');}finally{c.release();}
 for(const q of ["update private.arcade_bnb_test_sessions set token_sha256=token_sha256","update private.arcade_bnb_test_sessions set wallet='0x' || repeat('2',40)","update private.arcade_bnb_test_sessions set expires_at=clock_timestamp()","update private.arcade_bnb_test_sessions set revoked_at=clock_timestamp()","delete from private.arcade_bnb_test_sessions","insert into private.arcade_bnb_test_sessions select * from private.arcade_bnb_test_sessions","select public.arcade_bnb_test_revoke_session_v1('x')","select public.arcade_bnb_test_create_challenge_v1('x','x','x',now(),now(),'x')"])await assert.rejects(pool.query(q));
 });
 const auth=createExpandedExistingAuth(pool);
 const review={review:async()=>({backingEligible:true,reviewOnly:true,gameplayAuthorized:false,scope:'expanded-pass-review:v1',wallet,binding,checkedAt:new Date().toISOString()})};
 const deps={pool,binding,review,lockCredential:auth.lockCredential};
 const coordinator=createExpandedSessionCoordinator(deps),community=createExpandedCommunityScore(deps),input={sessionToken:token,origin:BNB_ORIGIN};
 const count=async()=>(await owner.query('select count(*)::int n from expanded_review.community_results')).rows[0].n;
 const submit=r=>({...input,id:r.id,revision:r.revision,run:{runId:'grove-'+r.id.replaceAll('-',''),ranked:true,score:0,kills:0}});
 await check('minimal schema admits renews finishes and recovers without verified ledger',async()=>{const r=await coordinator.operate(input);assert(r.accepted);const n=await coordinator.operate({...input,action:'renew',id:r.id,revision:r.revision});assert(n.accepted);assert((await community.finish(submit(n))).accepted);assert.equal(await count(),1);assert((await community.recover({...input,id:r.id,revision:3})).recorded);assert.equal((await owner.query("select to_regclass('expanded_review.game_results') t")).rows[0].t,null);});
 await check('concurrent finalizers save exactly one result',async()=>{await reset();const r=await coordinator.operate(input);const results=await Promise.all([community.finish(submit(r)),community.finish(submit(r))]);assert.equal(results.filter(x=>x.accepted).length,1);assert.equal(await count(),1);});
 await check('logout while proof is pending prevents score commit',async()=>{await reset();const r=await coordinator.operate(input);let release,seen;const gate=new Promise(x=>release=x),ready=new Promise(x=>seen=x);const slow=createExpandedCommunityScore({...deps,review:{review:async()=>{const p=await review.review();seen();await gate;return p;}}});const pending=slow.finish(submit(r));await ready;await owner.query('select public.arcade_bnb_test_revoke_session_v1($1)',[sha(token)]);release();assert(!(await pending).accepted);assert.equal(await count(),0);});
 await check('runtime auth row lock serializes real logout',async()=>{await reset();const r=await coordinator.operate(input);const c=await pool.connect();let revocation;try{await c.query('begin');await auth.lockCredential(c,sha(token));let done=false;revocation=owner.query('select public.arcade_bnb_test_revoke_session_v1($1)',[sha(token)]).then(()=>{done=true;});await new Promise(resolve=>setTimeout(resolve,100));assert.equal(done,false);await c.query('commit');await revocation;assert(!(await community.finish(submit(r))).accepted);assert.equal(await count(),0);}finally{await c.query('rollback');c.release();await revocation;}});
 await check('expired lease denies score despite positive chain fixture',async()=>{await reset();const r=await coordinator.operate(input);await owner.query("update expanded_review.sessions set lease_until=clock_timestamp()-interval '1 second'");assert(!(await community.finish(submit(r))).accepted);assert.equal(await count(),0);});
 await check('result failure rolls back session completion',async()=>{await reset();const r=await coordinator.operate(input);await owner.query('revoke insert on expanded_review.community_results from expanded_community_runtime');try{assert(!(await community.finish(submit(r))).accepted);assert.equal((await owner.query('select state from expanded_review.sessions')).rows[0].state,'open');assert.equal(await count(),0);}finally{await owner.query('grant insert on expanded_review.community_results to expanded_community_runtime');}});
 await check('runtime cannot mutate native records or delete/change saved results',async()=>{await reset();const r=await coordinator.operate(input);assert((await community.finish(submit(r))).accepted);for(const q of ['update public.native_game_sentinel set score=0','delete from expanded_review.community_results','update expanded_review.community_results set score=1','delete from expanded_review.sessions','truncate expanded_review.sessions cascade'])await assert.rejects(pool.query(q));assert.equal((await owner.query('select score from public.native_game_sentinel')).rows[0].score,123);});
 assert.equal(await fingerprint(),original);checks.push('all existing auth RPC definitions and grants unchanged');
 console.log(JSON.stringify({passed:checks.length,checks,postgres:(await owner.query('show server_version')).rows[0].server_version,sqlSha256:sha(sql),localOnly:true,hostedApplied:false},null,2));
} finally {await pool?.end();await owner?.end();if(started)run('pg_ctl',['-D',data,'-m','immediate','-w','stop']);fs.rmSync(dir,{recursive:true,force:true});}
