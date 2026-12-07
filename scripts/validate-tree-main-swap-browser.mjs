/** Actual candidate UI checks. No wallet connection, simulation or transaction. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const base = new URL(process.env.TREE_NORMAL_SWAP_BASE_URL || '');
assert.ok(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname), 'Use the prepared HTTPS candidate.');
const output = path.resolve(process.env.TREE_NORMAL_SWAP_BROWSER_OUT || '.tree-normal-swap-browser');
await fs.mkdir(output, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.TREE_BROWSER_PROXY ? { server: process.env.TREE_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const requiredPools = [
  '0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc',
  '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf',
  '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355',
  '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee',
];
const checks = Object.fromEntries(['pageLoaded', 'canonicalLinks', 'normalBuyQuote', 'normalSellQuote',
  'fourRequiredPools', 'aftermathOptional', 'noRouteSelectors', 'routeDetails', 'gasDisclosure',
  'separateWalletApproval', 'canonicalExecutionGate', 'previewScopeUnchanged', 'otherMainSectionsPreserved', 'mobileLayout'].map(key => [key, false]));
const report = { sourceCommit: process.env.TREE_NORMAL_SWAP_SOURCE_COMMIT || null, candidate: base.origin,
  testedAt: new Date().toISOString(), widths: [], checks, walletConnected: false, signatureRequested: false,
  transactionSubmitted: false, errors: [], observations: [], receiptRecovery: { tested: false,
    reason: 'This browser check uses no wallet or receipt fixture. Source-bound read-only acceptance evidence is recorded separately.' } };

async function makePage(width) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', error => report.errors.push({ type: 'pageerror', width, message: error.message }));
  page.on('dialog', async dialog => { report.errors.push({ type: 'dialog', width, message: dialog.message() }); await dialog.dismiss(); });
  await context.route('**/*', route => {
    const request = route.request(), url = request.url();
    if (/\/ExecuteTransaction(?:$|[?\/])|\/executeTransaction(?:Block)?(?:$|[?\/])/i.test(url)
      || /"method"\s*:\s*"sui_executeTransactionBlock"/.test(request.postData() || '')) {
      report.transactionSubmitted = true;
      report.errors.push({ type: 'forbidden-broadcast', width, url });
      return route.abort();
    }
    return route.continue();
  });
  await page.addInitScript(() => {
    window.__treeBrowserObservation = { walletCalls: 0, signatureCalls: 0 };
    for (const [key, counter] of [['openWalletManager', 'walletCalls'], ['signAndExecuteTransactionBlock', 'signatureCalls']]) {
      let value;
      Object.defineProperty(window, key, { configurable: true, get: () => value,
        set(fn) { value = typeof fn === 'function' ? function (...args) { window.__treeBrowserObservation[counter]++; return fn.apply(this, args); } : fn; } });
    }
  });
  return { context, page };
}
async function auditNoWallet(page) {
  const observed = await page.evaluate(() => ({ ...window.__treeBrowserObservation,
    connected: Boolean(window.getWalletConnectionState?.().connected), account: Boolean(window.currentAccount),
    walletDialog: Boolean(document.querySelector('#treeWalletDialog[open]')) }));
  report.walletConnected ||= observed.connected || observed.account || observed.walletCalls > 0 || observed.walletDialog;
  report.signatureRequested ||= observed.signatureCalls > 0;
  assert.equal(report.walletConnected, false, 'The check must not connect or request a wallet.');
  assert.equal(report.signatureRequested, false, 'The check must not request a signature.');
  assert.equal(report.transactionSubmitted, false, 'The check must not submit a transaction.');
}
async function assertNoSwapOverflow(page, width) {
  const layout = await page.locator('#treeNormalSwap').evaluate(root => {
    const rect = root.getBoundingClientRect();
    const outside = [...root.querySelectorAll('*')].filter(el => {
      const css = getComputedStyle(el);
      if (css.display === 'none' || css.visibility === 'hidden' || !el.getClientRects().length) return false;
      if (el.classList.contains('sr-only')) return false;
      const child = el.getBoundingClientRect();
      return child.right > rect.right + 2 || child.left < rect.left - 2;
    }).map(el => el.id || el.className || el.tagName);
    return { left: rect.left, right: rect.right, viewport: innerWidth, width: rect.width,
      scrollWidth: root.scrollWidth, clientWidth: root.clientWidth, outside };
  });
  assert.ok(layout.left >= -1 && layout.right <= width + 1, JSON.stringify(layout));
  assert.ok(layout.scrollWidth <= layout.clientWidth + 1, JSON.stringify(layout));
  assert.deepEqual(layout.outside, [], JSON.stringify(layout));
  return layout;
}
async function enterQuote(page, { mode, tokenIn, raw, value }) {
  const responsePromise = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.pathname === '/api/tree-swap-plan' && url.searchParams.get('mode') === mode
      && url.searchParams.get('tokenIn') === tokenIn && url.searchParams.get('amountIn') === raw;
  }, { timeout: 65_000 });
  await page.locator('#amountInput').fill(value);
  const response = await responsePromise, quote = await response.json();
  assert.equal(response.status(), 200, JSON.stringify(quote));
  assert.equal(quote.status, 'ok', JSON.stringify(quote));
  assert.equal(quote.mode, mode); assert.equal(quote.amountIn, raw);
  assert.equal(quote.tokenIn, tokenIn); assert.equal(quote.tokenOut, tokenIn === SUI ? TREE : SUI);
  if (mode === 'wallet-swap') {
    assert.equal(quote.schemaVersion, 4); assert.equal(quote.execution.amountIn, raw);
    assert.deepEqual(quote.execution.requiredPoolIds, requiredPools);
    assert.equal(quote.execution.requiresWalletApproval, true);
    assert.equal(quote.policy.previewOnly, false);
  } else { assert.equal(quote.schemaVersion, 2); assert.equal(quote.policy.previewOnly, true); }
  const ids = new Set(quote.selectedPlan.legs.filter(leg => leg.type === 'direct').map(leg => leg.pairId));
  for (const pool of requiredPools) assert.ok(ids.has(pool), `Missing core pool ${pool}`);
  assert.deepEqual(quote.policy.requiredPoolIds, requiredPools);
  assert.equal(quote.policy.minParallelLegs, 4);
  await page.waitForFunction(() => document.getElementById('expectedOutput')?.textContent !== '—'
    && document.getElementById('routeDetails')?.hidden === false, null, { timeout: 10_000 });
  if ((await page.locator('#routeDetails').getAttribute('open')) === null) await page.locator('#routeDetails > summary').click();
  for (const label of ['Cetus', 'Turbos', 'SuiDEX V2', 'SuiDEX V3'])
    assert.match(await page.locator('#allocationDetails').innerText(), new RegExp(label, 'i'), `Missing displayed route ${label}`);
  return { amountIn: raw, amountOut: quote.selectedPlan.amountOut, legs: quote.selectedPlan.legs.map(leg => ({ venue: leg.venue, amountIn: leg.amountIn })),
    generatedAt: quote.generatedAt, expiresAt: quote.expiresAt };
}

