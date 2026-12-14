// Route canvas HUD controls through the same ordered recorder as DOM touch controls.
export function installRecordedHudControls(scene){
 const bindings=[];let firePointer=null;
 function bind(object,action){
  if(!object)return;
  const previous=object.listeners('pointerdown');object.removeAllListeners('pointerdown');
  const handler=pointer=>{if(scene.paused)return;if(action==='down')firePointer=pointer.id;scene.mobileActionProbe.enqueue(action);};
  object.on('pointerdown',handler);bindings.push({object,previous,handler});
 }
 bind(scene.autoButtonBg,'auto');bind(scene.pruneButtonBg,'shield');bind(scene.fireButtonBg,'down');
 const input=scene.input,previousEmit=input.emit;
 function emit(name,pointer,...args){
  if(['pointerup','pointerupoutside','pointerout'].includes(name)&&pointer?.id===firePointer){firePointer=null;scene.mobileActionProbe.enqueue('up');}
  return previousEmit.call(this,name,pointer,...args);
 }
 input.emit=emit;
 scene.sys.events.once('shutdown',()=>{
  if(input.emit===emit)input.emit=previousEmit;
  for(const {object,previous,handler} of bindings){object.off('pointerdown',handler);for(const listener of previous)object.on('pointerdown',listener);}
 });
}
