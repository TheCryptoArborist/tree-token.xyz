import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const prefix='/canopy-wallet-review/',out='release/canopy-wallet-hosted';fs.mkdirSync(out,{recursive:true});
const source='production/canopy-crown-preview/';
let html=fs.readFileSync(source+'index.html','utf8')
 .replace('<head>','<head><meta name="robots" content="noindex,nofollow"><meta name="crown-auth" content="arcade"><meta name="crown-api" content="/.netlify/functions/canopy-wallet-review">')
 .replace(/<div class="review-bar">[\s\S]*?<\/div>/,'<div class="review-bar">READ-ONLY REVIEW · Tournament not open · Dates and funding pending</div>')
 .replace('Target competition: December 7–13 · Central Time','Competition dates to be confirmed · Central Time')
 .replace('Dec 6 · noon CST','To be confirmed').replace('Dec 7 · midnight CST','To be confirmed')
 .replace('Dec 12 · midnight CST','To be confirmed').replace('Dec 14 · midnight CST','To be confirmed')
 .replace('id="phase">Dates pending','id="phase">Read-only review · tournament not open')
 .replace('id="register"','id="register" hidden')
 .replace('for="identity"','for="identity" hidden').replace('id="identity"','id="identity" hidden')
 .replaceAll('/crown/',prefix).replace('src="'+prefix+'game.html"','src="about:blank"');
fs.writeFileSync(out+'/index.html',html);
fs.writeFileSync(out+'/style.css',fs.readFileSync(source+'style.css','utf8').replaceAll('/crown/',prefix));
for(const name of ['branding','contender-badge.svg','champion-badge.svg'])fs.cpSync(source+name,out+'/'+name,{recursive:true});
fs.writeFileSync(out+'/game.html','<!doctype html><title>Gameplay closed during wallet review</title>');
const {build}=await import(pathToFileURL(path.resolve('vendor/arcade-monthly/node_modules/esbuild/lib/main.js')));
await build({entryPoints:[source+'app.mjs'],outfile:out+'/app.mjs',bundle:true,format:'esm',platform:'browser',plugins:[{name:'review-paths',setup(b){
 b.onResolve({filter:/^\/(crown|scripts)\//},a=>({path:path.resolve(a.path.startsWith('/crown/')?source+a.path.slice(7):a.path.slice(1))}));
 b.onResolve({filter:/^\/assets\/arcade\//},a=>({path:a.path,external:true}));
 b.onLoad({filter:/game-bridge\.mjs$/},a=>({contents:fs.readFileSync(a.path,'utf8').replaceAll('/crown/',prefix),loader:'js'}));
}}]});
console.log('Built isolated /canopy-wallet-review/ static files. Existing wallet module is reused unchanged.');
