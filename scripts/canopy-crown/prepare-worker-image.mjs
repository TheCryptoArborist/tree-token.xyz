// Creates a local Docker build context only; does not build, publish or deploy.
import fs from 'node:fs';import path from 'node:path';
import {createReplayWorkerPackage,replayWorkerProfile} from './replay-worker-package.mjs';
import {WORKER_BASE_IMAGE} from './worker-staging-config.mjs';
const profile=replayWorkerProfile(),bundle=createReplayWorkerPackage(profile.packageSha256);
fs.mkdirSync(path.resolve('release'),{recursive:true});
const root=fs.mkdtempSync(path.resolve('release/canopy-worker-image-'+profile.packageSha256+'-'));
try{
 fs.mkdirSync(root,{recursive:true});
 const app=path.join(root,'app');fs.mkdirSync(app,{recursive:true});
 // Fresh normal-mode context, with exact verified snapshot file bytes.
 for(const file of [...bundle.files,'replay-package-manifest.json']){const target=path.join(app,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,fs.readFileSync(path.join(bundle.root,file)));}
 fs.writeFileSync(path.join(root,'Dockerfile'),`FROM ${WORKER_BASE_IMAGE}\nWORKDIR /app\nCOPY --chown=10001:10001 app/ /app/\nUSER 10001:10001\nLABEL canopy.package.sha256="${profile.packageSha256}"\nENTRYPOINT ["node","--permission","--allow-fs-read=/app","--max-old-space-size=256","scripts/canopy-crown/replay-worker-main.mjs"]\n`);
 const record={context:root,baseImage:WORKER_BASE_IMAGE,packageSha256:profile.packageSha256,files:bundle.files.length,scope:'Local build context only; host qualification and container image digest still required'};
 fs.writeFileSync(path.join(root,'build-context.json'),JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify(record));
}finally{bundle.dispose();}
