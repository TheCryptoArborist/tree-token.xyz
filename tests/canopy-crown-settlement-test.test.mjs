import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {createSettlementTest} from '../scripts/canopy-crown/settlement-test.mjs';
test('durable isolated settlement test: authentication, review, payouts, reload, no grants',async()=>{
 const db=new PGlite(),owner='0x'+'c'.repeat(64),origin='https://tree-token.xyz';let allowed=true,expire=false;
 try{
 await db.exec('create role anon; create role authenticated; create role service_role bypassrls;create schema private;create table private.arcade_event_organizers(wallet text,enabled boolean default true);');
 await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[owner]);
 await db.exec(fs.readFileSync('docs/canopy-crown/settlement-test-schema.sql','utf8'));
 const rpc=async(name,args)=>{
 if(name==='arcade_growth_read_session_v1')return {wallet:owner,origin,revoked:false,expiresAt:new Date(Date.now()+(expire?-1000:60000)).toISOString()};
 if(name==='canopy_crown_organizer_v1')return allowed;
 const keys=Object.keys(args);return (await db.query(`select public.${name}(${keys.map((_,i)=>'$'+(i+1)).join(',')}) as data`,Object.values(args).map(x=>typeof x==='object'?JSON.stringify(x):x))).rows[0].data;
 };
 let handler=createSettlementTest({rpc}),version=0;
 const call=async(action,body,token=true)=>{const r=await handler(new Request(origin+'/api/canopy-settlement-test?action='+action,{method:body?'POST':'GET',headers:{origin,...(token?{authorization:'Bearer '+'a'.repeat(64)}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify({expectedVersion:version,...body})}:{})}));return {status:r.status,data:await r.json()}};
 assert.equal((await call('status',null,false)).status,401);allowed=false;assert.equal((await call('status')).status,403);allowed=true;
 assert.equal((await call('status')).data.savedAt,null);assert.equal((await call('finalize',{})).status,409);
 for(let n=1;n<=3;n++){let r=await call('review',{runId:'sample-'+n,decision:n===3?'rejected':'verified',reason:'Test evidence checked'});assert.equal(r.status,200,JSON.stringify(r));version=r.data.state.version;}
 let r=await call('finalize',{});assert.equal(r.status,200,JSON.stringify(r));version=r.data.state.version;assert.deepEqual(r.data.state.grants,[]);const obligations=r.data.state.settlements;
 assert.equal((await call('review',{runId:'sample-1',decision:'rejected',reason:'Should be locked'})).status,409);
 assert.notEqual((await call('settle',{obligationId:obligations[0].id,scenario:'wrong'})).status,200);
 for(let n=0;n<2;n++){if(n===1)assert.notEqual((await call('settle',{obligationId:obligations[n].id,scenario:'duplicate'})).status,200);r=await call('settle',{obligationId:obligations[n].id,scenario:'valid'});assert.equal(r.status,200,JSON.stringify(r));version=r.data.state.version;}
 handler=createSettlementTest({rpc});r=await call('status');assert(r.data.state.settlements.every(p=>p.status==='paid'));assert.equal(r.data.history.length,6);assert.deepEqual(r.data.state.grants,[]);
 expire=true;assert.equal((await call('status')).status,401);
 assert.equal((await db.query('select count(*)::int as n from private.canopy_settlement_test_receipts')).rows[0].n,2);
 }finally{await db.close();}
});
