// Experimental canvas pointer bridge; DOM touchbar actions are not covered.
export function installBrowserPointerProbe(scene,scheduler,{onApplied=()=>{}}={}){
 const input=scene.input,emit=input.emit,queue=[],active=new Map();
 let closed=false,failed=false;
 const actions={pointerdown:'down',pointermove:'move',pointerup:'up',pointerupoutside:'up',pointerout:'up'};
 function enqueue(event){if(queue.length>=64){failed=true;return;}queue.push(event);}
 input.emit=function(name,pointer,...args){
  if(!Object.hasOwn(actions,name)||closed)return emit.call(this,name,pointer,...args);
  const action=actions[name];
  if(action==='down'){
   // Interactive objects (pause/HUD) keep their own callbacks; do not start a drag.
   if(scene.paused||(Array.isArray(args[0])&&args[0].length))return false;
   const device=typeof MouseEvent!=='undefined'&&pointer.event instanceof MouseEvent?'mouse':'touch';
   if((device==='mouse'&&pointer.id!==0)||(device==='touch'&&![1,2].includes(pointer.id)))return false;
   active.set(pointer.id,{device});
  }
  if(!active.has(pointer.id))return false;
  const event={type:'pointer',action,id:pointer.id,device:active.get(pointer.id).device,x:pointer.x,y:pointer.y,button:pointer.button||0};
  if(![event.x,event.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=4096)){failed=true;return false;}
  enqueue(event);active.set(pointer.id,event);if(action==='up')active.delete(pointer.id);
  return true;
 };
 function cancel(){queue.length=0;for(const event of active.values())enqueue({...event,action:'up'});active.clear();}
 function close(){if(closed)return;closed=true;input.emit=emit;queue.length=0;active.clear();}
 scene.sys.events.once('shutdown',close);
 return {cancel,flush(tick){
  if(failed)throw Error('Invalid or overflowing pointer batch');
  for(const event of queue.splice(0)){
   const pointer={...event,isDown:event.action!=='up',event:event.device==='mouse'?new MouseEvent('pointermove'):{preventDefault(){}}};
   emit.call(input,'pointer'+event.action,pointer,[]);onApplied({tick,event});
  }
 },close};
}
