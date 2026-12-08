import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {buildV2BothMainHTML} from './tree-earn-v2-add-html.mjs';

export const source = '54657a08f6c59f147e2bd9d81f1a7bbf49ec41dd';
export const baseline = '6b173f144989f0195f8016da';
const sha = bytes => createHash('sha1').update(bytes).digest('hex');
const read = (ref, path) => execFileSync('git', ['show', ref + ':' + path]);
const paths = [
  'scripts/homepage-refresh.js', 'scripts/profile-studio-entrypoints.js', 'styles/homepage-refresh.css',
  'dapp/earn-main/panel-router.js', 'dapp/earn-main/workspace.css', 'dapp/earn-preview/index.html',
  'dapp/earn-preview/native/v3-workspace.js', 'dapp/earn-preview/workspace.css', 'dapp/earn-v3-zap.js',
  'dapp/index.html', 'dapp/panel-router.css', 'dapp/panel-router.js', 'dapp/v3-workspace.css', 'dapp/v3-workspace.js',
];

export function delivery() {
  return paths.map(path => {
    let before = read(source + '^1', path);
    let bytes = read(source, path);
    if (path === 'dapp/index.html') {
      // Carry the two reviewed leaderboard edits onto the published V2 page.
      const live = buildV2BothMainHTML(read(source, 'production/earn-v2-add-static/index.html').toString());
      assert.equal(sha(live), 'a64812e03d7808c741eb5e00c991c3e36f4e080e');
      const blocks = [/\<a href="#leaderboard">[^\n\r]*?<\/a>/, /<h2 id="leaderboard-title">[^\n\r]*?<\/p>/];
      let result = live;
      let reconstructed = before.toString();
      for (const pattern of blocks) {
        const old = reconstructed.match(pattern)?.[0];
        const replacement = bytes.toString().match(pattern)?.[0];
        assert(old && replacement && replacement !== old && result.split(old).length === 2);
        result = result.replace(old, replacement);
        reconstructed = reconstructed.replace(old, replacement);
      }
      assert.equal(reconstructed, bytes.toString(), 'Every reviewed main-page edit must be included.');
      before = Buffer.from(live);
      bytes = Buffer.from(result);
    }
    const previous = sha(before), next = sha(bytes);
    assert.notEqual(previous, next);
    return {path:'/' + path, previous, next, bytes};
  });
}
