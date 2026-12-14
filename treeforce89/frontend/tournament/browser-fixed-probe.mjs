// Isolated experiment only: not imported by the approved review payload.
import {createFixedScheduler} from './fixed-scheduler.mjs';
import {createMotionRuntime} from './phaser-motion.mjs';
export function installBrowserFixedProbe(scene,{beforeRender=()=>{},beforeTick=()=>{},afterTick=()=>{},isTerminal=()=>false}={}){
 const original=scene.sys.step;
 let wallTime=0,warmupFrames=0;
 const runtime=createMotionRuntime(()=>wallTime);
 // Use the exact recovered getDelta closure with a private clock. Keep the
 // browser's original manager, tween objects, callbacks and UPDATE subscription.
 const manager=scene.tweens,priorDelta=manager.getDelta;
 manager.getDelta=runtime.TweenManager.prototype.getDelta;
 manager.startTime=0;manager.prevTime=0;manager.time=0;manager.nextTime=manager.gap;
 const scheduler=createFixedScheduler({step(frame){
  wallTime=frame.wallTime;beforeTick(frame);
  original.call(scene.sys,frame.now,frame.delta);
  afterTick(frame);return !isTerminal();
 }});
 // A first-time mobile guide may already have paused the scene in create().
 if(scene.paused){scheduler.setPaused(true);scene.input.preUpdate();}
 // Freeze gameplay during 30 startup rendering frames; active backlog limits remain.
 scene.sys.step=function(time){if(++warmupFrames<=30)return;beforeRender();if(!scheduler.stopped)scheduler.render(Math.round(time*1000));};
 scene.sys.events.once('shutdown',()=>{scene.sys.step=original;manager.getDelta=priorDelta;});
 return scheduler;
}
