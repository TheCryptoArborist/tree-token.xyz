import {holderAccess,onHolderChange} from './holder-session.js';
import {BADGES,badgeProgress} from './badges.js';
export function mountRecords({auth}){
 const $=s=>document.querySelector(s),dialog=$('#records-dialog');let loading=false;
 // Only decorate the signed-in player's own records. Never infer a wallet from a public alias.
 const player=document.createElement('div');
 $('#records-note').after(player);
 let clear,version=0,confirmed=null;
 function resetPlayer(){
  version++;
  clear?.();clear=null;
  player.replaceChildren();
 }
 function forgetPlayer(){confirmed=null;resetPlayer()}
 onHolderChange(()=>{
  resetPlayer();
  if(!confirmed||!dialog.open)return;
  if(holderAccess.state.wallet!==confirmed.wallet){confirmed=null;return}
  if(!holderAccess.state.busy)void identify(confirmed.wallet,confirmed.authorization,version).catch(()=>{});
 });
 dialog.addEventListener('close',forgetPlayer);
 window.addEventListener('storage',event=>{
  if(!event.key||event.key==='tree-arcade:daily-growth:session:v1')forgetPlayer();
 });
 async function identify(wallet,authorization,ticket){
  const valid=()=>ticket===version&&dialog.open&&holderAccess.state.wallet===wallet&&auth().Authorization===authorization;
  if(!wallet||!authorization||!valid())return;
  const {showPlayer}=await import('./tree-player.js');
  if(!valid())return;
  const stop=showPlayer(player,wallet);
  const check=setInterval(()=>{if(!valid())forgetPlayer()},1000);
  clear=()=>{clearInterval(check);stop()};
 }
 function showTab(tab){for(const key of ['leaderboard','badges']){$('#records-'+key).hidden=key!==tab;$('#tab-'+key).setAttribute('aria-selected',String(key===tab));$('#tab-'+key).tabIndex=key===tab?0:-1;}}
 function badges(stats={}){$('#badge-gallery').replaceChildren(...BADGES.map(b=>{const progress=badgeProgress(b,stats),card=document.createElement('article');card.className='chess-badge'+(progress.earned?' earned':'');const img=document.createElement('img');img.src='assets/badges/'+b.id+'.svg';img.alt='';img.width=120;img.height=120;const title=document.createElement('h3');title.textContent=b.name;const desc=document.createElement('p');desc.textContent=b.description;const state=document.createElement('strong');state.textContent=progress.earned?'Earned':`${progress.value} / ${b.target}`;card.append(img,title,desc,state);return card;}));}
 async function refresh(){if(loading)return;loading=true;badges();$('#records-rows').replaceChildren();$('#records-empty').hidden=true;$('#records-refresh').disabled=true;$('#records-note').textContent='Loading verified online results…';forgetPlayer();
 const headers=auth(),wallet=holderAccess.state.wallet;
 try{const response=await fetch('/api/grove-chess?action=records',{headers,credentials:'same-origin',cache:'no-store'});if(!response.ok)throw Error('Records are unavailable right now. Try again shortly.');const data=await response.json();if(!Array.isArray(data.leaderboard))throw Error('Records are unavailable right now.');if(headers.Authorization&&wallet&&dialog.open&&holderAccess.state.wallet===wallet&&auth().Authorization===headers.Authorization){
   confirmed={wallet,authorization:headers.Authorization};
   void identify(wallet,headers.Authorization,version).catch(()=>{});
 }
 $('#records-note').textContent=`Your player name: ${data.alias}. ${data.me?.wins||0} wins · ${data.me?.draws||0} draws · ${data.me?.games||0} completed games.`;badges(data.me||{});$('#records-rows').replaceChildren(...data.leaderboard.map(row=>{const tr=document.createElement('tr');for(const value of [row.rank,row.alias,row.wins,row.draws,row.games]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}if(row.alias===data.alias)tr.className='your-record';return tr;}));$('#records-empty').hidden=data.leaderboard.length>0;}catch(e){$('#records-note').textContent=e.message;}finally{loading=false;$('#records-refresh').disabled=false;}}
 for(const id of ['#records-open','#mobile-controls-records'])$(id).onclick=()=>{document.querySelector('#mobile-controls').close();dialog.showModal();void refresh();};
 $('#records-close').onclick=()=>dialog.close();$('#records-refresh').onclick=refresh;$('#tab-leaderboard').onclick=()=>showTab('leaderboard');$('#tab-badges').onclick=()=>showTab('badges');for(const key of ['leaderboard','badges'])$('#tab-'+key).onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?'leaderboard':e.key==='End'?'badges':key==='leaderboard'?'badges':'leaderboard';showTab(next);$('#tab-'+next).focus();};badges();showTab('leaderboard');
}
