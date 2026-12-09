// Explicit isolated-review lifecycle only; never mounted by the live game.
export function createExpandedCommunityGame({controller,createGame,parent,events=window,document:doc=document,onStatus=()=>{},isolatedReview=false}){
 if(isolatedReview!==true||typeof createGame!=='function'||!parent)throw Error('isolated-review-required');
 let game=null,disposed=false,epoch=0,phase='idle',busy=false,runId=null;const paused=new Set();
 const report=()=>onStatus({phase,runId,gameplayAuthorized:false,reviewOnly:true});
 function pause(){if(!game)return;for(const scene of game.scene.getScenes(true)){const key=scene.sys.settings.key;paused.add(key);game.scene.pause(key);}}
 function guard(){if(disposed||phase!=='running'||doc.hidden||controller.status().phase!=='ready'){pause();if(phase==='running'){phase='paused';report();}}}
 function resume(){if(disposed||doc.hidden||controller.status().phase!=='ready'||phase==='finished'||phase==='uncertain')return;phase='running';for(const key of paused)game.scene.resume(key);paused.clear();report();}
 const visibility=()=>{if(doc.hidden){pause();if(phase==='running')phase='paused';report();}};
 const ended=async event=>{
  if(disposed||!game||!['running','paused'].includes(phase)||event.detail?.runId!==runId)return;
  const version=epoch;phase='finishing';pause();report();
  const result=await controller.finish(structuredClone(event.detail));
  if(disposed||version!==epoch)return;
  phase=result.ok?'finished':controller.status().phase==='uncertain'?'uncertain':'paused';pause();report();
 };
 doc.addEventListener('visibilitychange',visibility);events.addEventListener('treeforce-run-ended',ended);
 const timer=setInterval(guard,50);
 return Object.freeze({
  async start(){
   if(disposed||busy||game)return false;busy=true;const version=++epoch;
   try{const result=await controller.start();if(disposed||version!==epoch||!result.ok||doc.hidden)return false;
    runId=result.nativeRunId;phase='running';
    game=createGame(parent,{serverRunId:runId,initialScene:'game',requestNewRun:async()=>{throw Error('review-restart-disabled');}});
    game.events.on('poststep',guard);report();return true;
   }catch{if(!disposed){phase='paused';pause();report();}return false;}finally{busy=false;}
  },
  async renew(){
   if(disposed||busy||!game||!['running','paused'].includes(phase))return false;
   busy=true;const version=epoch;phase='paused';pause();report();
   try{const result=await controller.renew();if(disposed||version!==epoch||!['running','paused'].includes(phase))return false;if(result.ok)resume();return result.ok;}catch{return false;}finally{busy=false;}
  },
  async recover(){if(disposed||busy)return false;busy=true;const version=epoch;try{const result=await controller.recover();if(disposed||version!==epoch)return false;if(result.ok){phase='finished';pause();report();}return result.ok;}finally{busy=false;}},
  status:()=>({phase,runId,reviewOnly:true,gameplayAuthorized:false}),
  destroy(){if(disposed)return;disposed=true;epoch++;clearInterval(timer);doc.removeEventListener('visibilitychange',visibility);events.removeEventListener('treeforce-run-ended',ended);if(game){game.events.off('poststep',guard);game.destroy(true);}game=null;phase='destroyed';report();}
 });
}
