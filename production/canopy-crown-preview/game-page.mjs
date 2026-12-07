let game, requestId, loading=false, journalUrl;
const journalDownload=document.getElementById('journal-download');
const notice=document.getElementById('game-notice');
const send=(type,body={})=>parent.postMessage({type,requestId,...body},location.origin);
window.addEventListener('message',async event=>{
 if(event.source!==parent||event.origin!==location.origin)return;
 if(event.data?.type==='crown:hello'){send('crown:ready');return;}
 if(event.data?.type!=='crown:play')return;
 if(loading||event.data.requestId===requestId)return;loading=true;
 requestId=event.data.requestId;
 const activeRequest=requestId;
 if(journalUrl){URL.revokeObjectURL(journalUrl);journalUrl=null;}
 journalDownload.hidden=true;journalDownload.removeAttribute("href");
 try {
  const {createCanopyGame}=await import(event.data.ticket.protocol==='canopy-ordered-input-candidate-1'?'/play/treeforce89/assets/arcade-recorded-r25.js':'/play/treeforce89/assets/arcade-review-r25.js');
  const packageResponse=await fetch('/crown/game-package.json',{cache:'no-store'});
  if(!packageResponse.ok)throw Error('Game package metadata unavailable');
  const packageIdentity=await packageResponse.json();
  game?.destroy(true);
  game=createCanopyGame(document.getElementById('game'),{
   initialScene:'game',tournamentTicket:event.data.ticket,
   requestNewRun:async()=>{send('crown:new-attempt');},
   onTournamentEnd:async(result,journal)=>{
    notice.textContent='Attempt finished. Gameplay review only; this score is not verified.';
    if(journal){
     journalUrl=URL.createObjectURL(new Blob([JSON.stringify({...journal,packageIdentity})],{type:'application/json'}));
     journalDownload.href=journalUrl;journalDownload.download='canopy-input-'+result.runId+'.json';journalDownload.hidden=false;
     journalDownload.textContent='Download input journal'+(journal.complete?'':' (capture limit reached)')+' — diagnostics only';
    }
    // Large diagnostic captures stay in this tab, never in score submissions.
    try {const finish=game.registry.get('finishRecording');const evidence=finish?await finish(result.score):undefined;if(requestId!==activeRequest)return;send('crown:result',{result,...(evidence?{evidence}:{})});}
    catch(error){notice.textContent='Recording could not be saved: '+error.message;send('crown:error',{message:notice.textContent});}
   },
  });
  notice.textContent='GAMEPLAY REVIEW · 3 starting lives · No continues · Scores are unverified';
 }catch(error){notice.textContent='Could not start gameplay review: '+error.message;send('crown:error',{message:error.message});}
 finally{loading=false;}
});
window.addEventListener('error',event=>{notice.textContent='Gameplay review error: '+event.message;});
send('crown:ready');
