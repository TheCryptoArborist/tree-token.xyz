// Integration contracts for the live Command Center HTML and scoped component.
// The untouched shell is compared byte-for-byte against the published overlay.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import postcss from 'postcss';

const baseline = fs.readFileSync('production/sti-purchase-static/index.html', 'utf8');
const html = fs.readFileSync('production/normal-swap-static/index.html', 'utf8');
const css = fs.readFileSync('dapp/swap-main.css', 'utf8');
const source = fs.readFileSync('dapp/swap-preview/app.js', 'utf8');

function swapSection(document) {
  const start = document.indexOf('<section class="section compact-section app-panel" id="swap"');
  assert.ok(start >= 0, 'Main swap section exists.');
  const tags = /<\/?section\b[^>]*>/g;
  tags.lastIndex = start;
  let depth = 0, match;
  while ((match = tags.exec(document))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return { before: document.slice(0, start), section: document.slice(start, tags.lastIndex), after: document.slice(tags.lastIndex) };
  }
  throw new Error('Main swap section is not balanced.');
}

const before = swapSection(baseline), after = swapSection(html);

test('main normal swap derives from the exact published shell and preserves every unrelated byte', () => {
  assert.equal(crypto.createHash('sha1').update(baseline).digest('hex'), '42b362e11d69c951636713addbb8a322892d7f70');
  assert.equal(after.before.replace('<link rel="stylesheet" href="swap-main.css?v=20261207-normal1">', '<link rel="stylesheet" href="swap-router.css">'), before.before);
  assert.equal(after.after.replace('<script type="module" src="swap-preview/app.js?v=20261207-normal1"></script>', '<script type="module" src="swap-router.js"></script>'), before.after);
  assert.equal((html.match(/src="swap-preview\/app\.js\?v=20261207-normal1"/g) || []).length, 1);
  assert.doesNotMatch(html, /src="swap-router\.js"/);
});

test('main keeps the wallet bootstrap and movable V3 workspace contract without frames or duplicate wallets', () => {
  assert.match(after.section, /id="treeSwapPrimaryHost"[\s\S]*id="treeSwapWorkspace"[\s\S]*id="treeNormalSwap" data-tree-swap-mode="live"/);
  assert.match(html, /src="\.\.\/scripts\/wallet\.js\?v=20261118-wallet1"/);
  assert.doesNotMatch(after.section, /<iframe|<script[^>]+wallet/i);
  assert.match(source, /if \(NORMAL_SWAP\) await new Promise/);
  assert.match(source, /tree:wallet-manager-ready/);
  const workspace = fs.readFileSync('dapp/v3-workspace.js', 'utf8');
  assert.match(workspace, /getElementById\('treeSwapWorkspace'\)/);
  assert.match(workspace, /'v3EmbeddedSwapHost' : 'treeSwapPrimaryHost'/);
});

test('normal controls include exact amount, wallet review, reserve, four pool receipts and fixed slippage', () => {
  for (const id of ['quoteForm', 'amountInput', 'buyDirection', 'sellDirection', 'mainInputBalance', 'mainOutputBalance',
    'mainMax', 'mainReserveNftree', 'simulateButton', 'approveSwapButton', 'receiptDetails', 'cetusPairLink', 'turbosPairLink']) {
    assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1, id);
  }
  assert.match(after.section, /Slippage tolerance<\/dt><dd>1%/);
  assert.match(after.section, /Review your swap/);
  assert.match(after.section, /Your receive|You receive/);
  assert.match(after.section, /Aftermath routes are optional/);
  const visibleText = after.section.replace(/<[^>]*>/g, ' ');
  assert.doesNotMatch(visibleText, /limited live|test swap|simulation-only|preview/i);
  assert.doesNotMatch(after.section, /type="radio"|data-swap-slippage|participation.*select|swapAmountIn|buyTree/);
});

test('all main CSS selectors stay inside the movable swap root, including mobile and receipt rules', () => {
  const rules = [];
  postcss.parse(css).walkRules(rule => {
    for (const selector of rule.selectors) {
      assert.match(selector, /^#treeNormalSwap(?:\s|$)/, selector);
      rules.push(selector);
    }
  });
  assert.ok(rules.length > 80);
  assert.ok(rules.some(selector => selector.includes('.receipt-pool')));
  assert.ok(rules.some(selector => selector.includes('.main-balance-row')));
  assert.doesNotMatch(css, /@import|#swap\s|#v3\s|#dappWallet/);
});
