import {createNativeContinueTransport} from './native-continue-transport.mjs';
// Headless, default-off controller. No UI mount, signing, checkout or scene grant.
export function createInterruptedBnbCheckpointController({enabled=false,getSession,getInterruptedRun,getSui,subscribeChanges,origin,fetch,clock=Date.now}){
 if(typeof enabled!=='boolean')throw Error('explicit-checkpoint-controller-policy-required');
 let phase=enabled?'idle':'disabled',saved=null,context=null,off=()=>{},identity,runText,selection,original;
 const detach=()=>{const stop=off;off=()=>{};stop();};
 const cancel=()=>{phase='cancelled';context=null;detach();};
 const state=()=>({phase,retryAllowed:phase==='review-required',requiresPayment:false,restoreAuthorized:false,gameplayAuthorized:false});
 if(!enabled)return Object.freeze({state,prepare:async()=>{throw Error('checkpoint-controller-disabled');},retry:async()=>{throw Error('checkpoint-controller-disabled');},destroy:()=>{}});
 if([getSession,getInterruptedRun,getSui,subscribeChanges].some(f=>typeof f!=='function'))throw Error('checkpoint-controller-adapters-required');
 original=structuredClone(getSession());identity=JSON.stringify(original);runText=JSON.stringify(getInterruptedRun());selection=getSui();
 const address=selection?.account?.address,wallet=selection?.wallet,network=selection?.network;
 const input=JSON.parse(runText);
 if(!/^0x[a-f0-9]{64}$/.test(address||'')||!wallet||network!=='sui:mainnet'||input?.nativeRunId!==original?.nativeRunId||input?.snapshot?.runId!==original?.nativeRunId||input.lives!==0||!Number.isSafeInteger(input.continuesUsed)||input.continuesUsed<0)throw Error('interrupted-run-required');
 const fresh=()=>{
  const current=getSui();
  if(phase==='cancelled'||JSON.stringify(getSession())!==identity||JSON.stringify(getInterruptedRun())!==runText||current?.account?.address!==address||current?.wallet!==wallet||current?.network!==network||!Number.isSafeInteger(original.expiresAt)||original.expiresAt<=clock()){
   cancel();throw Error('checkpoint-context-changed');
  }
 };
 const transport=createNativeContinueTransport({getSession,origin,fetch,clock});
 off=subscribeChanges(()=>{try{fresh();}catch{/* Cancellation is sticky, including away-and-back changes. */}});
 if(typeof off!=='function')throw Error('checkpoint-subscription-required');
 if(phase==='cancelled')detach();
 const execute=async retry=>{
  if(retry?phase!=='review-required':phase!=='idle')throw Error('checkpoint-action-unavailable');
  fresh();phase='saving';
  try{
   if(!saved){saved=await transport.checkpoint(JSON.parse(runText));fresh();}
   phase='context';
   const value=await transport['bnb-context']({});fresh();
   if(value.nativeRunId!==original.nativeRunId||value.runId!==saved.runId||value.sequence!==saved.sequence||value.suiWallet!==address||value.expiresAt!==original.expiresAt||value.network!=='sui:mainnet'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value.accountId||'')||['restoreAuthorized','requiresPayment','paymentEnabled','continueAuthorized','gameplayAuthorized'].some(k=>value[k]!==false))throw Error('checkpoint-context-invalid');
   // Return only identity needed by the separately reviewed checkout, no credential.
   context={suiWallet:value.suiWallet,accountId:value.accountId,runId:value.runId,nativeRunId:value.nativeRunId,sequence:value.sequence,expiresAt:value.expiresAt,network:value.network};
   phase='ready';return {...state(),context:{...context}};
  }catch{
   try{fresh();}catch{throw Error('checkpoint-context-changed');}
   phase='review-required';throw Error('checkpoint-review-required');
  }
 };
 return Object.freeze({state:()=>{if(phase!=='cancelled')try{fresh();}catch{}return state();},prepare:()=>execute(false),retry:()=>execute(true),destroy:cancel});
}
