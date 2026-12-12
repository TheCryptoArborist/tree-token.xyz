import {memberAvatar} from '/scripts/tree-avatar.js';
const $=id=>document.getElementById(id);
const api='https://nftree.net/.netlify/functions/';
const short=a=>a.slice(0,8)+'…'+a.slice(-6);
const elem=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
let bridge, active='',revision=0,avatar='',generation=0,busy=false;
let latest=[],filter='all';
let members=[], names=[],lookup='', listVersion=0;
const official=owner=>names.find(n=>n.address===owner)?.name;
async function read(path,options={}){
 const response=await fetch(api+path,{signal:AbortSignal.timeout(24500),...options});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Please try again.');
 return data;
}
const profile=owner=>read('tree-members?owner='+owner);
function portrait(id){
 const img=document.createElement('img');
 img.className='portrait';img.alt='';img.loading='lazy';
 img.onerror=()=>{
  if(!img.isConnected)return;
  const clip=document.createElement('video');
  clip.className='portrait';clip.muted=true;clip.playsInline=true;clip.preload='metadata';
  clip.onerror=()=>clip.remove();clip.src=img.src;img.replaceWith(clip);
 };
 img.src='https://nftree.net/api/nftree-artwork?id='+id;
 return img;
}
// Check current artwork ownership and TREE holdings only for visible profiles.
const observer=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){
  const card=entry.target;observer.unobserve(card);
  publicProfile(card.dataset.owner).then(({member})=>{
   if(!card.isConnected||member?.owner!==card.dataset.owner||member.nickname!==card.dataset.nickname)return;
   card.querySelector('.tree-avatar').replaceWith(memberAvatar(member,44));
   if(member.holder){const badge=elem('span','TREE holder');badge.className='holder';card.append(badge)}
  }).catch(()=>{});
 }
});
function render(){
 const query=$('search').value.trim().toLowerCase();
 observer.disconnect();
 const selected=filter==='latest'?latest:filter==='founding'?members.filter(m=>m.founding):members;
 const cards=selected.filter(m=>[m.nickname,m.owner,official(m.owner)||''].some(x=>x.toLowerCase().includes(query))).map(m=>{
  const card=elem('a',m.nickname);
  card.href=memberLink(m.owner);
  card.dataset.owner=m.owner;card.dataset.nickname=m.nickname;
  card.prepend(memberAvatar(null,44));
  card.append(elem('span',short(m.owner)+' · Profile →'));
  if(m.founding){const mark=elem('span','Founding Member');mark.className='founder';card.append(mark)}
  if(official(m.owner))card.append(elem('span','✓ '+official(m.owner)));
  observer.observe(card);return card;
 });
 $('people').replaceChildren(...cards);
 $('notes').textContent=cards.length?(filter==='latest'?'Up to four newest public members, newest first.':'Select a member to explore their NFTrees.'):query||members.length?'No matching TREE members.':'Be the first to publish a TREE profile.';
 $('nsRows').replaceChildren(...names.filter(n=>n.name.includes(query)).map(n=>{
  const node=elem(n.address?'a':'div',n.name);
  if(n.address)node.href='https://nftree.net/grove/'+n.address;
  node.append(elem('span',n.address?'Verified · Gallery →':'Wallet unconfirmed'));return node;
 }));
 if(query)$('legacy').open=true;
}
// Coalesce repeated appearances in the feed, spotlight and visible directory.
const profiles=new Map();
function publicProfile(owner){
 if(!profiles.has(owner)){
  const request=read('tree-members?profile=1&owner='+owner);
  profiles.set(owner,request);
  request.catch(()=>{if(profiles.get(owner)===request)profiles.delete(owner)});
 }
 return profiles.get(owner);
}
function verifiedAvatar(row,size){
 const placeholder=memberAvatar(null,size);
 publicProfile(row.owner).then(({member})=>{
  if(placeholder.isConnected&&member?.owner===row.owner&&member.nickname===row.nickname)
   placeholder.replaceWith(memberAvatar(member,size));
 }).catch(()=>{});
 return placeholder;
}
async function directory(){
 profiles.clear();
 const version=++listVersion;
 try{
  const rows=[];let cursor='',recent=[],progress,joins;
  do{
   const page=await read('tree-members?after='+cursor);
   if(version!==listVersion)return;
   if(!cursor){recent=page.latest||[];joins=page.joins;progress=page.milestone}
   rows.push(...page.members);cursor=page.next;
  }while(cursor);
  latest=recent.map(owner=>rows.find(m=>m.owner===owner)).filter(Boolean);
  milestones(progress);
  if(requested===null){entryPage=0;showMonthly(rows.slice(),version)}
  if(requested===null)startFeed(rows,joins||recent.map(owner=>({owner})),version);
  snapshot(rows);
  members=rows.sort((a,b)=>a.nickname.localeCompare(b.nickname));
  $('stats').textContent=members.length+' public profile'+(members.length===1?'':'s');
  render();
 }catch{
  if(version!==listVersion)return;
  if(requested===null){
   feedState=null;
   $('feed').replaceChildren();
   $('feedNote').hidden=false;
   $('feedNote').textContent='Updates unavailable. Try refreshing again.';
  }
  $('stats').textContent='Profile list unavailable. Refresh to retry.'}
}
function readNames(){
 read('tree-community').then(data=>{
  names=data.members;
  $('nsCount').textContent='SuiNS directory · '+names.length+' listed · '+names.filter(n=>n.address).length+' verified';
  $('nsStatus').textContent=data.open?'Optional @treeonsui names are available on SuiNS.':'@treeonsui name claims are unavailable. TREE membership is open.';
  if(data.open)$('join').textContent='Get a SuiNS name →';
  render();
 }).catch(()=>{$('nsStatus').textContent='SuiNS is unavailable. You can still join TREE.';$('legacy').hidden=true});
}
$('manual').onsubmit=async e=>{
 e.preventDefault();const owner=lookup=$('address').value.toLowerCase();
 $('result').textContent='Looking up wallet…';
 try{
  const {member}=await profile(owner);
  if(lookup!==owner)return;
  $('result').textContent=[short(owner),member?.nickname||'No public TREE profile',member?.holder?'TREE holder':'',official(owner)].filter(Boolean).join(' · ');
  if(member)$('result').append(profileLink(owner));
 }catch{if(lookup===owner)$('result').textContent='Lookup unavailable. Try again.'}
};
$('search').oninput=render;
function selected(id,label){
 avatar=id;$('clearArt').hidden=!id;
 $('chosen').replaceChildren(...(id?[portrait(id),document.createTextNode(label)]:[]));
}
function account(){
 const state=bridge.getWalletState();
 return state.connected?state.address.toLowerCase():'';
}
function changed(){
 clearProgress();
 if(!signing&&!restoring&&account()&&arcadeSession())queueMicrotask(()=>{if(!signing)dashboard()});
 if(!active||account()===active)return;
 generation++;active='';$('editor').close();
 $('result').textContent='Wallet changed. Reopen your profile to continue.';
}
async function edit(){
 const token=++generation;
 const owner=active=account();
 if(!owner)throw Error('No account connected.');
 $('result').textContent='Loading your profile…';
 const data=await profile(owner);
 if(token!==generation||account()!==owner)return;
 revision=data.revision;
 $('enterArt').checked=data.member?.showcaseMonth===currentMonth&&currentMonth===monthKey();
 $('shareGames').checked=data.member?.activity===true;
 $('standings').checked=data.member?.standings===true;
 $('playerIdentity').checked=data.member?.player===true;
 $('arcadePanel').open=!!data.member?.arcade?.length;
 $('badgeStatus').textContent='';
 $('badges').replaceChildren();
 for(const id of data.member?.arcade||[])offerAward(id,true);
 $('account').textContent=owner;
 $('nickname').value=data.member?.nickname||'';
 selected(data.member?.avatar||'','Current NFTree');
 $('choices').replaceChildren();
 $('feedback').textContent=$('artStatus').textContent=$('result').textContent='';
 $('leave').hidden=!data.member;
 $('save').textContent=data.member?'Sign and save':'Sign and join';
 $('editor').showModal();
 if(entering){
  entering=false;
  $('loadArt').focus();
  $('curatorChoice').scrollIntoView({block:'center'});
 }
}
$('communityURL').onclick=event=>event.target.select();
$('copyCommunity').onclick=async()=>{
 const field=$('communityURL');
 try{
  await navigator.clipboard.writeText(field.value);
  $('copyFeedback').textContent='Copied. Paste the link in your wallet browser.';
 }catch{
  field.focus();field.select();field.setSelectionRange(0,field.value.length);
  $('copyFeedback').textContent='Press and hold the link, then choose Copy.';
 }
};
function picker(options,failed=false){
 const missing=!options.length;
 $('walletTitle').textContent=missing?'Open in a Sui wallet':'Choose a Sui wallet';
 $('walletIntro').hidden=missing;
 $('walletHelp').hidden=$('retryWallet').hidden=!missing;
 $('walletWhy').textContent=failed?'Wallet detection could not load. Check your connection or open this link in your wallet.':'No Sui wallet detected. Browsers inside apps like Messenger may not see your wallet.';
 $('copyFeedback').textContent='';
 $('wallets').replaceChildren(...options);
 if(!$('picker').open)$('picker').showModal();
 else if(missing)$('copyFeedback').textContent=failed?'Wallet detection unavailable.':'Still no wallet detected.';
 else options[0].focus();
}
let dailyPicker=false;
$('retryWallet').onclick=()=>chooseWallet(dailyPicker);
$('connect').onclick=()=>chooseWallet(false);
$('joinDash').onclick=e=>{e.preventDefault();$('connect').click()};
async function chooseWallet(checkIn){
 dailyPicker=checkIn;
 $('walletIntro').textContent=checkIn?'Sign in to Daily Growth and check in for free. No transaction or payment.':'Connecting lets you view your profile. Joining requires a free message signature.';
 const proceed=checkIn?signDaily:edit;
 if(busy)return;
 try{
  if(!bridge){
   bridge=await import('/assets/arcade/arcade-growth-wallet.js');
   bridge.subscribeWalletState(changed);
  }
  const options=bridge.getAvailableWallets().map(wallet=>{
   const button=elem('button',wallet.name);
   button.onclick=async()=>{
    $('picker').close();
    try{
     await bridge.connectWallet(wallet.id);
     const accounts=bridge.getAvailableAccounts?.(wallet.id)||[];
     if(accounts.length>1){
      picker(accounts.map(({address})=>{
       const pick=elem('button',short(address));
       pick.onclick=async()=>{
        $('picker').close();
        try{
         bridge.selectAccount({walletId:wallet.id,address});
         if(account()!==address)throw Error();
         await proceed();
        }catch{note.textContent='Reconnect the chosen wallet and try again.'}
       };
       return pick;
      }));
      $('walletTitle').textContent='Choose your Sui account';
     }else await proceed();
    }
    catch{$('result').textContent='Could not open profile. Check your connection and try again.'}
   };
   return button;
  });
  if(account()){
   const current=elem('button','Continue with '+short(account()));
   current.onclick=()=>{$('picker').close();proceed().catch(()=>{$('result').textContent='Could not load profile.'})};
   options.unshift(current);
  }
  picker(options);
 }catch{picker([],true)}
};
$('clearArt').onclick=()=>selected('','');
$('loadArt').onclick=async()=>{
 const token=generation;
 $('artStatus').textContent='Loading NFTrees from your wallet and kiosks…';
 try{
  const data=await read('tree-members?art=1&owner='+active);
  if(token!==generation)return;
  $('choices').replaceChildren(...data.art.map(item=>{
   const btn=elem('button',item.name);btn.type='button';btn.prepend(portrait(item.id));
   btn.onclick=()=>{if(!busy)selected(item.id,item.name)};return btn;
  }));
  $('artStatus').textContent=data.art.length?'Select your avatar.':'No NFTrees found. The TREE logo will appear automatically.';
 }catch{if(token===generation)$('artStatus').textContent='Artwork unavailable. Try again later.'}
};
$('cancel').onclick=()=>$('editor').close();
$('editor').oncancel=e=>{if(busy)e.preventDefault()};
$('editor').onclose=()=>{generation++;active=''};
async function submit(action){
 if(busy||!active||account()!==active)return;
 const token=generation,owner=active;
 const nickname=action==='leave'?'':$('nickname').value.trim();
 if(action==='publish'&&(!/^[A-Za-z0-9][A-Za-z0-9 _-]{0,22}[A-Za-z0-9]$/.test(nickname)||/admin|moderator|official|support|verified|staff/i.test(nickname.replace(/[^a-z]/gi,'')))){
  $('feedback').textContent='Choose a 2–24 character name without staff titles. Start and end with a letter or number.';return;
 }
 const body={owner,nickname,avatar:action==='leave'?'':avatar,revision,issuedAt:Date.now(),action};
 if(action==='publish')body.arcade=[...$('badges').querySelectorAll('input:checked')].map(input=>input.value);
 if(action==='publish')body.player=$('playerIdentity').checked;
 if(action==='publish')body.standings=$('standings').checked;
 if(action==='publish')body.activity=$('shareGames').checked;
 if(action==='publish'){
  if($('enterArt').checked&&!avatar){$('feedback').textContent='Choose an NFTree or uncheck the monthly showcase.';return}
  body.showcaseMonth=$('enterArt').checked?currentMonth:'';
 }
 const purpose=action==='publish'?'Publish my wallet, display name and selected artwork in the public TREE directory, gallery and arcade.':'Remove my public TREE membership and display name.';
 const message=new TextEncoder().encode(['TREE Community | tree-token.xyz',purpose,...(body.arcade?['Public Arcade badges: '+(body.arcade.join(', ')||'none')]:[]),...(body.player!==undefined?['Show TREE player identity in Garden Battles and Grove Chess: '+(body.player?'yes':'no')]:[]),...(body.standings!==undefined?['Link my public Garden Bot, PvP and Overall standings to my TREE profile: '+(body.standings?'yes':'no')]:[]),...(body.activity!==undefined?['Share my Garden Battles wins and badges in the public TREE Community feed: '+(body.activity?'yes':'no')]:[]),...(body.showcaseMonth!==undefined?['Feature my selected NFTree in the public TREE monthly showcase (UTC): '+(body.showcaseMonth||'off')]:[]),'No transaction or transfer is authorized.',JSON.stringify(body)].join('\n'));
 busy=true;
 const controls=[...$('membership').elements];controls.forEach(c=>c.disabled=true);
 try{
  $('feedback').textContent='Review the personal message in your wallet.';
  const {signature}=await bridge.signPersonalMessage({message});
  if(token!==generation||account()!==owner)return;
  $('feedback').textContent='Checking your signature and saving…';
  await read('tree-members',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,signature})});
  directory();
  if(token!==generation)return;
  $('editor').close();
  $('result').textContent=action==='leave'?'Your TREE profile was removed.':'Profile saved · '+nickname;
  if(action==='publish')$('result').append(profileLink(owner));
  setList('all');$('search').value='';$('legacy').open=false;
 }catch(error){if(token===generation)$('feedback').textContent=error.message||'Unable to save. Try again.'}
 finally{busy=false;controls.forEach(c=>c.disabled=false)}
}
$('membership').onsubmit=e=>{e.preventDefault();submit('publish')};
$('leave').onclick=()=>{if(confirm('Remove your public TREE profile and release your player name? Your NFTree gallery will stay available.'))submit('leave')};
const memberLink=owner=>'/community/?member='+owner;
const requested=new URLSearchParams(location.search).get('member');
if(requested!==null){
 document.querySelector('.profile').hidden=true;
 $('memberPage').hidden=false;
 showMember(requested.toLowerCase());
}
const awardLabels={seedling:'TREE Spark',sapling:'NFTree Scout','deep-roots':'TREE FORCE Vanguard','full-canopy':'Thickquidity Legend','arcade-passport':'Arcade Passport'};
const trophyArt={
 seedling:'tree-spark',sapling:'nftree-scout','deep-roots':'tree-force-vanguard','full-canopy':'thickquidity-legend'
};
const trophyGoals={seedling:3,sapling:7,'deep-roots':14,'full-canopy':21};
function medal(id,src){
 const image=new Image(84,84);
 image.alt='';image.loading='lazy';
 const fallback=id==='arcade-passport'?'/assets/tree-command-logo-v2-512.png':'/assets/arcade-growth/'+trophyArt[id]+'.webp';
 image.onerror=()=>{if(src){src=null;image.src=fallback}else image.remove()};
 image.src=src||fallback;
 return image;
}
function trophyTile(tile,image,title,description){
 tile.className='trophy';
 const copy=elem('span','');
 copy.append(elem('strong',title),elem('span',description));
 tile.append(image,copy);
 return tile;
}
function trophyRoom(member){
 const shared=[...new Set(member.arcade||[])].filter(id=>Object.hasOwn(awardLabels,id));
 const art=member.highlight;
 if(!member.founding&&!art&&!shared.length&&member.showcaseMonth!==currentMonth)return;
 const room=elem('section','');room.id='trophies';
 const heading=elem('h2','Trophy room');heading.id='trophyTitle';
 room.setAttribute('aria-labelledby',heading.id);
 room.append(heading);
 const honors=elem('div','');honors.className='trophyGrid';
 if(member.showcaseMonth===monthKey()&&member.avatar){
  const tile=trophyTile(artLink(member.owner,{id:member.avatar}),portrait(member.avatar),'Gallery Curator',monthLabel+' showcase');
  tile.classList.add('curatorAward');honors.append(tile);
 }
 if(member.founding){
  const seal=elem('span','100');seal.className='seal';seal.setAttribute('aria-hidden','true');
  honors.append(trophyTile(elem('div',''),seal,'Founding Member','One of the first 100 TREE members'));
 }
 if(art){
  const tile=artLink(member.owner,art);
  honors.append(trophyTile(tile,portrait(art.id),art.rarity+' collector',art.name+' →'));
 }
 if(honors.childElementCount)room.append(honors);
 if(shared.length){
  const badges=elem('div','');badges.className='trophyGrid';
  for(const id of shared){
   const goal=trophyGoals[id];
   badges.append(trophyTile(elem('div',''),medal(id),'★ '+awardLabels[id],
    goal?goal+' check-in days in a month':'Complete the monthly Arcade Passport'));
  }
  room.append(elem('h3','Arcade badges shared by '+member.nickname),badges);
 }
 return room;
}
// Dated unlocks stay in the editor. The signed public selection contains category IDs only.
function myTrophies(earned,seasonal){
 const shelf=$('earnedShelf');
 shelf.replaceChildren();
 const seen=new Set();
 for(const {id,month} of earned){
  const key=month+'-'+id;
  if(seen.has(key))continue;
  seen.add(key);
  const item=seasonal?.collections[month]?.items[seasonal.ranks.indexOf(id)];
  const date=month?new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(month+'-01T00:00:00Z')):'';
  shelf.append(trophyTile(elem('div',''),medal(id,item&&seasonal.artURL(item[1])),
   item?.[0]||awardLabels[id],[item&&awardLabels[id],date].filter(Boolean).join(' · ')));
 }
 $('earnedPanel').hidden=!seen.size;
}

