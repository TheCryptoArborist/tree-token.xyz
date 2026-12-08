import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '51c48780b77efa1352b51b3db4b174aec6525811';
export const baseline = '6b1789ee561419248e22a6e3';
const reviewedPaths = new Map([
  ['/dapp/earn-main/panel-router.js', '6a08dd242315fe41687dd30302af20c5fd9851dc'],
  ['/dapp/earn-main/workspace.css', '986fa1a3a8baeb3f99dfb674a01ad2fe0a536b34'],
  ['/dapp/earn-preview/native/victory-center.js', 'de5458d4dead98683f9e781246d89a06ce8f0550'],
  ['/dapp/victory-activity-core.js', undefined],
  ['/dapp/victory-activity.js', undefined],
  ['/dapp/victory-activity.json', undefined],
  ['/dapp/victory-reinvest-tag.js', undefined],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