try {
  for (const width of [375, 1280]) {
    const { context, page } = await makePage(width);
    try {
      await page.goto(new URL('/dapp/#swap', base).href, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.locator('#treeNormalSwap[data-tree-swap-mode="live"]').waitFor({ state: 'visible', timeout: 45_000 });
      await page.waitForFunction(() => document.getElementById('simulateButton')?.textContent === 'Enter an amount');
      assert.equal(await page.locator('#amountInput').inputValue(), '');
      assert.equal(await page.locator('#buyDirection').getAttribute('aria-pressed'), 'true');
      checks.pageLoaded = true;
      const buy = await enterQuote(page, { mode: 'wallet-swap', tokenIn: SUI, raw: '1250000000', value: '1.25' });
      const buyLayout = await assertNoSwapOverflow(page, width);
      await page.screenshot({ path: path.join(output, `main-buy-${width}.png`), fullPage: true });
      checks.normalBuyQuote = checks.fourRequiredPools = checks.routeDetails = true;
      const coreHtml = await page.locator('#treeNormalSwap').innerHTML();
      assert.doesNotMatch(coreHtml, /https?:[^"\s]*(?:netlify\.app|vercel\.app|chatgpt\.site)/i);
      checks.canonicalLinks = true;
      assert.equal(await page.locator('#treeNormalSwap input[type="radio"],#treeNormalSwap select').count(), 0);
      checks.noRouteSelectors = true;
      assert.match(await page.locator('#previewNote').innerText(), /Aftermath routes are available/);
      checks.aftermathOptional = true;
      assert.match(await page.locator('#networkCost').innerText(), /wallet connection|simulation/i);
      assert.match(await page.locator('.swap-facts').innerText(), /Slippage tolerance\s+1%/);
      checks.gasDisclosure = true;
      assert.equal(await page.locator('#testReview').isVisible(), false);
      assert.equal(await page.locator('#approveSwapButton').isEnabled(), false);
      checks.separateWalletApproval = true;
      if (base.origin !== 'https://tree-token.xyz') assert.equal(await page.locator('#approveSwapButton').isVisible(), false);
      checks.canonicalExecutionGate = true;
      for (const section of ['limit', 'earn', 'v3', 'victory', 'stats', 'removed', 'leaderboard', 'documents'])
        assert.equal(await page.locator(`#${section}`).count(), 1, section);
      checks.otherMainSectionsPreserved = true;
      await page.locator('#sellDirection').click();
      assert.equal(await page.locator('#amountInput').inputValue(), '');
      const sell = await enterQuote(page, { mode: 'wallet-swap', tokenIn: TREE, raw: '12500000000', value: '12500' });
      const sellLayout = await assertNoSwapOverflow(page, width);
      await page.screenshot({ path: path.join(output, `main-sell-${width}.png`), fullPage: true });
      checks.normalSellQuote = true;
      await page.locator('.app-nav a[href="#v3"]').click();
      await page.locator('[data-v3-tab="swap"]').click({ timeout: 45_000 });
      await page.waitForFunction(() => document.getElementById('treeSwapWorkspace')?.parentElement?.id === 'v3EmbeddedSwapHost');
      const v3Layout = await assertNoSwapOverflow(page, width);
      assert.equal(await page.locator('#treeNormalSwap').count(), 1);
      await page.locator('.app-nav a[href="#swap"]').click();
      await page.waitForFunction(() => document.getElementById('treeSwapWorkspace')?.parentElement?.id === 'treeSwapPrimaryHost');
      await auditNoWallet(page);
      report.widths.push(width);
      report.observations.push({ width, buy, sell, buyLayout, sellLayout, v3Layout, sharedWorkspaceMovedAndReturned: true });
    } finally { await context.close(); }
  }
  checks.mobileLayout = true;
  // Standalone preview is checked separately. An ordinary 10 SUI buy stays an
  // automatic simulation quote and does not acquire main-page permissions.
  const { context, page } = await makePage(375);
  try {
    await page.goto(new URL('/dapp/swap-preview/', base).href, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.locator('#buyDirection').click();
    await page.locator('#amountInput').fill('');
    const quote = await enterQuote(page, { mode: 'automatic', tokenIn: SUI, raw: '10000000000', value: '10' });
    assert.equal(await page.locator('#treeNormalSwap').count(), 0);
    assert.match(await page.locator('#simulateButton').innerText(), /simulate/i);
    assert.equal(await page.locator('#testReview').isVisible(), false);
    await auditNoWallet(page);
    checks.previewScopeUnchanged = true;
    report.previewObservation = { width: 375, quote, ordinaryBuySimulationOnly: true };
    await page.screenshot({ path: path.join(output, 'bounded-preview-375.png'), fullPage: true });
  } finally { await context.close(); }
  assert.deepEqual(report.errors, []);
  assert.ok(Object.values(checks).every(Boolean), JSON.stringify(checks));
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.errors.push({ type: 'assertion', message: error.message, stack: error.stack });
  throw error;
} finally {
  await fs.writeFile(path.join(output, 'browser-checks.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  console.log(JSON.stringify({ passed: report.passed, sourceCommit: report.sourceCommit, widths: report.widths,
    checks: report.checks, errors: report.errors.length, output }));
}
