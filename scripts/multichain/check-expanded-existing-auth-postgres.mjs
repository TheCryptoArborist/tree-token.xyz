// Always creates its own Unix-socket PostgreSQL cluster; never reads DATABASE_URL.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import pg from '../../vendor/bnb-continue-store/node_modules/pg/lib/index.js';
import {createExpandedSessionCoordinator} from './expanded-session-coordinator.mjs';
import {createExpandedPassReview} from './expanded-pass-review.mjs';
import {BNB_ORIGIN} from './bnb-game-access-core.mjs';
const bin=process.env.BNB_PG_BIN;if(!bin)throw Error('Set BNB_PG_BIN');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'expanded-session-pg-')),data=path.join(dir,'data');
const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('PG')));
const run=(name,args)=>execFileSync(path.join(bin,name),args,{env,stdio:'pipe'});
const h=n=>'0x'+n.toString(16).padStart(64,'0'),wallet='0x'+'1'.repeat(40),token='bnbtest_'+'a'.repeat(64),sha=s=>createHash('sha256').update(s).digest('hex');
const binding={pass:'0x'+'2'.repeat(40),adapter:'0x'+'3'.repeat(40),registry:h(4),collectionHash:h(5),original:h(6),route:h(7),mediaHash:h(8),imageHash:h(9),generation:'1',tokenId:'10'};
const checks=[];let pool,ownerPool,started=false;
try{
 const args=['-D',data,'-A','trust','--no-locale','--encoding=UTF8'];if(process.env.BNB_PG_SHARE)args.push('-L',process.env.BNB_PG_SHARE);
 run('initdb',args);run('pg_ctl',['-D',data,'-l',path.join(dir,'log'),'-o',`-k "${dir}" -h "" -p 5432`,'-w','start']);started=true;
 pool=new pg.Pool({host:dir,port:5432,user:os.userInfo().username,database:'postgres',max:10,connectionTimeoutMillis:2000,query_timeout:4000});
 ownerPool=pool;
 await pool.query('create role anon; create role authenticated; create role service_role bypassrls; create schema private');
 await pool.query(fs.readFileSync('supabase/migrations/20261120193912_arcade_bnb_test_auth.sql','utf8'));
 const fingerprint=async()=>JSON.stringify((await ownerPool.query("select proname,pg_get_functiondef(oid) def,proacl::text from pg_proc where proname like 'arcade_bnb_test_%' order by proname")).rows);
 const original=await fingerprint();
 await pool.query(fs.readFileSync('docs/multichain/generation-milestone/pass-expansion/sessions/existing-auth-schema.sql','utf8'));
 pool=new pg.Pool({host:dir,port:5432,user:os.userInfo().username,database:'postgres',options:'-c role=service_role',max:10,connectionTimeoutMillis:2000,query_timeout:4000});

 const {createExpandedExistingAuth}=await import('./expanded-existing-auth.mjs');
 const {createExpandedSessionHttp,EXPANDED_SESSION_PATH}=await import('./expanded-session-http.mjs');
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedPassReview({binding,readSession:auth.readSession,readBnb:async()=>({...binding,owner:wallet,phase:3,paused:false,request:h(0),recipient:h(0),chainId:56,blockNumber:'1',blockHash:h(2),blockTime:Date.now(),observedAt:Date.now()}),readSui:async()=>({...binding,chain:'sui:mainnet',checkpoint:'1',checkpointTime:Date.now(),observedAt:Date.now(),destinationEid:30102,peer:'0x'+binding.adapter.slice(2).padStart(64,'0'),phase:1,paused:false,nftHeld:true,announced:true,ackSent:false,request:h(0),recipient:h(0)})});
 const make=extra=>createExpandedSessionCoordinator({pool,binding,review,lockCredential:auth.lockCredential,...extra});
 const c=make(),input={sessionToken:token,origin:BNB_ORIGIN};
 const row=async()=>(await pool.query('select * from expanded_review.sessions')).rows[0];
 const reset=async(ttl=3000000)=>{
  await ownerPool.query('truncate expanded_review.sessions,private.arcade_bnb_test_sessions,private.arcade_bnb_test_challenges');
  await pool.query("select public.arcade_bnb_test_create_challenge_v1($1,$2,$2,clock_timestamp(),clock_timestamp()+interval '4 minutes',$1)",[sha(token),wallet]);
  const issued=(await pool.query("select public.arcade_bnb_test_consume_session_v1($1,$2,$1,$1,clock_timestamp()+$3*interval '1 millisecond') as s",[sha(token),wallet,ttl])).rows[0].s;
  assert(issued.authenticated);
 };
 const check=async(name,fn)=>{await reset();await fn();checks.push(name);console.log('PASS',name);};
 const revoke=()=>pool.query('select public.arcade_bnb_test_revoke_session_v1($1)',[sha(token)]);
 await check('existing auth RPC session admits without copied credentials',async()=>{assert((await c.operate(input)).accepted);assert.equal((await row()).wallet,wallet);assert.equal((await ownerPool.query("select to_regclass('expanded_review.credentials') as table")).rows[0].table,null);});
 await check('logout RPC immediately defeats renewal and fresh admission',async()=>{const r=await c.operate(input);await revoke();assert(!(await c.operate({...input,action:'renew',id:r.id,revision:1})).accepted);assert.equal((await row()).state,'closed');assert(!(await c.operate(input)).accepted);});
 await check('logout wins against positive proof waiting for the same auth lock',async()=>{const r=await c.operate(input);let release,ready;const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>ready=resolve);const slow=make({review:{review:async args=>{const p=await review.review(args);ready();await gate;return p;}}});const pending=slow.operate({...input,action:'renew',id:r.id,revision:1});await seen;const db=await pool.connect();await db.query('begin');await db.query('select public.arcade_bnb_test_revoke_session_v1($1)',[sha(token)]);release();await db.query('select pg_sleep(0.15)');await db.query('commit');db.release();assert(!(await pending).accepted);assert.equal((await row()).state,'closed');});
 await check('forged credential cannot admit or close authenticated record',async()=>{const r=await c.operate(input);assert(!(await c.operate({...input,sessionToken:'bnbtest_'+'b'.repeat(64),action:'complete',id:r.id,revision:1})).accepted);assert.equal((await row()).state,'open');});
 await check('actual authentication expiry denies renewal without editing identity rows',async()=>{await reset(300);const r=await c.operate(input);assert(r.accepted);await pool.query('select pg_sleep(0.35)');assert(!(await c.operate({...input,action:'renew',id:r.id,revision:1})).accepted);assert.equal((await row()).state,'closed');});
 await check('database guard forbids reassignment or unrevocation',async()=>{await assert.rejects(pool.query('update private.arcade_bnb_test_sessions set wallet=$1',['0x'+'4'.repeat(40)]));await revoke();await assert.rejects(pool.query('update private.arcade_bnb_test_sessions set revoked_at=null'));});
 await check('runtime cannot delete sessions and anonymous role cannot read',async()=>{await c.operate(input);await assert.rejects(pool.query('delete from expanded_review.sessions'));const db=await ownerPool.connect();try{await db.query('set role anon');await assert.rejects(db.query('select * from expanded_review.sessions'));}finally{await db.query('reset role');db.release();}});
 await check('host cookie admission and renewal, then logout denial',async()=>{const handler=createExpandedSessionHttp({coordinator:c,admit:async()=>true});const request=body=>new Request(BNB_ORIGIN+EXPANDED_SESSION_PATH,{method:'POST',headers:{origin:BNB_ORIGIN,'content-type':'application/json',cookie:'__Secure-tree_bnb_test='+token},body:JSON.stringify(body)});let response=await handler(request({action:'admit'}));assert.equal(response.status,200);const r=await response.json();assert.equal(r.gameplayAuthorized,false);response=await handler(request({action:'renew',id:r.id,revision:r.revision}));assert.equal(response.status,200);await revoke();response=await handler(request({action:'renew',id:r.id,revision:2}));assert.equal(response.status,403);assert.equal((await row()).state,'closed');});
 assert.equal(await fingerprint(),original);checks.push('existing authentication function bodies and grants unchanged');
 console.log(JSON.stringify({passed:checks.length,checks},null,2));
}finally{await pool?.end();if(ownerPool&&ownerPool!==pool)await ownerPool.end();if(started)run('pg_ctl',['-D',data,'-m','immediate','-w','stop']);fs.rmSync(dir,{recursive:true,force:true});}
