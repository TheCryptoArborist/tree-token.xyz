// Diagnostic controller sampling; physical hardware and official protocol pending.
export function createBrowserControllerProbe(scene,{readGamepads=()=>navigator.getGamepads?.()||[],onApplied=()=>{}}={}){
 let current=null,published=null,lastPause=false,inhibited=false,closed=false,previous='null';
 function cancel(){inhibited=true;current=null;}
 scene.sys.events.once('shutdown',()=>{closed=true;current=published=null;});
 return {cancel,poll(){
  if(closed)return;
  const pad=Array.from(readGamepads()).find(p=>p&&p.connected!==false);
  if(!pad){current=null;lastPause=false;inhibited=false;return;}
  const axes=Array.from(pad.axes||[]).slice(0,4),buttons=Array.from(pad.buttons||[]).slice(0,16).map(b=>!!b?.pressed);
  if(!axes.every(v=>Number.isFinite(v)&&v>=-1&&v<=1))throw Error('Invalid controller axis');
  const pause=!!buttons[9];buttons[9]=false;
  const neutral=axes.every(v=>Math.abs(v)<=.45)&&![0,1,14,15].some(i=>buttons[i]);
  if(scene.paused)inhibited=true;
  if(neutral&&!scene.paused)inhibited=false;
  if(pause&&!lastPause){scene.togglePause();if(scene.paused)inhibited=true;}
  lastPause=pause;
  current=scene.paused||inhibited?null:{axes,buttons};
 },flush(tick){
  if(closed)return;published=current?structuredClone(current):null;
  const encoded=JSON.stringify(published);
  if(encoded!==previous){previous=encoded;onApplied({tick,event:{type:'pad',axes:published?.axes??null,buttons:published?.buttons??null}});}
 },getGamepads(){return published?[{axes:published.axes,buttons:published.buttons.map(pressed=>({pressed,value:pressed?1:0}))}]:[];}};
}
