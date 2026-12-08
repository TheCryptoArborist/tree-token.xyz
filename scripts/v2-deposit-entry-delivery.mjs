import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '37c915176587087ad7c23e46acea0679bcc420bf';
export const baseline = '6b182c8e25ad395468ef3520';
export const label = 'TREE V2 Classic deposit entry and farm staking PR 374';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add.js', 'cc6e7e0ac60bd4957797402ad5ef732856e558e3'],
  ['/dapp/earn-v2-add.css', '6ca7105001ec845d1c356c7a0d9eb4048ed48b90'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
