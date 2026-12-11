// Presentation only. Move the original controls; keep wallet/session handlers intact.
function mountWalletPanel(){
 const byId=id=>document.getElementById(id);
 const entry=byId('arcade-signin-entry'),root=byId('arcade-daily-growth');
 if(!entry||!root||entry.dataset.ready)return;
 entry.dataset.ready='true';
 mountHolidayLights(entry);
 const actions=entry.querySelector('.arcade-signin-actions');
 const copy=entry.firstElementChild;
 byId('arcade-signin-title').textContent='Your Arcade wallet';
 copy.querySelector('p').textContent='Sign in once for games, saved progress and tournaments. No gas fee. Free daily attendance is saved automatically.';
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
 let last;
 async function update(){
   const address=identity.hidden?'':identity.title.toLowerCase();
   if(address===last)return;
   last=address;
   badge.textContent='TREE Community →';
   if(!/^0x[a-f0-9]{64}$/.test(address))return;
   try{
     const response=await fetch('https://nftree.net/.netlify/functions/tree-community');
     if(!response.ok)return;
     const data=await response.json();
     if(last!==address)return;
     const match=data.members.find(row=>row.address===address);
     if(match)badge.textContent='✓ '+match.name;
     else if(data.open)badge.textContent='Join TREE Community →';
   }catch{}
 }
 new MutationObserver(update).observe(identity,{attributes:true,attributeFilter:['hidden','title']});
 update();
}
