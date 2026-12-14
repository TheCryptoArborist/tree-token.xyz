// Candidate semantics for normalized applied inputs; no simulation or score acceptance.
import {inspectInputEnvelope} from './replay-envelope.mjs';
export function inspectInputSequence(body,options){
 const parsed=inspectInputEnvelope(body,options);
 if(!parsed.valid)return parsed;
 const held=new Set(),pointers=new Map();let paused=false,lastTick=0,touchbarHeld=false;
 const reject=(reason,index)=>({valid:false,reason,index});
 for(const [index,{tick,event:e}] of parsed.envelope.inputs.entries()){
  if(tick!==lastTick&&paused)return reject('tick-advanced-while-paused',index);
  lastTick=tick;
  if(e.type==='pause'){
   if(e.paused===paused)return reject('redundant-pause',index);
   paused=e.paused;continue;
  }
  // Only cleanup may be recorded between pause and resume at a frozen tick.
  const cleanup=(e.type==='key'&&!e.down)||(e.type==='pointer'&&e.action==='up')||
   (e.type==='touchbar'&&e.action==='up')||(e.type==='pad'&&(e.axes===null||(e.axes.every(v=>v===0)&&e.buttons.every(v=>!v))));
  if(paused&&!cleanup)return reject('active-input-while-paused',index);
  if(e.type==='key'){
   if(e.key==='ESC')return reject('unnormalized-pause-key',index);
   if(e.down&&held.has(e.key))return reject('duplicate-key-down',index);
   if(e.down)held.add(e.key);else held.delete(e.key);
  }else if(e.type==='pointer'){
   if(e.action==='out')return reject('unnormalized-pointer-out',index);
   const owner=pointers.get(e.id);
   if(e.action==='down'){
    if(owner)return reject('duplicate-pointer-down',index);
    pointers.set(e.id,{device:e.device,button:e.button});
   }else{
    if(owner&&(owner.device!==e.device||owner.button!==e.button))return reject('pointer-ownership-mismatch',index);
    if(e.action==='move'&&!owner)return reject('pointer-move-without-down',index);
    if(e.action==='up')pointers.delete(e.id);
   }
  }else if(e.type==='pad'){
   if(e.buttons?.[9])return reject('unnormalized-controller-pause',index);
  }else if(e.type==='touchbar'){
   if(e.action==='down'){
    if(touchbarHeld)return reject('duplicate-touchbar-down',index);
    touchbarHeld=true;
   }else if(e.action==='up')touchbarHeld=false;
  }
 }
 if(paused)return reject('unfinished-pause',parsed.envelope.inputs.length);
 // Held controls may legitimately remain at a terminal result. The executor must
 // establish first-terminal tick and reject trailing inputs; this layer cannot.
 return parsed;
}
