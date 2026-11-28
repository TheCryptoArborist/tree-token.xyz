import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
import {loadBaseline,fingerprint} from './capture-production-inventory.mjs';import {digest,storedEntry} from './prepare-preserved-candidate.mjs';
const baseline=loadBaseline('docs/treeforce89-title-polish/inventory/baseline.json');
const partial=JSON.parse(await fs.readFile('release/treeforce-title-r25/payload.json','utf8'));
const root='production/treeforce-title-r25',entry='/play/treeforce89/index.html',payload={},files={...baseline.files};
const html=await fs.readFile('production/treeforce-main-r24'+entry);
assert.equal(digest(html,'sha1'),baseline.files[entry],'Main game changed since approved source');
// Check the prior game modules and reused adapters/art still match the published r24 plan.
const previous=JSON.parse(await fs.readFile('docs/treeforce89-main-r24/publication/plan.json','utf8'));
for(const [p,h]of Object.entries(previous.files))if(p.startsWith('/play/treeforce89/')||p.startsWith('/assets/arborwing-r23/'))assert.equal(baseline.files[p],h,'Game dependency drift: '+p);
for(const p of Object.keys(partial.payload)){
 if(p!==entry)assert(!Object.hasOwn(files,p),'Existing immutable path');
 const b=await fs.readFile('release/treeforce-title-r25'+p);assert.equal(digest(b),partial.payload[p].sha256);
 payload[p]={sha1:digest(b,'sha1'),sha256:digest(b),bytes:b.length};files[p]=payload[p].sha1;
 await fs.mkdir(path.dirname(root+p),{recursive:true});await fs.writeFile(root+p,b);
}
const plan={baseline,files,payload,previousEntries:{[entry]:baseline.files[entry]},originals:{[entry]:html.toString()}};
await fs.writeFile(root+'/candidate.json',JSON.stringify(plan,null,2));await fs.writeFile(root+'/candidate.json.sha256',fingerprint(plan)+'\n');
console.log({total:Object.keys(files).length,backend:baseline.functions.length,schedules:baseline.schedules.length});
