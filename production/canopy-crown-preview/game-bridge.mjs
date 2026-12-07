// Receives only messages from the embedded same-origin review game.
export function mountGameReview({frame,button,status,start,submit,getEpoch}) {
 let ticket,requestId,pending=false,ready=false,unsaved=null;
 const buttonLabel=button.textContent;
 async function save(){
  if(!unsaved||pending)return;pending=true;button.disabled=true;const attempt=unsaved,epoch=getEpoch();
  try{const result=await submit(attempt.body);if(!result||epoch!==getEpoch())return;unsaved=null;ticket={};button.textContent=buttonLabel;status.textContent=`Attempt saved (${Number(attempt.score||0).toLocaleString()} provisional points). Awaiting organizer verification and approval.`;}
  catch(error){if(epoch===getEpoch()){button.textContent="Retry saving attempt";status.textContent="Attempt not saved. Keep this page open and retry: "+error.message;}}
  finally{pending=false;button.disabled=false;}
 }
 async function begin(){
  if(unsaved)return save();
  if(pending)return;pending=true;button.disabled=true;
  const epoch=getEpoch();status.textContent='Checking demo entry and NFTree eligibility…';
  try{
   const next=await start();if(!next||epoch!==getEpoch())return;
   ticket=next;requestId=crypto.randomUUID();frame.hidden=false;
   const message={type:'crown:play',requestId,ticket:{runId:next.runId,eventId:next.view.id,build:next.view.build.engine,...(next.replay||{seed:parseInt(next.runId.replaceAll('-','').slice(0,8),16)})}};
   ticket.message=message;
   if(!ready)frame.contentWindow.postMessage({type:'crown:hello'},location.origin);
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
   const done=ticket;ticket=null;
   unsaved={score:m.result?.score,body:{runId:done.runId,capability:done.capability,evidence:done.replay ? m.evidence : {gameplayReview:m.result}}};
   await save();
  }
 });
 return {clear(){unsaved=null;button.textContent=buttonLabel;ticket=null;requestId=null;ready=false;pending=false;frame.hidden=true;frame.src='/crown/game.html';status.textContent='';}};
}
