// Diagnostic only. Never runs replay or enables scoring, including on success.
import {execFileSync} from 'node:child_process';
import {WORKER_BASE_IMAGE,WORKER_CONTAINER_FLAGS,qualifyWorkerHost} from './worker-staging-config.mjs';
import {randomUUID} from 'node:crypto';
const name='canopy-host-probe-'+randomUUID();
const info=JSON.parse(execFileSync('docker',['info','--format','{{json .}}'],{encoding:'utf8',timeout:10000}));
const code=`const fs=require('fs'),net=require('net');const read=p=>{try{return fs.readFileSync(p,'utf8').trim()}catch{return null}};
(async()=>{let writeError=null;try{fs.writeFileSync('/tmp/canopy-write-probe','x')}catch(e){writeError=e.code}
const networkError=await new Promise(resolve=>{const s=net.connect({host:'203.0.113.1',port:443});s.once('connect',()=>{s.destroy();resolve('CONNECTED')});s.once('error',e=>resolve(e.code));s.setTimeout(1500,()=>{s.destroy();resolve('TIMEOUT')})});
const status=read('/proc/self/status'),limits=read('/proc/self/limits');console.log(JSON.stringify({uid:process.getuid(),memoryMax:read('/sys/fs/cgroup/memory.max'),memorySwapMax:read('/sys/fs/cgroup/memory.swap.max'),cpuMax:read('/sys/fs/cgroup/cpu.max'),pidsMax:read('/sys/fs/cgroup/pids.max'),cpuSeconds:Number(limits?.match(/Max cpu time\\s+(\\d+)/)?.[1]),noNewPrivileges:status?.match(/NoNewPrivs:\\s+(\\d+)/)?.[1],capabilities:status?.match(/CapEff:\\s+(\\w+)/)?.[1],writeError,networkError}));})();`;
try{
 const probe=JSON.parse(execFileSync('docker',['run','--name',name,'--rm',...WORKER_CONTAINER_FLAGS,WORKER_BASE_IMAGE,'node','-e',code],{encoding:'utf8',timeout:10000,maxBuffer:65536}));
 const facts={driver:info.CgroupDriver,cgroupVersion:info.CgroupVersion,probe};
 console.log(JSON.stringify({date:'2026-12-07',baseImage:WORKER_BASE_IMAGE,dockerVersion:info.ServerVersion,warnings:info.Warnings,...facts,...qualifyWorkerHost(facts)},null,2));
}finally{try{execFileSync('docker',['rm','-f',name],{stdio:'ignore',timeout:5000});}catch{}}
