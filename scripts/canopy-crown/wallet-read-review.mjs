// Read-only login acceptance. No tournament database, organizer grants or writes.
import {createSessionAccess} from './session-access.mjs';
import {initialState,publicView} from './domain.mjs';
const canonical=['https://tree-token.xyz','https://www.tree-token.xyz'];
export function createWalletReadReview({rpc,clock=Date.now}){
 const access=createSessionAccess({rpc,clock});
 return async req=>{
  const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  try{
   const url=new URL(req.url),origin=req.headers.get('origin')||url.origin;
   const official=canonical.includes(origin);
   const draft=/^https:\/\/[a-f0-9]{24}--tree-token\.netlify\.app$/.test(origin);
   if((!official&&!draft)||req.headers.get('sec-fetch-site')==='cross-site')return json({error:'origin-not-allowed'},403);
   if(req.method!=='GET'||(url.searchParams.get('action')||'status')!=='status')return json({error:'read-only-review'},405);
   let auth=null,organizer=false;
   if(req.headers.has('authorization')){
    if(!official)return json({error:'Use the official website for the Arcade sign-in test.'},403);
    auth=await access.authenticate(req,origin);
    organizer=await access.isOrganizer(auth,origin);
   }
   return json({preview:true,capabilities:{payments:false,scoring:false,awards:false,winnerVerification:false},review:{readOnly:true,canonicalLoginRequired:!official,sessionVerified:!!auth,organizerVerified:organizer,recordsConnected:false},...publicView(initialState(),clock(),auth?.wallet,organizer)});
  }catch(error){return json({error:error.status===401?'invalid-session':'service-unavailable'},error.status===401?401:503);}
 };
}
