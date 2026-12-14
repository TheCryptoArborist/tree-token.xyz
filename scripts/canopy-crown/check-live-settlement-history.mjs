import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
import {build} from '../../vendor/arcade-monthly/node_modules/esbuild/lib/main.js';
import {SuiGrpcClient} from '../../vendor/arcade-monthly/node_modules/@mysten/sui/dist/grpc/index.mjs';
import {readSettlementHistory,readSettlementTransaction} from './settlement-history.mjs';import {verifyTransfer} from './payments.mjs';
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'crown-history-'));
try{
 await build({entryPoints:['netlify/lib/arcade-monthly-core.ts'],outfile:tmp+'/reader.mjs',bundle:true,format:'esm',platform:'node',nodePaths:[path.resolve('vendor/arcade-monthly/node_modules')]});
 const {readRecoveryTransaction}=await import(pathToFileURL(tmp+'/reader.mjs'));
 const client=new SuiGrpcClient({network:'mainnet',baseUrl:'https://fullnode.mainnet.sui.io:443'}),digest='2wxXcbVf7X1eV3Pba3dVH9qS3yd3UvfACuajzt7t82mx';
 const primary=await readRecoveryTransaction(client,digest),history=await readSettlementHistory(digest),a=primary.Transaction,b=history.Transaction;
 for(const k of ['digest','timestampMs','checkpoint'])assert.equal(b[k],a[k]);assert.equal(b.transaction.sender,a.transaction.sender);
 const sorted=x=>x.map(c=>JSON.stringify(c,Object.keys(c).sort())).sort();assert.deepEqual(sorted(b.balanceChanges),sorted(a.balanceChanges));
 const expected={digest,sender:b.transaction.sender,recipient:'0x078c1158478743b702c0067a8502ab4a8b33bba10eefeb1a341e553b79da7bf5',amountUnits:'48581153',notBefore:b.timestampMs-1,notAfter:Date.now()+1,now:Date.now()};verifyTransfer(history,expected);
 assert.throws(()=>verifyTransfer(history,{...expected,amountUnits:'48581154'}),e=>e.code==='wrong-transfer');
 const oldDigest='6VhmPjKGe8V6MfBTwYsHUDHB7ayKsXq8SH8dChfvXMfo';let primaryUnavailable=false;
 const old=await readSettlementTransaction(client,oldDigest,{readPrimary:async(...args)=>{try{return await readRecoveryTransaction(...args)}catch(e){primaryUnavailable=e.reason==='notFound';throw e}}});assert(primaryUnavailable);
 assert.throws(()=>verifyTransfer(old,{...expected,digest:oldDigest,sender:old.Transaction.transaction.sender,notBefore:old.Transaction.timestampMs-1}),e=>e.code==='wrong-transfer');
 const report={checkedAt:new Date().toISOString(),readOnly:true,noHostedWrites:true,primaryAndHistoryAgree:true,recentDigest:digest,recentUsdcAcceptedAgainstHistoricalFacts:true,wrongAmountRejected:true,oldDigest,primaryUnavailable,oldRetrievedByFallback:true,oldTimestamp:new Date(old.Transaction.timestampMs).toISOString(),oldCheckpoint:old.Transaction.checkpoint,oldNonUsdcRejected:true,scope:'Source candidate only; live tournament remains closed. Public endpoints have no guaranteed availability.'};
 await fs.writeFile('docs/canopy-crown/settlement-history-checks-20261211.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await fs.rm(tmp,{recursive:true,force:true});}