let feedFilter='all',feedState;
const dayLabel=day=>day&&/^\d{4}-\d{2}-\d{2}$/.test(day)?
 new Date(day+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'';
function renderFeed(){
 if(!feedState)return;
 const {joins,art,games,partial}=feedState;
 const items=[];
 function add(type,member,heading,title,media,href,day){
  if(feedFilter!=='all'&&feedFilter!==type)return;
  const item=elem('li',''),text=elem('div','');
  const name=elem('a',member.nickname);name.href=memberLink(member.owner);
  const label=elem('small',heading);
  const detail=elem('a',title+' →');detail.href=href;
  text.append(label,name,detail);
  item.className='event '+type;
  item.append(media,text);
  items.push({item,day:day||''});
 }
 for(const {member,day} of joins){
  const picture=verifiedAvatar(member,66);
  add('members',member,['Welcome',dayLabel(day)].filter(Boolean).join(' · '),'Joined TREE',picture,memberLink(member.owner),day);
 }
 for(const m of art||[]){
  const a=m.highlight,link=artLink(m.owner,a);
  link.append(portrait(a.id));link.setAttribute('aria-label','View '+a.name);
  add('art',m,'Today’s showcase · '+a.rarity,a.name,link,link.href,new Date().toISOString().slice(0,10));
 }
 for(const {member,mode,badge,day} of games||[]){
  const game=mode==='pvp'?'PvP':'Garden Bot';
  const picture=verifiedAvatar(member,66);
  add('games',member,day?'Ranked win · '+dayLabel(day):'Career badge',
   day?game+' victory':'Garden Battles · '+badge,picture,'https://nftree.net/battle/leaderboard/',day);
 }
 items.sort((a,b)=>b.day.localeCompare(a.day));
 $('feed').replaceChildren(...items.map(x=>x.item));
 const waiting=(!art&&feedFilter!=='games'&&feedFilter!=='members')||(!games&&feedFilter!=='art'&&feedFilter!=='members');
 const empty={members:'No new members to show.',art:'No Rare or higher NFTrees in today’s showcase.',games:'No shared Garden Battles highlights yet.',all:'No highlights yet.'};
 const note=waiting?'Loading highlights…':partial&&['games','all'].includes(feedFilter)?'Some Garden Battles results are unavailable.':!items.length?empty[feedFilter]:
  feedFilter==='games'?'Garden Battles standings · Latest ranked wins from the last seven days and career badges.':'';
 $('feedNote').textContent=note;
 $('feedNote').hidden=!note;
}
function startFeed(rows,joins,version){
 const byOwner=new Map(rows.map(m=>[m.owner,m]));
 const state=feedState={joins:joins.map(j=>({member:byOwner.get(j.owner),day:j.day})).filter(j=>j.member)};
 $('activity').hidden=!rows.length;
 if(!rows.length)return;
 renderFeed();
 showCollectors(rows,version).then(picks=>{
  if(version!==listVersion)return;
  state.art=(picks||[]).filter(m=>['Rare','Epic','Legendary','Mythic','One of One'].includes(m.highlight.rarity));
  renderFeed();
 });
 read('tree-members?activity=1').then(data=>{
  if(version!==listVersion)return;
  state.games=data.games.map(g=>({...g,member:byOwner.get(g.owner)})).filter(g=>g.member);
  state.partial=data.partial;
 }).catch(()=>{state.games=[];state.partial=true}).finally(()=>{if(version===listVersion)renderFeed()});
}
for(const button of $('feedFilters').querySelectorAll('button'))button.onclick=()=>{
 feedFilter=button.dataset.feed;
 for(const option of $('feedFilters').querySelectorAll('button'))option.setAttribute('aria-pressed',String(button===option));
 renderFeed();
};
$('refreshFeed').onclick=async()=>{
 $('refreshFeed').disabled=true;
 await directory();
 $('refreshFeed').disabled=false;
};

const monthKey=()=>new Date().toISOString().slice(0,7);
const currentMonth=monthKey();
const monthLabel=new Date(currentMonth+'-01T00:00:00Z').toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
$('season').textContent=monthLabel+' · TREE Community';
$('curatorHint').textContent=monthLabel+' · Sign to enter. Uncheck and save to withdraw.';
$('challenges').hidden=requested!==null;
let entering=false,entryPage=0,entryTicket=0;
$('showArt').onclick=()=>{entering=true;$('connect').click()};
$('connect').addEventListener('pointerdown',()=>{entering=false});
function showMonthly(rows,version){
 const ticket=++entryTicket;
 const selected=rows.filter(m=>m.showcaseMonth===currentMonth&&m.avatar);
 const start=entryPage*3;
 $('monthlyArt').hidden=!selected.length;
 $('moreArt').hidden=selected.length<=3;
 $('moreArt').onclick=()=>{
  entryPage=(entryPage+1)%Math.ceil(selected.length/3);
  showMonthly(rows,version);
 };
 const shelf=$('entries');
 shelf.replaceChildren();
 for(const m of selected.slice(start,start+3)){
  const place=elem('div','Checking artwork…');shelf.append(place);
  publicProfile(m.owner).then(({member})=>{
   if(ticket!==entryTicket||version!==listVersion)return;
   if(member?.owner!==m.owner||!member.avatar||member.showcaseMonth!==monthKey()||currentMonth!==monthKey()){
    place.remove();if(!shelf.childElementCount)$('monthlyArt').hidden=selected.length<=3;return;
   }
   const link=artLink(m.owner,{id:member.avatar});
   link.append(portrait(member.avatar));
   link.setAttribute('aria-label','View '+member.nickname+'’s NFTree');
   const name=elem('a',member.nickname);name.href=memberLink(member.owner);
   place.replaceChildren(link,name,elem('small','Gallery Curator'));
  }).catch(()=>{place.textContent='Artwork unavailable. Refresh to retry.'});
 }
}
const sessionKey='tree-arcade:daily-growth:session:v1';
const progress=$('challengeProgress');
let requestId=0,expiryCheck;
function arcadeSession(){
 let shared;
 for(const name of ['localStorage','sessionStorage']){
  try{
   const s=JSON.parse(window[name].getItem(sessionKey)||'null');
   if(s?.version!==1||!/^0x[a-f0-9]{64}$/.test(s.wallet)||!/^[a-f0-9]{64}$/.test(s.token)||!(Date.parse(s.expiresAt)>Date.now()))continue;
   if(name==='sessionStorage'&&s.tabOnly)return s;
   shared??=s;
  }catch{/* Browser settings can block either storage independently. */}
 }
 return shared;
}
function saveDailySession(session){
 // Only an explicit successful sign-in replaces the old identity.
 const raw=JSON.stringify(session);
 try{
  localStorage.setItem(sessionKey,raw);
  if(localStorage.getItem(sessionKey)!==raw)throw Error();
 }catch{
  sessionStorage.setItem(sessionKey,JSON.stringify({...session,tabOnly:true}));
  return;
 }
 try{sessionStorage.removeItem(sessionKey)}catch{}
}
const daily=$('daily'),note=$('dashNote'),attendanceKey='tree-arcade:attendance-updated';
const todayUTC=()=>new Date().toISOString().slice(0,10);
const matchesWallet=s=>bridge&&account()===s.wallet;
let restoring=false;
async function restoreDaily(){
 if(requested!==null||restoring)return;
 const saved=arcadeSession();
 if(!saved||bridge&&account())return dashboard();
 restoring=true;
 try{
  if(!bridge){
   bridge=await import('/assets/arcade/arcade-growth-wallet.js');
   bridge.subscribeWalletState(changed);
  }
  if(!account()&&saved.walletId&&bridge.restoreWallet)
   await bridge.restoreWallet({id:saved.walletId,address:saved.wallet});
 }catch{/* Leave the signed session available for explicit reconnect. */}
 finally{restoring=false}
 return dashboard();
}
let signing=false;
function clearProgress(){
 ++requestId;clearInterval(expiryCheck);progress.replaceChildren();
 for(const id of ['dashWho','dashArt','dashStats','dashAwards'])$(id).replaceChildren();
 $('dashStats').hidden=true;
 daily.disabled=false;
 daily.textContent='Sign in & check in';
 note.textContent='NFTree holders get one free daily check-in across Community and Arcade. Sign a message to begin.';
}
async function growth(action,body,token){
 const headers={Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(body)headers['Content-Type']='application/json';
 const response=await fetch('/api/arcade-growth?action='+action,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers,
  mode:'same-origin',redirect:'error',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
 const payload=await response.json();
 if(!response.ok||payload.status!=='ok')throw Object.assign(Error(),{code:payload.error,http:response.status});
 return payload;
}
async function signDaily(){
 if(signing)return;
 if(account()&&arcadeSession()?.wallet===account()&&daily.dataset.renew!=='yes')return dashboard(true);
 signing=true;
 const wallet=account(),ticket=requestId,previous=arcadeSession()?.token;
 const valid=()=>ticket===requestId&&account()===wallet&&previous===arcadeSession()?.token;
 try{
  if(!wallet)throw Error();
  delete daily.dataset.renew;
  daily.disabled=true;
  note.textContent='Approve the free Daily Growth sign-in message in your wallet.';
  const {challenge:c}=await growth('challenge',{wallet});
  if(!valid()||c?.wallet!==wallet||!c.challengeId||typeof c.message!=='string'||!c.message||!(Date.parse(c.expiresAt)>Date.now()))throw Error();
  const {signature}=await bridge.signPersonalMessage({message:new TextEncoder().encode(c.message)});
  if(!valid()||!signature)throw Error();
  const {session:s,progress:data}=await growth('session',{wallet,challengeId:c.challengeId,signature});
  if(!valid()||s?.wallet!==wallet||data?.wallet!==wallet||!(/^[a-f0-9]{64}$/).test(s.token)||!(Date.parse(s.expiresAt)>Date.now()))throw Error();
  const {walletId,walletName}=bridge.getWalletState();
  saveDailySession({version:1,wallet,token:s.token,expiresAt:s.expiresAt,walletId,walletName});
  if(arcadeSession()?.token!==s.token)throw Error();
  await dashboard(true);
 }catch(error){
  if(ticket===requestId){daily.disabled=false;note.textContent=error.code==='nftree-required'?'Use a wallet holding an eligible NFTree to save Daily Growth.':'Sign-in did not finish. Check your wallet and try again.'}
 }finally{signing=false}
}
function showDaily(data,session,valid){
 const done=data.today.checkedIn;
 const days=new Set(data.calendar.filter(d=>d.checkedIn===true).map(d=>d.dateKey));
 let streak=0;
 for(let day=Number(data.dateKey.slice(-2))-(done?0:1);day>0&&days.has(currentMonth+'-'+String(day).padStart(2,'0'));day--)streak++;
 const metric=(n,label)=>{const box=elem('div',label);box.prepend(elem('strong',n));return box};
 const stats=$('dashStats');
 stats.replaceChildren(metric(streak,'Day streak this month'),metric(data.checkedInDays,'Check-ins this month'),metric(data.passport.completedGameIds.length+'/'+data.passport.enabledGames.length,'Passport games'));
 stats.hidden=false;
 const labels=new Set(data.badges.map(b=>awardLabels[b.id.replace(/^\d{4}-\d{2}-/,'')]||b.label).filter(Boolean));
 $('dashAwards').replaceChildren(...[...labels].map(label=>elem('span','★ '+label)));
 const who=$('dashWho');
 who.textContent=short(session.wallet);
 publicProfile(session.wallet).then(({member:m})=>{
  if(!valid()||m?.owner!==session.wallet)return;
  $('dashArt').replaceChildren(memberAvatar(m,64));
  const link=elem('a',[m.nickname,m.nameStatus==='verified'&&m.suinsName||official(m.owner),short(m.owner)].filter(Boolean).join(' · '));
  link.href=memberLink(m.owner);who.replaceChildren(link);
 }).catch(()=>{});
 note.textContent=done?'Checked in across TREE. Your next check-in opens at 00:00 UTC.':'Check in once for Community and Arcade. No payment required.';
 daily.textContent=done?'Checked in ✓':'Check in today';
 daily.disabled=done;
}
async function dashboard(save=false){
 if(requested!==null||currentMonth!==monthKey())return;
 clearProgress();
 const session=arcadeSession(),ticket=requestId,date=todayUTC();
 if(!session){progress.textContent='Sign in above to see your progress.';return}
 if(!bridge||!account()){
  daily.textContent='Reconnect wallet';
  note.textContent=progress.textContent='Reconnect your Arcade wallet to see private progress.';
  return;
 }
 if(!matchesWallet(session)){
  note.textContent=progress.textContent='Your Community and Arcade wallets differ. Sign in with the same wallet.';
  return;
 }
 const valid=()=>{
  const s=arcadeSession();
  return ticket===requestId&&matchesWallet(session)&&s?.wallet===session.wallet&&s.token===session.token&&currentMonth===monthKey()&&date===todayUTC();
 };
 daily.disabled=true;
 note.textContent=save?'Saving your check-in…':'Loading Daily Growth…';
 expiryCheck=setInterval(()=>{if(!valid())dashboard()},1000);
 try{
  const payload=await growth(save?'check-in':'status',save?{}:undefined,session.token);
  if(!valid())return;
  const data=payload.progress;
  if((!save&&!payload.authenticated)||payload.authenticated===false||data?.wallet!==session.wallet||data.dateKey!==date||data.monthKey!==currentMonth||data.passport?.monthKey!==currentMonth||
    typeof data.today?.checkedIn!=='boolean'||!Array.isArray(data.calendar)||!Array.isArray(data.badges)||!Number.isInteger(data.checkedInDays)||data.checkedInDays<0||
    !Array.isArray(data.passport.completedGameIds)||!Array.isArray(data.passport.enabledGames))throw Error();
  showDaily(data,session,valid);
  if(save&&data.today.checkedIn)try{localStorage.setItem(attendanceKey,String(Date.now()))}catch{}
  const days=Math.min(data.checkedInDays,3);
  const played=data.passport.completedGameIds.some(id=>typeof id==='string'&&id&&data.passport.enabledGames.some(game=>game.id===id));
  progress.replaceChildren(elem('p',short(session.wallet)+' · '+days+'/3 days · '+Number(played)+'/1 game'));
  const bar=elem('progress','');bar.max=4;bar.value=days+Number(played);bar.setAttribute('aria-label','Arcade Explorer progress');
  progress.append(bar);
  if(played&&days===3)progress.append(elem('strong','★ Arcade Explorer · '+monthLabel));
 }catch(error){if(ticket===requestId){
  clearProgress();
  if(error.http===401||error.code==='nftree-required'){
   daily.dataset.renew='yes';
   note.textContent=error.http===401?'Session expired. Sign in again.':'Use a wallet holding an eligible NFTree to save Daily Growth.';
   return;
  }
  daily.textContent='Refresh progress';
  note.textContent=progress.textContent='Could not confirm progress. Refresh or sign in again in the Arcade.';
 }}
}
daily.onclick=()=>{
 if(daily.disabled||signing)return;
 if(daily.textContent==='Refresh progress')return dashboard();
 const current=arcadeSession();
 if(current&&matchesWallet(current)&&daily.dataset.renew!=='yes')return dashboard(true);
 chooseWallet(true);
};
$('checkProgress').onclick=()=>dashboard();
window.addEventListener('storage',e=>{if(!e.key||[sessionKey,attendanceKey].includes(e.key))restoreDaily()});
window.addEventListener('pagehide',clearProgress);
window.addEventListener('pageshow',e=>{if(e.persisted)restoreDaily()});
if(requested===null){$('dashboard').hidden=false;if(arcadeSession())restoreDaily()}
function rollover(){
 if(monthKey()===currentMonth)return;
 clearProgress();entryTicket++;daily.disabled=true;note.textContent='Refresh the page for the new month.';
 $('monthlyArt').hidden=true;
 $('enterArt').checked=false;
 $('enterArt').disabled=true;
 $('challenges').replaceChildren(elem('h2','A new challenge month has started'));
 const refresh=elem('a','Refresh challenges →');refresh.href='/community/#challenges';
 refresh.onclick=e=>{e.preventDefault();location.reload()};
 $('challenges').append(refresh);
 document.querySelectorAll('.curatorAward').forEach(node=>node.remove());
}
function scheduleMonthEnd(){
 const now=new Date();
 const wait=Date.UTC(now.getUTCFullYear(),now.getUTCMonth()+1,1)-now.getTime()+100;
 setTimeout(()=>{if(currentMonth===monthKey())scheduleMonthEnd();else rollover()},Math.min(2147483647,wait));
}
scheduleMonthEnd();
window.addEventListener('pageshow',rollover);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover()});

directory();readNames();

function profileLink(owner){
 const link=elem('a',' View profile →');link.href=memberLink(owner);return link;
}
function snapshot(rows){
 $('pulse').hidden=!rows.length;
 $('spot').hidden=!rows.length;
 if(!rows.length)return;
 const metric=(n,label)=>{
  const labelBox=elem('span',label);labelBox.prepend(elem('strong',n));return labelBox;
 };
 $('metrics').replaceChildren(metric(rows.length,'Profiles'),metric(rows.filter(r=>r.founding).length,'Founders'),metric(rows.filter(r=>r.avatar).length,'Custom avatars'));
 // Stable wallet ordering gives every member a turn, including those without art.
 const pick=rows[Math.floor(Date.now()/86400000)%rows.length];
 $('spotName').textContent=pick.nickname;
 $('spot').href=memberLink(pick.owner);
 $('spot').querySelector('.tree-avatar')?.remove();
 $('spot').append(verifiedAvatar(pick,90));
}
async function showMember(owner){
 const body=$('memberBody');
 if(!/^0x[a-f0-9]{64}$/.test(owner)){body.textContent='Invalid member link.';return}
 try{
  const {member:m}=await read('tree-members?owner='+owner+'&profile=1');
  if(!m){body.textContent='This wallet has no public TREE profile.';return}
  document.title=m.nickname+' · TREE Community';
  const panel=elem('article','');panel.className='folio';
  const info=elem('div',''),identity=elem('div','');identity.className='identity';
  identity.append(memberAvatar(m,72));
  identity.append(elem('h1',m.nickname));
  const wallet=elem('details','');
  wallet.append(elem('summary',short(owner)+' · Full address'),elem('p',owner));
  info.append(elem('small','TREE Community  /  Player profile'),identity,wallet);
  const marks=elem('div','');marks.className='actions marks';
  for(const label of [m.founding?'Founding Member':'TREE member',m.holder&&'TREE holder',m.count>0&&'NFTree collector',m.suinsName&&'✓ '+m.suinsName]){
   if(label){const mark=elem('span',label);if(label==='Founding Member')mark.className='founder';marks.append(mark)}
  }
  info.append(marks);
  if(m.highlight){
   const link=artLink(owner,m.highlight);
   link.className='tier';
   link.textContent=m.highlight.rarity+' collector · '+m.highlight.name+' ↗';
   info.append(link);
  }
  if(m.bio)info.append(elem('p',m.bio));
  info.append(elem('p',m.count==null?'Collection unavailable. Try again later.':
    (m.partial?'Partial scan · ':'')+m.count+' NFTree'+(m.count===1?'':'s')+' found'));
  if(m.tiers?.length)info.append(elem('p',m.tiers.map(([tier,n])=>n+' '+tier).join('  ·  ')));
  const gallery='https://nftree.net/grove/'+owner;
  const actions=elem('div','');actions.className='actions';
  function link(label,url){
   const a=elem('a',label);a.href=url;a.className='pill';actions.append(a);return a;
  }
  link('View gallery ↗',gallery);link('TREE Arcade →','/play/');
  info.append(actions);
  panel.append(info);
  const art=elem('figure','');
  for(const tree of m.featured||[]){
   const a=artLink(owner,tree);
   a.textContent=tree.name+' · '+tree.rarity;
   a.prepend(portrait(tree.id));art.append(a);
  }
  if(art.childElementCount)panel.append(art);
  else panel.style.gridTemplateColumns='minmax(0,1fr)';
  body.replaceChildren(panel);
  const trophies=trophyRoom(m);
  if(trophies)body.append(trophies);
  const share=elem('div','');share.className='actions';
  const url='https://tree-token.xyz'+memberLink(owner);
  const copy=elem('button','Copy profile link');
  const status=elem('p','');status.role='status';
  copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);status.textContent='Profile link copied.'}catch{status.textContent=url}};
  const make=elem('button','Create member card');make.className='primary';
  const preview=elem('div','');
  make.onclick=async()=>{
   make.disabled=true;status.textContent='Preparing card…';
   try{await makeCard(m,preview,status);make.hidden=true}
   catch{status.textContent='Unable to create card. Try again.';make.disabled=false}
  };
  share.append(make,copy);
  const text='🌳 Meet '+m.nickname+' in the $TREE community on Sui! Explore their NFTrees and join us.';
  for(const [label,base] of [['Share on X','https://twitter.com/intent/tweet'],['Telegram','https://t.me/share/url']]){
   const a=elem('a',label);a.className='pill';a.target='_blank';a.rel='noopener noreferrer';
   a.href=base+'?'+new URLSearchParams({text,url});share.append(a);
  }
  info.append(share,status,preview);
 }catch{body.textContent='Profile unavailable. Refresh to try again.'}
}

