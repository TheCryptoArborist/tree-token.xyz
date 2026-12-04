// Experimental 60 Hz scene driver. This is not an input recorder or replay verifier.
import {createSimulationObjects} from './simulation-objects.mjs';
import {createSimulationPhysics,bindSimulationPhysics} from './simulation-physics.mjs';
import {createFixedStepTime,bindSimulationTime} from './simulation-time.mjs';
import {createSimulationMotion,bindSimulationMotion} from './simulation-motion.mjs';
export function createSimulationScene({catalog,width=480,height=720,update=()=>{},applyInput=()=>{}}={}){
 if(typeof update!=='function'||typeof applyInput!=='function')throw Error('Invalid scene callbacks');
 const objects=createSimulationObjects(catalog),{scene,Events,sceneStep}=objects;
 const time=createFixedStepTime(),motion=createSimulationMotion();
 const physics=createSimulationPhysics({objectFactory:objects,width,height});
 const events=scene.sys.events;
 scene.time=time.clock;scene.tweens=motion.manager;scene.physics=physics.physics;
 scene.sys.scene=scene;scene.sys.sceneUpdate=update;
 const releases=[bindSimulationTime(scene,time.clock),bindSimulationMotion(scene,motion.manager),bindSimulationPhysics(scene,physics.physics)];
 // The released CoreScene UpdateList already subscribed first. DefaultScene
 // Clock and TweenManager follow, then the Arcade physics plugin (Systems.init).
 events.on(Events.PRE_UPDATE,time.clock.preUpdate,time.clock);
 events.on(Events.UPDATE,time.clock.update,time.clock);
 events.on(Events.UPDATE,now=>motion.advanceTo(Math.floor(now)));
 events.on(Events.UPDATE,physics.world.update,physics.world);
 events.on(Events.POST_UPDATE,physics.world.postUpdate,physics.world);
 let tick=0,closed=false,stepping=false,failed=false;
 scene.sys.isActive=()=>!closed&&!failed;
 return {scene,objects,Vector2:motion.Vector2,CubicBezier:motion.CubicBezier,clock:time.clock,motion:motion.manager,world:physics.world,
  get tick(){return tick;},
  step(input){
   if(closed||failed)throw Error('Simulation scene closed or failed');
   if(stepping)throw Error('Reentrant scene step');
   stepping=true;
   try{
    // Provisional input boundary; device event timing still requires S2 parity.
    applyInput.call(scene,input,tick+1);
    tick++;sceneStep.call(scene.sys,tick*1000/60,1000/60);
    return tick;
   }catch(error){failed=true;throw error;}finally{stepping=false;}
  },
  close(){
   if(stepping)throw Error('Cannot close during scene step');
   if(closed)return;closed=true;
   objects.close();time.close();motion.close();physics.close();
   releases.forEach(release=>release());
  },
 };
}
