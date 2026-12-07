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
  assert.equal(after.before.replace('<link rel="stylesheet" href="swap-main.css?v=20261207-compact1">', '<link rel="stylesheet" href="swap-router.css">'), before.before);
  assert.equal(after.after.replace('<script type="module" src="swap-preview/app.js?v=20261207-compact1"></script>', '<script type="module" src="swap-router.js"></script>'), before.after);
  assert.equal((html.match(/src="swap-preview\/app\.js\?v=20261207-compact1"/g) || []).length, 1);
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

test('main swap inherits the Command Center palette and matches the existing Limit surfaces and primary action', () => {
  const main = postcss.parse(css);
  const shared = postcss.parse(fs.readFileSync('dapp/styles.css', 'utf8'));
  const limit = postcss.parse(fs.readFileSync('dapp/limit-orders.css', 'utf8'));
  const declarations = (sheet, selector) => {
    const values = {};
    sheet.walkRules(rule => {
      if (rule.parent.type === 'atrule' || !rule.selectors.includes(selector)) return;
      rule.walkDecls(declaration => { values[declaration.prop] = declaration.value; });
    });
    return values;
  };
  const rootTokens = declarations(shared, ':root');
  for (const token of ['--bg', '--bg-soft', '--panel', '--panel-soft', '--text', '--muted', '--cyan', '--green', '--line']) {
    assert.ok(rootTokens[token], `The site defines ${token}.`);
    main.walkDecls(token, declaration => assert.fail(`The swap must inherit ${token}, not redefine it as ${declaration.value}.`));
  }
  assert.equal(declarations(main, '#treeNormalSwap .swap-card').background,
    declarations(limit, '.limit-card').background);
  assert.equal(declarations(main, '#treeNormalSwap .button.button-primary').background,
    declarations(shared, '.button.primary').background);
  assert.equal(declarations(main, '#treeNormalSwap .button.button-primary').color,
    declarations(shared, '.button.primary').color);
  assert.equal(declarations(main, '#treeNormalSwap .main-route-dialog').background,
    'linear-gradient(145deg,var(--panel),var(--bg-soft))');
  assert.equal(declarations(main, '#treeNormalSwap .main-route-dialog-heading').background, 'var(--panel)');
  assert.equal(declarations(main, '#treeNormalSwap .test-attempt').background, 'var(--panel-soft)');
  assert.equal(declarations(main, '#treeNormalSwap .comparison-badge.selected').color, 'var(--cyan)');
});

function elementBlock(document, tag, id) {
  const start = document.indexOf(`<${tag} id="${id}"`);
  assert.ok(start >= 0, `${id} exists as ${tag}`);
  const tags = new RegExp(`<\\/?${tag}\\b[^>]*>`, 'g'); tags.lastIndex = start;
  let depth = 0, match;
  while ((match = tags.exec(document))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return document.slice(start, tags.lastIndex);
  }
  throw new Error(`Unbalanced ${id}`);
}

test('compact Route trigger immediately follows Swap and opens a named native dialog', () => {
  assert.match(after.section, /<button id="simulateButton"[^>]*>[^<]*<\/button>\s*<button id="mainRouteButton"/);
  assert.match(after.section, /id="mainRouteButton"[^>]*aria-haspopup="dialog"[^>]*aria-controls="mainRouteDialog"/);
  assert.match(after.section, /<dialog id="mainRouteDialog"[^>]*aria-labelledby="mainRouteTitle"/);
  assert.match(after.section, /id="mainRouteTitle">Route comparison<\/h2>/);
  assert.match(after.section, /id="mainRouteClose"[^>]*aria-label="Close route comparison"[^>]*autofocus/);
  const dialog = elementBlock(after.section, 'dialog', 'mainRouteDialog');
  assert.match(dialog, /id="routeComparison"/);
  assert.match(dialog, /id="allocationDetails"/);
  assert.match(dialog, /id="coverageList"/);
  assert.doesNotMatch(dialog, /id="simulateButton"|id="approveSwapButton"|type="radio"|<select\b/);
  const preview = fs.readFileSync('dapp/swap-preview/index.html', 'utf8');
  assert.match(preview, /<details id="routeDetails"/);
  assert.doesNotMatch(preview, /mainRouteDialog|tree-swap-comparison/);
});

test('secondary trade, allocation, coverage and receipt information starts collapsed', () => {
  for (const id of ['tradeDetails', 'mainAllocationDetails', 'mainCoverageDetails', 'mainReceiptDetails']) {
    const block = elementBlock(after.section, 'details', id);
    assert.doesNotMatch(block.slice(0, block.indexOf('>')), /\bopen(?:\s|=|$)/, id);
  }
  const trade = elementBlock(after.section, 'details', 'tradeDetails');
  for (const id of ['minimumReceived', 'networkCost', 'amountPresets', 'mainReserveNftree']) assert.match(trade, new RegExp(`id="${id}"`));
  assert.match(trade, /Slippage tolerance<\/dt><dd>1%/);
  assert.match(trade, /class="main-balance-options"/);
  const receipt = elementBlock(after.section, 'details', 'mainReceiptDetails');
  for (const id of ['receiptDetails', 'testDigest', 'copyDigestButton', 'transactionLink', 'checkSwapButton', 'indexingNote', 'cetusPairLink', 'turbosPairLink'])
    assert.match(receipt, new RegExp(`id="${id}"`), id);
  const attempt = elementBlock(after.section, 'section', 'testAttempt');
  assert.ok(attempt.indexOf('id="mainReceiptSummary"') < attempt.indexOf('id="mainReceiptDetails"'));
  assert.doesNotMatch(receipt, /id="mainReceiptSummary"/);
});

test('the new modal and compact amount styling preserve bounded scroll and readable numeric output', () => {
  const rules = postcss.parse(css);
  const dialogRules = [], numericRules = [];
  rules.walkRules(rule => {
    if (rule.selectors.includes('#treeNormalSwap .main-route-dialog')) dialogRules.push(rule);
    if (rule.selectors.includes('#treeNormalSwap .output-entry .output-value')) numericRules.push(rule);
  });
  const declarations = set => Object.fromEntries(set.flatMap(rule => rule.nodes.filter(node => node.type === 'decl').map(node => [node.prop, node.value])));
  const dialog = declarations(dialogRules), numeric = declarations(numericRules);
  assert.match(dialog['max-width'], /100vw/);
  assert.match(dialog['max-height'], /100dvh/);
  assert.equal(dialog['overflow-y'], 'auto');
  assert.equal(dialog['overscroll-behavior'], 'contain');
  assert.equal(numeric['white-space'], 'nowrap');
  assert.equal(numeric['overflow-wrap'], 'normal');
  assert.equal(numeric['max-width'], '100%');
});
