// Isolated owner rehearsal adapter. Not imported by the published review handler.
import {decideTestReview} from './test-review.mjs';
import {createService} from './service.mjs';
import {initialState} from './domain.mjs';
import {createSessionAccess} from './session-access.mjs';
import {createWinnerVerifier} from './winner-verification.mjs';

export function createOrganizerScoreRehearsal({rpc,storeForOwner,profile,opensAt,expiresAt,clock=Date.now,winnerVerifier=createWinnerVerifier(profile)}) {
  if (!Number.isFinite(opensAt) || !Number.isFinite(expiresAt) || expiresAt<=opensAt || expiresAt-opensAt>86400000) throw Error('Rehearsal requires a window of at most 24 hours');
  const access=createSessionAccess({rpc,clock});
  const origins=['https://tree-token.xyz','https://www.tree-token.xyz'];
  const reply=(status,error)=>Response.json({error,rehearsal:true},{status,headers:{'Cache-Control':'no-store'}});
  return async req=>{
    const url=new URL(req.url),origin=req.headers.get('origin')||url.origin,action=url.searchParams.get('action')||'status';
    if (!origins.includes(url.origin)||origin!==url.origin||req.headers.get('sec-fetch-site')==='cross-site') return reply(403,'origin-not-allowed');
    if (clock()<opensAt||clock()>=expiresAt) return reply(403,'rehearsal-closed');
    if (!['status','start','evidence','verify-score','review-test'].includes(action)) return reply(409,'action-closed');
    if (req.method!==(action==='status'?'GET':'POST')) return reply(405,'method-not-allowed');
    try {
      const auth=await access.authenticate(req,origin);
      if (!await access.isOrganizer(auth,origin)) return reply(403,'organizer-required');
      // Caller supplies a dedicated rehearsal store, never the official event ledger.
      const store=storeForOwner(auth.wallet);
      if(action==='review-test'){
        if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(400,'json-required');
        const reader=req.body?.getReader();if(!reader)return reply(400,'invalid-json');let size=0,chunks=[];
        for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return reply(413,'request-too-large');}chunks.push(value);}
        let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{return reply(400,'invalid-json');}
        const state=await store.read();
        if(!state||state.rehearsal?.expiresAt!==expiresAt)return reply(409,'saved-attempt-required');
        const result=decideTestReview(state,body,{wallet:auth.wallet,now:clock()});
        const current=await access.authenticate(req,origin);
        if(clock()>=expiresAt)return reply(403,'rehearsal-closed');
        if(current.wallet!==auth.wallet||!await access.isOrganizer(current,origin))return reply(403,'organizer-required');
        await store.commit(state,result.state,[],auth.wallet,'review-test');
        return Response.json({view:result.view,rehearsal:true,officialEntry:false},{headers:{'Cache-Control':'no-store'}});
      }
      const service=createService({
        origins,clock,preview:true,replayProfile:profile,winnerVerifier,
        capabilities:{payments:false,scoring:true,awards:false,winnerVerification:true},
        authenticate:access.authenticate,isOrganizer:access.isOrganizer,eligibility:async session=>session.wallet===auth.wallet,
        store:{
          read:async()=>{
            const saved=await store.read();
            if (saved) {
              if(saved.rehearsal?.owner!==auth.wallet||saved.rehearsal?.expiresAt!==expiresAt) throw Error('Wrong rehearsal ledger');
              return saved;
            }
            const state=initialState();
            state.title='Canopy Crown ’89 — organizer score test';
            state.rehearsal={owner:auth.wallet,expiresAt};
            state.startsAt=new Date(opensAt).toISOString();state.endsAt=new Date(expiresAt).toISOString();
            // Test admission only; no receipt, entry fee, prize or reward entitlement.
            state.entries.push({wallet:auth.wallet,disqualified:false,rehearsal:true});
            return state;
          },
          commit:async(...args)=>{
            if (clock()>=expiresAt) throw Object.assign(Error('rehearsal-closed'),{code:'rehearsal-closed',status:403});
            const current=await access.authenticate(req,origin);
            if(current.wallet!==auth.wallet||!await access.isOrganizer(current,origin)) throw Object.assign(Error('organizer-required'),{code:'organizer-required',status:403});
            return store.commit(...args);
          },
        },
      });
      const response=await service(req),body=await response.json();
      if(response.status>=500)return reply(503,'rehearsal-unavailable');
      return Response.json({...body,rehearsal:true,officialEntry:false},{status:response.status,headers:{'Cache-Control':'no-store'}});
    } catch(error) {
      return reply([400,401,403,409,413].includes(error.status)?error.status:503,[400,401,403,409,413].includes(error.status)?error.code:'rehearsal-unavailable');
    }
  };
}
