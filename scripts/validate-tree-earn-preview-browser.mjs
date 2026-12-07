/** Actual candidate navigation checks. Never connects a wallet or submits funds. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BROWSER_CHECKS, BROWSER_WIDTHS, PREVIEW_PATH } from './release-tree-earn-preview.mjs';

const base = new URL(process.env.TREE_EARN_PREVIEW_BASE_URL || '');
assert.ok(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname));
const directory = path.resolve(process.env.EVIDENCE_DIR || '.tree-earn-preview-browser');
await fs.mkdir(directory, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.TREE_BROWSER_PROXY ? { server: process.env.TREE_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const report = {
  schemaVersion: 1,
  sourceCommit: process.env.TREE_EARN_PREVIEW_SOURCE_COMMIT || null,
  candidateId: process.env.TREE_EARN_PREVIEW_CANDIDATE_ID || null,
  baseUrl: base.origin,
  pagePath: PREVIEW_PATH,
  checkedAt: new Date().toISOString(),
  ok: false, results: [], walletConnected: false, signatureRequested: false, transactionSubmitted: false, errors: [],
};
const fail = (error, width) => report.errors.push({ width, message: error?.stack || String(error) });

try {
  for (const width of BROWSER_WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const row = { width, ok: false, checks: Object.fromEntries(BROWSER_CHECKS.map((key) => [key, false])) };
    report.results.push(row);
    page.on('pageerror', (error) => fail(error, width));
    page.on('dialog', async (dialog) => { fail(new Error(`Unexpected dialog: ${dialog.message()}`), width); await dialog.dismiss(); });
    await context.route('**/*', async (route) => {
      const request = route.request();
      if (/\/ExecuteTransaction(?:$|[?\/])|\/executeTransaction(?:Block)?(?:$|[?\/])/i.test(request.url())
        || /"method"\s*:\s*"sui_executeTransactionBlock"/.test(request.postData() || '')) {
        report.transactionSubmitted = true;
        fail(new Error('A forbidden transaction broadcast was attempted.'), width);
        return route.abort();
      }
      return route.continue();
    });
    await page.addInitScript(() => {
      window.__earnTestObservation = { walletCalls: 0, signatureCalls: 0, positionViewClicks: 0, signedControlClicks: 0 };
      for (const [key, counter] of [['openWalletManager', 'walletCalls'], ['signAndExecuteTransactionBlock', 'signatureCalls']]) {
        let saved;
        Object.defineProperty(window, key, { configurable: true, get: () => saved,
          set(fn) { saved = typeof fn === 'function' ? function (...args) { window.__earnTestObservation[counter]++; return fn.apply(this, args); } : fn; } });
      }
      document.addEventListener('click', (event) => {
        if (event.target.closest('#earnPositionsTab,[data-v3-tab="positions"],#victoryLocksTab')) window.__earnTestObservation.positionViewClicks++;
        if (event.target.closest('#earnZapAction,#earnStakeExisting,#earnClaimVictory,#victoryLockAction,#victoryClaimRewards,#victoryClaimSui,#victoryReinvestAction,#earnV3ZapAction,#earnV2ExitSubmit,[data-victory-unlock],[data-v3-remove-submit],[data-v3-claim-all-submit]')) window.__earnTestObservation.signedControlClicks++;
      }, true);
    });
    try {
      const response = await page.goto(new URL(PREVIEW_PATH, base).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
      assert.equal(response.status(), 200, 'Review page must be delivered successfully.');
      await page.locator('#earnWorkspace[data-ready="true"]').waitFor({ timeout: 45000 });
      await page.locator('#earnWorkspace[data-native-ready="true"]').waitFor({ timeout: 45000 });
      await page.locator('[data-v3-tab="positions"][aria-selected="true"]').waitFor({ state: 'attached', timeout: 45000 });
      const original = await page.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
        window.__earnNativeNodes = Object.fromEntries(['earn', 'v3', 'victory', 'victoryLockList', 'v3PositionList'].map((id) => [id, document.getElementById(id)]));
        return { unique: new Set(ids).size === ids.length, nativeClicks: window.__earnTestObservation.positionViewClicks,
          category: document.body.dataset.earnCategory, view: document.body.dataset.earnView };
      });
      assert.ok(original.unique, 'IDs remain unique.');
      assert.equal(await page.locator('.earn-category-tabs [role="tab"]').count(), 4);
      const tabLabels = await page.locator('[data-earn-tab]').evaluateAll((nodes) => nodes.map((node) => node.dataset.earnTab));
      assert.deepEqual(tabLabels, ['all', 'v2', 'v3', 'victory']);
      for (const [category, words] of [['all', ['All', 'positions']], ['v2', ['Classic', 'liquidity', 'V2']], ['v3', ['Price-range', 'liquidity', 'V3']], ['victory', ['VICTORY', 'locks']]]) {
        const label = await page.locator(`[data-earn-tab="${category}"]`).innerText();
        for (const word of words) assert.ok(label.includes(word), `${category} has a descriptive label.`);
      }
      const tabGeometry = await page.locator('.earn-category-tabs [role="tab"]').evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect(); return { left: box.left, right: box.right, width: box.width, height: box.height };
      }));
      assert.ok(tabGeometry.every((box) => box.left >= 0 && box.right <= width && box.width > 45 && box.height >= 44));
      row.checks.fourTabs = true;
      assert.equal(original.category, 'all');
      assert.equal(original.view, 'positions');
      assert.equal(await page.locator('.earn-category-group:visible').count(), 3);
      assert.equal(await page.locator('#earnPositionsTab').getAttribute('aria-selected'), 'true', 'V2 opens on existing positions.');
      assert.equal(await page.locator('#victoryLocksTab').getAttribute('aria-selected'), 'true', 'VICTORY opens on existing locks.');
      assert.equal(await page.locator('#earnExplore').isVisible(), false);
      assert.equal(await page.locator('#earnManageBar').isVisible(), false);
      assert.ok(await page.locator('#earnCategoryDescription').isVisible());
      assert.match(await page.locator('#earnAddPosition').innerText(), /Explore earning options/);
      assert.equal(await page.locator('#earnWorkspaceGuide').getAttribute('open'), null, 'Help starts collapsed.');
      await page.locator('#earnWorkspaceGuide > summary').click();
      assert.ok(await page.locator('#earnWorkspaceGuide').evaluate((node) => node.open));
      assert.match(await page.locator('#earnWorkspaceGuide').innerText(), /claim/i);
      assert.match(await page.locator('#earnWorkspaceGuide').innerText(), /reinvest/i);
      await page.locator('#earnWorkspaceGuide > summary').click();
      row.checks.positionsDefault = true;

      await page.locator('[data-earn-tab="victory"]').click();
      const lockList = page.locator('#earnVictoryLocksDisclosure');
      assert.equal(await lockList.evaluate(node => node.open), false, 'The full lock list starts collapsed.');
      assert.match(await page.locator('#earnVictoryPrincipal').innerText(), /—/, 'Disconnected principal is unknown, not a zero or an invented balance.');
      // Disconnected position cards stay concealed behind the connection prompt.
      // Inspect structure and invoke only the audited nonfinancial controls here;
      // connected geometry is covered separately by the inert 58-lock fixture.
      row.connectedLayoutExercised = false;
      assert.equal(await page.locator('#victoryMyLockCount').count(), 1);
      for (const id of ['victoryClaimRewards', 'victoryClaimSui']) {
        assert.equal(await page.locator('#' + id).count(), 1);
        assert.equal(await page.locator('#' + id).evaluate(node => Boolean(node.closest('#earnVictoryLocksDisclosure'))), false);
      }
      assert.equal(await page.evaluate(() => Boolean(document.getElementById('earnVictoryRewardCards')
        .compareDocumentPosition(document.getElementById('earnVictoryLocksDisclosure')) & Node.DOCUMENT_POSITION_FOLLOWING)), true, 'Claim cards precede the expandable list.');
      await lockList.locator(':scope > summary').evaluate(node => node.click());
      assert.equal(await lockList.evaluate(node => node.open), true);
      await page.locator('[data-earn-tab="v2"]').click();
      await page.locator('[data-earn-tab="victory"]').click();
      assert.equal(await lockList.evaluate(node => node.open), true, 'Navigation preserves the chosen disclosure state.');
      await lockList.locator(':scope > summary').evaluate(node => node.click());
      row.checks.victoryOverview = true;

      for (const category of ['v2', 'v3']) {
        await page.locator('[data-earn-tab="victory"]').click();
        await page.locator(`[data-victory-source="${category}"]`).evaluate(node => node.click());
        assert.equal(await page.locator('body').getAttribute('data-earn-category'), category, 'Native rewards shortcut selects the specific liquidity tab.');
        assert.equal(await page.locator('body').getAttribute('data-earn-view'), 'positions');
      }
      assert.equal(await page.evaluate(() => window.__earnTestObservation.positionViewClicks), original.nativeClicks, 'Native reward shortcuts do not reload position modules.');
      row.checks.rewardShortcuts = true;
      await page.locator('[data-earn-tab="v2"]').click();
      assert.equal(await page.locator('#earnV2ManageLiquidity').count(), 1);
      await page.locator('#earnV2ExitAction').waitFor({ state: 'attached', timeout: 45000 });
      assert.equal(await page.locator('#earnV2ExitPanel').evaluate(node => node.hidden), true, 'V2 exit controls start collapsed.');
      await page.locator('#earnV2ManageLiquidity').evaluate(node => node.click());
      assert.equal(await page.locator('#earnV2ExitPanel').evaluate(node => node.hidden), false);
      assert.equal(await page.locator('#earnV2ManageLiquidity').getAttribute('aria-expanded'), 'true');
      await page.locator('#earnV2ManageLiquidity').evaluate(node => node.click());
      assert.equal(await page.locator('#earnV2ExitPanel').evaluate(node => node.hidden), true);
      row.checks.v2Management = true;
      await page.locator('[data-earn-tab="all"]').click();

      for (const category of ['v2', 'v3', 'victory', 'all', 'v3', 'all']) {
        await page.locator(`[data-earn-tab="${category}"]`).click();
        const shown = await page.locator('.earn-category-group:visible').evaluateAll((nodes) => nodes.map((node) => node.dataset.earnCategory));
        assert.deepEqual(shown, category === 'all' ? ['v2', 'v3', 'victory'] : [category]);
      }
      const retained = await page.evaluate(() => ({
        identity: Object.entries(window.__earnNativeNodes).every(([id, node]) => document.getElementById(id) === node),
        nativeClicks: window.__earnTestObservation.positionViewClicks,
      }));
      assert.ok(retained.identity, 'Native delegated action/list nodes retain identity.');
      assert.equal(retained.nativeClicks, original.nativeClicks, 'Filtering must not reload native position views.');
      for (const category of ['v2', 'v3', 'victory']) {
        await page.locator(`[data-earn-show="${category}"]`).click();
        assert.equal(await page.locator('body').getAttribute('data-earn-category'), category);
        assert.equal(await page.evaluate(() => document.activeElement?.id), 'earnCategoryPanel');
        assert.ok(await page.locator('#earnCategoryDescription').isVisible());
      }
      assert.equal(await page.evaluate(() => window.__earnTestObservation.positionViewClicks), original.nativeClicks, 'Reward navigation reuses the position views.');
      await page.locator('[data-earn-tab="all"]').click();
      row.checks.filters = true;

      await page.locator('[data-earn-tab="all"]').focus();
      for (const [key, expected] of [['ArrowRight', 'v2'], ['End', 'victory'], ['ArrowRight', 'all'], ['ArrowLeft', 'victory'], ['Home', 'all']]) {
        await page.keyboard.press(key);
        assert.equal(await page.locator('[data-earn-tab][aria-selected="true"]').getAttribute('data-earn-tab'), expected);
        assert.equal(await page.evaluate(() => document.activeElement?.dataset.earnTab), expected);
      }
      assert.equal(await page.locator('[data-earn-tab][tabindex="0"]').count(), 1);
      row.checks.keyboard = true;

      await page.locator('#earnAddPosition').click();
      assert.ok(await page.locator('#earnExplore').isVisible());
      assert.equal(await page.locator('.earn-opportunity').count(), 3);
      assert.equal(await page.locator('#earnCategoryPanel').isVisible(), false);
      assert.equal(await page.locator('#earnCategoryDescription').isVisible(), false);
      assert.equal(await page.locator('.earn-opportunity').evaluateAll((cards) => cards.every((card) => card.querySelector('dl'))), true, 'All opportunities use comparable information.');
      row.checks.explore = true;
      await page.locator('#earnCloseExplore').click();
      assert.equal(await page.locator('#earnExplore').isVisible(), false);
      assert.ok(await page.locator('#earnCategoryDescription').isVisible());
      assert.equal(await page.locator('.earn-category-group:visible').count(), 3);

      // These controls open existing forms. Do not click their financial actions.
      for (const [category, selector] of [['v2', '#earnZapAmount'], ['v3', '#earnV3ZapAmount'], ['victory', '#victoryLockAmount'], ['reinvest', '#victoryReinvestAmount']]) {
        await page.locator('#earnAddPosition').click();
        await page.locator(`#earnExplore [data-earn-open="${category}"]`).click();
        assert.equal(await page.locator('body').getAttribute('data-earn-view'), 'manage');
        assert.ok(await page.locator(selector).isVisible(), `${category} opens its original form.`);
        await page.locator('#earnBackToPositions').click();
        assert.equal(await page.locator('body').getAttribute('data-earn-view'), 'positions');
        assert.equal(await page.locator('.earn-category-group:visible').count(), 3);
      }
      row.checks.backToPositions = true;
      const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert.ok(overflow.scroll <= overflow.viewport + 1, `No document overflow: ${JSON.stringify(overflow)}`);
      row.checks.noOverflow = true;
      const observations = await page.evaluate(() => ({ ...window.__earnTestObservation,
        connected: Boolean(window.playerAddress || window.currentAccount),
        walletDialog: Boolean(document.querySelector('#treeWalletDialog[open]')),
        idsUnique: (() => { const ids = [...document.querySelectorAll('[id]')].map((node) => node.id); return ids.length === new Set(ids).size; })(),
      }));
      report.walletConnected ||= observations.connected || observations.walletCalls > 0 || observations.walletDialog;
      report.signatureRequested ||= observations.signatureCalls > 0 || observations.signedControlClicks > 0;
      assert.equal(report.walletConnected, false);
      assert.equal(report.signatureRequested, false);
      assert.equal(report.transactionSubmitted, false);
      assert.ok(observations.idsUnique);
      row.checks.noTransactionRequests = true;
      row.observations = observations;
      row.ok = Object.values(row.checks).every(Boolean);
      await page.screenshot({ path: path.join(directory, `earn-all-${width}.png`), fullPage: true });
      await page.locator('#earnAddPosition').click();
      await page.screenshot({ path: path.join(directory, `earn-explore-${width}.png`), fullPage: true });
    } catch (error) {
      fail(error, width);
      await page.screenshot({ path: path.join(directory, `earn-failed-${width}.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
  }
  report.ok = report.errors.length === 0 && report.results.length === BROWSER_WIDTHS.length && report.results.every((row) => row.ok);
} finally {
  await browser.close();
  await fs.writeFile(path.join(directory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ ok: report.ok, results: report.results, errors: report.errors }));
}
if (!report.ok) process.exitCode = 1;
