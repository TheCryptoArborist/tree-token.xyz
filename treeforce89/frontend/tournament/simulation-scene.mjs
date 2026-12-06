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
 let frameWallTime=0;
 events.on(Events.UPDATE,()=>motion.advanceTo(frameWallTime));
 events.on(Events.UPDATE,physics.world.update,physics.world);
 events.on(Events.POST_UPDATE,physics.world.postUpdate,physics.world);
 const haltSignal=Object.freeze({});
 let tick=0,closed=false,stepping=false,failed=false,halted=false,mode=null,lastFrameTime=-1;
 scene.sys.isActive=()=>!closed&&!failed&&!halted;
 function advance(frame,input,requestedMode){
  if(closed||failed||halted)throw Error('Simulation scene closed, failed or halted');
  if(stepping)throw Error('Reentrant scene step');
  if(mode&&mode!==requestedMode)throw Error('Cannot mix fixed and recorded frame timing');
  const {now,delta,wallTime}=frame||{};
  if(!Number.isFinite(now)||now<0||now<=lastFrameTime||!Number.isFinite(delta)||delta<0||delta>1000||!Number.isSafeInteger(wallTime)||wallTime<motion.now)throw Error('Invalid recorded frame clocks');
  mode=requestedMode;frameWallTime=wallTime;lastFrameTime=now;stepping=true;
  try{applyInput.call(scene,input,tick+1);tick++;sceneStep.call(scene.sys,now,delta);return tick;}
  catch(error){if(error===haltSignal)return tick;failed=true;throw error;}finally{stepping=false;}
 }
 return {scene,objects,Vector2:motion.Vector2,CubicBezier:motion.CubicBezier,clock:time.clock,motion:motion.manager,world:physics.world,
  get tick(){return tick;},
  get halted(){return halted;},
  halt(){
   if(closed||failed)throw Error("Cannot halt closed or failed scene");
   halted=true;
   if(stepping)throw haltSignal;
  },
  step(input){return advance({now:(tick+1)*1000/60,delta:1000/60,wallTime:Math.floor((tick+1)*1000/60)},input,'fixed');},
  // For diagnostics only: recorded client clocks are not trusted tournament input.
  stepRecordedFrame(frame,input){return advance(frame,input,'recorded');},
  close(){
   if(stepping)throw Error('Cannot close during scene step');
   if(closed)return;closed=true;
   objects.close();time.close();motion.close();physics.close();
   releases.forEach(release=>release());
  },
 };
}
