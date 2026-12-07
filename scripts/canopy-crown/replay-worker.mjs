// Local process-isolated prototype. Node permissions are not an OS security sandbox.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';import {spawn} from 'node:child_process';
import {inspectInputSequence} from './replay-input-sequence.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const directories=['scripts/canopy-crown','treeforce89/frontend/tournament','production/canopy-crown-game-source/play/treeforce89/assets'];
const extra=['tests/helpers/canopy-combat-fixture.mjs','package.json'];
export function replayWorkerProfile(){
 const files=[...extra];
 for(const dir of directories)for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true}))if(entry.isFile()&&/\.(mjs|js|json)$/.test(entry.name))files.push(dir+'/'+entry.name);
 files.sort();const manifest=files.map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]);
 return Object.freeze({packageSha256:createHash('sha256').update(JSON.stringify(manifest)).digest('hex'),files:Object.freeze(files)});
}
export function runReplayWorker(body,{encoding='identity',ticket,signal}={}){
 const checked=inspectInputSequence(body,{encoding,ticket});if(!checked.valid)return Promise.resolve(checked);
 const profile=replayWorkerProfile();if(ticket.packageSha256!==profile.packageSha256)return Promise.resolve({valid:false,reason:'worker-package-mismatch'});
 if(signal?.aborted)return Promise.resolve({valid:false,reason:'worker-aborted',infrastructure:true});
 return new Promise(resolve=>{
  let settled=false,output='',size=0;
  const args=['--permission','--max-old-space-size=256',...directories.map(dir=>'--allow-fs-read='+path.join(root,dir)),...extra.map(file=>'--allow-fs-read='+path.join(root,file)),path.join(root,'scripts/canopy-crown/replay-worker-main.mjs')];
  const child=spawn(process.execPath,args,{cwd:root,env:{NODE_ENV:'production'},stdio:['pipe','pipe','pipe']});
  function finish(result){if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);if(child.exitCode===null)child.kill('SIGKILL');resolve(result);}
  const abort=()=>finish({valid:false,reason:'worker-aborted',infrastructure:true});
  const timer=setTimeout(()=>finish({valid:false,reason:'worker-timeout',infrastructure:true}),15000);
  signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  child.on('error',()=>finish({valid:false,reason:'worker-unavailable',infrastructure:true}));
  child.stdin.on('error',()=>{});
  for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{size+=chunk.length;if(size>65536)return finish({valid:false,reason:'worker-output-limit',infrastructure:true});if(stream===child.stdout)output+=chunk;});
  child.on('close',code=>{if(code!==0)return finish({valid:false,reason:'worker-failed',infrastructure:true});try{const result=JSON.parse(output);if(typeof result.valid!=='boolean'||(result.valid&&(result.trusted!==false||result.reviewOnly!==true||result.terminalTick!==checked.envelope.ticks)))throw Error();finish(result);}catch{finish({valid:false,reason:'worker-response-invalid',infrastructure:true});}});
  child.stdin.end(JSON.stringify({ticket,envelope:checked.envelope}));
 });
}
