import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const out='release/canopy-score-test',prefix='/canopy-score-test';fs.mkdirSync(out,{recursive:true});
fs.copyFileSync('production/canopy-score-test/index.html',out+'/index.html');fs.cpSync('production/canopy-crown-preview/branding',out+'/branding',{recursive:true});
fs.writeFileSync(out+'/style.css',fs.readFileSync('production/canopy-crown-preview/style.css','utf8').replaceAll('/crown/',prefix+'/')+'\nbody{padding:20px}main,.site-header{max-width:1100px;margin:auto}.site-header{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:16px 0}.panel{margin:20px 0;padding:24px}iframe{width:100%;height:850px;border:0;background:#06110d}article{padding:16px 0;border-top:1px solid #63865a}button{min-height:44px}button:disabled{opacity:.5}[hidden]{display:none!important}@media(max-width:600px){body{padding:12px}.panel{padding:16px}iframe{height:740px}h1{font-size:30px}}');
let game=fs.readFileSync('production/canopy-crown-preview/game.html','utf8').replaceAll('/crown/',prefix+'/');fs.writeFileSync(out+'/game.html',game);
const rewrite=s=>s.replaceAll('/scripts/treeforce-season-r18.mjs',prefix+'/scripts/treeforce-season-r18.mjs').replaceAll('/play/treeforce89/',prefix+'/play/treeforce89/').replaceAll('/assets/arborwing-r23/',prefix+'/assets/arborwing-r23/').replaceAll('/crown/',prefix+'/');
fs.writeFileSync(out+'/game-page.mjs',rewrite(fs.readFileSync('production/canopy-crown-preview/game-page.mjs','utf8')));
const manifest=JSON.parse(fs.readFileSync('release/canopy-crown-recorded/manifest.json'));
fs.writeFileSync(out+'/game-package.json',JSON.stringify(manifest));
for(const folder of ['play','assets','scripts'])fs.cpSync('release/canopy-crown-recorded/'+folder,out+'/'+folder,{recursive:true});
function rewriteModules(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())rewriteModules(p);else if(/\.(mjs|js)$/.test(p))fs.writeFileSync(p,rewrite(fs.readFileSync(p,'utf8')));}}
rewriteModules(out+'/play');
const {build}=await import(pathToFileURL(path.resolve('vendor/arcade-monthly/node_modules/esbuild/lib/main.js')));
await build({entryPoints:['production/canopy-score-test/app.mjs'],outfile:out+'/app.mjs',bundle:true,format:'esm',platform:'browser',external:['/assets/arcade/arcade-growth-wallet.js'],plugins:[{name:'test-game-path',setup(b){b.onLoad({filter:/game-bridge\.mjs$/},a=>({contents:rewrite(fs.readFileSync(a.path,'utf8')).replace('Checking demo entry and NFTree eligibility…','Checking organizer test access…'),loader:'js'}));}}]});
console.log('Built isolated /canopy-score-test/');
