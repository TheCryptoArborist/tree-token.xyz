import {ARCADE_SESSION_KEY} from './arcade-session.mjs';
// Reuse the deployed Arcade challenge/session API and the existing wallet adapter.
// No transaction, check-in, SDK replacement, or navigation occurs here.
export async function signInHere({bridge,storage,legacyStorage,fetchImpl=fetch,now=Date.now,isCurrent=()=>true}){
 const wallet=bridge.getWalletState();const address=wallet?.address?.toLowerCase();
 if(!wallet?.connected||!/^0x[0-9a-f]{64}$/.test(address||''))throw Error('Connect your Sui wallet first.');
 const check=()=>{if(!isCurrent()||!bridge.getWalletState()?.connected||bridge.getWalletState().address?.toLowerCase()!==address)throw Error('Sign-in stopped because the wallet or account changed. Please try again.');};
 const request=async(action,body)=>{
  const r=await fetchImpl('/api/arcade-growth?action='+action,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(65000)});
  const data=await r.json();check();if(!r.ok||data.status!=='ok')throw Error(data.message||'Wallet sign-in is temporarily unavailable. Please try again.');return data;
 };
 const {challenge}=await request('challenge',{wallet:address});
 if(challenge?.wallet!==address||typeof challenge.challengeId!=='string'||!challenge.challengeId||challenge.challengeId.length>300||typeof challenge.message!=='string'||!challenge.message||challenge.message.length>12000||!(Date.parse(challenge.expiresAt)>now()))throw Error('The sign-in message expired or was invalid. Please try again.');
 check();const signed=await bridge.signPersonalMessage({message:new TextEncoder().encode(challenge.message)});check();
 if(typeof signed?.signature!=='string'||!signed.signature||signed.signature.length>8192)throw Error('The wallet did not return a sign-in signature.');
 const {session}=await request('session',{wallet:address,challengeId:challenge.challengeId,signature:signed.signature});check();
 if(session?.wallet!==address||!/^[a-f0-9]{64}$/.test(session.token||'')||!(Date.parse(session.expiresAt)>now()))throw Error('The sign-in service returned an invalid session. Please try again.');
 const saved={version:1,token:session.token,wallet:address,expiresAt:session.expiresAt,walletId:wallet.walletId,walletName:wallet.walletName};
 let persisted=false;for(const source of [storage,legacyStorage])try{if(source){source.setItem(ARCADE_SESSION_KEY,JSON.stringify(saved));persisted=true;break;}}catch{}
 if(!persisted)throw Error('Your browser could not save the sign-in. Allow site storage and try again.');
 return saved;
}
// Explicit sign-out clears both shared stores before waiting on server revocation.
export async function signOutHere({storage,legacyStorage,sessionClient,onSignedOut=()=>{},fetchImpl=fetch}){
 const tokens=new Set();let storageFailed=false;
 for(const source of [storage,legacyStorage])if(source){
  try{const saved=JSON.parse(source.getItem(ARCADE_SESSION_KEY)||'null');if(/^[a-f0-9]{64}$/.test(saved?.token||''))tokens.add(saved.token);}catch{}
  try{source.removeItem(ARCADE_SESSION_KEY);}catch{storageFailed=true;}
 }
 sessionClient.invalidate();onSignedOut();
 const results=await Promise.allSettled([...tokens].map(async token=>{
  const response=await fetchImpl('/api/arcade-growth?action=logout',{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Server sign-out unavailable');
 }));
 if(storageFailed)throw Error('Your browser could not clear saved sign-in. Clear this site’s storage to finish signing out.');
 return {revoked:results.every(result=>result.status==='fulfilled')};
}
export function mountWalletSignIn({button,bridge,sessionClient,storage,legacyStorage,onSignedIn,onSignedOut=onSignedIn,doc=document}){
 const dialog=doc.createElement('dialog');dialog.className='crown-wallet-dialog';dialog.id='crown-wallet-dialog';dialog.setAttribute('aria-labelledby','crown-wallet-title');
 dialog.innerHTML='<div class="crown-wallet-heading"><h2 id="crown-wallet-title">Sign in to Canopy Crown ’89</h2><button type="button" id="crown-wallet-close" aria-label="Close wallet sign-in">×</button></div><p id="crown-wallet-description">Use your Sui wallet. Approve the shared Tree Arcade sign-in message—no payment or gas fee.</p><p id="crown-wallet-status" role="status" hidden>Signed in</p><button type="button" id="crown-wallet-switch" hidden>Switch wallet/account</button><button type="button" id="crown-wallet-signout" class="crown-signin" hidden>Sign out</button><div id="crown-wallet-options"></div><div id="crown-wallet-account"></div><button type="button" id="crown-wallet-confirm" class="crown-signin" hidden>Sign in with this account</button><p id="crown-wallet-notice" role="status" aria-live="polite"></p>';
 doc.body.append(dialog);const el=id=>dialog.querySelector('#crown-wallet-'+id);let busy=false,switching=false,lastSessionToken=null,generation=0,lastAddress=bridge.getWalletState()?.address;
 const note=text=>el('notice').textContent=text;
 function render(){
  const signed=sessionClient.session();lastSessionToken=signed?.token||null;button.textContent=signed?`${signed.wallet.slice(0,6)}…${signed.wallet.slice(-4)}`:'Sign in';button.setAttribute('aria-label',signed?'Wallet settings for '+signed.wallet:'Sign in with your wallet');button.title=signed?signed.wallet:'Sign in without leaving this page';
  el('title').textContent=signed?'Your Arcade wallet':'Sign in to Canopy Crown ’89';
  el('description').textContent=signed?'Manage your shared Tree Arcade sign-in. Signing out keeps your earned progress and rewards.':'Use your Sui wallet. Approve the shared Tree Arcade sign-in message—no payment or gas fee.';
  el('signout').hidden=!signed;
  el('status').hidden=!signed;el('switch').hidden=!signed;el('switch').disabled=busy;
  el('options').hidden=!!signed&&!switching;el('account').hidden=!!signed&&!switching;
  el('options').replaceChildren();
  for(const wallet of bridge.getAvailableWallets?.()||[]){
   const choice=doc.createElement('button');choice.type='button';choice.textContent=wallet.name;choice.disabled=busy;
   choice.onclick=async()=>{if(busy)return;busy=true;render();note('Connect in your wallet, then choose your account below.');try{await bridge.connectWallet(wallet.id);}catch(e){note(e.message||'Connection cancelled. Try again when ready.');}finally{busy=false;render();}};el('options').append(choice);
  }
  if(!el('options').children.length)el('options').textContent='No Sui wallet detected. Open this page in your wallet’s browser or enable your Sui wallet extension.';
  const state=bridge.getWalletState();el('account').replaceChildren();el('confirm').hidden=!!signed||!state?.connected;el('confirm').disabled=busy;
  if(state?.connected){
   const label=doc.createElement('label');label.textContent='Wallet account';const select=doc.createElement('select');select.setAttribute('aria-label','Wallet account');select.disabled=busy;
   const accounts=bridge.getAvailableAccounts?.(state.walletId)||[];
   for(const a of accounts.length?accounts:[{address:state.address}]){const option=doc.createElement('option');option.value=a.address;option.textContent=a.label?`${a.label} · ${a.address}`:a.address;select.append(option);}select.value=state.address;
   select.onchange=()=>{bridge.selectAccount({walletId:state.walletId,address:select.value});note('Account selected. Sign in to continue.');};label.append(select);el('account').append(label);
   el('confirm').textContent='Sign in with this account';
  }
 }
 el('switch').onclick=()=>{switching=true;render();note('Choose a wallet or account below. A different account needs its own sign-in.');};
 button.onclick=()=>{switching=false;if(!['https://tree-token.xyz','https://www.tree-token.xyz'].includes(location.origin)){note('Wallet sign-in is available on tree-token.xyz.');}else note(sessionClient.session()?'You are already signed in. You can sign out or switch wallet or account here.':'Choose your wallet to continue without leaving this page.');render();dialog.showModal();};
 el('signout').onclick=async()=>{
  generation++;busy=true;render();note('Signing out…');
  try{const result=await signOutHere({storage,legacyStorage,sessionClient,onSignedOut:()=>{render();void onSignedOut();}});note(result.revoked?'Signed out of Tree Arcade. Your progress and rewards stay with your wallet.':'Signed out on this browser. Server sign-out could not be confirmed; the old session expires automatically.');}
  catch(e){note(e.message);}finally{busy=false;render();}
 };
 el('close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{generation++;});
 el('confirm').onclick=async()=>{
  if(busy||sessionClient.session()||!['https://tree-token.xyz','https://www.tree-token.xyz'].includes(location.origin))return;
  busy=true;const ticket=generation;render();note('Approve the sign-in message in your wallet. No transaction will be submitted.');
  try{await signInHere({bridge,storage,legacyStorage,isCurrent:()=>ticket===generation&&dialog.open});sessionClient.invalidate();await onSignedIn();dialog.close();}
  catch(e){note(/reject|declin|cancel/i.test(e.message)?'Sign-in cancelled. You can try again; your saved session was not cleared.':e.message);}
  finally{busy=false;render();}
 };
 bridge.subscribeWallets?.(render);bridge.subscribeWalletState(()=>{const address=bridge.getWalletState()?.address;if(address!==lastAddress){generation++;lastAddress=address;}render();});
 window.addEventListener('storage',render);
 // Refresh an open menu when the existing session expires; never prompt automatically.
 window.setInterval(()=>{if((sessionClient.session()?.token||null)!==lastSessionToken)render();},1000);render();return {render};
}
