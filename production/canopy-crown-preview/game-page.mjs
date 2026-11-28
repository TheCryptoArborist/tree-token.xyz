let game, requestId, loading=false;
const notice=document.getElementById('game-notice');
const send=(type,body={})=>parent.postMessage({type,requestId,...body},location.origin);
window.addEventListener('message',async event=>{
 if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='crown:play')return;
 if(loading)return;loading=true;
 requestId=event.data.requestId;
 try {
  const {createCanopyGame}=await import('/play/treeforce89/assets/arcade-review-r25.js');
  game?.destroy(true);
  game=createCanopyGame(document.getElementById('game'),{
   initialScene:'game',tournamentTicket:event.data.ticket,
   requestNewRun:async()=>{send('crown:new-attempt');},
   onTournamentEnd:result=>{notice.textContent='Attempt finished. Gameplay review only; this score is not verified.';send('crown:result',{result});},
  });
  notice.textContent='GAMEPLAY REVIEW · 3 starting lives · No continues · Scores are unverified';
 }catch(error){notice.textContent='Could not start gameplay review: '+error.message;send('crown:error',{message:error.message});}
 finally{loading=false;}
});
window.addEventListener('error',event=>{notice.textContent='Gameplay review error: '+event.message;});
send('crown:ready');
