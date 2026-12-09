import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const layout = JSON.parse(readFileSync('docs/win-crypto-ranked-layout-release-20261209.json'));
const lastRelease = JSON.parse(readFileSync('docs/win-crypto-buy-entry-release-20261209.json'));
const previousFiles = {...layout.changedFiles, ...lastRelease.changedFiles};
export const baseline = lastRelease.published;
export const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
export function delivery() {
  return ['index.html','game.css','game.mjs','canopy-dash-share.jpg'].map(name => {
    const path = '/dapp/canopy-dash/' + name;
    const bytes = readFileSync('.' + path);
    return {path, bytes, previous:previousFiles[path]?.published, next:createHash('sha1').update(bytes).digest('hex')};
  });
}
