import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = 'b08ea824a11e09c646980fd2faabff138d67e604';
export const baseline = '6b17a3680845245309502c1b';
const reviewedPaths = new Map([
  ['/dapp/earn-main/panel-router.js', '7f854816d6b4ff256323fdb5660a3c8b6ed669da'],
  ['/dapp/earn-main/workspace.css', '0ef3b452897f0f327b453222c4705d44f22469a1'],
  ['/scripts/wallet.js', '6f06e9bf3905ab8d8b9751b72ffab67843f69f28'],
  ['/dapp/victory-buy.js', undefined],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
