// Candidate gameplay wiring; official scoring remains disabled.
import {installRecordedHudControls} from './recorded-hud-controls.mjs';
import {createAttemptRecorder} from './attempt-recorder.mjs';
import {installBrowserFixedProbe} from './browser-fixed-probe.mjs';
import {installBrowserKeyboardProbe} from './browser-keyboard-probe.mjs';
import {installBrowserPointerProbe} from './browser-pointer-probe.mjs';
import {createTouchbarActionProbe} from './touchbar-action-probe.mjs';
import {createBrowserControllerProbe} from './browser-controller-probe.mjs';
export function installRecordedGameplay(scene){
 // Phaser emits shutdown; it does not invoke a scene's named shutdown method.
 scene.sys.events.once('shutdown',()=>scene.shutdown());
 const ticket=scene.game.registry.get('tournamentTicket'),recorder=createAttemptRecorder(ticket);
 let keyboard,pointer,scheduler;
 const onApplied=row=>recorder.record(row);
 scheduler=installBrowserFixedProbe(scene,{beforeRender:()=>scene.controllerProbe?.poll(),beforeTick:frame=>{if(frame.tick===1&&scene.autoFire)onApplied({tick:1,event:{type:'touchbar',action:'auto'}});keyboard?.flush(frame.tick);pointer?.flush(frame.tick);scene.mobileActionProbe?.flush(frame.tick);scene.controllerProbe?.flush(frame.tick);},isTerminal:()=>!!scene.game.registry.get('tournamentEnded')});
 keyboard=installBrowserKeyboardProbe(scene,scheduler,{onApplied,onPause:()=>{pointer?.cancel();scene.mobileActionProbe?.cancel();scene.controllerProbe?.cancel();}});
 pointer=installBrowserPointerProbe(scene,scheduler,{onApplied});
 scene.mobileActionProbe=createTouchbarActionProbe(scene,{onApplied});
 installRecordedHudControls(scene);
 scene.controllerProbe=createBrowserControllerProbe(scene,{onApplied});
 scene.game.registry.set('finishRecording',score=>recorder.finish({ticks:scheduler.tick,score}));
}
