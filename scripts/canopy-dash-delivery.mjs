import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {packageTrafficRules} from './release-arcade-cutoff.mjs';

export const baseline='6b17fed82065b1f0d55c3050';
export const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
export function delivery(){
  const added=['index.html','game.css','game.mjs','rules.mjs','ranked-wallet.mjs','challenge-entry.mjs',
    'hero.webp','shield.webp','crest.webp','portrait.webp','wordmark.webp','forest.webp'];
  return ['scripts/tree-knowledge-trial.js',...added.map(file=>'dapp/canopy-dash/'+file)].map((file,i)=>{
    const bytes=readFileSync(file);
    return {path:'/'+file,bytes,previous:i===0?'d5aade2ae34b0ca7cae4118ed717b14ddf2dc51d':undefined,
      next:createHash('sha1').update(bytes).digest('hex')};
  });
}
export function functionPackage(){
  const directory='.netlify/canopy-dash-functions';
  const manifest=JSON.parse(readFileSync(directory+'/manifest.json'));
  const bytes=readFileSync(directory+'/canopy-dash.zip');
  const {name,invocationMode,runtimeVersion,routes,buildData,trafficRules}=manifest;
  assert.equal(name,'canopy-dash');assert.equal(invocationMode,'stream');assert.equal(runtimeVersion,'nodejs22.x');
  assert.deepEqual(routes,[{pattern:'/api/canopy-dash',literal:'/api/canopy-dash',methods:['GET','POST']}]);
  return {name,invocationMode,runtimeVersion,bytes,sha:createHash('sha256').update(bytes).digest('hex'),
    config:{build_data:buildData,routes,traffic_rules:packageTrafficRules(trafficRules)}};
}
