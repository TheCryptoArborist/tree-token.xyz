import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
const root=path.resolve('.netlify/canopy-crown-rewards');fs.mkdirSync(root,{recursive:true});
const entry=path.join(root,'canopy-crown-rewards.mjs');
fs.writeFileSync(entry,`import {createProfileRewardReader} from ${JSON.stringify(path.resolve('scripts/canopy-crown/profile-reward-reader.mjs'))};
const env=k=>globalThis.Netlify?.env?.get(k)??process.env[k];
export default createProfileRewardReader({rpc:async(name,args)=>{
 if(!['arcade_growth_read_session_v1','canopy_crown_read_v1'].includes(name))throw Error('Read-only rewards');
 const url=env('ARCADE_GROWTH_SUPABASE_URL')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_URL');
 const key=env('ARCADE_GROWTH_SUPABASE_SECRET_KEY')||env('TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY');
 if(url!=='https://lehswszuekjqottolmsf.supabase.co'||!key)throw Error('Unavailable');
 const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
 const data=await r.json();if(!r.ok){const e=Error('Unavailable');if(/invalid-session|expired-session/.test(data.message||''))e.status=401;throw e;}return data;
}});
export const config={path:'/api/canopy-crown-rewards',method:['GET'],rateLimit:{action:'rate_limit',aggregateBy:['domain','ip'],windowSize:60,windowLimit:60}};
`);
const {zipFunction}=await import(pathToFileURL(path.resolve('vendor/arcade-monthly/node_modules/@netlify/zip-it-and-ship-it/dist/main.js')));
const built=await zipFunction(entry,root,{basePath:path.resolve('.'),repositoryRoot:path.resolve('.'),config:{'*':{nodeBundler:'esbuild',nodeVersion:'22.x'}}});
const bytes=fs.readFileSync(built.path);const manifest={name:built.name,path:built.path,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,runtimeVersion:built.runtimeVersion,invocationMode:built.invocationMode,buildData:built.buildData??{bootstrapVersion:built.bootstrapVersion,runtimeAPIVersion:built.runtimeAPIVersion}};
fs.writeFileSync(root+'/package.json',JSON.stringify(manifest,null,2));console.log(manifest);
