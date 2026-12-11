// Expiring, secret-protected, fixed-transaction read-only deployment probe.
import {createHash,timingSafeEqual} from 'node:crypto';
import {readSettlementHistory,readSettlementTransaction} from './settlement-history.mjs';
import {verifyTransfer} from './payments.mjs';
export function createSettlementVerifierProbe({tokenHash,expiresAt,client,readPrimary,history=readSettlementHistory,clock=Date.now}){
 return async req=>{
 const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(req.method!=='GET')return reply(405,{error:'read-only'});
 if(clock()>=expiresAt)return reply(403,{error:'probe-closed'});
 const token=req.headers.get('authorization')?.replace(/^Bearer /,'')||'';
 const hash=createHash('sha256').update(token).digest('hex');
 if(!/^[a-f0-9]{64}$/.test(tokenHash)||!timingSafeEqual(Buffer.from(hash),Buffer.from(tokenHash)))return reply(401,{error:'probe-token-required'});
 const which=new URL(req.url).searchParams.get('case');if(!['recent','historical'].includes(which))return reply(400,{error:'fixed-case-required'});
 try{
 let result,usedHistory=false,agreement=false;
 const digest=which==='recent'?'2wxXcbVf7X1eV3Pba3dVH9qS3yd3UvfACuajzt7t82mx':'6VhmPjKGe8V6MfBTwYsHUDHB7ayKsXq8SH8dChfvXMfo';
 if(which==='recent'){
 result=await readPrimary(client,digest);const other=await history(digest),a=result.Transaction,b=other.Transaction;
 const balances=x=>JSON.stringify(x.map(c=>[c.address,c.coinType,c.amount]).sort());
 agreement=a.digest===b.digest&&a.timestampMs===b.timestampMs&&a.checkpoint===b.checkpoint&&a.transaction.sender===b.transaction.sender&&balances(a.balanceChanges)===balances(b.balanceChanges);if(!agreement)throw Error('history-disagrees');
 }else{
 result=await readSettlementTransaction(client,digest,{readPrimary:async(...args)=>{try{return await readPrimary(...args)}catch(e){usedHistory=e.reason==='notFound';throw e;}}});
 }
 const t=result.Transaction,expected={digest,sender:t.transaction.sender,recipient:'0x078c1158478743b702c0067a8502ab4a8b33bba10eefeb1a341e553b79da7bf5',amountUnits:'48581153',notBefore:t.timestampMs-1,notAfter:clock()+1,now:clock()};
 const reject=(patch,code)=>{try{verifyTransfer(result,{...expected,...patch});return false;}catch(e){return e.code===code;}};
 if(which==='recent'){
 verifyTransfer(result,expected);
 const mismatchChecks={wrongAmount:reject({amountUnits:'1'},'wrong-transfer'),wrongRecipient:reject({recipient:'0x'+'b'.repeat(64)},'wrong-transfer'),wrongSender:reject({sender:'0x'+'c'.repeat(64)},'wrong-sender'),tooOld:reject({notBefore:t.timestampMs+1},'payment-outside-window')};
 if(!Object.values(mismatchChecks).every(Boolean))throw Error('mismatch-accepted');
 return reply(200,{case:which,passed:true,digest,agreement,mismatchChecks,readOnly:true});
 }
 if(!reject({},'wrong-transfer'))throw Error('non-usdc-accepted');
 return reply(200,{case:which,passed:true,digest,usedHistory,nonUsdcRejected:true,checkpoint:t.checkpoint,readOnly:true});
 }catch(e){return reply(503,{error:e.code||e.reason||'probe-unavailable',readOnly:true});}
 };
}
