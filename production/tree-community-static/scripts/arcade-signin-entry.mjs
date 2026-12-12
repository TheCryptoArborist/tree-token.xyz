import {memberAvatar} from '/scripts/tree-avatar.js';
// Presentation only. Move the original controls; keep wallet/session handlers intact.
function mountWalletPanel(){
 const byId=id=>document.getElementById(id);
 const entry=byId('arcade-signin-entry'),root=byId('arcade-daily-growth');
 if(!entry||!root||entry.dataset.ready)return;
 entry.dataset.ready='true';
 mountHolidayLights(entry);
 const actions=entry.querySelector('.arcade-signin-actions');
 const copy=entry.firstElementChild;
 byId('arcade-signin-title').textContent='My TREE · Arcade';
 copy.querySelector('p').textContent='Sign in once for games, saved progress and tournaments. No gas fee. One daily check-in counts here and in Community.';
 byId('arcade-signin-open').remove();
 for(const id of ['growth-connect','growth-sign-in','growth-sign-out'])actions.append(byId(id));
 copy.append(byId('growth-wallet-identity'));
 entry.append(byId('growth-status'));
 root.prepend(entry);
 root.classList.add('arcade-wallet-panel-ready');
 const back=byId('arcade-canopy-return');
 const fromCanopy=new URL(location.href).searchParams.get('canopy')==='signin';
 back.hidden=!fromCanopy;
 actions.append(back);
 function labels(){
  const connect=byId('growth-connect'),signIn=byId('growth-sign-in');
  if(connect.textContent==='Connect to check in')connect.textContent='Connect wallet';
  if(signIn.textContent==='Sign in to check in')signIn.textContent='Sign in';
 }
 const observer=new MutationObserver(labels);
 for(const id of ['growth-connect','growth-sign-in'])observer.observe(byId(id),{childList:true,characterData:true,subtree:true});
 labels();
 // Replace old sign-in directions with a direct route to this shared wallet panel.
 for(const link of document.querySelectorAll('.arcade-signin-help a')){
  link.textContent='Go to wallet sign-in';link.href='#arcade-signin-entry';link.removeAttribute('data-arcade-route');
 }
 if(fromCanopy){
  // Older tournament links included #daily. Keep these working without opening tasks.
  if(location.hash==='#daily')byId('growth-games-tab').click();
  history.replaceState(null,'',location.pathname+location.search+'#arcade-signin-entry');
  entry.scrollIntoView({block:'start'});
 }
}
if(document.readyState==='complete')mountWalletPanel();else window.addEventListener('load',mountWalletPanel,{once:true});

// One seasonal decoration, ending at midnight America/Chicago (CST), Jan 1, 2027.
function mountHolidayLights(panel){
 const endsAt=Date.parse('2027-01-01T06:00:00Z');
 if(Date.now()>=endsAt)return;
 const lights=document.createElement('div');
 lights.className='arcade-holiday-lights';lights.setAttribute('aria-hidden','true');
 for(const edge of ['top','right','bottom','left']){
  const strand=document.createElement('span');strand.className='holiday-strand holiday-'+edge;
  for(let i=0;i<(['top','bottom'].includes(edge)?24:3);i++){
   const bulb=document.createElement('i');bulb.className='holiday-bulb '+(i%2?'holiday-green':'holiday-red');strand.append(bulb);
  }
  lights.append(strand);
 }
 panel.append(lights);
 let timer;
 function update(){
  clearTimeout(timer);
  const remaining=endsAt-Date.now();
  if(remaining<=0){lights.remove();document.removeEventListener('visibilitychange',update);window.removeEventListener('pageshow',update);return;}
  timer=setTimeout(update,Math.min(remaining,3600000));
 }
 document.addEventListener('visibilitychange',update);window.addEventListener('pageshow',update);update();
}

