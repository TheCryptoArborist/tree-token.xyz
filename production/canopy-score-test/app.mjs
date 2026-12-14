import * as bridge from '/assets/arcade/arcade-growth-wallet.js';
import {createArcadeSessionClient,ARCADE_SESSION_KEY} from '../canopy-crown-preview/arcade-session.mjs';
import {mountWalletSignIn} from '../canopy-crown-preview/wallet-signin.mjs';
import {mountGameReview} from '../canopy-crown-preview/game-bridge.mjs';
const $=id=>document.getElementById(id);
let storage,legacyStorage;try{storage=localStorage;legacyStorage=sessionStorage;}catch{}
const client=createArcadeSessionClient({bridge,storage,legacyStorage,endpoint:'/.netlify/functions/canopy-score-test'});
let epoch=0,view;
const game=mountGameReview({frame:$('game'),button:$('play'),status:$('game-status'),getEpoch:()=>epoch,
 start:async()=>{const data=await client.request('start',{build:view.build.engine});if(data){view=data.view;render();}return data;},
 submit:async body=>{const data=await client.request('evidence',body);if(data){view=data.view;render();$('results').scrollIntoView({behavior:'auto',block:'start'});$('results').focus({preventScroll:true});}return data;},
});
const formatTime=value=>value?new Date(value).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})+' Central':'Not yet saved';
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
function render(){
 $('play').disabled=!view?.windows?.competition;
 const runs=view?.me?.runs||[],saved=runs.filter(r=>r.status==='received');
 $('jump-results').hidden=!runs.length;
 $('storage-status').textContent=`${saved.length} saved test attempt${saved.length===1?'':'s'} loaded from the tournament test database. These records belong to your signed-in wallet and remain available after refresh. They are separate from official tournament entries.`;
 $('runs').replaceChildren();
 for(const {run,number} of runs.map((run,index)=>({run,number:index+1})).reverse()){
  const box=node('article','');box.className='attempt-card';box.dataset.runId=run.id;
  const check=run.winnerCheck,latest=number===runs.length;
  box.append(node('h3',`Attempt ${number}${latest?' · Latest attempt':' · Earlier attempt'}`));
  const label=node('p',check?.status==='matched'?`Score matched: ${check.computedScore.toLocaleString()} points. Test only.`:check?.status==='rejected'?'Replay mismatch — kept for diagnosis, separate from other attempts.':run.status==='received'?'Attempt saved. Ready to verify.':'Attempt started. Finish the game to save it.');
  label.className='attempt-result '+(check?.status||'pending');box.append(label);
  box.append(node('p','Started: '+formatTime(run.startedAt)));
  if(run.completedAt)box.append(node('p','Saved to test database: '+formatTime(run.completedAt)));
  if(check?.checkedAt)box.append(node('p','Verification saved: '+formatTime(check.checkedAt)));
  const detail=node('details',''),summary=node('summary','Saved record details');detail.append(summary,node('p','Attempt ID: '+run.id));
  if(run.evidenceHash)detail.append(node('p','Input recording receipt: '+run.evidenceHash));
  detail.append(node('p',run.completedAt?'Your recorded controls and verification result are stored securely in the test database.':'Only the started-attempt record has been stored; no completed recording yet.'));box.append(detail);
  const verify=node('button',check?.status==='pending'?'Retry score check':'Verify score');verify.disabled=run.status!=='received'||['matched','rejected'].includes(check?.status);
  verify.onclick=async()=>{verify.disabled=true;$('result-status').textContent=`Checking Attempt ${number}…`;try{const data=await client.request('verify-score',{runId:run.id,expectedVersion:view.version});if(data){view=data.view;render();$('result-status').textContent=`Attempt ${number}: verification saved to the test database. No rewards or payouts were issued.`;}}catch(error){$('result-status').textContent=error.message;verify.disabled=false;}};
  if(!['matched','rejected'].includes(check?.status))label.after(verify);
  if(run.status==='received'){
   if(run.testReview){const d=run.testReview;box.append(node('p',`Test decision: ${d.decision==='approved'?'Approved':'Rejected'} · ${formatTime(d.reviewedAt)}`),node('p','Reason: '+d.reason));}
   const review=node('details','');review.className='test-review';review.open=!run.testReview;
   review.append(node('summary',run.testReview?'Change test decision':'Organizer test decision'),node('p','This records a test review only. It does not approve an official score or issue rewards or payouts.'));
   const reason=document.createElement('textarea');reason.maxLength=1000;reason.rows=2;reason.placeholder='Enter a reason (at least 5 characters)';reason.setAttribute('aria-label',`Review reason for Attempt ${number}`);review.append(reason);
   for(const [decision,labelText] of [['approved','Approve test run'],['rejected','Reject test run']]){
    const button=node('button',labelText);button.disabled=decision==='approved'&&check?.status!=='matched';
    button.onclick=async()=>{
     if(reason.value.trim().length<5){$('result-status').textContent='Enter a review reason of at least 5 characters.';reason.focus();return;}
     const buttons=[...review.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
     try{const data=await client.request('review-test',{runId:run.id,decision,reason:reason.value.trim(),expectedVersion:view.version});if(data){view=data.view;render();$('result-status').textContent=`Attempt ${number}: test decision saved. No official score, reward or payout was changed.`;}}
     catch(error){$('result-status').textContent=error.message==='version-conflict'?'Records changed. Refresh test records before reviewing again.':error.message;buttons.forEach((b,i)=>b.disabled=i===0&&check?.status!=='matched');}
    };review.append(button);
   }
   if(check?.status!=='matched')review.append(node('p','Approval requires a matching score check.'));
   box.append(review);
   if(run.testReviewHistory?.length){const history=node('details','');history.append(node('summary','Test decision history'));for(const d of [...run.testReviewHistory].reverse())history.append(node('p',`${d.decision==='approved'?'Approved':'Rejected'} · ${formatTime(d.reviewedAt)} · ${d.reason}`),node('p','Organizer: '+d.reviewedBy));box.append(history);}
  }
  if(latest)$('runs').append(box);
  else {let history=$('attempt-history');if(!history){history=node('details','');history.id='attempt-history';history.append(node('summary',`Earlier attempts (${runs.length-1})`));$('runs').append(history);}history.append(box);}
 }
 if(!runs.length)$('runs').textContent='No test attempts saved yet.';
}
async function refresh(){
 const current=epoch;
 try{
  if(!client.session())throw Error('Sign in above with the approved organizer wallet.');
  const data=await client.request('status');if(!data||current!==epoch)return;
  view=data;$('access').textContent='Organizer access verified. Test records are separate from the tournament.';
  $('expiry').textContent='Test closes: '+new Date(view.endsAt).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'})+' Central Time';render();
 }catch(error){if(current!==epoch)return;view=null;$('play').disabled=true;$('jump-results').hidden=true;$('storage-status').textContent='Sign in to load saved test records.';$('runs').textContent='Test records unavailable.';$('access').textContent=error.message;}
}
function changed(){epoch++;client.invalidate();game.clear();view=null;$('play').disabled=true;$('runs').replaceChildren();$('result-status').textContent='';void refresh();}
mountWalletSignIn({button:$('wallet-menu'),bridge,sessionClient:client,storage,legacyStorage,onSignedIn:changed,onSignedOut:changed});
bridge.subscribeWalletState(changed);
window.addEventListener('storage',event=>{if(event.key===ARCADE_SESSION_KEY){if(event.newValue===null)try{legacyStorage?.removeItem(ARCADE_SESSION_KEY);}catch{}changed();}});
$('refresh').onclick=()=>void refresh();
let restoring=false;
async function restore(){
 if(restoring||bridge.getWalletState()?.connected)return;restoring=true;
 try{for(const source of [storage,legacyStorage]){let saved;try{saved=JSON.parse(source?.getItem(ARCADE_SESSION_KEY)||'null');}catch{continue;}if(saved?.version!==1||Date.parse(saved.expiresAt)<=Date.now())continue;const wallets=bridge.getAvailableWallets?.()||[],matches=wallets.filter(w=>w.name===saved.walletName),id=saved.walletId||(matches.length===1?matches[0].id:null);if(id&&wallets.some(w=>w.id===id)){await bridge.restoreWallet({id,address:saved.wallet});break;}}}finally{restoring=false;}
}
bridge.subscribeWallets?.(()=>void restore());await restore();await refresh();
