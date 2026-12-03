// Source-only checkout transport. No signing, auto-payment, retry or persistence.
// Wire to the existing authenticated session and wallet checkout UI explicitly.
export function createNativeContinueTransport({getSession,fetch:send=globalThis.fetch,origin=globalThis.location?.origin,clock=Date.now}){
 if(!['https://tree-token.xyz','https://www.tree-token.xyz'].includes(origin)||typeof getSession!=='function'||typeof send!=='function')throw Error('canonical-native-transport-required');
 const actions=['checkpoint-context','checkpoint','bnb-recovery-context','bnb-discover','bnb-lookup','bnb-context','bnb-challenge','bnb-open','bnb-reconcile','bnb-record','complete','offer','record','recover','prepare','activate'];
 const identity=s=>s&&JSON.stringify([s.sessionToken,s.nativeRunId,s.runId,s.accountId,s.epoch,s.expiresAt]);
 return Object.freeze(Object.fromEntries(actions.map(action=>[action,async input=>{
  const session=getSession(),before=identity(session);
  if(!/^[a-f0-9]{64}$/.test(session?.sessionToken||'')||!/^grove-[a-f0-9]{32}$/.test(session?.nativeRunId||'')||typeof session?.epoch!=='string'||!session.epoch.length||!Number.isSafeInteger(session.expiresAt)||session.expiresAt<=clock())throw Error('native-session-required');
  if((action==='offer'&&input?.runId!==session.nativeRunId)||(action==='checkpoint'&&input?.nativeRunId!==session.nativeRunId))throw Error('native-run-changed');
  const checkpointSequence=action==='checkpoint'?input?.continuesUsed+1:null;
  // Serialize before sending; credentials can only be supplied by getSession.
  const body=JSON.stringify(input);if(new TextEncoder().encode(body).byteLength>(action==='bnb-open'?8192:2048))throw Error('request-too-large');
  const response=await send(origin+'/play/treeforce89/api/shared-continue-'+action,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.sessionToken},body});
  if(identity(getSession())!==before||session.expiresAt<=clock())throw Error('native-session-changed-review-required');
  if(!response.ok)throw Error('continue-review-required');
  const result=await response.json();
  if(identity(getSession())!==before||session.expiresAt<=clock())throw Error('native-session-changed-review-required');
  if(!result||typeof result!=='object'||Array.isArray(result))throw Error('invalid-continue-response');
  if(['checkpoint-context','checkpoint','bnb-recovery-context','bnb-discover','bnb-lookup','bnb-context','bnb-challenge','bnb-open','bnb-reconcile','bnb-record','complete','offer','record','recover'].includes(action)&&result.restoreAuthorized!==false)throw Error('invalid-continue-response');
  if(action==='checkpoint'&&(!['saved','existing'].includes(result.status)||!Number.isSafeInteger(result.sequence)||result.sequence!==checkpointSequence||(session.runId&&result.runId!==session.runId)||!(/^[a-f0-9]{64}$/.test(result.checkpointHash||''))||!(/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(result.runId||''))||['requiresPayment','paymentEnabled','continueAuthorized','gameplayAuthorized'].some(k=>result[k]!==false)))throw Error('invalid-checkpoint-response');
  if(action==='checkpoint-context'&&(result.nativeRunId!==session.nativeRunId||!Number.isSafeInteger(result.sequence)||result.sequence<1||result.sequence>2147483647||result.expiresAt!==session.expiresAt||result.network!=='sui:mainnet'||!/^0x[a-f0-9]{64}$/.test(result.suiWallet||'')||['requiresPayment','paymentEnabled','continueAuthorized','gameplayAuthorized'].some(k=>result[k]!==false)))throw Error('invalid-checkpoint-context');
  return result;
 }])));
}
