// Staging proposal only; callers must qualify the actual host before replay.
export const WORKER_BASE_IMAGE='node@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530';
export const WORKER_CONTAINER_FLAGS=Object.freeze(['--network','none','--read-only','--memory','512m','--memory-swap','512m','--cpus','1','--pids-limit','64','--cap-drop','ALL','--security-opt','no-new-privileges','--user','10001:10001','--ulimit','cpu=10:10']);
export function qualifyWorkerHost({driver,cgroupVersion,probe}={}){
 const failures=[];
 if(!['systemd','cgroupfs'].includes(driver)||String(cgroupVersion)!=='2')failures.push('cgroup-enforcement-unavailable');
 if(probe?.memoryMax!=='536870912')failures.push('memory-limit-not-enforced');
 if(probe?.memorySwapMax!=='0')failures.push('swap-limit-not-enforced');
 if(probe?.cpuMax!=='100000 100000')failures.push('cpu-quota-not-enforced');
 if(probe?.pidsMax!=='64')failures.push('process-limit-not-enforced');
 if(probe?.uid!==10001)failures.push('unprivileged-user-not-confirmed');
 if(probe?.writeError!=='EROFS')failures.push('read-only-root-not-confirmed');
 if(probe?.networkError!=='ENETUNREACH')failures.push('network-isolation-not-confirmed');
 if(probe?.noNewPrivileges!=='1'||probe?.capabilities!=='0000000000000000')failures.push('privilege-restrictions-not-confirmed');
 if(probe?.cpuSeconds!==10)failures.push('cpu-time-budget-not-confirmed');
 return {qualified:failures.length===0,failures,officialScoringEnabled:false};
}