async function makeCard(m,preview,status){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1200;
 canvas.setAttribute('aria-label','TREE membership card for '+m.nickname);
 const ctx=canvas.getContext('2d');
 const sky=ctx.createLinearGradient(0,0,900,1200);
 sky.addColorStop(0,'#321650');sky.addColorStop(.54,'#071324');sky.addColorStop(1,'#053429');
 ctx.fillStyle=sky;ctx.fillRect(0,0,1200,1200);
 ctx.strokeStyle='#e5c076';ctx.lineWidth=3;ctx.strokeRect(34,34,1132,1132);
 ctx.textAlign='center';
 const label=(text,y,size,color)=>{
  ctx.fillStyle=color;ctx.font='800 '+size+'px system-ui';ctx.fillText(text,600,y,1060);
 };
 label('T R E E    /    C O M M U N I T Y',117,40,'#71ffcc');
 const id=m.avatar||m.highlight?.id||m.featured?.[0]?.id;
 const img=new Image();
 img.crossOrigin='anonymous';
 img.src=id?'https://nftree.net/api/nftree-artwork?id='+id:'/community/tree-avatar.jpg';
 let fallback=false;
 try{await img.decode()}catch{
  fallback=true;img.src='/community/tree-avatar.jpg';await img.decode();
 }
 const scale=640/Math.max(img.naturalWidth,img.naturalHeight);
 const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
 ctx.shadowColor='#00ffab';ctx.shadowBlur=70;
 ctx.strokeRect(590-w/2,465-h/2,w+20,h+20);
 ctx.shadowBlur=0;ctx.drawImage(img,600-w/2,475-h/2,w,h);
 label(m.nickname,916,86,'#ffdf80');
 label([m.founding?'Founding Member':'TREE member',m.holder&&'TREE holder',m.count>0&&'NFTree collector'].filter(Boolean).join('  •  '),998,38,'#f6fff9');
 label(short(m.owner)+'    /    tree-token.xyz/community',1100,34,'#81fbd1');
 const save=elem('a','Download PNG ↓');save.className='pill';
 save.href=canvas.toDataURL('image/png');save.download='TREE-'+m.nickname+'.png';
 preview.replaceChildren(canvas,save);
 status.textContent=(fallback?'Artwork unavailable. Using the TREE logo. ':'')+'Download the card and attach it to your X or Telegram post.';
}

