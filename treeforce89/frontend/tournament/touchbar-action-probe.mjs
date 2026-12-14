// Diagnostic action vocabulary only; not an accepted score protocol.
const actions=new Set(['down','up','auto','shield']);
export function applyTouchbarAction(scene,action){
 if(!actions.has(action))throw Error('Invalid touchbar action');
 if(action==='up'){scene.fireHeld=false;scene.firePointerId=-1;return;}
 if(scene.paused)return;
 if(action==='down'){scene.firePointerId=-2;scene.fireHeld=true;scene.fire(true);}
 if(action==='auto')scene.toggleAutoFire();
 if(action==='shield')scene.prune();
}
export function createTouchbarActionProbe(scene,{onApplied=()=>{}}={}){
 let queue=[],failed=false,closed=false,desiredFire=false;
 function enqueue(action){
  if(closed)return;
  if(!actions.has(action)){failed=true;throw Error('Invalid touchbar action');}
  if(action==='up'&&!desiredFire&&!scene.fireHeld)return;
  if(action==='down'||action==='up')desiredFire=action==='down';
  if(queue.length>=64){failed=true;return;}
  queue.push(action);
 }
 function cancel(){queue=[];desiredFire=false;queue.push('up');}
 scene.sys.events.once('shutdown',()=>{closed=true;queue=[];});
 return {enqueue,cancel,flush(tick){
  if(failed)throw Error('Touchbar action queue failed');
  for(const action of queue){applyTouchbarAction(scene,action);onApplied({tick,event:{type:'touchbar',action}});}queue=[];
 }};
}
