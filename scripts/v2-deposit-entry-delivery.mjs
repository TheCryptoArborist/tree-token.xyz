import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = 'aa735afaa06f4efd5f73999daacafde6b270fcfb';
export const baseline = '6b183a2e88460b9398505709';
export const label = 'TREE V2 deposit form and receipt PR 378';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add.js', '5ad1f35244f4375be4a1de727399c105e6988733'],
  ['/dapp/earn-v2-add.css', 'f15d8aa42441e811bc1ddd5f2c30420417e4a0f3'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
