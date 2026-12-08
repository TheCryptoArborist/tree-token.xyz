import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {packageTrafficRules} from './release-arcade-cutoff.mjs';

const lastRelease=JSON.parse(readFileSync('docs/win-crypto-round-countdown-release-20261208.json'));
export const baseline=lastRelease.published;
export const previousPackage='ff0b69c7278b8a44f57e237cd7fd1960999dbe9253cc15889ecc9502f1b8fba7';
export const source=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
export function delivery(){
  const previous = {
    '/dapp/canopy-dash/index.html':lastRelease.changedFiles['/dapp/canopy-dash/index.html'].published,
    '/dapp/canopy-dash/game.mjs':lastRelease.changedFiles['/dapp/canopy-dash/game.mjs'].published,
    '/dapp/canopy-dash/ranked-wallet.mjs':'b3fc79a389b345355d669d0434d5f7e664bdaa17',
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
