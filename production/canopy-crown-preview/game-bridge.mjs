// Receives only messages from the embedded same-origin review game.
export function mountGameReview({frame,button,status,start,submit,getEpoch}) {
 let ticket,requestId,pending=false,ready=false;
 async function begin(){
  if(pending)return;pending=true;button.disabled=true;
  const epoch=getEpoch();status.textContent='Checking demo entry and NFTree eligibility…';
  try{
   const next=await start();if(!next||epoch!==getEpoch())return;
   ticket=next;requestId=crypto.randomUUID();frame.hidden=false;
   const message={type:'crown:play',requestId,ticket:{runId:next.runId,eventId:next.view.id,build:next.view.build.engine,seed:parseInt(next.runId.replaceAll('-','').slice(0,8),16)}};
   ticket.message=message;
   if(ready)frame.contentWindow.postMessage(message,location.origin);
   status.textContent='Fresh gameplay review attempt issued. Its score cannot enter official standings.';
  }catch(error){if(epoch===getEpoch())status.textContent=error.message;}
  finally{pending=false;button.disabled=false;}
 }
 button.addEventListener('click',begin);
 window.addEventListener('message',async event=>{
  if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
  const m=event.data;
  if(m?.type==='crown:ready'){ready=true;if(ticket?.message)frame.contentWindow.postMessage(ticket.message,location.origin);return;}
  if(!ticket||m?.requestId!==requestId)return;
  if(m.type==='crown:new-attempt'){await begin();return;}
  if(m.type==='crown:error'){status.textContent=m.message;return;}
  if(m.type==='crown:result'&&ticket.runId){
   const done=ticket,epoch=getEpoch();ticket=null;
   try{await submit({runId:done.runId,capability:done.capability,evidence:{gameplayReview:m.result}});
    if(epoch===getEpoch())status.textContent=`Gameplay report recorded (${Number(m.result?.score||0).toLocaleString()} client-reported points). It remains unverified and cannot qualify for prizes.`;
   }catch(error){if(epoch===getEpoch())status.textContent='Report not saved: '+error.message;}
   // Keep the request identity for the game's New Fresh Attempt action, without retaining its capability.
   if(epoch===getEpoch())ticket={};
  }
 });
 return {clear(){ticket=null;requestId=null;ready=false;pending=false;frame.hidden=true;frame.src='/crown/game.html';status.textContent='';}};
}