function setList(value){
 filter=value;
 for(const button of $('filters').children)button.setAttribute('aria-pressed',String(button.dataset.list===filter));
 render();
}
for(const button of $('filters').children)button.onclick=()=>setList(button.dataset.list);
const inviteURL='https://tree-token.xyz/community/';
const inviteParams=new URLSearchParams({url:inviteURL,text:'🌱 Join me in the TREE Community on Sui! Show off your NFTrees, meet Arcade players and create your free profile.'});
$('inviteX').href='https://twitter.com/intent/tweet?'+inviteParams;
$('inviteTelegram').href='https://t.me/share/url?'+inviteParams;
$('copyInvite').onclick=async()=>{
 try{
  await navigator.clipboard.writeText(inviteURL);
  $('inviteStatus').textContent='Community link copied.';
 }catch{$('inviteStatus').textContent=inviteURL}
};

function milestones(progress){
 $('milestones').hidden=!Number.isInteger(progress);
 if($('milestones').hidden)return;
 const goals=[10,25,50,100];
 const next=goals.find(n=>n>progress);
 $('growth').value=progress;
 $('milestones').querySelector('label').textContent=next
  ?progress+' of '+next+' founding wallets · '+(next-progress)+' to go'
  :'100 founding wallets reached · Welcome to TREE!';
 $('steps').replaceChildren(...goals.map(goal=>{
  const step=elem('span',(progress>=goal?'✓ ':'')+goal);
  if(progress>=goal)step.className='reached';
  return step;
 }));
}
function artLink(owner,art){
 const link=elem('a','');
 link.href='https://nftree.net/grove/'+owner+'?art='+art.id;
 link.style.setProperty('--tier',({'One of One':'#8effdc',Mythic:'#ff91db',Legendary:'#ffcf64',Epic:'#ca9bff',Rare:'#75cfff'})[art.rarity]||'#ced7ed');
 return link;
}
async function showCollectors(rows,version){
 $('exhibit').hidden=true;
 $('exhibits').replaceChildren();
 if(!rows.length)return;
 // Rotate by wallet, limiting work per visitor even in a large directory.
 const day=Math.floor(Date.now()/86400000);
 const candidates=Array.from({length:Math.min(3,rows.length)},(_,i)=>rows[(day+i)%rows.length]);
 const picks=await Promise.all(candidates.map(async row=>{
  try{
   const {member}=await publicProfile(row.owner);
   if(member?.owner===row.owner&&member.highlight)return member;
  }catch{/* Skip unavailable scans. */}
 }));
 if(version!==listVersion)return;
 const tiers=['One of One','Mythic','Legendary','Epic','Rare','Common'];
 const collectors=picks.filter(Boolean).sort((a,b)=>tiers.indexOf(a.highlight.rarity)-tiers.indexOf(b.highlight.rarity));
 for(const m of collectors.slice(0,3)){
  const art=m.highlight,card=elem('article',''),link=artLink(m.owner,art);
  const media=portrait(art.id);media.alt=art.name;link.setAttribute('aria-label','Open '+art.name);link.append(media);
  const caption=elem('div',''),label=elem('strong',art.rarity);
  caption.append(label,elem('h3',art.name));
  const credit=elem('a',m.nickname+' →');credit.href=memberLink(m.owner);
  caption.append(credit);
  const view=artLink(m.owner,art);view.textContent='View artwork ↗';caption.append(view);
  card.style.setProperty('--tier',link.style.getPropertyValue('--tier'));
  card.append(link,caption);$('exhibits').append(card);
 }
 $('exhibit').hidden=!$('exhibits').childElementCount;
 return collectors;
}
function offerAward(id,checked){
 if(!Object.hasOwn(awardLabels,id)||$('badges').querySelector('input[value="'+id+'"]'))return;
 const label=elem('label',awardLabels[id]),box=document.createElement('input');
 box.type='checkbox';box.value=id;box.checked=checked;label.prepend(box);$('badges').append(label);
}
let badgeRequest=0;
function clearShelf(){
 badgeRequest++;
 $('earnedPanel').hidden=true;
 $('earnedShelf').replaceChildren();
}
$('editor').addEventListener('close',clearShelf);
window.addEventListener('storage',event=>{
 if(!event.key||event.key==='tree-arcade:daily-growth:session:v1')clearShelf();
});
$('importBadges').onclick=async()=>{
 const token=generation,owner=active;
 if(!owner||account()!==owner||busy)return;
 clearShelf();
 const request=badgeRequest;
 const status=$('badgeStatus');
 status.textContent='Checking this wallet’s Arcade badges…';
 try{
  // Session stays on the Arcade origin. Never send credentials to the profile service.
  const session=arcadeSession();
  if(session?.version!==1||session.wallet!==owner||!session.token||!(Date.parse(session.expiresAt)>Date.now()))throw Error();
  const response=await fetch('/api/arcade-growth?action=status',{credentials:'omit',cache:'no-store',redirect:'error',mode:'same-origin',headers:{Authorization:'Bearer '+session.token},signal:AbortSignal.timeout(14000)});
  if(!response.ok)throw Error();
  const data=await response.json();
  if(!data.authenticated||data.progress?.wallet!==owner||!Array.isArray(data.progress.badges))throw Error();
  const earned=[];
  for(const badge of data.progress.badges){
   if(typeof badge?.id!=='string')continue;
   const id=badge.id.replace(/^\d{4}-(?:0[1-9]|1[0-2])-/,'');
   if(!Object.hasOwn(awardLabels,id))continue;
   const month=badge.id===id?badge.monthKey:badge.id.slice(0,7);
   earned.push({id,month:/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)?month:''});
  }
  const seasonal=await import('/scripts/arcade-seasonal-data.js').catch(()=>null);
  if(request!==badgeRequest||token!==generation||account()!==owner||busy||!$('editor').open)return;
  const current=arcadeSession();
  if(current?.token!==session.token||current.wallet!==owner||!(Date.parse(current.expiresAt)>Date.now()))throw Error();
  myTrophies(earned,seasonal);
  for(const {id} of earned)offerAward(id,false);
  status.textContent=earned.length?'Check the categories you want to share below.':'No supported badges earned yet.';
 }catch{if(request===badgeRequest&&token===generation)status.textContent='Sign in to the Arcade with this wallet and try again.'}
};
