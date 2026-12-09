// Unpublished community-score host; no native game or leaderboard writes.
import {expandedCommunityRunId,COMMUNITY_SCORE_TYPE} from './expanded-community-score.mjs';
import {BNB_ORIGIN} from './bnb-game-access-core.mjs';
export const EXPANDED_COMMUNITY_PATH='/api/arcade-bnb-test/expanded-community';
const COOKIE='__Secure-tree_bnb_test';
export function createExpandedCommunityHttp({coordinator,community,admit,clock=Date.now}){
 if(typeof coordinator?.operate!=='function'||typeof admit!=='function'||typeof community?.finish!=='function'||typeof community?.recover!=='function')throw Error('trusted-host-dependencies-required');
 const reply=(status,body={accepted:false})=>Response.json({...body,reviewOnly:true,gameplayAuthorized:false,prizeEligible:false,scoreType:COMMUNITY_SCORE_TYPE},{status,headers:{'Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return async req=>{
  try{
   const url=new URL(req.url);
   if(url.origin!==BNB_ORIGIN||url.pathname!==EXPANDED_COMMUNITY_PATH||url.search||req.headers.get('origin')!==BNB_ORIGIN||req.headers.get('sec-fetch-site')==='cross-site')return reply(403);
   if(req.method!=='POST')return reply(405);
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')||req.headers.has('content-encoding'))return reply(400);
   const cookies=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
   const token=cookies[0]?.slice(COOKIE.length+1);
   if(cookies.length!==1||!/^bnbtest_[a-f0-9]{64}$/.test(token||''))return reply(401);
   if(!await admit(req))return reply(429);
   const reader=req.body?.getReader();if(!reader)return reply(400);
   const decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return reply(413);}text+=decoder.decode(value,{stream:true});}
   text+=decoder.decode();let b;try{b=JSON.parse(text);}catch{return reply(400);}
   if(!b||Array.isArray(b)||!['admit','renew','finish','receipt'].includes(b.action)||Object.keys(b).sort().join(',')!==(b.action==='admit'?'action':b.action==='finish'?'action,id,revision,run':'action,id,revision'))return reply(400);
   if(b.action==='receipt'){
    const receipt=await community.recover({sessionToken:token,origin:BNB_ORIGIN,id:b.id,revision:b.revision});
    if(receipt?.available!==true)return reply(403);
    return reply(200,{available:true,recorded:receipt.recorded===true,diagnosticOnly:true,...(receipt.recorded===true?{id:receipt.id,revision:receipt.revision,nativeRunId:receipt.nativeRunId,kind:receipt.kind,score:receipt.score}:{})});
   }
   const args={...b,sessionToken:token,origin:BNB_ORIGIN};
   const r=b.action==='finish'?await community.finish(args):await coordinator.operate(args);
   if(r?.accepted!==true)return reply(403);
   // A delayed response cannot deliver a usable lease after it already expired.
   if(r.state!=='completed'&&(!Number.isFinite(Date.parse(r.leaseUntil))||Date.parse(r.leaseUntil)<=clock()))return reply(403);
   return reply(200,{accepted:true,id:r.id,revision:r.revision,state:r.state,leaseUntil:r.leaseUntil,nativeRunId:expandedCommunityRunId(r.id),...(b.action==='finish'?{score:r.score,badges:r.badges}:{})});
  }catch{return reply(503);}
 };
}
