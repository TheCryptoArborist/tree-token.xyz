import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const lastRelease = JSON.parse(readFileSync('docs/canopy-dash-auto-purchase-release-20261209.json'));
export const baseline = lastRelease.published;
export const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
export function delivery() {
  const previous = {
    'index.html':lastRelease.changedFiles['/dapp/canopy-dash/index.html'].published,
    'game.mjs':lastRelease.changedFiles['/dapp/canopy-dash/game.mjs'].published,
    'game.css':'f6fbe63f5a74750fe03bda91be6fe2ee4865ec16',
  };
  const logos = ['sui.svg','usdc.png','wbtc.png','victory.png','suitrump.png','xaum.png'];
  return [...Object.keys(previous), ...logos.map(name=>'tokens/'+name)].map(name => {
    const path = '/dapp/canopy-dash/' + name;
    const bytes = readFileSync('.' + path);
    return {path, bytes, previous:previous[name], next:createHash('sha1').update(bytes).digest('hex')};
  });
}
