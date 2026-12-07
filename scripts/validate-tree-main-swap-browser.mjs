/** Actual candidate UI checks. No wallet connection, simulation or transaction. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SUI, TREE, QUOTE_CHECK_LIMITS, checkQuoteWithAvailabilityRefresh,
  assertFreshBrowserQuote, formattedQuoteOutput } from './tree-swap-browser-quotes.mjs';

const base = new URL(process.env.TREE_NORMAL_SWAP_BASE_URL || '');
assert.ok(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname), 'Use the prepared HTTPS candidate.');
const output = path.resolve(process.env.TREE_NORMAL_SWAP_BROWSER_OUT || '.tree-normal-swap-browser');
await fs.mkdir(output, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.TREE_BROWSER_PROXY ? { server: process.env.TREE_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const checks = Object.fromEntries(['pageLoaded', 'canonicalLinks', 'normalBuyQuote', 'normalSellQuote',
  'fourRequiredPools', 'aftermathOptional', 'noRouteSelectors', 'routeDetails', 'gasDisclosure',
  'separateWalletApproval', 'canonicalExecutionGate', 'previewScopeUnchanged', 'otherMainSectionsPreserved', 'mobileLayout'].map(key => [key, false]));
const report = { sourceCommit: process.env.TREE_NORMAL_SWAP_SOURCE_COMMIT || null, candidate: base.origin,
  testedAt: new Date().toISOString(), widths: [], checks, walletConnected: false, signatureRequested: false,
  transactionSubmitted: false, errors: [], observations: [], quoteAttempts: [], pacing: [], quoteCheckLimits: QUOTE_CHECK_LIMITS,
  receiptRecovery: { tested: false,
    reason: 'This browser check uses no wallet or receipt fixture. Source-bound read-only acceptance evidence is recorded separately.' } };
const runDeadline = Date.now() + QUOTE_CHECK_LIMITS.runTimeoutMs;
let lastQuoteCompletedAt = null;
const runTimer = setTimeout(() => {
  report.errors.push({ type: 'timeout', message: 'Actual candidate browser checks exceeded their 15 minute budget.' });
  void browser.close();
}, QUOTE_CHECK_LIMITS.runTimeoutMs);
async function paceQuoteCase(caseName) {
  const delay = lastQuoteCompletedAt == null ? 0
    : Math.max(0, lastQuoteCompletedAt + QUOTE_CHECK_LIMITS.independentCaseSpacingMs - Date.now());
  assert.ok(Date.now() + delay < runDeadline, 'No time remains for another independent quote case.');
  report.pacing.push({ caseName, waitedMs: delay, startedAt: new Date().toISOString() });
  if (delay) await new Promise(resolve => setTimeout(resolve, delay));
}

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
async function enterQuote(page, spec, { caseName, firstTrigger } = {}) {
  const { mode, tokenIn, raw, value } = spec;
  const matchRequest = request => {
    const url = new URL(request.url());
    return request.method() === 'GET' && url.origin === base.origin && url.pathname === '/api/tree-swap-plan'
      && url.searchParams.get('mode') === mode && url.searchParams.get('tokenIn') === tokenIn
      && url.searchParams.get('tokenOut') === (tokenIn === SUI ? TREE : SUI)
      && url.searchParams.get('amountIn') === raw && url.searchParams.get('slippageBps') === '100';
  };
  const result = await checkQuoteWithAvailabilityRefresh({ spec, caseName, attempts: report.quoteAttempts, runDeadline,
    request: async ({ attempt, timeoutMs }) => {
      let trackedRequest = null, requestedAt = null;
      const onRequest = request => {
        if (!trackedRequest && matchRequest(request)) { trackedRequest = request; requestedAt = Date.now(); }
      };
      page.on('request', onRequest);
      // Bind to the new request object observed after installing this listener.
      // A prior automatic response cannot satisfy this attempt's checks.
      const responsePromise = page.waitForResponse(response => response.request() === trackedRequest, { timeout: timeoutMs });
      responsePromise.catch(() => {}); // A failed trigger still reports its own error without an orphaned timeout.
      try {
        if (attempt > 1) await page.locator('#quoteButton').click({ timeout: Math.min(timeoutMs, 10_000) });
        else if (firstTrigger) await firstTrigger();
        else await page.locator('#amountInput').fill(value);
        const response = await responsePromise;
        assert.ok(trackedRequest && requestedAt != null, 'No new matching quote request was observed.');
        return { httpStatus: response.status(), requestedAt, json: () => response.json() };
      } finally { page.off('request', onRequest); }
    } });
  const { quote, requestedAt } = result, output = formattedQuoteOutput(quote);
  await page.waitForFunction(({ output, expiresAt }) => {
    const freshness = document.getElementById('quoteFreshness');
    const shownSeconds = Number(/^Quote valid for (\d+)s$/.exec(freshness?.textContent || '')?.[1]);
    const expectedSeconds = Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000);
    return document.getElementById('expectedOutput')?.textContent === output
      && document.getElementById('routeDetails')?.hidden === false
      && freshness?.dataset.state === 'fresh' && shownSeconds > 0
      && Math.abs(shownSeconds - expectedSeconds) <= 1;
  }, { output, expiresAt: quote.expiresAt }, { timeout: Math.min(10_000, Math.max(1, Date.parse(quote.expiresAt) - Date.now())) });
  assertFreshBrowserQuote(quote, { requestedAt, now: Date.now() });
  if ((await page.locator('#routeDetails').getAttribute('open')) === null) await page.locator('#routeDetails > summary').click();
  for (const label of ['Cetus', 'Turbos', 'SuiDEX V2', 'SuiDEX V3'])
    assert.match(await page.locator('#allocationDetails').innerText(), new RegExp(label, 'i'), `Missing displayed route ${label}`);
  const numericLayout = await page.locator('#expectedOutput').evaluate(element => {
    const range = document.createRange(); range.selectNodeContents(element);
    const lines = [...new Set([...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0).map(rect => Math.round(rect.top)))];
    return { lineCount: lines.length, text: element.textContent, scrollWidth: element.scrollWidth, clientWidth: element.clientWidth };
  });
  assert.equal(numericLayout.text, output);
  if (mode === 'wallet-swap') {
    assert.equal(numericLayout.lineCount, 1, 'The main quoted numeric output must remain on one readable line.');
    assert.ok(numericLayout.scrollWidth <= numericLayout.clientWidth + 1, 'The main quoted numeric output must not be clipped.');
  }
  assertFreshBrowserQuote(quote, { requestedAt, now: Date.now() });
  const observedAt = new Date().toISOString();
  report.quoteAttempts.at(-1).uiObservedAt = observedAt;
  lastQuoteCompletedAt = Date.now();
  return { amountIn: raw, amountOut: quote.selectedPlan.amountOut, legs: quote.selectedPlan.legs.map(leg => ({ venue: leg.venue, amountIn: leg.amountIn })),
    generatedAt: quote.generatedAt, expiresAt: quote.expiresAt, requestedAt: new Date(requestedAt).toISOString(),
    observedAt, attempt: result.attempt, numericLayout };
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
      await paceQuoteCase(`main-buy-${width}`);
      const buy = await enterQuote(page, { mode: 'wallet-swap', tokenIn: SUI, raw: '1250000000', value: '1.25' }, { caseName: `main-buy-${width}` });
      const buyLayout = await assertNoSwapOverflow(page, width);
      await page.screenshot({ path: path.join(output, `main-buy-${width}.png`), fullPage: true });
      checks.normalBuyQuote = checks.fourRequiredPools = checks.routeDetails = true;
      const coreHtml = await page.locator('#treeNormalSwap').innerHTML();
      assert.doesNotMatch(coreHtml, /https?:[^"\s]*(?:netlify\.app|vercel\.app|chatgpt\.site)/i);
      checks.canonicalLinks = true;
      assert.equal(await page.locator('#treeNormalSwap input[type="radio"],#treeNormalSwap select').count(), 0);
      checks.noRouteSelectors = true;
      assert.match(await page.locator('#previewNote').innerText(), /Aftermath routes are available/);
      const coverageStyle = await page.locator('#treeNormalSwap .coverage-section .section-note').evaluate(element => {
        const style = getComputedStyle(element);
        return { textTransform: style.textTransform, borderWidth: style.borderTopWidth, backgroundColor: style.backgroundColor, padding: style.padding };
      });
      assert.equal(coverageStyle.textTransform, 'none'); assert.equal(coverageStyle.borderWidth, '0px');
      assert.equal(coverageStyle.backgroundColor, 'rgba(0, 0, 0, 0)'); assert.equal(coverageStyle.padding, '0px');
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
      await paceQuoteCase(`main-sell-${width}`);
      await page.locator('#sellDirection').click();
      assert.equal(await page.locator('#amountInput').inputValue(), '');
      const sell = await enterQuote(page, { mode: 'wallet-swap', tokenIn: TREE, raw: '12500000000', value: '12500' }, { caseName: `main-sell-${width}` });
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
      report.observations.push({ width, buy, sell, buyLayout, sellLayout, v3Layout, coverageStyle, sharedWorkspaceMovedAndReturned: true });
    } finally { await context.close(); }
  }
  checks.mobileLayout = true;
  // Standalone preview is checked separately. An ordinary 10 SUI buy stays an
  // automatic simulation quote and does not acquire main-page permissions.
  const { context, page } = await makePage(375);
  try {
    await paceQuoteCase('bounded-preview-375');
    // On the prepared candidate the standalone page itself starts its 10 SUI
    // automatic quote. Observe that request; do not race it with another fill.
    assert.notEqual(base.origin, 'https://tree-token.xyz', 'Run candidate compatibility checks against the prepared candidate.');
    const quote = await enterQuote(page, { mode: 'automatic', tokenIn: SUI, raw: '10000000000', value: '10' }, {
      caseName: 'bounded-preview-375', firstTrigger: () => page.goto(new URL('/dapp/swap-preview/', base).href,
        { waitUntil: 'domcontentloaded', timeout: 60_000 }),
    });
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
  clearTimeout(runTimer);
  await fs.writeFile(path.join(output, 'browser-checks.json'), JSON.stringify(report, null, 2) + '\n');
  await browser.close();
  console.log(JSON.stringify({ passed: report.passed, sourceCommit: report.sourceCommit, widths: report.widths,
    checks: report.checks, errors: report.errors.length, output }));
}
