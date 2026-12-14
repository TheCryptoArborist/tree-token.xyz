// Diagnostic journal application. Preserve recorded order; never group by device.
import {applyTouchbarAction} from './touchbar-action-probe.mjs';
export function applyOrderedInputProbe(scene,dispatch,events){
 if(!Array.isArray(events)||events.length>256)throw Error('Invalid ordered input batch');
 for(const e of events){
  if(!e||!['key','pointer','pad','pause','touchbar'].includes(e.type))throw Error('Unknown ordered input event');
  if(e.type==='pause'&&typeof e.paused!=='boolean')throw Error('Invalid pause transition');
  if(e.type==='touchbar'&&!['down','up','auto','shield'].includes(e.action))throw Error('Invalid touchbar action');
 }
 for(const e of events){
  if(e.type==='pause'){if(!!scene.paused===e.paused)throw Error('Redundant pause transition');scene.togglePause();}
  else if(e.type==='touchbar')applyTouchbarAction(scene,e.action);
  else dispatch([e]);
 }
}
