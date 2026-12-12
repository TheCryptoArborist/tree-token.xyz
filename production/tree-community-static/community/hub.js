const $=id=>document.getElementById(id);
const api='https://nftree.net/.netlify/functions/';
const short=a=>a.slice(0,8)+'…'+a.slice(-6);
const elem=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
let bridge, active='',revision=0,avatar='',generation=0,busy=false;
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
  profile(card.dataset.owner).then(({member})=>{
   if(!card.isConnected||!member||member.nickname!==card.dataset.nickname)return;
   if(member.avatar)card.append(portrait(member.avatar));
   if(member.holder){const badge=elem('span','TREE holder');badge.className='holder';card.append(badge)}
  }).catch(()=>{});
 }
});
function render(){
 const query=$('search').value.trim().toLowerCase();
 observer.disconnect();
 const cards=members.filter(m=>[m.nickname,m.owner,official(m.owner)||''].some(x=>x.toLowerCase().includes(query))).map(m=>{
  const card=elem('a',m.nickname);
  card.href='https://nftree.net/grove/'+m.owner;
  card.dataset.owner=m.owner;card.dataset.nickname=m.nickname;card.dataset.initial=m.nickname[0].toUpperCase();
  card.style.setProperty('--hue',String(150+parseInt(m.owner.slice(-3),16)%145));
  card.append(elem('span',short(m.owner)+' · Gallery →'));
  if(official(m.owner))card.append(elem('span','✓ '+official(m.owner)));
  observer.observe(card);return card;
 });
 $('people').replaceChildren(...cards);
 $('notes').textContent=cards.length?'Select a member to explore their NFTrees.':query?'No matching TREE members.':members.length?'':'Be the first to publish a TREE profile.';
 $('nsRows').replaceChildren(...names.filter(n=>n.name.includes(query)).map(n=>{
  const node=elem(n.address?'a':'div',n.name);
  if(n.address)node.href='https://nftree.net/grove/'+n.address;
  node.append(elem('span',n.address?'Verified · Gallery →':'Wallet unconfirmed'));return node;
 }));
 if(query)$('legacy').open=true;
}
async function directory(){
 const version=++listVersion;
 try{
  const rows=[];let cursor='';
  do{
   const page=await read('tree-members?after='+cursor);
   if(version!==listVersion)return;
   rows.push(...page.members);cursor=page.next;
  }while(cursor);
  members=rows.sort((a,b)=>a.nickname.localeCompare(b.nickname));
  $('stats').textContent=members.length+' public profile'+(members.length===1?'':'s');
  render();
 }catch{$('stats').textContent='Profile list unavailable. Refresh to retry.'}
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
 $('account').textContent=owner;
 $('nickname').value=data.member?.nickname||'';
 selected(data.member?.avatar||'','Current NFTree');
 $('choices').replaceChildren();
 $('feedback').textContent=$('artStatus').textContent=$('result').textContent='';
 $('leave').hidden=!data.member;
 $('save').textContent=data.member?'Sign and save':'Sign and join';
 $('editor').showModal();
}
$('connect').onclick=async()=>{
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
    try{await bridge.connectWallet(wallet.id);await edit()}
    catch{$('result').textContent='Could not open profile. Check your connection and try again.'}
   };
   return button;
  });
  if(account()){
   const current=elem('button','Continue with '+short(account()));
   current.onclick=()=>{$('picker').close();edit().catch(()=>{$('result').textContent='Could not load profile.'})};
   options.unshift(current);
  }
  $('wallets').replaceChildren(...options);
  if(!options.length)$('wallets').textContent='Open this page in a Sui wallet browser or install a compatible wallet.';
  $('picker').showModal();
 }catch{$('result').textContent='Wallet connection unavailable.'}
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
  $('artStatus').textContent=data.art.length?'Select your avatar.':'No NFTrees found. You can join with your initial.';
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
 const purpose=action==='publish'?'Publish my wallet, display name and selected artwork in the public TREE directory, gallery and arcade.':'Remove my public TREE membership and display name.';
 const message=new TextEncoder().encode(['TREE Community | tree-token.xyz',purpose,'No transaction or transfer is authorized.',JSON.stringify(body)].join('\n'));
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
  $('search').value='';$('legacy').open=false;
 }catch(error){if(token===generation)$('feedback').textContent=error.message||'Unable to save. Try again.'}
 finally{busy=false;controls.forEach(c=>c.disabled=false)}
}
$('membership').onsubmit=e=>{e.preventDefault();submit('publish')};
$('leave').onclick=()=>{if(confirm('Remove your public TREE profile and release your player name? Your NFTree gallery will stay available.'))submit('leave')};
directory();readNames();
