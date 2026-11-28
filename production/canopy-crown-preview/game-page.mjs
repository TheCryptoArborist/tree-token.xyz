let game, requestId, loading=false, journalUrl;
const journalDownload=document.getElementById('journal-download');
const notice=document.getElementById('game-notice');
const send=(type,body={})=>parent.postMessage({type,requestId,...body},location.origin);
window.addEventListener('message',async event=>{
 if(event.source!==parent||event.origin!==location.origin||event.data?.type!=='crown:play')return;
 if(loading)return;loading=true;
 requestId=event.data.requestId;
 if(journalUrl){URL.revokeObjectURL(journalUrl);journalUrl=null;}
 journalDownload.hidden=true;journalDownload.removeAttribute("href");
 try {
  const {createCanopyGame}=await import('/play/treeforce89/assets/arcade-review-r25.js');
  const packageResponse=await fetch('/crown/game-package.json',{cache:'no-store'});
  if(!packageResponse.ok)throw Error('Game package metadata unavailable');
  const packageIdentity=await packageResponse.json();
  game?.destroy(true);
  game=createCanopyGame(document.getElementById('game'),{
   initialScene:'game',tournamentTicket:event.data.ticket,
   requestNewRun:async()=>{send('crown:new-attempt');},
   onTournamentEnd:(result,journal)=>{
    notice.textContent='Attempt finished. Gameplay review only; this score is not verified.';
    if(journal){
     journalUrl=URL.createObjectURL(new Blob([JSON.stringify({...journal,packageIdentity})],{type:'application/json'}));
     journalDownload.href=journalUrl;journalDownload.download='canopy-input-'+result.runId+'.json';journalDownload.hidden=false;
     journalDownload.textContent='Download input journal'+(journal.complete?'':' (capture limit reached)')+' — diagnostics only';
    }
    // Large diagnostic captures stay in this tab, never in score submissions.
    send('crown:result',{result});
   },
  });
  notice.textContent='GAMEPLAY REVIEW · 3 starting lives · No continues · Scores are unverified';
 }catch(error){notice.textContent='Could not start gameplay review: '+error.message;send('crown:error',{message:error.message});}
 finally{loading=false;}
});
window.addEventListener('error',event=>{notice.textContent='Gameplay review error: '+event.message;});
send('crown:ready');
