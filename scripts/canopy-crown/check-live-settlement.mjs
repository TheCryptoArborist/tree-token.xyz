// Read-only mainnet evidence. No signing, broadcasts, hosted DB writes or payout credits.
// Node 24: node --use-env-proxy scripts/canopy-crown/check-live-settlement.mjs
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
import {build} from '../../vendor/arcade-monthly/node_modules/esbuild/lib/main.js';
import {SuiGrpcClient} from '../../vendor/arcade-monthly/node_modules/@mysten/sui/dist/grpc/index.mjs';
import {PGlite} from '../../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {verifyTransfer} from './payments.mjs';import {initialState,transition,RECIPIENT} from './domain.mjs';import {TERMS} from '../arcade-events/core.mjs';
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'crown-chain-'));
try{
 await build({entryPoints:['netlify/lib/arcade-monthly-core.ts'],outfile:tmp+'/reader.mjs',bundle:true,format:'esm',platform:'node',nodePaths:[path.resolve('vendor/arcade-monthly/node_modules')]});
 const {readRecoveryTransaction}=await import(pathToFileURL(tmp+'/reader.mjs'));
 const client=new SuiGrpcClient({network:'mainnet',baseUrl:'https://fullnode.mainnet.sui.io:443'});
 const digest='2wxXcbVf7X1eV3Pba3dVH9qS3yd3UvfACuajzt7t82mx';
 const result=await readRecoveryTransaction(client,digest),t=result.Transaction,now=Date.now();
 const sender='0x8fca3977d84d0cc1a293c14f7d339a35ce6cd7f6165f5702369c3992dd2d1ea2',recipient='0x078c1158478743b702c0067a8502ab4a8b33bba10eefeb1a341e553b79da7bf5';
 const expected={digest,sender,recipient,amountUnits:'48581153',notBefore:t.timestampMs-1,notAfter:now+1,now};
 const paidAt=verifyTransfer(result,expected),checks=[];
 function rejected(name,fn,code){assert.throws(fn,e=>e.code===code);checks.push({name,rejected:true,code});}
 checks.push({name:'Actual historical USDC transfer matches its own facts',passed:true});
 rejected('Wrong amount',()=>verifyTransfer(result,{...expected,amountUnits:'48581154'}),'wrong-transfer');
 rejected('Wrong recipient',()=>verifyTransfer(result,{...expected,recipient:'0x'+'b'.repeat(64)}),'wrong-transfer');
 rejected('Wrong sender',()=>verifyTransfer(result,{...expected,sender:'0x'+'c'.repeat(64)}),'wrong-sender');
 rejected('Unrelated transfer cannot satisfy tournament funding wallet',()=>verifyTransfer(result,{...expected,sender:RECIPIENT}),'wrong-sender');
 rejected('Transfer predates finalized obligation',()=>verifyTransfer(result,{...expected,notBefore:t.timestampMs+1}),'payment-outside-window');
 rejected('Exclusive end boundary',()=>verifyTransfer(result,{...expected,notAfter:t.timestampMs}),'payment-outside-window');
 rejected('Wrong digest',()=>verifyTransfer(result,{...expected,digest:'1'.repeat(44)}),'payment-not-verified');
 const nonUsdcDigest='HQpNcniPDEC3FP5hob5Mq51kd5Bhcao31RmW2UQtANwn',nonUsdc=await readRecoveryTransaction(client,nonUsdcDigest);
 assert(!nonUsdc.Transaction.balanceChanges.some(c=>c.coinType===TERMS.coinType));
 rejected('Existing non-USDC transaction',()=>verifyTransfer(nonUsdc,{...expected,digest:nonUsdcDigest,sender:nonUsdc.Transaction.transaction.sender,notBefore:nonUsdc.Transaction.timestampMs-1}),'wrong-transfer');
 const unavailable='6VhmPjKGe8V6MfBTwYsHUDHB7ayKsXq8SH8dChfvXMfo';let lookupFailure;
 try{await readRecoveryTransaction(client,unavailable);}catch(e){lookupFailure=e.reason||e.code||e.name;}assert(lookupFailure,'Older lookup unexpectedly became available; update evidence');
 let state=initialState();state.status='finalized';state.final={finalizedAt:new Date(t.timestampMs-1).toISOString(),standings:[]};state.settlements=['one','two'].map(id=>({id,wallet:recipient,kind:'prize',amountUnits:expected.amountUnits,status:'unpaid'}));
 const admin='0x'+'c'.repeat(64),ctx={wallet:admin,organizer:true,now,id:'read-only-test',settlement:{digest,wallet:recipient,amountUnits:expected.amountUnits,paidAt}};
 const seed=structuredClone(state);
 const saved=transition(state,'settle',{expectedVersion:state.version,obligationId:'one',digest},ctx);state=saved.state;
 rejected('Same actual digest cannot pay another obligation',()=>transition(state,'settle',{expectedVersion:state.version,obligationId:'two',digest},ctx),'payment-used');
 assert.deepEqual(transition(state,'settle',{expectedVersion:state.version,obligationId:'one',digest},ctx).state,state);checks.push({name:'Same obligation retry is idempotent',passed:true});
 const db=new PGlite();
 try{
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
  for(const file of ['tests/fixtures/arcade-monthly/growth.sql','supabase/migrations/20261111172957_arcade_event_foundation.sql','supabase/migrations/20261111222359_arcade_event_usdc_terms.sql','docs/canopy-crown/schema-candidate.sql'])await db.exec(await fs.readFile(file,'utf8'));
  await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[admin]);
  await db.query('insert into private.canopy_crown_state(event_id,version,state) values($1,$2,$3)',[seed.id,seed.version,JSON.stringify(seed)]);
  await db.exec('set role service_role');
  await db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)',[seed.version,JSON.stringify(state),JSON.stringify(saved.receipts),admin,'settle']);
  const duplicate={...state,version:state.version+1};
  await assert.rejects(db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)',[state.version,JSON.stringify(duplicate),JSON.stringify(saved.receipts),admin,'settle']),e=>e.code==='23505');
  assert.deepEqual((await db.query('select public.canopy_crown_read_v1() as state')).rows[0].state,state);
  assert.equal((await db.query('select count(*)::int as n from private.canopy_crown_audit')).rows[0].n,1);
  checks.push({name:'Actual digest uniqueness and atomic rollback in disposable local SQL',passed:true});
 }finally{await db.close();}
 const evidence={checkedAt:new Date().toISOString(),scope:'Read-only Sui mainnet; historical facts are not tournament payouts. Duplicate/retry checks use disposable in-memory and local SQL obligations.',sdk:'@mysten/sui 2.26.1',reader:'netlify/lib/arcade-monthly-core.ts:readRecoveryTransaction',verifier:'scripts/canopy-crown/payments.mjs:verifyTransfer',endpoint:'https://fullnode.mainnet.sui.io:443',transfer:{digest,sender,recipient,amountUnits:expected.amountUnits,coinType:TERMS.coinType,paidAt,checkpoint:t.checkpoint,balanceChanges:t.balanceChanges},nonUsdc:{digest:nonUsdcDigest,paidAt:new Date(nonUsdc.Transaction.timestampMs).toISOString(),checkpoint:nonUsdc.Transaction.checkpoint},unavailable:{digest:unavailable,result:lookupFailure},checks,noFundsSent:true,noHostedWrites:true};
 await fs.writeFile('docs/canopy-crown/live-settlement-checks-20261211.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify({paidAt,checks,lookupFailure}));
}finally{await fs.rm(tmp,{recursive:true,force:true});}
