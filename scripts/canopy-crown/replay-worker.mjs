// Local process-isolated prototype. Node permissions are not an OS security sandbox.
import path from 'node:path';import {spawn} from 'node:child_process';
import {inspectInputSequence} from './replay-input-sequence.mjs';
import {createReplayWorkerPackage} from './replay-worker-package.mjs';
export {replayWorkerProfile} from './replay-worker-package.mjs';
export function runReplayWorker(body,{encoding='identity',ticket,signal}={}){
 const checked=inspectInputSequence(body,{encoding,ticket});if(!checked.valid)return Promise.resolve(checked);
 if(signal?.aborted)return Promise.resolve({valid:false,reason:'worker-aborted',infrastructure:true});
 let bundle;try{bundle=createReplayWorkerPackage(ticket.packageSha256);}catch(error){return Promise.resolve({valid:false,reason:error.message==='worker-package-mismatch'?error.message:'worker-package-unavailable',infrastructure:error.message!=='worker-package-mismatch'});}
 return new Promise(resolve=>{
  let settled=false,pending=null,output='',size=0;
  const args=['--permission','--max-old-space-size=256','--allow-fs-read='+bundle.root,path.join(bundle.root,'scripts/canopy-crown/replay-worker-main.mjs')];
  const child=spawn(process.execPath,args,{cwd:bundle.root,env:{NODE_ENV:'production'},stdio:['pipe','pipe','pipe']});
  function settle(result){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);try{bundle.dispose();}catch{result={valid:false,reason:'worker-cleanup-failed',infrastructure:true};}resolve(result);}
  function stop(result){if(settled||pending)return;pending=result;child.kill('SIGKILL');}
  const abort=()=>stop({valid:false,reason:'worker-aborted',infrastructure:true});
  const timer=setTimeout(()=>stop({valid:false,reason:'worker-timeout',infrastructure:true}),15000);
  signal?.addEventListener('abort',abort,{once:true});
  child.on('error',()=>{pending={valid:false,reason:'worker-unavailable',infrastructure:true};});
  child.stdin.on('error',()=>{});
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{size+=chunk.length;if(size>65536)return stop({valid:false,reason:'worker-output-limit',infrastructure:true});if(stream===child.stdout)output+=chunk;});
  child.on('close',code=>{
   if(pending)return settle(pending);
   if(code!==0)return settle({valid:false,reason:'worker-failed',infrastructure:true});
   try{const result=JSON.parse(output);if(typeof result.valid!=='boolean'||(result.valid&&(result.trusted!==false||result.reviewOnly!==true||result.terminalTick!==checked.envelope.ticks)))throw Error();settle(result);}catch{settle({valid:false,reason:'worker-response-invalid',infrastructure:true});}
  });
  if(signal?.aborted)abort();
  child.stdin.end(JSON.stringify({ticket,envelope:checked.envelope}));
 });
}
