import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '544a22c05dbea68e0cf8438568238e1b3b1b1f34';
export const baseline = '6b183252fba89151dee040ab';
export const label = 'TREE V2 farm stake receipt fix PR 375';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add-core.js', '758dff480665960a365fcb2221ae44987716a74a'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
