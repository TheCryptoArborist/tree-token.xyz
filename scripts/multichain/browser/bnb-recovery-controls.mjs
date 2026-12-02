// Explicit candidate mount. No automatic request, signature, payment or restoration.
export function mountBnbRecoveryControls({root,journal,onRecovered=()=>{}}){
 const doc=root.ownerDocument,section=doc.createElement('section'),heading=doc.createElement('h3'),description=doc.createElement('p'),status=doc.createElement('p'),label=doc.createElement('label'),input=doc.createElement('input');
 heading.textContent='BNB payment recovery';description.textContent='Check an existing payment using your signed-in Sui account. No wallet signature, payment or gameplay is requested here.';
 status.setAttribute('role','status');status.setAttribute('aria-live','polite');label.textContent='BNB transaction hash (if you have it)';input.type='text';input.autocomplete='off';input.spellcheck=false;label.append(input);
 const buttons=Object.fromEntries([['discover','Find existing BNB receipt'],['locate','Check saved BNB receipt'],['recover','Recover paid run'],['archive','Check completion']].map(([action,text])=>{const b=doc.createElement('button');b.type='button';b.textContent=text;return [action,b];}));
 section.append(heading,description,status,label,...Object.values(buttons));root.append(section);
 let busy=false,disposed=false;
 function refresh(message){if(disposed)return;const p=journal.pending();
  status.textContent=message||({none:'No pending receipt is saved in this browser. You can look for an existing BNB payment.',discovery:'The previous receipt search is unresolved. You can retry the search. Do not pay again.',bnb:'A BNB receipt is saved. Check or recover this payment; do not pay again.',other:'Another checkout is pending. Review that checkout first. Do not pay again.',review:'Saved payment details need review. Keep them intact and do not pay again.'}[p.kind]||'Payment details need review. Do not pay again.');
  buttons.discover.textContent=p.kind==='discovery'?'Retry receipt search':'Find existing BNB receipt';
  buttons.discover.disabled=busy||!['none','discovery'].includes(p.kind);
  buttons.locate.disabled=busy||p.kind!=='bnb';input.disabled=busy||p.kind!=='bnb'||p.hasHash;
  buttons.recover.disabled=buttons.archive.disabled=busy||p.kind!=='bnb'||!p.canRecover;
  section.setAttribute('aria-busy',String(busy));
 }
 async function run(action){if(busy||disposed||buttons[action].disabled)return;busy=true;refresh('Checking your existing payment…');
  try{const result=await (action==='locate'?journal.locate(input.value.trim()?{txHash:input.value.trim()}:{}):journal[action]());if(disposed)return;
   if(result.status==='recovered'){await onRecovered(result);if(disposed)return;refresh('Paid run recovered. Gameplay restoration still requires its separate review.');}
   else if(result.status==='archived')refresh('Completed receipt archived. No payment or gameplay was requested.');
   else if(result.status==='located')refresh('Existing receipt found and saved. Check completion or recover the original paid run. Do not pay again.');
   else refresh('This payment still needs review. Keep its details and do not pay again.');
  }catch{refresh('The check could not finish. Keep your payment details. Check your signed-in account and retry where available. Do not pay again.');}
  finally{busy=false;if(!disposed)refresh(status.textContent);}
 }
 for(const [action,button] of Object.entries(buttons))button.addEventListener('click',()=>run(action));refresh();
 return Object.freeze({refresh,destroy(){disposed=true;section.remove();}});
}
