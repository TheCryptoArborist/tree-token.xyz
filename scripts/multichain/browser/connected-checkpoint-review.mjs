import {createNativeContinueTransport} from './native-continue-transport.mjs';
import {mountInterruptedBnbCheckpointControls} from './interrupted-bnb-checkpoint-controls.mjs';
// Enabled only by the disabled candidate wrapper. No assumed continuation counter.
export function mountConnectedCheckpointReview({root,getSession,getSui,subscribeSui,getSnapshot,origin,fetch,clock=Date.now}){
 const container=root.ownerDocument.createElement('div'),status=root.ownerDocument.createElement('p');status.setAttribute('role','status');status.textContent='Checking the interrupted run…';container.append(status);root.append(container);
 let disposed=false,controls,off=()=>{};
 const detach=()=>{const stop=off;off=()=>{};stop();};
 const destroy=()=>{if(disposed)return;disposed=true;detach();controls?.destroy();container.remove();};
 const ready=(async()=>{try{
  const original=structuredClone(getSession()),identity=JSON.stringify(original),snapshot=JSON.stringify(getSnapshot()),selected=getSui();
  const fresh=()=>{const current=getSui();if(disposed||JSON.stringify(getSession())!==identity||JSON.stringify(getSnapshot())!==snapshot||current.wallet!==selected.wallet||current.account.address!==selected.account.address||current.network!==selected.network||original.expiresAt<=clock())throw Error('checkpoint-session-changed');};
  off=subscribeSui(()=>{try{fresh();}catch{destroy();}});if(disposed){detach();return false;}fresh();
  const context=await createNativeContinueTransport({getSession,origin,fetch,clock})['checkpoint-context']({});fresh();
  if(context.suiWallet!==selected.account.address)throw Error('checkpoint-wallet-mismatch');
  controls=mountInterruptedBnbCheckpointControls({root:container,enabled:true,getSession,getSui,subscribeChanges:subscribeSui,origin,fetch,clock,
   getInterruptedRun:()=>{fresh();return {nativeRunId:original.nativeRunId,continuesUsed:context.sequence-1,lives:0,snapshot:JSON.parse(snapshot)};}});
  status.remove();return true;
 }catch{detach();if(!disposed)status.textContent='Checkpoint review is unavailable. Close and reopen to check again. No payment was requested.';return false;}})();
 return Object.freeze({ready,destroy});
}
