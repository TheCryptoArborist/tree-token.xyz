// Experimental clock boundary. The default is the original scene clock.
// Binding a fixed-step clock does NOT step physics, tweens or the scene itself.
import {Clock} from './phaser-time.mjs';
const clocks=new WeakMap();
export function simulationTimeFor(scene){return clocks.get(scene)||scene.time;}
export function bindSimulationTime(scene,clock){
 if(clocks.has(scene))throw Error('Simulation clock already bound');
 if(!clock||typeof clock.delayedCall!=='function'||!Number.isFinite(clock.now))throw Error('Invalid simulation clock');
 clocks.set(scene,clock);
 return ()=>{clocks.delete(scene);};
}
export function createFixedStepTime({hz=60,startTime=0}={}){
 if(!Number.isInteger(hz)||hz<1||hz>240||!Number.isFinite(startTime)||startTime<0)throw Error('Invalid clock configuration');
 // Manual driver deliberately does not subscribe to renderer events.
 const events={on(){},once(){},off(){}};
 const scene={sys:{events,game:{loop:{time:startTime}}}};
 const clock=new Clock(scene);clock.boot();clock.start();
 let tick=0,closed=false,stepping=false;
 return {
  clock,
  get tick(){return tick;},
  step(){
   if(closed)throw Error('Simulation clock closed');
   if(stepping)throw Error('Reentrant simulation step');
   stepping=true;
   try {tick++;clock.preUpdate();clock.update(startTime+tick*1000/hz,1000/hz);}
   finally{stepping=false;}
   return clock.now;
  },
  close(){if(closed)return;closed=true;clock.destroy();},
 };
}
