import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const lastRelease = JSON.parse(readFileSync('docs/canopy-dash-next-run-cost-release-20261209.json'));
export const baseline = lastRelease.published;
export const source = execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim();
export function delivery() {
  const path = '/dapp/canopy-dash/game.mjs';
  const bytes = readFileSync('.' + path);
  return [{path, bytes, previous:lastRelease.changedFiles[path].published, next:createHash('sha1').update(bytes).digest('hex')}];
}
