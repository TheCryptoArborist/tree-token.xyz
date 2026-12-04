// Experimental tween boundary. Physics and scene updates are not stepped here.
import {createMotionRuntime} from './phaser-motion.mjs';
const managers=new WeakMap();
export function simulationMotionFor(scene){return managers.get(scene)||scene.tweens;}
export function bindSimulationMotion(scene,manager){
 if(managers.has(scene))throw Error('Simulation motion already bound');
 if(!manager||typeof manager.add!=='function'||typeof manager.addCounter!=='function')throw Error('Invalid motion manager');
 managers.set(scene,manager);return ()=>managers.delete(scene);
}
export function createSimulationMotion(){
 let now=0,closed=false,stepping=false;
 const runtime=createMotionRuntime(()=>now);
 const events={on(){},once(){},off(){}};
 const manager=new runtime.TweenManager({sys:{events}});manager.boot();manager.start();
 return {manager,CubicBezier:runtime.CubicBezier,Vector2:runtime.Vector2,
  get now(){return now;},
  advanceTo(milliseconds){
   if(closed)throw Error('Simulation motion closed');
   if(stepping)throw Error('Reentrant motion step');
   if(!Number.isSafeInteger(milliseconds)||milliseconds<now)throw Error('Monotonic integer milliseconds required');
   now=milliseconds;stepping=true;
   try{manager.update();}finally{stepping=false;}
  },
  close(){if(!closed){closed=true;manager.destroy();}},
 };
}
