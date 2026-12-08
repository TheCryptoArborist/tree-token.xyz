import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '6932b074427e7854e9d5523e9bff3dc2af9f1d3d';
export const baseline = '6b18291f80d0cf24adea05e1';
export const label = 'TREE V2 Classic deposit entry PR 373';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add.js', '806d687f82774c843d7f4d24b5a63fad00b5bf92'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
