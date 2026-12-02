import {createNativeContinueTransport} from './native-continue-transport.mjs';
import {mountNativeBnbRecovery} from './native-bnb-recovery-mount.mjs';
// Recovery identity is independent of zero-life/ownership checks; it grants no access.
export function mountConnectedBnbRecovery({root,getSession,getSui,subscribeSui,origin,fetch,clock=Date.now}){
 const container=root.ownerDocument.createElement('div'),status=root.ownerDocument.createElement('p');
 status.setAttribute('role','status');status.textContent='Checking receipt recovery access…';container.append(status);root.append(container);
 let disposed=false,controls,unsubscribe=()=>{};
 const detach=()=>{const off=unsubscribe;unsubscribe=()=>{};off();};
 const destroy=()=>{if(disposed)return;disposed=true;detach();controls?.destroy();container.remove();};
 const ready=(async()=>{try{
  const original=structuredClone(getSession()),identity=JSON.stringify(original),selected=getSui();
  const fresh=()=>{const current=getSui();if(disposed||JSON.stringify(getSession())!==identity||current.account.address!==selected.account.address||current.wallet!==selected.wallet||current.network!==selected.network||original.expiresAt<=clock())throw Error('recovery-session-changed');};
  unsubscribe=subscribeSui(()=>{try{fresh();}catch{destroy();}});
  // Store subscriptions may invoke the listener synchronously before returning.
  if(disposed){detach();return false;}fresh();
  const context=await createNativeContinueTransport({getSession,origin,fetch,clock})['bnb-recovery-context']({});fresh();
  if(context.suiWallet!==selected.account.address||context.nativeRunId!==original.nativeRunId||context.expiresAt!==original.expiresAt||context.network!=='sui:mainnet'||context.restoreAuthorized!==false||context.paymentEnabled!==false||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(context.runId||'')||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(context.accountId||''))throw Error('recovery-context-required');
  const sharedSession=()=>{fresh();return {...original,wallet:context.suiWallet,runId:context.runId,accountId:context.accountId};};
  controls=mountNativeBnbRecovery({root:container,getSession:sharedSession,origin,fetch,clock,storage:root.ownerDocument.defaultView.localStorage,legacyStorage:root.ownerDocument.defaultView.sessionStorage,locks:root.ownerDocument.defaultView.navigator.locks});status.remove();return true;
 }catch{detach();if(!disposed)status.textContent='Receipt recovery is unavailable for this session. Keep your payment details and do not pay again.';return false;}})();
 return Object.freeze({ready,destroy});
}
