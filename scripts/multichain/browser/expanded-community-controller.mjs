// Unmounted client controller. No wallet secrets, game activation or automatic submits.
const PATH='/api/arcade-bnb-test/expanded-community';
const KEY='tree-expanded-community-pending-v1';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
export function createExpandedCommunityController({fetcher=fetch,storage,clock=Date.now,timeoutMs=8000}){
 let active=null,pending=null,busy=false;
 if(!storage||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>15000)throw Error('client-dependencies-required');
 try{const saved=JSON.parse(storage.getItem(KEY));if(saved&&uuid(saved.id)&&Number.isSafeInteger(saved.revision)&&saved.revision>=2)pending={id:saved.id,revision:saved.revision};}catch{}
 const status=()=>({phase:pending?'uncertain':active&&Date.parse(active.leaseUntil)>clock()?'ready':'inactive',busy,nativeRunId:active?.nativeRunId??null,gameplayAuthorized:false});
 async function post(body){
  const r=await fetcher(PATH,{method:'POST',credentials:'same-origin',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(timeoutMs)});
  if(!r.ok)throw Error('request-denied');const data=await r.json();
  if(data.reviewOnly!==true||data.gameplayAuthorized!==false||data.prizeEligible!==false)throw Error('invalid-response');return data;
 }
 async function exclusive(fn){if(busy)return {ok:false,reason:'busy'};busy=true;try{return await fn();}catch{return {ok:false,reason:pending?'check-receipt':'unavailable'};}finally{busy=false;}}
 async function lease(action){
  if(pending)return {ok:false,reason:'check-receipt'};
  if(action==='renew'&&(!active||Date.parse(active.leaseUntil)<=clock())){active=null;return {ok:false,reason:'expired'};}
  const old=active;active=null;
  const r=await post({action,...(action==='renew'?{id:old.id,revision:old.revision}:{})});
  if((action==='renew'&&(r.id!==old.id||r.revision!==old.revision+1))||r.accepted!==true||r.state!=='open'||!uuid(r.id)||!Number.isSafeInteger(r.revision)||r.revision<1||r.nativeRunId!=='grove-'+r.id.replaceAll('-','')||!(Date.parse(r.leaseUntil)>clock())||Date.parse(r.leaseUntil)>clock()+15000)throw Error('invalid-lease');
  active={id:r.id,revision:r.revision,nativeRunId:r.nativeRunId,leaseUntil:r.leaseUntil};return {ok:true,...status()};
 }
 return Object.freeze({status,start:()=>exclusive(()=>lease('admit')),renew:()=>exclusive(()=>lease('renew')),
  finish:run=>exclusive(async()=>{
   if(pending)return {ok:false,reason:'check-receipt'};
   if(!active||Date.parse(active.leaseUntil)<=clock()){active=null;return {ok:false,reason:'expired'};}
   const session=active;
   if(run?.runId!==session.nativeRunId)return {ok:false,reason:'wrong-run'};
   // Durable uncertainty marker BEFORE sending. Storage failure prevents the write.
   const marker={id:session.id,revision:session.revision+1};storage.setItem(KEY,JSON.stringify(marker));pending=marker;active=null;
   const result=await post({action:'finish',id:session.id,revision:session.revision,run});
   if(result.accepted!==true||result.state!=='completed'||result.id!==marker.id||result.revision!==marker.revision)throw Error('uncertain-result');
   storage.removeItem(KEY);pending=null;return {ok:true,result};
  }),
  recover:()=>exclusive(async()=>{
   if(!pending)return {ok:false,reason:'no-pending-result'};
   const result=await post({action:'receipt',...pending});
   if(result.available!==true||result.diagnosticOnly!==true||result.recorded!==true||result.id!==pending.id||result.revision!==pending.revision||result.kind!=='finish')return {ok:false,reason:'not-confirmed'};
   storage.removeItem(KEY);pending=null;return {ok:true,result};
  })
 });
}
