import * as bridge from '/assets/arcade/arcade-growth-wallet.js';
import {createArcadeSessionClient,ARCADE_SESSION_KEY} from '../canopy-crown-preview/arcade-session.mjs';
import {mountWalletSignIn} from '../canopy-crown-preview/wallet-signin.mjs';
import {rankings} from '/scripts/canopy-crown/domain.mjs';
const $=id=>document.getElementById(id);
let storage,legacyStorage;try{storage=localStorage;legacyStorage=sessionStorage;}catch{}
const client=createArcadeSessionClient({bridge,storage,legacyStorage,endpoint:'/.netlify/functions/canopy-settlement-test'});
let state,history=[],epoch=0,busy=false;
const name=w=>({'1':'Avery','2':'Birch','3':'Cedar'}[String(parseInt(w.slice(-2),16))]||'Sample entrant');
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
function button(label,fn,disabled=false){const b=el('button',label);b.disabled=disabled;b.onclick=fn;return b;}
const messages={'review-incomplete':'Review every sample run before finalizing.','wrong-transfer':'Blocked: the sample transfer amount does not match this obligation.','payment-used':'Blocked: that sample transaction is already recorded for another payout.','review-reason-required':'Enter a reason of at least five characters.','event-locked':'The sample results are finalized and cannot be changed.','version-conflict':'Records changed. Refresh before trying again.','organizer-required':'Sign in with the approved organizer wallet.'};
function show(data){state=data.state;history=data.history||[];render();$('storage').textContent=data.savedAt?'Loaded from the tournament test database. Last saved: '+new Date(data.savedAt).toLocaleString()+'. No real funds or rewards.':'Organizer access verified. Your first decision will create a separate saved test record.';}
async function act(action,body){if(busy||!state)return;busy=true;const current=epoch;document.querySelectorAll('#runs button,#payouts button,#finalize').forEach(b=>b.disabled=true);try{const data=await client.request(action,{expectedVersion:state.version,...body});if(data&&current===epoch){show(data);$('message').textContent='Saved to the test database. No funds moved.';}}catch(e){if(current===epoch){$('message').textContent=messages[e.message]||e.message;if(state)render();}}finally{busy=false;}}
async function refresh(){const current=epoch;try{if(!client.session())throw Error('Sign in above with the approved organizer wallet.');const data=await client.request('status');if(data&&current===epoch)show(data);}catch(e){if(current===epoch){state=null;$('runs').replaceChildren();$('payouts').replaceChildren();$('history').replaceChildren();$('finalize').disabled=true;$('storage').textContent=messages[e.message]||e.message;}}}
function render(){const locked=state.status==='finalized';$('runs').replaceChildren();for(const r of state.runs){const box=el('div','');box.className='record';box.append(el('h3',name(r.wallet)),el('p',(r.validation.valid?'12,500 points · matched sample evidence':'99,999 claimed points · invalid sample evidence')+' · '+r.review));const reason=el('input','');reason.placeholder='Review reason (at least 5 characters)';reason.setAttribute('aria-label',name(r.wallet)+' review reason');reason.value=r.reviewReason||'';reason.disabled=locked;box.append(reason,button('Approve '+name(r.wallet),()=>{act('review',{runId:r.id,decision:'verified',reason:reason.value});},locked||!r.validation.valid),button('Reject '+name(r.wallet),()=>{act('review',{runId:r.id,decision:'rejected',reason:reason.value});},locked));$('runs').append(box);}
$('finalize').disabled=locked;const rows=rankings(state);$('result').textContent=locked?'Sample results locked: '+rows.map((r,i)=>(i+1)+'. '+name(r.wallet)).join(' · '):'Finalize only after all sample runs are reviewed.';
$('payouts').replaceChildren();if(!state.settlements.length)$('payouts').append(el('p','Sample payout obligations appear after finalization.'));for(const p of state.settlements){const box=el('div','');box.className='record';box.append(el('h3',name(p.wallet)+' · '+Number(BigInt(p.amountUnits))/1e6+' USDC · '+p.status));if(p.digest)box.append(el('p',p.digest));else{const select=el('select','');select.setAttribute('aria-label',name(p.wallet)+' transfer scenario');for(const [v,t] of [['wrong','Incorrect amount (should fail)'],['valid','Matching sample transfer'],['duplicate','Reuse a recorded sample transaction']]){const o=new Option(t,v);o.disabled=v==='duplicate'&&!state.settlements.some(x=>x.digest);select.add(o);}box.append(select,button('Check '+name(p.wallet)+' sample transfer',()=>act('settle',{obligationId:p.id,scenario:select.value})));}$('payouts').append(box);}
$('history').replaceChildren(...history.map(t=>el('li',new Date(t.at).toLocaleString()+' · '+t.action+' · '+t.reason)));}

$('finalize').onclick=()=>act('finalize',{});
$('refresh').onclick=()=>refresh();
function changed(){epoch++;client.invalidate();state=null;history=[];$('runs').replaceChildren();$('payouts').replaceChildren();$('history').replaceChildren();$('result').textContent='';$('message').textContent='';$('finalize').disabled=true;void refresh();}
mountWalletSignIn({button:$('wallet-menu'),bridge,sessionClient:client,storage,legacyStorage,onSignedIn:changed,onSignedOut:changed});
bridge.subscribeWalletState(changed);
window.addEventListener('storage',event=>{if(event.key===ARCADE_SESSION_KEY){if(event.newValue===null)try{legacyStorage?.removeItem(ARCADE_SESSION_KEY);}catch{}changed();}});
let restoring=false;
async function restore(){
 if(restoring||bridge.getWalletState()?.connected)return;restoring=true;
 try{for(const source of [storage,legacyStorage]){let saved;try{saved=JSON.parse(source?.getItem(ARCADE_SESSION_KEY)||'null');}catch{continue;}if(saved?.version!==1||Date.parse(saved.expiresAt)<=Date.now())continue;const wallets=bridge.getAvailableWallets?.()||[],matches=wallets.filter(w=>w.name===saved.walletName),id=saved.walletId||(matches.length===1?matches[0].id:null);if(id&&wallets.some(w=>w.id===id)){await bridge.restoreWallet({id,address:saved.wallet});break;}}}finally{restoring=false;}
}
bridge.subscribeWallets?.(()=>void restore());await restore();await refresh();
