import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const base='play/treeforce89/',root='release/treeforce-title-r25/';
const read=(dir,name)=>fs.readFileSync(dir+base+name,'utf8');
const old=name=>read('production/treeforce-main-r24/',name);
const normalize=s=>s.replaceAll('-r25.js','-r24.js');
test('wallet and GraphQL modules retain exact application logic',()=>{for(const name of ['index-review','graphql-review'])assert.equal(normalize(read(root,'assets/'+name+'-r25.js')),old('assets/'+name+'-r24.js'))});
test('only homeOnly branch is replaced; authenticated title and gameplay are byte-exact',()=>{
 const before=old('assets/arcade-review-r24.js');const start=before.indexOf('if(this.game.registry.get(`homeOnly`)){');const end=before.indexOf(';return}',start)+8;
 const after=normalize(read(root,'assets/arcade-review-r25.js')).replace('import {createTitlePolish} from "./title-polish-r25.mjs";\n','');
 assert.equal(after,before.slice(0,start)+'if(this.game.registry.get(`homeOnly`)){createTitlePolish(this,Z,R,L,I);return}'+before.slice(end));
});
test('entry changes only module reference and scoped stylesheet',()=>assert.equal(read(root,'index.html').replace('index-review-r25.js','index-review-r24.js').replace('<link rel="stylesheet" href="/play/treeforce89/title-polish-r25.css">',''),old('index.html')));
test('six-file partial payload cannot masquerade as complete site release',()=>{const p=JSON.parse(fs.readFileSync(root+'payload.json'));assert.equal(p.publishable,false);assert.equal(p.partial,true);assert.equal(Object.keys(p.payload).length,6);assert(Object.keys(p.payload).every(x=>x.startsWith('/play/treeforce89/')))});
