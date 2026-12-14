// Node-only candidate transport boundary. NOT wired to production score acceptance.
import {gunzipSync} from 'node:zlib';
export const ENVELOPE_PROTOCOL='canopy-ordered-input-candidate-1';
export const ENVELOPE_LIMITS=Object.freeze({compressedBytes:1048576,decodedBytes:16777216,events:100000,eventsPerTick:16,ticks:216000,depth:16});
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const fail=reason=>{throw Error(reason);};
const hex=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
// Reject deep nesting and duplicate (including escaped) JSON keys before parsing.
function preflight(text){
 const stack=[];
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='{'||c==='['){stack.push(c==='{'?new Set():null);if(stack.length>ENVELOPE_LIMITS.depth)fail('json-depth');}
  else if(c==='}'||c===']')stack.pop();
  else if(c==='"'){
   const start=i;let closed=false;
   while(++i<text.length){if(text[i]==='\\')i++;else if(text[i]==='"'){closed=true;break;}}
   if(!closed)fail('invalid-json');
   let next=i+1;while(/\s/.test(text[next]||'')&&next<text.length)next++;
   if(text[next]===':'&&stack.at(-1) instanceof Set){const key=JSON.parse(text.slice(start,i+1)),keys=stack.at(-1);if(keys.has(key))fail('duplicate-key');keys.add(key);}
  }
 }
}
function eventShape(e){
 if(!e||typeof e!=='object')return false;
 switch(e.type){
  case 'key':return exact(e,['type','key','down'])&&['LEFT','RIGHT','A','D','Z','X','SPACE','ESC'].includes(e.key)&&typeof e.down==='boolean';
  case 'pointer':return exact(e,['type','action','id','device','x','y','button'])&&['down','move','up','out'].includes(e.action)&&['mouse','touch'].includes(e.device)&&integer(e.id,0,2)&&(e.device==='mouse')===(e.id===0)&&[e.x,e.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=4096)&&integer(e.button,0,2);
  case 'pad':return exact(e,['type','axes','buttons'])&&(e.axes===null?e.buttons===null:Array.isArray(e.axes)&&e.axes.length<=4&&e.axes.every(v=>Number.isFinite(v)&&v>=-1&&v<=1)&&Array.isArray(e.buttons)&&e.buttons.length<=16&&e.buttons.every(v=>typeof v==='boolean'));
  case 'pause':return exact(e,['type','paused'])&&typeof e.paused==='boolean';
  case 'touchbar':return exact(e,['type','action'])&&['down','up','auto','shield'].includes(e.action);
  default:return false;
 }
}
function freeze(value){if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
export function inspectInputEnvelope(body,{encoding='identity',ticket}={}){
 try{
  if(!exact(ticket,['runId','eventId','packageSha256','seed'])||!id(ticket.runId)||!id(ticket.eventId)||!hex(ticket.packageSha256)||!integer(ticket.seed,0,0xffffffff))fail('ticket-unavailable');
  if(!Buffer.isBuffer(body))fail('byte-body-required');
  if(!['identity','gzip'].includes(encoding))fail('unsupported-encoding');
  if(body.length>(encoding==='gzip'?ENVELOPE_LIMITS.compressedBytes:ENVELOPE_LIMITS.decodedBytes))fail('body-too-large');
  let decoded;
  try{decoded=encoding==='gzip'?gunzipSync(body,{maxOutputLength:ENVELOPE_LIMITS.decodedBytes}):body;}catch{fail('gzip-invalid-or-too-large');}
  let text;try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(decoded);}catch{fail('invalid-utf8');}
  try{preflight(text);}catch(error){if(['json-depth','duplicate-key'].includes(error.message))throw error;fail('invalid-json');}
  let e;try{e=JSON.parse(text);}catch{fail('invalid-json');}
  if(!exact(e,['protocol','runId','eventId','packageSha256','seed','ticks','inputs'])||e.protocol!==ENVELOPE_PROTOCOL)fail('envelope-schema');
  for(const key of ['runId','eventId','packageSha256','seed'])if(e[key]!==ticket[key])fail('ticket-mismatch');
  if(!integer(e.ticks,1,ENVELOPE_LIMITS.ticks))fail('tick-budget');
  if(!Array.isArray(e.inputs)||e.inputs.length>ENVELOPE_LIMITS.events)fail('event-budget');
  let last=0,count=0;
  for(const row of e.inputs){
   if(!exact(row,['tick','event'])||!integer(row.tick,1,e.ticks)||row.tick<last)fail('input-order');
   count=row.tick===last?count+1:1;last=row.tick;
   if(count>ENVELOPE_LIMITS.eventsPerTick)fail('tick-event-budget');
   if(!eventShape(row.event))fail('event-schema');
  }
  return {valid:true,trusted:false,reviewOnly:true,envelope:freeze(e)};
 }catch(error){return {valid:false,reason:error.message};}
}
