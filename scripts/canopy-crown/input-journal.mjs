// Diagnostic observation only. This transcript is NOT authoritative replay proof.
// Keep gameplay functions, return values, clocks and input handling unchanged.
export const JOURNAL_PROTOCOL = 'canopy-r25-input-journal-v1';
const MAX_BYTES = 2_000_000;
const MAX_EVENTS = 25000;
const journals = new WeakMap();
const scalar = n => Number.isFinite(n) ? n : null;
export function createInputJournal(ticket, {maxBytes=MAX_BYTES,maxEvents=MAX_EVENTS}={}) {
  const rows=[];let bytes=0,dropped=0,closed=false,sequence=0;
  const identity={runId:ticket.runId,eventId:ticket.eventId,build:ticket.build,seed:ticket.seed};
  return {
    append(kind, time, data){
      if(closed)return;
      const row=[sequence++,kind,scalar(time),data];
      const length=JSON.stringify(row).length; // Recorded values are ASCII scalars/keys only.
      if(rows.length>=maxEvents||bytes+length>maxBytes){dropped++;return;}
      rows.push(row);bytes+=length;
    },
    finish(){closed=true;return {protocol:JOURNAL_PROTOCOL,reviewOnly:true,trusted:false,
      ...identity,complete:dropped===0,dropped,bytes,events:structuredClone(rows)};},
  };
}
export function observeInput(scene, kind, values) {
  journals.get(scene)?.append(kind,scene.time?.now,values);
}
export function observeFrame(scene, time, delta, pad) {
  const keys=scene.input?.keyboard?.keys||[];
  // Only gameplay keys, never arbitrary text or device identifiers.
  const keyboard=[37,39,65,68,90,88,32,27].map(code=>keys[code]?.isDown?1:0);
  const controls=[!!scene.fireHeld,!!scene.autoFire,!!scene.dragging,!!scene.paused];
  observeInput(scene,'frame',[scalar(time),scalar(delta),keyboard,controls,
    pad ? [Array.from(pad.axes||[],scalar),Array.from(pad.buttons||[],b=>[!!b.pressed,scalar(b.value)])] : null]);
}
export function beginInputJournal(scene,ticket) {
  const journal=createInputJournal(ticket);journals.set(scene,journal);
  // Wrappers observe calls but never replace input semantics or consume RNG.
  for(const method of ['fire','prune','toggleAutoFire','togglePause','clearTouchState']){
    const original=scene[method];if(typeof original!=='function')continue;
    scene[method]=function(...args){
      observeInput(this,method,args.length?[!!args[0]]:[]);
      return original.apply(this,args);
    };
  }
  // These mark the existing Phaser lifecycle, without taking control of it.
  const pre=(time,delta)=>observeInput(scene,'preupdate',[scalar(time),scalar(delta)]);
  const post=(time,delta)=>observeInput(scene,'postupdate',[scalar(time),scalar(delta)]);
  scene.events?.on('preupdate',pre);scene.events?.on('postupdate',post);
  scene.events?.once('shutdown',()=>{
    scene.events.off('preupdate',pre);scene.events.off('postupdate',post);
    journals.delete(scene);
  });
}
export function finishInputJournal(scene){return journals.get(scene)?.finish()||null;}
