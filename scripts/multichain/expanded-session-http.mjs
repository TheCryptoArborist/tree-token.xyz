// Unpublished host interface under the existing HttpOnly cookie's Path.
// It reviews lease transitions; it never forwards a request to a live game.
import {BNB_ORIGIN} from './bnb-game-access-core.mjs';
export const EXPANDED_SESSION_PATH='/api/arcade-bnb-test/expanded-session';
const COOKIE='__Secure-tree_bnb_test';
export function createExpandedSessionHttp({coordinator,admit,recover,clock=Date.now}){
 if(typeof coordinator?.operate!=='function'||typeof admit!=='function')throw Error('trusted-host-dependencies-required');
 const reply=(status,body={accepted:false})=>Response.json({...body,reviewOnly:true,gameplayAuthorized:false},{status,headers:{'Cache-Control':'no-store','Netlify-CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return async req=>{
  try{
   const url=new URL(req.url);
   if(url.origin!==BNB_ORIGIN||url.pathname!==EXPANDED_SESSION_PATH||url.search||req.headers.get('origin')!==BNB_ORIGIN||req.headers.get('sec-fetch-site')==='cross-site')return reply(403);
   if(req.method!=='POST')return reply(405);
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||'')||req.headers.has('content-encoding'))return reply(400);
   const cookies=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
   const token=cookies[0]?.slice(COOKIE.length+1);
   if(cookies.length!==1||!/^bnbtest_[a-f0-9]{64}$/.test(token||''))return reply(401);
   if(!await admit(req))return reply(429);
   const reader=req.body?.getReader();if(!reader)return reply(400);
   const decoder=new TextDecoder('utf-8',{fatal:true});let text='',size=0;
   for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();return reply(413);}text+=decoder.decode(value,{stream:true});}
   text+=decoder.decode();let b;try{b=JSON.parse(text);}catch{return reply(400);}
   if(!b||Array.isArray(b)||!['admit','renew','continue','complete','receipt'].includes(b.action)||Object.keys(b).sort().join(',')!==(b.action==='admit'?'action':'action,id,revision'))return reply(400);
   if(b.action==='receipt'){
    if(typeof recover!=='function')return reply(503);
    const receipt=await recover({sessionToken:token,origin:BNB_ORIGIN,id:b.id,revision:b.revision});
    if(receipt?.available!==true)return reply(403);
    return reply(200,{available:true,recorded:receipt.recorded===true,diagnosticOnly:true,...(receipt.recorded===true?{id:receipt.id,revision:receipt.revision,nativeRunId:receipt.nativeRunId,kind:receipt.kind,score:receipt.score}:{})});
   }
   const r=await coordinator.operate({...b,sessionToken:token,origin:BNB_ORIGIN});
   if(r?.accepted!==true)return reply(403);
   // A delayed response cannot deliver a usable lease after it already expired.
   if(r.state!=='completed'&&(!Number.isFinite(Date.parse(r.leaseUntil))||Date.parse(r.leaseUntil)<=clock()))return reply(403);
   return reply(200,{accepted:true,id:r.id,revision:r.revision,state:r.state,leaseUntil:r.leaseUntil});
  }catch{return reply(503);}
 };
}
