// Prepare immutable, partial static payload only. Never deploys or rebuilds the site.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const root=process.argv[2]||'release/treeforce-title-r25';
const base='play/treeforce89/',source='production/treeforce-main-r24/';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const payload={};
function put(p,b){fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),b);payload['/'+p]={sha256:hash(b),bytes:Buffer.byteLength(b)}}
for(const name of ['index-review','arcade-review','graphql-review']){
 let s=fs.readFileSync(source+base+'assets/'+name+'-r24.js','utf8');
 if(name==='arcade-review'){
  const start=s.indexOf('if(this.game.registry.get(`homeOnly`)){');
  const end=s.indexOf(';return}',start)+8;
  assert(start>0 && end>start && s.slice(start,end).includes('TREE ARCADE PRESENTS'));
  s='import {createTitlePolish} from "./title-polish-r25.mjs";\n'+s.slice(0,start)+'if(this.game.registry.get(`homeOnly`)){createTitlePolish(this,Z,R,L,I);return}'+s.slice(end);
 }
 for(const n of ['index-review','arcade-review','graphql-review'])s=s.replaceAll(n+'-r24.js',n+'-r25.js');
 put(base+'assets/'+name+'-r25.js',s);
}
put(base+'assets/title-polish-r25.mjs',fs.readFileSync('treeforce89/frontend/game/title-polish.mjs'));
put(base+'title-polish-r25.css',fs.readFileSync('treeforce89/frontend/title-polish.css'));
const html=fs.readFileSync(source+base+'index.html','utf8');
put(base+'index.html',html.replace('index-review-r24.js','index-review-r25.js').replace('</head>','<link rel="stylesheet" href="/play/treeforce89/title-polish-r25.css"></head>'));
fs.writeFileSync(root+'/payload.json',JSON.stringify({partial:true,publishable:false,reason:'Requires fresh complete live inventory and preservation plan before publication',sourceCommit:'a5c2ccb',previousEntrySha256:hash(html),payload},null,2)+'\n');
console.log({root,files:Object.keys(payload).length,bytes:Object.values(payload).reduce((n,p)=>n+p.bytes,0),published:false});