const identity = document.getElementById('growth-wallet-identity');
if(identity){
 const badge=document.createElement('a');
 badge.href='/community/';
 badge.style.cssText='color:#a4f5be;font-weight:700;display:inline-block;padding:6px 0;overflow-wrap:anywhere';
 document.querySelector('#arcade-signin-entry > div').append(badge);
 const earned=document.getElementById('growth-badges');
 let last,member,official,sequence=0;
 function renderMember(){
   const count=identity.classList.contains('is-signed-in')?earned?.querySelectorAll('.growth-badge').length:0;
   badge.href=member?'/community/?member='+last:'/community/';
   badge.textContent=[member?'TREE member · '+member.nickname:official?'TREE Community':'Join TREE Community →',
     member?.founding?'Founding Member':'',member?.holder?'TREE holder':'',member?.count>0?'NFTree collector':'',official?'✓ '+official:'',member&&count?count+' earned badge'+(count===1?'':'s'):'',member?'View player profile →':''].filter(Boolean).join(' · ');
   if(member){
    const img=memberAvatar(member,34);
    img.style.marginRight='8px';badge.prepend(img);
   }
 }
 function update(){
   const address=identity.hidden?'':identity.title.toLowerCase();
   if(address===last){renderMember();return}
   last=address;member=null;official='';renderMember();
   const token=++sequence;
   if(!/^0x[a-f0-9]{64}$/.test(address))return;
   function read(path,set){
    fetch('https://nftree.net/.netlify/functions/'+path).then(r=>r.ok?r.json():null).then(data=>{
     if(token!==sequence||!data)return;
     set(data);renderMember();
    }).catch(()=>{});
   }
   read('tree-members?profile=1&owner='+address,data=>member=data.member);
   read('tree-community',data=>official=data.members.find(row=>row.address===address)?.name);
 }
 new MutationObserver(update).observe(identity,{attributes:true,attributeFilter:['hidden','title','class']});
 if(earned)new MutationObserver(renderMember).observe(earned,{childList:true});
 update();
}

// Keep the destination accessible when the wallet link becomes a personal profile.
const arcadeNav=document.querySelector('.suite-header nav');
if(arcadeNav&&!arcadeNav.querySelector('a[href="/community/"]')){
 const tab=document.createElement('a');
 tab.href='/community/';tab.textContent='Community';
 arcadeNav.querySelector('[aria-current="page"]')?.after(tab);
 const style=document.createElement('style');
 style.textContent=`
 .suite-header nav a[href="/community/"]{color:#68f9c7}
 @media(max-width:760px){
 .suite-header .suite-header-inner nav{flex-wrap:wrap;gap:4px;justify-content:center}
 .suite-header .suite-header-inner nav a{padding-inline:6px;font-size:12px}
 }`;
 document.head.append(style);
}
const walletPanel=document.querySelector('#arcade-signin-entry > div');
if(walletPanel){
 const challenge=document.createElement('a');
 challenge.href='/community/#challenges';
 challenge.style.cssText='color:#ffdf75;font-weight:750;display:inline-block;margin-right:14px;padding:6px 0';
 challenge.textContent='Monthly challenges →';
 walletPanel.lastElementChild?.before(challenge);
}

// Preserve the existing purchase handlers and wallet approval flow.
for(const link of document.querySelectorAll('[data-nftree-mint]')){
 const text=link.firstChild;
 if(text?.nodeType===Node.TEXT_NODE)text.textContent=link.closest('nav')?'Buy NFTrees ':'Buy a surprise NFTree ';
}
const pickArt=document.querySelector('.access-actions a[href*="tradeport.xyz"]');
if(pickArt?.firstChild?.nodeType===Node.TEXT_NODE)pickArt.firstChild.textContent='Choose on TradePort ';
const noWalletShop=document.querySelector('#nftree-no-wallet a');
if(noWalletShop?.firstChild?.nodeType===Node.TEXT_NODE)noWalletShop.firstChild.textContent='open the NFTree shop ';
const panelTitle=document.getElementById('nftree-mint-title');
if(panelTitle)panelTitle.textContent='Buy the next available NFTree';
const fallback=document.querySelector('.mint-fallback:not(#nftree-no-wallet) a');
if(fallback?.firstChild?.nodeType===Node.TEXT_NODE){
 fallback.firstChild.textContent='Shop on NFTree.net ';
 if(fallback.previousSibling?.nodeType===Node.TEXT_NODE)fallback.previousSibling.textContent='Prefer the full shop? ';
}
if(walletPanel){
 const dash=document.createElement('a');
 dash.href='/community/#dashboard';dash.textContent='My TREE Dashboard →';
 dash.style.cssText='display:inline-block;color:#70f8c7;margin-right:14px;padding:6px 0;font-weight:700';
 walletPanel.querySelector('a[href="/community/#challenges"]')?.before(dash);
}
