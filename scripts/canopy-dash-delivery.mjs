import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {packageTrafficRules} from './release-arcade-cutoff.mjs';

const lastRelease=JSON.parse(readFileSync('docs/win-crypto-x-score-release-20261209.json'));
export const baseline=lastRelease.published;
const walletRelease=JSON.parse(readFileSync('docs/canopy-dash-auto-purchase-release-20261209.json'));
export const previousPackage=walletRelease.functionPackage;
export const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
export function delivery(){
  const previous = {
    '/dapp/canopy-dash/index.html':lastRelease.changedFiles['/dapp/canopy-dash/index.html'].published,
    '/dapp/canopy-dash/game.mjs':lastRelease.changedFiles['/dapp/canopy-dash/game.mjs'].published,
    '/dapp/canopy-dash/ranked-wallet.mjs':walletRelease.changedFiles['/dapp/canopy-dash/ranked-wallet.mjs'].published,
  };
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
