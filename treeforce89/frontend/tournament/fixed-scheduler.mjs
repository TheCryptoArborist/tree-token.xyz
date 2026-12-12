// Experimental shared schedule. Not wired to the hosted game or score acceptance.
export const SCHEDULER_VERSION='canopy-fixed60-prototype-1';
const RATE=60,SECOND=1_000_000,MAX_GAP=250_000,MAX_TICKS=216_000;
export function createFixedScheduler({step}={}){
 if(typeof step!=='function')throw Error('Scheduler step callback required');
 let tick=0,last=null,credit=0,paused=false,stopped=false,failed=false,busy=false,mode=null;
 function guard(nextMode){
  if(busy||failed||stopped)throw Error('Scheduler unavailable');
  if(mode&&mode!==nextMode)throw Error('Cannot mix render and replay scheduling');
 }
 function advance(count){
  if(tick+count>MAX_TICKS){failed=true;throw Error('Scheduler tick budget exceeded');}
  busy=true;
  try{for(let i=0;i<count&&!stopped;i++){
   tick++;
   // All gameplay clocks share an epoch; integer tween milliseconds are derived.
   if(step(Object.freeze({tick,now:tick*1000/RATE,delta:1000/RATE,wallTime:Math.floor(tick*1000/RATE)}))===false)stopped=true;
  }}catch(error){failed=true;throw error;}finally{busy=false;}
  return tick;
 }
 return Object.freeze({
  version:SCHEDULER_VERSION,
  get tick(){return tick;},get paused(){return paused;},get stopped(){return stopped;},
  // Absolute monotonic microseconds supplied by the rendering host, never replay.
  render(timestamp){
   guard('render');
   if(!Number.isSafeInteger(timestamp)||timestamp<0||(last!==null&&timestamp<last))throw Error('Invalid render timestamp');
   mode='render';
   if(last===null){last=timestamp;return tick;}
   const gap=timestamp-last;last=timestamp;
   if(paused)return tick;
   if(gap>MAX_GAP){failed=true;throw Error('Render backlog exceeds prototype limit');}
   credit+=gap*RATE;
   const count=Math.floor(credit/SECOND);credit-=count*SECOND;
   return advance(count);
  },
  // Replay supplies a bounded tick count, never client scene/delta/tween clocks.
  replay(count=1){
   guard('replay');
   if(!Number.isSafeInteger(count)||count<1||count>600)throw Error('Invalid replay batch');
   if(paused)throw Error('Cannot replay while paused');
   mode='replay';return advance(count);
  },
  // Host lifecycle boundary only: original game input/pause UI integration is pending.
  setPaused(value){
   if(busy||failed||stopped)throw Error('Scheduler unavailable');
   if(typeof value!=='boolean')throw Error('Invalid pause state');
   if(value!==paused){paused=value;last=null;}
  }
 });
}
