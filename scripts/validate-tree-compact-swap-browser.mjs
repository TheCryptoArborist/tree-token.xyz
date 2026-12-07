/** Actual candidate UI checks. No wallet connection, simulation or transaction. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BROWSER_CHECKS } from './release-tree-compact-swap.mjs';
import { SUI, TREE, QUOTE_CHECK_LIMITS, checkQuoteWithAvailabilityRefresh,
  assertFreshBrowserQuote, formattedQuoteOutput } from './tree-swap-browser-quotes.mjs';

const base = new URL(process.env.TREE_COMPACT_SWAP_BASE_URL || '');
assert.ok(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname), 'Use the prepared HTTPS candidate.');
const output = path.resolve(process.env.TREE_COMPACT_SWAP_BROWSER_OUT || '.tree-compact-swap-browser');
await fs.mkdir(output, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.TREE_BROWSER_PROXY ? { server: process.env.TREE_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const checks = Object.fromEntries(BROWSER_CHECKS.map(key => [key, false]));
const report = { sourceCommit: process.env.TREE_COMPACT_SWAP_SOURCE_COMMIT || null, candidate: base.origin,
  testedAt: new Date().toISOString(), widths: [], checks, walletConnected: false, signatureRequested: false,
  transactionSubmitted: false, errors: [], observations: [], quoteAttempts: [], pacing: [], quoteCheckLimits: QUOTE_CHECK_LIMITS,
  behavioralWalletEvidence: { tested: false,
    reason: 'This actual candidate check uses no wallet or receipt fixture. Isolated mocked UI behavior is recorded separately.' } };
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
async function inspectSharedTheme(page) {
  const theme = await page.evaluate(() => {
    const keys = ['--bg', '--panel', '--panel-soft', '--text', '--muted', '--cyan', '--green', '--line'];
    const documentStyle = getComputedStyle(document.documentElement);
    const swapStyle = getComputedStyle(document.getElementById('treeNormalSwap'));
    const tokens = style => Object.fromEntries(keys.map(key => [key, style.getPropertyValue(key).trim()]));
    const styleFor = selector => {
      const node = document.querySelector(selector), style = getComputedStyle(node);
      return { backgroundColor: style.backgroundColor, backgroundImage: style.backgroundImage,
        color: style.color, borderColor: style.borderTopColor };
    };
    const normalized = Object.fromEntries(keys.map(key => {
      const probe = document.createElement('span');
      probe.hidden = true; probe.style.color = documentStyle.getPropertyValue(key);
      document.body.append(probe); const color = getComputedStyle(probe).color; probe.remove();
      return [key, color];
    }));
    return { documentTokens: tokens(documentStyle), swapTokens: tokens(swapStyle), normalized,
      swapAction: styleFor('#simulateButton'), limitAction: styleFor('#limitCreate'),
      swapCard: styleFor('#treeNormalSwap > .swap-card'), modal: styleFor('#mainRouteDialog'),
      modalHeading: styleFor('#mainRouteDialog .main-route-dialog-heading'),
      selectedComparison: document.querySelector('#routeComparison .comparison-card.is-selected')
        ? styleFor('#routeComparison .comparison-card.is-selected') : null };
  });
  for (const [key, value] of Object.entries(theme.documentTokens)) {
    assert.ok(value, 'Missing shared Command Center token: ' + key);
    assert.equal(theme.swapTokens[key], value, 'Swap must inherit the shared Command Center token: ' + key);
  }
  assert.equal(theme.swapAction.backgroundImage, theme.limitAction.backgroundImage,
    'The main Swap action must match the existing Limit action gradient.');
  assert.equal(theme.swapAction.color, theme.limitAction.color,
    'The main Swap action must match the existing Limit action text.');
  assert.match(theme.swapAction.backgroundImage, /rgb\(53, 242, 140\).*rgb\(32, 207, 167\)/);
  assert.equal(theme.swapAction.color, 'rgb(2, 18, 11)');
  assert.equal(theme.modal.color, theme.normalized['--text']);
  const surfaces = [theme.swapCard, theme.modal, theme.modalHeading, theme.selectedComparison].filter(Boolean);
  for (const surface of surfaces) {
    const palette = Object.values(surface).join(' ');
    assert.doesNotMatch(palette,
      /(?:rgb|rgba)\((?:20, 40, 30|11, 24, 17|16, 35, 25|12, 27, 20|232, 211, 140|197, 169, 86|232, 206, 128)(?:\)|,)/,
      'A main swap or Route dialog surface still uses the previous forest/gold palette.');
  }
  const modalBackground = theme.modal.backgroundColor + ' ' + theme.modal.backgroundImage;
  assert.ok(['--bg', '--panel', '--panel-soft'].some(key => modalBackground.includes(theme.normalized[key])),
    'The Route dialog must use a shared navy/black surface.');
  checks.sharedTheme = true;
  return theme;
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
    observedAt, attempt: result.attempt, numericLayout, candidateCount: quote.gasCandidates.length,
    comparisons: [quote.selectedPlan, ...quote.gasCandidates.filter(plan => plan.id !== quote.selectedPlan.id)]
      .map(plan => ({ amountOut: plan.amountOut, output: formattedQuoteOutput({ ...quote, selectedPlan: plan }) + ' ' + (tokenIn === SUI ? 'TREE' : 'SUI') })) };
}

async function inspectCompactDefault(page, width) {
  assert.equal(await page.locator('#tradeDetails').evaluate(el => el.open), false);
  assert.equal(await page.locator('#mainReceiptDetails').evaluate(el => el.open), false);
  assert.equal(await page.locator('#mainRouteDialog').evaluate(el => el.open), false);
  assert.equal(await page.locator('#mainRouteButton').getAttribute('aria-haspopup'), 'dialog');
  assert.equal(await page.locator('#mainRouteButton').getAttribute('aria-controls'), 'mainRouteDialog');
  assert.equal(await page.locator('#mainRouteButton').evaluate(el => el.previousElementSibling?.id), 'simulateButton');
  assert.equal(await page.locator('#allocationDetails').isVisible(), false);
  assert.equal(await page.locator('#routeComparison').isVisible(), false);
  assert.equal(await page.locator('#testReview').isVisible(), false);
  assert.equal(await page.locator('#approveSwapButton').isEnabled(), false);
  checks.compactDefault = checks.receiptCollapsed = checks.separateWalletApproval = true;
  const button = await page.locator('#simulateButton').innerText();
  assert.match(button, /connect wallet/i, 'The disconnected main action must connect before approval.');
  const layout = await assertNoSwapOverflow(page, width);
  const cardHeight = await page.locator('#treeNormalSwap > .swap-card').evaluate(el => Math.round(el.getBoundingClientRect().height));
  const theme = await inspectSharedTheme(page);
  return { ...layout, cardHeight, mainAction: button, tradeDetailsOpen: false, receiptDisclosureOpen: false, routeDialogOpen: false, theme };
}
async function inspectComparison(page, width, quote, direction) {
  await page.locator('#mainRouteButton').click();
  const dialog = page.locator('#mainRouteDialog');
  await dialog.waitFor({ state: 'visible', timeout: 5000 });
  assert.equal(await dialog.evaluate(el => el.open), true);
  assert.match(await page.locator('#mainRouteTitle').innerText(), /^Route comparison$/i);
  assert.equal(await page.locator('#routeComparison').getAttribute('data-comparison-state'), 'quoted');
  const cards = page.locator('#routeComparison .comparison-card');
  assert.equal(await cards.count(), quote.candidateCount);
  assert.match(await cards.first().getAttribute('class'), /is-selected/);
  assert.equal(await page.locator('#routeComparison .comparison-card.is-selected').count(), 1);
  const outputs = await page.locator('#routeComparison .comparison-receive strong').allTextContents();
  assert.deepEqual(outputs, quote.comparisons.map(row => row.output), 'Each displayed alternative must match the actual quoted candidate.');
  for (let index = 0; index < await cards.count(); index++) {
    const card = cards.nth(index);
    for (const venue of ['Cetus', 'Turbos', 'SuiDEX V2', 'SuiDEX V3']) assert.match(await card.innerText(), new RegExp(venue, 'i'));
    assert.match(await card.locator('.comparison-cost-note').innerText(), /^Network cost not measured$/);
  }
  assert.match(await page.locator('#routeComparison .comparison-description').innerText(), /network cost has not been compared yet/i);
  assert.equal(await page.locator('#routeComparison .comparison-metrics').count(), 0);
  assert.equal(await page.locator('#routeComparison button,#routeComparison input,#routeComparison select').count(), 0);
  assert.match(await page.locator('#routeComparison .comparison-footnote').innerText(), /Aftermath is optional/i);
  checks.honestComparison = checks.fourRequiredPools = checks.aftermathOptional = checks.noRouteSelectors = true;
  assert.equal(await page.locator('#mainAllocationDetails').evaluate(el => el.open), false);
  assert.equal(await page.locator('#mainCoverageDetails').evaluate(el => el.open), false);
  const layout = await dialog.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom,
      width: rect.width, height: rect.height, viewportWidth: innerWidth, viewportHeight: innerHeight,
      scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight };
  });
  assert.ok(layout.left >= -1 && layout.right <= width + 1 && layout.top >= -1 && layout.bottom <= 901, JSON.stringify(layout));
  assert.ok(layout.scrollWidth <= layout.clientWidth + 1, 'Route dialog has horizontal overflow.');
  const theme = await inspectSharedTheme(page);
  await page.screenshot({ path: path.join(output, `route-${direction}-${width}.png`), fullPage: false });
  await page.locator('#mainAllocationDetails > summary').click();
  for (const venue of ['Cetus', 'Turbos', 'SuiDEX V2', 'SuiDEX V3'])
    assert.match(await page.locator('#allocationDetails').innerText(), new RegExp(venue, 'i'));
  await page.locator('#mainAllocationDetails > summary').click();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'mainRouteButton', 'Escape must return focus to Route.');
  await page.locator('#mainRouteButton').click();
  await dialog.waitFor({ state: 'visible' });
  await page.locator('#mainRouteClose').click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'mainRouteButton', 'Close must return focus to Route.');
  checks.routeComparisonToggle = true;
  await page.locator('#tradeDetails > summary').click();
  assert.equal(await page.locator('#tradeDetails').evaluate(el => el.open), true);
  assert.equal(await page.locator('#networkCost').innerText(), 'Connect wallet to estimate');
  assert.match(await page.locator('#tradeDetails .swap-facts').innerText(), /Slippage tolerance\s+1%/);
  await page.locator('#tradeDetails > summary').click();
  assert.equal(await page.locator('#tradeDetails').evaluate(el => el.open), false);
  checks.tradeDetailsToggle = checks.gasDisclosure = true;
  await auditNoWallet(page);
  return { layout, theme, candidateCount: quote.candidateCount, outputs, selectedFirst: true,
    costsMeasured: false, escapeReturnsFocus: true, closeReturnsFocus: true };
}

try {
  for (const width of [375, 1280]) {
    const { context, page } = await makePage(width);
    try {
      await page.goto(new URL('/dapp/#swap', base).href, { waitUntil: 'domcontentloaded', timeout: 60_000 });
      await page.locator('#treeNormalSwap[data-tree-swap-mode="live"]').waitFor({ state: 'visible', timeout: 45_000 });
      await page.waitForFunction(() => document.getElementById('simulateButton')?.textContent === 'Connect wallet'
        && document.getElementById('simulateButton').disabled);
      assert.equal(await page.locator('#amountInput').inputValue(), '');
      assert.equal(await page.locator('#buyDirection').getAttribute('aria-pressed'), 'true');
      checks.pageLoaded = true;
      await paceQuoteCase(`main-buy-${width}`);
      const buy = await enterQuote(page, { mode: 'wallet-swap', tokenIn: SUI, raw: '1250000000', value: '1.25' }, { caseName: `main-buy-${width}` });
      const buyLayout = await inspectCompactDefault(page, width);
      await page.screenshot({ path: path.join(output, `main-buy-${width}.png`), fullPage: true });
      const buyComparison = await inspectComparison(page, width, buy, 'buy');
      checks.normalBuyQuote = true;
      const coreHtml = await page.locator('#treeNormalSwap').innerHTML();
      assert.doesNotMatch(coreHtml, /https?:[^"\s]*(?:netlify\.app|vercel\.app|chatgpt\.site)/i);
      checks.canonicalLinks = true;
      if (base.origin !== 'https://tree-token.xyz') assert.equal(await page.locator('#approveSwapButton').isVisible(), false);
      checks.canonicalExecutionGate = true;
      for (const section of ['limit', 'earn', 'v3', 'victory', 'stats', 'removed', 'leaderboard', 'documents'])
        assert.equal(await page.locator(`#${section}`).count(), 1, section);
      checks.otherMainSectionsPreserved = true;
      await paceQuoteCase(`main-sell-${width}`);
      await page.locator('#sellDirection').click();
      assert.equal(await page.locator('#amountInput').inputValue(), '');
      const sell = await enterQuote(page, { mode: 'wallet-swap', tokenIn: TREE, raw: '12500000000', value: '12500' }, { caseName: `main-sell-${width}` });
      const sellLayout = await inspectCompactDefault(page, width);
      await page.screenshot({ path: path.join(output, `main-sell-${width}.png`), fullPage: true });
      const sellComparison = await inspectComparison(page, width, sell, 'sell');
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
      report.observations.push({ width, buy, sell, buyLayout, sellLayout, buyComparison, sellComparison,
        v3Layout, sharedWorkspaceMovedAndReturned: true });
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
