import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const branding = JSON.parse(readFileSync('docs/win-crypto-release-20261208.json'));
const lastRelease = JSON.parse(readFileSync('docs/win-crypto-mobile-tabs-release-20261208.json'));
const previousFiles = {...branding.changedFiles, ...lastRelease.changedFiles};
export const baseline = lastRelease.published;
export const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();

export function delivery() {
  return ['index.html', 'game.mjs', 'game.css'].map(name => {
    const path = '/dapp/canopy-dash/' + name;
    const bytes = readFileSync('.' + path);
    return {path, bytes, previous:previousFiles[path].published, next:createHash('sha1').update(bytes).digest('hex')};
  });
}
