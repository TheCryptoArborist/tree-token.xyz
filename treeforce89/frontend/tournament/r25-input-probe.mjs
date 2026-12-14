// Provisional diagnostic event transport, NOT a browser recorder or trusted replay protocol.
// Dispatch is before scene PRE_UPDATE; browser device/subframe ordering remains unverified.
import {createObjectRuntime} from './phaser-objects.mjs';
const gameplayKeys=new Set(['LEFT','RIGHT','A','D','Z','X','SPACE','ESC']);
export function createR25InputProbe(){
 const {EventEmitter}=createObjectRuntime(),input=new EventEmitter(),keys=new Map(),pointers=new Map();
 let pad=null;
 class ProbeMouseEvent{preventDefault(){}}
 const storage=new Map();
 const environment={MouseEvent:ProbeMouseEvent,navigator:{getGamepads:()=>pad?[pad]:[]},localStorage:{setItem:(k,v)=>storage.set(k,String(v)),getItem:k=>storage.get(k)??null}};
 const key=name=>{if(!keys.has(name)){const object=new EventEmitter();object.isDown=false;keys.set(name,object);}return keys.get(name);};
 input.keyboard={addKey:key,addKeys:names=>Object.fromEntries(names.split(',').map(name=>[name,key(name)])),createCursorKeys:()=>({left:key('LEFT'),right:key('RIGHT')})};
 input.addPointer=()=>input;
 input.manager={get pointers(){return [...pointers.values()];}};
 function validate(event){
  if(!event||typeof event!=='object'||Array.isArray(event))throw Error('Invalid input event');
  let allowed;
  if(event.type==='key'){allowed=['type','key','down'];if(!gameplayKeys.has(event.key)||typeof event.down!=='boolean')throw Error('Invalid gameplay key');}
  else if(event.type==='pointer'){
   allowed=['type','action','id','device','x','y','button'];
   if(!['down','move','up','out'].includes(event.action)||!['mouse','touch'].includes(event.device)||!Number.isInteger(event.id)||event.id<0||event.id>2||(event.device==='mouse')!==(event.id===0)||![event.x,event.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=4096)||![0,1,2].includes(event.button))throw Error('Invalid pointer event');
  }else if(event.type==='pad'){
   allowed=['type','axes','buttons'];if(event.axes!==null&&(!Array.isArray(event.axes)||event.axes.length>4||!event.axes.every(v=>Number.isFinite(v)&&v>=-1&&v<=1)||!Array.isArray(event.buttons)||event.buttons.length>16||!event.buttons.every(v=>typeof v==='boolean')))throw Error('Invalid controller snapshot');
   if(event.axes===null&&event.buttons!==null)throw Error('Invalid disconnected controller');
  }else throw Error('Unsupported input event');
  if(Object.keys(event).some(k=>!allowed.includes(k)))throw Error('Unexpected input field');
  return structuredClone(event);
 }
 return {input,environment,
  dispatch(events=[]){
   if(!Array.isArray(events)||events.length>64)throw Error('Invalid input batch');
   // Validate the complete batch before changing input state or firing callbacks.
   const batch=events.map(validate);
   for(const event of batch){
    if(event.type==='key'){const object=key(event.key);if(object.isDown!==event.down){object.isDown=event.down;object.emit(event.down?'down':'up');}}
    else if(event.type==='pad')pad=event.axes===null?null:{axes:event.axes,buttons:event.buttons.map(pressed=>({pressed,value:pressed?1:0}))};
    else{
     let pointer=pointers.get(event.id);if(!pointer){pointer={id:event.id,isDown:false};pointers.set(event.id,pointer);}
     Object.assign(pointer,{x:event.x,y:event.y,button:event.button,event:event.device==='mouse'?new ProbeMouseEvent():{preventDefault(){}}});
     if(event.action==='down')pointer.isDown=true;if(event.action==='up')pointer.isDown=false;
     input.emit('pointer'+event.action,pointer);
    }
   }
  },
 };
}
