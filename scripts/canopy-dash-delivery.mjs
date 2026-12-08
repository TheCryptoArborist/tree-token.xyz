import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {packageTrafficRules} from './release-arcade-cutoff.mjs';

const lastRelease=JSON.parse(readFileSync('docs/canopy-dash-release-20261208.json'));
export const baseline=lastRelease.published;
export const previousPackage=lastRelease.canopyDashFunctionSha256;
export const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
export function delivery(){
  const previous={
    '/scripts/arcade-organization.js':'6c29856b701fdeb56497202fafd90c0ab15b3355',
    '/scripts/tree-profile-studio-v20.js':'e23ede7aba03d91180db2bd031e8bdc90373ad6a',
    '/scripts/profile-studio-access-v4.js':'fa75189701a109557ab761bd5a3e2e542d4f3254',
  };
  for(const file of ['index.html','game.mjs','game.css','badges.mjs','badges.css']){
    const path='/dapp/canopy-dash/'+file;
    previous[path]=lastRelease.changedFiles[path];
  }
  return Object.entries(previous).map(([path,previous])=>{
    const bytes=readFileSync('.'+path);
    return {path,previous,bytes,next:createHash('sha1').update(bytes).digest('hex')};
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
