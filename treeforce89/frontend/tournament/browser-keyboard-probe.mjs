// Experimental keyboard bridge. Pointer/controller gameplay is not covered.
export function installBrowserKeyboardProbe(scene,scheduler,{target=window,visibilityTarget=target.document,onApplied=()=>{},onPause=()=>{}}={}){
 const map={ArrowLeft:'LEFT',ArrowRight:'RIGHT',KeyA:'A',KeyD:'D',KeyZ:'Z',KeyX:'X',Space:'SPACE',Escape:'ESC'};
 const queue=[],held=new Set(),appliedHeld=new Set(),originalPause=scene.togglePause;
 let closed=false,failed=false;
 function record(event,tick=scheduler.tick+1){onApplied({tick,event});}
 scene.togglePause=function(...args){
  const was=!!scene.paused,result=originalPause.apply(scene,args);
  // Register newly created pause buttons while gameplay PRE_UPDATE is frozen.
  if(scene.paused)scene.input.preUpdate?.();
  if(was!==!!scene.paused){scheduler.setPaused(!!scene.paused);record({type:'pause',paused:!!scene.paused});if(scene.paused)onPause();}
  return result;
 };
 function receive(e){
  const key=map[e.code];if(!key||closed)return;
  e.preventDefault();e.stopImmediatePropagation();
  const down=e.type==='keydown';if(down===held.has(key))return;
  if(down)held.add(key);else held.delete(key);
  if(key==='ESC'){if(down)scene.togglePause();return;}
  if(queue.length>=64){failed=true;return;}
  queue.push({type:'key',key,down});
 }
 function loseFocus(event){
  // Capture listeners also see descendant button blur; only window blur pauses.
  if(closed||(event?.type==='blur'&&event.target!==target))return;
  // Discard unapplied presses; release only keys that reached gameplay.
  queue.length=0;held.clear();
  for(const key of appliedHeld)queue.push({type:'key',key,down:false});
  if(!scene.paused)scene.togglePause();
 }
 function visibility(){if(visibilityTarget.hidden)loseFocus();}
 target.addEventListener('blur',loseFocus,true);visibilityTarget?.addEventListener('visibilitychange',visibility);
 target.addEventListener('keydown',receive,true);target.addEventListener('keyup',receive,true);
 function close(){if(closed)return;closed=true;target.removeEventListener('keydown',receive,true);target.removeEventListener('keyup',receive,true);target.removeEventListener('blur',loseFocus,true);visibilityTarget?.removeEventListener('visibilitychange',visibility);scene.togglePause=originalPause;queue.length=0;}
 scene.sys.events.once('shutdown',close);
 // Initial guide pause happened before this bridge subscribed.
 if(scene.paused)record({type:'pause',paused:true});
 return {flush(tick){
  if(failed)throw Error('Keyboard queue limit exceeded');
  const batch=queue.splice(0);
  for(const event of batch){if(event.down)appliedHeld.add(event.key);else appliedHeld.delete(event.key);const key=scene.input.keyboard.addKey(event.key);if(key.isDown!==event.down){key.isDown=event.down;key.emit(event.down?'down':'up');}record(event,tick);}
 },close};
}
