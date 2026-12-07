import assert from 'node:assert/strict';

export const V2_ADD_ASSETS = Object.freeze([
  '/dapp/earn-v2-add.js',
  '/dapp/earn-v2-add.css',
  '/dapp/earn-v2-add-core.js',
]);

export const V2_ADD_WORKSPACE_ENTRY = '/dapp/earn-main/workspace.js?v=v2-add-20261207-1';

function replaceOnce(html, before, after, label) {
  assert.equal(html.split(before).length, 2, `Expected one ${label}.`);
  return html.replace(before, after);
}

// Adds the independent paired-deposit module to the captured current dApp.
// Existing Zap controls keep their identities and original transaction scripts.
export function buildV2BothMainHTML(currentHTML) {
  assert.equal(typeof currentHTML, 'string');
  assert.equal((currentHTML.match(/id="earnWorkspace"/g) || []).length, 1, 'Expected the published unified Earn workspace.');
  assert.equal((currentHTML.match(/id="earnV2ZapPanel"/g) || []).length, 1, 'Expected one native V2 deposit panel.');
  assert(!currentHTML.includes('/dapp/earn-v2-add'), 'V2 paired-deposit entries already exist; capture a new release scope.');
  let html = replaceOnce(currentHTML,
    'src="/dapp/earn-main/workspace.js"', `src="${V2_ADD_WORKSPACE_ENTRY}"`, 'canonical Earn adapter');
  html = replaceOnce(html,
    '<div><dt>You provide</dt><dd>SUI or TREE.</dd></div><div><dt>What happens</dt><dd>Part is swapped to create SUI/TREE liquidity. Your pool-share tokens (LP) are then staked in the farm.</dd></div>',
    '<div><dt>You provide</dt><dd>SUI and TREE, or one token with Zap.</dd></div><div><dt>What happens</dt><dd>Deposit both tokens directly, or use Zap to create SUI/TREE pool shares. Stake the resulting LP to earn farm rewards.</dd></div>',
    'V2 opportunity description');
  html = replaceOnce(html,
    '<small>Creating liquidity and staking use two separate wallet approvals.</small>',
    '<small>Adding liquidity uses one wallet approval. Staking uses a separate approval.</small>', 'V2 approval description');
  html = replaceOnce(html,
    '<small>Native zap and stake through SuiDex V2</small>',
    '<small>Add liquidity or zap through SuiDex V2</small>', 'V2 route description');
  html = replaceOnce(html,
    'aria-controls="earnV2ZapPanel">Zap &amp; Stake</button>',
    'aria-controls="earnV2ZapPanel">Add liquidity</button>', 'V2 deposit opener');
  html = replaceOnce(html, '</head>', '<link rel="stylesheet" href="/dapp/earn-v2-add.css">\n</head>', 'head closing tag');
  html = replaceOnce(html, '</body>', '<script type="module" src="/dapp/earn-v2-add.js"></script>\n</body>', 'body closing tag');
  return html;
}
