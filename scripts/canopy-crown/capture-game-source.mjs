import {execFileSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
// Read-only capture of the pinned engine and its public static dependencies.
const out='production/canopy-crown-game-source';fs.mkdirSync(out,{recursive:true});
const records={},seen=new Set();
async function grab(urlPath){
 if(seen.has(urlPath))return;seen.add(urlPath);
 if(!urlPath.startsWith('/play/treeforce89/assets/')&&!urlPath.startsWith('/assets/')&&!urlPath.startsWith('/scripts/treeforce-season-'))throw Error('Unexpected dependency '+urlPath);
 let data;
 const local=urlPath.endsWith('/arcade-review-r25.js')?'release/treeforce-title-r25'+urlPath:null;
 if(local)data=fs.readFileSync(local);else{data=execFileSync('curl',['-fsSL','https://tree-token.xyz'+urlPath],{maxBuffer:30*1024*1024});}
 const file=out+urlPath;fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);
 records[urlPath]={sha256:crypto.createHash('sha256').update(data).digest('hex'),bytes:data.length};
 if(/\.(?:mjs|js)$/.test(urlPath)){
  const text=data.toString();const imports=[...text.matchAll(/(?:from\s*|import\s*)["']([^"']+\.(?:mjs|js))["']/g)].map(m=>m[1]);
  for(const imp of imports){if(imp.includes('index-review-r25.js'))continue;await grab(new URL(imp,'https://tree-token.xyz'+urlPath).pathname);}
  for(const asset of new Set([...text.matchAll(/["'`]((?:\/assets\/|\/play\/treeforce89\/assets\/)[^"'`\s]+\.(?:png|jpe?g|webp|mp3|ogg))["'`]/g)].map(m=>m[1]))) await grab(asset);
 }
}
await grab('/play/treeforce89/assets/arcade-review-r25.js');
const entry=fs.readFileSync('release/treeforce-title-r25/play/treeforce89/assets/index-review-r25.js','utf8');
if(crypto.createHash('sha256').update(entry).digest('hex')!=='46906d897fc2c1260bedcfc72a6d4e8a2ff82156f5dc49af46c762f06569a1fc')throw Error('r25 entry hash mismatch');
const helpers=entry.slice(entry.indexOf('var e=Object.create'),entry.indexOf(';(function(){'))+';export{l as N,o as j};\n';fs.writeFileSync(out+'/bundle-interop.mjs',helpers);records['/bundle-interop.mjs']={sha256:crypto.createHash('sha256').update(helpers).digest('hex'),bytes:Buffer.byteLength(helpers)};
fs.writeFileSync(out+'/manifest.json',JSON.stringify({source:'r25 engine; public helper dependencies captured 2026-11-28',records},null,2)+'\n');console.log({files:Object.keys(records).length,bytes:Object.values(records).reduce((n,r)=>n+r.bytes,0)});
