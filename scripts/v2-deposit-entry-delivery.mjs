import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '009d25d423d6d19bfb9043ff00c2db9e52eb9e82';
export const baseline = '6b183715e8df70c82b737fd6';
export const label = 'TREE V2 direct farm actions PR 376';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add.js', 'f5cc7c7174fdeb7c9519e8d349b8d0197b269359'],
  ['/dapp/earn-transactions.js', 'd13f1091f5c9f806e67a65774e9272e2b27033ad'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
