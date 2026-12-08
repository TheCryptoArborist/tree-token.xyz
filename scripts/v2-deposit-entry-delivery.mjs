import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = 'f84ecd87f1fcec0a51e74a5f7b8d777e15ff2141';
export const baseline = '6b183e05b3690a40f5bbf6d3';
export const label = 'TREE mobile Earn tabs PR 379';
const reviewedPaths = new Map([
  ['/dapp/earn-main/panel-router.js', '3667158e1ca86bba609f9f88eb682b5741674717'],
  ['/dapp/earn-main/workspace.css', 'a6ffefae6054efdd0945808acac7111d4e04843e'],
  ['/dapp/earn-main/workspace.js', '1ed50dae13b302eef075fd99650b917a9af3e644'],
  ['/dapp/earn-transactions.js', '1487fb89d1bd4c6c43b51b71e761f7c137375d22'],
  ['/dapp/earn-v2-add.css', '83379e5abc0dfad6ea664cb325f8c78509cea3d5'],
  ['/dapp/earn-v2-add.js', '39b7571d1a36fb85a3969ac8ae63e3bcaca7632c'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
