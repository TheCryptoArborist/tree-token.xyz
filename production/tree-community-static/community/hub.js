const $=id=>document.getElementById(id);
let entries, lookup='', bridge;
function showMatch(){
 if(!lookup || !entries) return;
 const match=entries.find(row=>row.address===lookup);
 $('result').textContent=lookup.slice(0,8)+'…'+lookup.slice(-6)+' · '+(match?'Verified SuiNS destination for '+match.name:'No active @treeonsui name resolves to this wallet.');
}
function render(){
 if(!entries)return;
 const query=$('search').value.trim().toLowerCase();
 const cards=entries.filter(row=>row.name.includes(query)).map(row=>{
   const card=document.createElement(row.address?'a':'div');
   if(row.address) card.href='https://nftree.net/grove/'+row.address;
   card.textContent=row.name;
   card.dataset.initial=row.name[0].toUpperCase();
   card.style.setProperty("--hue",String(150+Array.from(row.name).reduce((sum,c)=>sum+c.charCodeAt(0),0)%145));
   const status=document.createElement('span');
   status.textContent=row.address?'Verified · View gallery →':'Wallet unconfirmed';
   card.append(status);
   return card;
 });
 $('people').replaceChildren(...cards);
 $('notes').textContent=cards.length?'Only names that resolve to their listed wallet link to a gallery.':'No matching names.';
}
$('search').oninput=render;
$('manual').onsubmit=e=>{e.preventDefault();lookup=$('address').value.toLowerCase();showMatch()};
function walletChanged(){
 const state=bridge.getWalletState();
 lookup=state.connected?state.address.toLowerCase():'';
 $('result').textContent='';
 showMatch();
}
$('connect').onclick=async()=>{
 try{
   if(!bridge){
     bridge=await import('/assets/arcade/arcade-growth-wallet.js');
     bridge.subscribeWalletState(walletChanged);
   }
   const options=bridge.getAvailableWallets().map(wallet=>{
     const button=document.createElement('button');
     button.textContent=wallet.name;
     button.onclick=async()=>{
       $('picker').close();
       try{await bridge.connectWallet(wallet.id);walletChanged()}
       catch{$('result').textContent='Connection canceled or unavailable. Try a public address.'}
     };
     return button;
   });
   $('wallets').replaceChildren(...options);
   if(!options.length)$('wallets').textContent='No wallet detected. You can look up a public address instead.';
   $('picker').showModal();
 }catch{$('result').textContent='Wallet connection unavailable. Try a public address.'}
};
try{
 const response=await fetch('https://nftree.net/.netlify/functions/tree-community',{signal:AbortSignal.timeout(16000)});
 if(!response.ok)throw Error();
 const data=await response.json();
 entries=data.members;
 $('stats').textContent=entries.length+' listed · '+entries.filter(x=>x.address).length+' verified wallet links';
 $('notice').textContent=data.open?'Choose a name and review eligibility and fees on SuiNS.':'New names are paused on SuiNS. You can still browse the directory.';
 if(data.open)$('join').textContent='Join on SuiNS →';
 render();showMatch();
}catch{
 $('notice').textContent='Community status is unavailable. Check SuiNS directly or reload to retry.';
 $('stats').textContent='Directory unavailable';
 $('search').disabled=true;
 $('connect').disabled=true;
 $('manual').parentElement.hidden=true;
}
