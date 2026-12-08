/** Actual V2 both-token candidate and preserved dApp checks; no wallet interaction or funds. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BROWSER_CHECKS, BROWSER_WIDTHS, MAIN_PATH } from './release-tree-earn-v2-add.mjs';
import { ARBORETUM_SNIPPET } from './stats-market-delivery.mjs';

// The unchanged production HTML stores this exact /play-only script, and
// Netlify inserts one additional identical copy at delivery. Validate both
// copies before excluding only that inherited ID from application uniqueness.
async function inspectDOMIdentity(page) {
  const identity = await page.evaluate(expectedSnippet => {
    const nodes = [...document.querySelectorAll('[id]')];
    const inheritedId = 'tree-arcade-arboretum-link';
    const copies = nodes.filter(node => node.id === inheritedId);
    const inheritedSnippet = {
      id: inheritedId,
      copies: copies.length,
      matchingCopies: copies.filter(node => node.tagName === 'SCRIPT' && node.parentElement === document.body && node.outerHTML === expectedSnippet).length,
    };
    inheritedSnippet.verified = inheritedSnippet.copies === 2 && inheritedSnippet.matchingCopies === 2;
    const appNodes = inheritedSnippet.verified ? nodes.filter(node => node.id !== inheritedId) : nodes;
    const ids = appNodes.map(node => node.id);
    const duplicateIds = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))].map(id => ({
      id,
      nodes: appNodes.filter(node => node.id === id).map(node => ({
        tag: node.tagName,
        parentId: node.parentElement?.id || null,
        panelId: node.closest('.app-panel')?.id || null,
        html: node.outerHTML.slice(0, 700),
      })),
    }));
    return { unique: new Set(ids).size === ids.length, duplicateIds, inheritedSnippet };
  }, ARBORETUM_SNIPPET);
  assert.equal(identity.inheritedSnippet.verified, true, `Inherited delivery snippet changed: ${JSON.stringify(identity.inheritedSnippet)}`);
  return identity;
}

async function assertTopNav(page, href) {
  // The preserved app also has an old scroll observer. Wait for a complete
  // render frame and verify that it cannot overwrite the router's highlight.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const selected = await page.locator('.app-nav a[aria-selected="true"]').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  const highlighted = await page.locator('.app-nav a.active').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  assert.deepEqual(selected, [href], `${href} is the one accessible top-level selection.`);
  assert.deepEqual(highlighted, [href], `${href} is also the one visually highlighted top-level selection.`);
}

async function checkV2DepositChoices(page, row, width, directory) {
  const both = page.locator('#earnV2ModeBoth'), zap = page.locator('#earnV2ModeZap');
  await page.locator('#earnV2DepositChooser[role="tablist"]').waitFor({ state: 'visible', timeout: 45000 });
  assert.equal(await both.getAttribute('role'), 'tab');
  assert.equal(await zap.getAttribute('role'), 'tab');
  assert.equal(await both.getAttribute('aria-selected'), 'true', 'Add both tokens is the initial V2 deposit choice.');
  assert.equal(await zap.getAttribute('aria-selected'), 'false');
  assert.match(await both.innerText(), /both/i);
  assert.match(await zap.innerText(), /zap/i);
  assert.equal(await page.locator('#earnV2AddBothPanel').getAttribute('role'), 'tabpanel');
  assert.ok(await page.locator('#earnV2AddBothPanel').isVisible());
  assert.equal(await page.locator('#earnV2ZapModePanel').isVisible(), false);
  assert.equal(await page.locator('#earnZapAmount').isVisible(), false);
  assert.equal(await page.locator('#earnV2AddSlippage').count(), 1);

  const sui = page.locator('#earnV2AddSuiAmount'), tree = page.locator('#earnV2AddTreeAmount');
  await sui.locator('..').click({ position: { x: 3, y: 3 } });
  assert.equal(await sui.evaluate(input => document.activeElement === input), true);
  await page.keyboard.type('0.01');
  await page.waitForFunction(() => document.getElementById('earnV2AddSuiAmount').value === '0.01'
    && Number(document.getElementById('earnV2AddTreeAmount').value) > 0, null, { timeout: 60000 });
  await page.locator('#earnV2AddQuoteSummary').waitFor({ state: 'visible', timeout: 60000 });
  const fromSui = { sui: await sui.inputValue(), tree: await tree.inputValue() };
  assert(Number.isFinite(Number(fromSui.tree)) && Number(fromSui.tree) > 0);
  await tree.locator('..').locator('span').click();
  assert.equal(await tree.evaluate(input => document.activeElement === input), true);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('100');
  await page.waitForFunction(() => document.getElementById('earnV2AddTreeAmount').value === '100'
    && Number(document.getElementById('earnV2AddSuiAmount').value) > 0
    && Number(document.getElementById('earnV2AddSuiAmount').value) !== 0.01, null, { timeout: 60000 });
  const fromTree = { sui: await sui.inputValue(), tree: await tree.inputValue() };
  assert(Number.isFinite(Number(fromTree.sui)) && Number(fromTree.sui) > 0);
  assert.ok(await page.locator('#earnV2AddQuoteSummary').isVisible());
  row.v2PublicQuotes = { fromSui, fromTree, source: 'actual-candidate-public-pool-read', walletConnected: false };
  row.checks.v2PairedQuote = true;
  for (const id of ['earnV2AddSuiBalance', 'earnV2AddTreeBalance']) {
    const text = await page.locator('#' + id).innerText();
    assert.match(text, /connect wallet/i, 'Disconnected balance must remain unknown.');
    assert(!/\b0(?:\.0+)?\s*(?:SUI|TREE)\b/.test(text), 'A disconnected balance cannot be presented as zero.');
  }
  assert.match(await page.locator('#earnV2AddAction').innerText(), /connect wallet/i);
  row.checks.v2BalancesDisconnected = true;
  await page.screenshot({ path: path.join(directory, `v2-both-tokens-${width}.png`), fullPage: true });

  await zap.click();
  assert.equal(await zap.getAttribute('aria-selected'), 'true');
  assert.equal(await both.getAttribute('aria-selected'), 'false');
  assert.ok(await page.locator('#earnV2ZapModePanel').isVisible());
  assert.equal(await page.locator('#earnV2AddBothPanel').isVisible(), false);
  assert.ok(await page.locator('#earnZapAmount').isVisible());
  assert.ok(await page.locator('#earnZapAction').isVisible());
  assert.equal(await page.evaluate(() => ['earnZapAmount', 'earnZapAction'].every(id =>
    document.getElementById(id) === window.__earnNativeNodes[id]
      && document.getElementById('earnV2ZapModePanel').contains(document.getElementById(id)))), true,
  'Zap keeps its original input/action nodes and existing handlers.');
  await page.screenshot({ path: path.join(directory, `v2-preserved-zap-${width}.png`), fullPage: true });
  await both.click();
  assert.ok(await page.locator('#earnV2AddBothPanel').isVisible());
  assert.equal(await page.locator('#earnV2ZapModePanel').isVisible(), false);
  assert.equal(await tree.inputValue(), '100', 'Switching modes retains the entered paired amounts.');
  row.checks.v2DepositModes = true;
  row.checks.v2ZapPreserved = true;

  await both.focus();
  for (const [key, expected] of [['ArrowRight', 'earnV2ModeZap'], ['ArrowLeft', 'earnV2ModeBoth'],
    ['End', 'earnV2ModeZap'], ['Home', 'earnV2ModeBoth']]) {
    await page.keyboard.press(key);
    assert.equal(await page.evaluate(() => document.activeElement?.id), expected);
    assert.equal(await page.locator('#' + expected).getAttribute('aria-selected'), 'true');
  }
  assert.equal(await page.locator('#earnV2DepositChooser [role="tab"][tabindex="0"]').count(), 1);
  row.checks.v2DepositKeyboard = true;
  const geometry = await page.evaluate(() => ({ viewport: innerWidth, scroll: document.documentElement.scrollWidth,
    controls: ['earnV2ModeBoth', 'earnV2ModeZap', 'earnV2AddSuiAmount', 'earnV2AddTreeAmount'].map(id => {
      const r = document.getElementById(id).getBoundingClientRect(); return { id, left: r.left, right: r.right, width: r.width, height: r.height };
    }) }));
  assert(geometry.scroll <= geometry.viewport + 1, 'V2 deposit mode must not overflow the screen.');
  assert(geometry.controls.every(r => r.left >= 0 && r.right <= width && r.width > 40 && r.height >= 40),
    `V2 inputs and mode controls fit the screen: ${JSON.stringify(geometry)}`);
  row.v2Geometry = geometry;
}

const base = new URL(process.env.TREE_EARN_V2_ADD_BASE_URL || '');
assert.ok(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname));
const directory = path.resolve(process.env.EVIDENCE_DIR || '.tree-earn-v2-add-browser');
await fs.mkdir(directory, { recursive: true });
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_PATH || undefined,
  proxy: process.env.TREE_BROWSER_PROXY ? { server: process.env.TREE_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const report = {
  schemaVersion: 1,
  sourceCommit: process.env.TREE_EARN_V2_ADD_SOURCE_COMMIT || null,
  candidateId: process.env.TREE_EARN_V2_ADD_CANDIDATE_ID || null,
  baseUrl: base.origin,
  pagePath: MAIN_PATH,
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
    await context.addInitScript(() => {
      window.__earnTestObservation = { walletCalls: 0, signatureCalls: 0, positionViewClicks: 0, signedControlClicks: 0 };
      for (const [key, counter] of [['openWalletManager', 'walletCalls'], ['signAndExecuteTransactionBlock', 'signatureCalls']]) {
        let saved;
        Object.defineProperty(window, key, { configurable: true, get: () => saved,
          set(fn) { saved = typeof fn === 'function' ? function () {
            window.__earnTestObservation[counter]++;
            throw new Error('Wallet interaction is blocked during canonical Earn browser validation.');
          } : fn; } });
      }
      document.addEventListener('click', (event) => {
        if (event.target.closest('#earnPositionsTab,[data-v3-tab="positions"],#victoryLocksTab')) window.__earnTestObservation.positionViewClicks++;
        if (event.target.closest('#earnV2AddAction,#earnV2AddStakeAction,#earnZapAction,#earnStakeExisting,#earnClaimVictory,#victoryLockAction,#victoryClaimRewards,#victoryClaimSui,#victoryReinvestAction,#earnV3ZapAction,#earnV2ExitSubmit,[data-victory-unlock],[data-v3-remove-submit],[data-v3-claim-all-submit]')) window.__earnTestObservation.signedControlClicks++;
      }, true);
    });
    try {
      const response = await page.goto(new URL(MAIN_PATH, base).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
      assert.equal(response.status(), 200, 'The canonical dApp must be delivered successfully.');
      await page.locator('#earnWorkspace[data-ready="true"]').waitFor({ timeout: 45000 });
      await page.locator('#earnWorkspace[data-native-ready="true"]').waitFor({ timeout: 45000 });
      await page.locator('[data-v3-tab="positions"][aria-selected="true"]').waitFor({ state: 'attached', timeout: 45000 });
      await page.locator('#earnV2DepositChooser').waitFor({ state: 'attached', timeout: 45000 });
      const original = await page.evaluate(() => {
        window.__earnNativeNodes = Object.fromEntries(['earnWorkspace', 'earn', 'v3', 'victory', 'victoryLockList', 'v3PositionList', 'treeSwapWorkspace', 'dappWallet', 'earnZapAmount', 'earnZapAction'].map((id) => [id, document.getElementById(id)]));
        return { nativeClicks: window.__earnTestObservation.positionViewClicks,
          category: document.body.dataset.earnCategory, view: document.body.dataset.earnView };
      });
      Object.assign(original, await inspectDOMIdentity(page));
      row.initialDom = original;
      assert.ok(original.unique, `IDs remain unique: ${JSON.stringify(original.duplicateIds)}`);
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
        await assertTopNav(page, ['all', 'v2'].includes(category) ? '#earn' : `#${category}`);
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
      for (const [category, selector] of [['v2', '#earnV2AddSuiAmount'], ['v3', '#earnV3ZapAmount'], ['victory', '#victoryLockAmount'], ['reinvest', '#victoryReinvestAmount']]) {
        await page.locator('#earnAddPosition').click();
        await page.locator(`#earnExplore [data-earn-open="${category}"]`).click();
        assert.equal(await page.locator('body').getAttribute('data-earn-view'), 'manage');
        assert.ok(await page.locator(selector).isVisible(), `${category} opens its deposit form.`);
        if (category === 'v2') await checkV2DepositChoices(page, row, width, directory);
        await page.locator('#earnBackToPositions').click();
        assert.equal(await page.locator('body').getAttribute('data-earn-view'), 'positions');
        assert.equal(await page.locator('.earn-category-group:visible').count(), 3);
      }
      row.checks.backToPositions = true;

      // The main dApp must retain every original destination. The Earn family
      // shares one outer panel, while V3/VICTORY remain convenient top links.
      const expectedNav = ['#swap', '#limit', '#earn', '#v3', '#victory', '#stats', '#removed', '#leaderboard', '#documents', '/play/profile-studio/'];
      const navHrefs = await page.locator('.app-nav > a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
      assert.deepEqual(navHrefs, expectedNav, 'The existing full dApp navigation is preserved.');
      assert.equal(await page.locator('script[src*="/earn-main/panel-router.js"]').count(), 1);
      assert.equal(await page.locator('script[src^="panel-router.js"],script[src="/dapp/panel-router.js"],script[src*="/earn-preview/panel-router.js"]').count(), 0,
        'Only the coordinated full dApp router is loaded.');
      const navRows = [];
      const recordPanel = async (panelId, category = null) => {
        await page.waitForFunction(({ panelId, category }) => document.body.dataset.activePanel === panelId
          && (!category || document.body.dataset.earnCategory === category), { panelId, category });
        const row = await page.evaluate(() => ({
          path: location.pathname,
          active: document.body.dataset.activePanel,
          visibleTopPanels: [...document.querySelectorAll('main > .app-panel')].filter(node => !node.hidden && getComputedStyle(node).display !== 'none').map(node => node.id),
          viewport: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          mainWidth: document.querySelector('main').getBoundingClientRect().width,
        }));
        assert.equal(row.path, '/dapp/', 'In-page navigation stays in the main dApp.');
        assert.deepEqual(row.visibleTopPanels, [panelId === 'earn' ? 'earnWorkspace' : panelId], 'Exactly one top-level destination is visible.');
        assert.ok(row.scrollWidth <= row.viewport + 1, `No document overflow on ${panelId}: ${JSON.stringify(row)}`);
        navRows.push(row);
      };
      for (const href of ['#swap', '#limit', '#stats', '#removed', '#leaderboard', '#documents']) {
        await page.locator(`.app-nav a[href="${href}"]`).click();
        await recordPanel(href.slice(1));
        await assertTopNav(page, href);
        if (href === '#swap') {
          assert.ok(await page.locator('#treeSwapWorkspace').isVisible());
          assert.equal(await page.locator('#treeSwapWorkspace').evaluate(node => node.parentElement.id), 'treeSwapPrimaryHost');
          assert.equal(await page.locator('#treeNormalSwap').getAttribute('data-tree-swap-mode'), 'live');
          assert.ok(await page.locator('#amountInput').isVisible(), 'The existing compact swap input remains usable.');
          assert.ok(navRows.at(-1).mainWidth <= 480, 'Earn desktop width does not leak into the compact swap.');
          await page.screenshot({ path: path.join(directory, `v2-add-preserved-swap-${width}.png`), fullPage: true });
        }
      }
      const profileHref = await page.locator('.app-nav a[href="/play/profile-studio/"]').getAttribute('href');
      const profileResponse = await context.request.get(new URL(profileHref, base).href, { timeout: 45000 });
      assert.equal(profileResponse.status(), 200, 'The preserved Profile Studio destination is served.');
      assert.match(profileResponse.headers()['content-type'] || '', /text\/html/i);
      row.navigation = navRows;
      row.profileStudio = { path: profileHref, status: profileResponse.status() };
      row.checks.mainNavigation = true;

      // Use real anchor clicks for the top-level aliases. Separately exercise
      // hash navigation without reloading the document, like a bookmarked hash.
      for (const [href, category] of [['#earn', 'all'], ['#v3', 'v3'], ['#victory', 'victory']]) {
        await page.locator(`.app-nav a[href="${href}"]`).click();
        await recordPanel('earn', category);
        await assertTopNav(page, href);
        assert.deepEqual(await page.locator('.earn-category-group:visible').evaluateAll(nodes => nodes.map(node => node.dataset.earnCategory)),
          category === 'all' ? ['v2', 'v3', 'victory'] : [category]);
      }
      for (const [hash, category] of [['#earn-v2', 'v2'], ['#earn-v3', 'v3'], ['#earn-victory', 'victory'], ['#v2', 'v2'], ['#earn-all', 'all']]) {
        await page.evaluate(hash => { location.hash = hash; }, hash);
        await recordPanel('earn', category);
        assert.equal(await page.locator('#earnWorkspace').getAttribute('data-native-ready'), 'true');
        assert.equal(await page.locator('[data-earn-tab][aria-selected="true"]').getAttribute('data-earn-tab'), category);
      }
      const startupAliases = [];
      for (const [hash, category] of [['#earn-v3', 'v3'], ['#victory', 'victory']]) {
        const direct = await context.newPage();
        direct.on('pageerror', error => fail(error, width));
        direct.on('dialog', async dialog => { fail(new Error(`Unexpected direct-link dialog: ${dialog.message()}`), width); await dialog.dismiss(); });
        try {
          const response = await direct.goto(new URL('/dapp/' + hash, base).href, { waitUntil: 'domcontentloaded', timeout: 90000 });
          assert.equal(response.status(), 200);
          await direct.locator('#earnWorkspace[data-native-ready="true"]').waitFor({ timeout: 45000 });
          await direct.waitForFunction(category => document.body.dataset.activePanel === 'earn' && document.body.dataset.earnCategory === category, category);
          assert.deepEqual(await direct.locator('.earn-category-group:visible').evaluateAll(nodes => nodes.map(node => node.dataset.earnCategory)), [category]);
          await assertTopNav(direct, `#${category}`);
          assert.equal(new URL(direct.url()).pathname, '/dapp/');
          const identity = await inspectDOMIdentity(direct);
          assert.ok(identity.unique, `Direct-link IDs remain unique: ${JSON.stringify(identity.duplicateIds)}`);
          const observed = await direct.evaluate(() => ({ ...window.__earnTestObservation, connected: Boolean(window.playerAddress || window.currentAccount) }));
          report.walletConnected ||= observed.connected || observed.walletCalls > 0;
          report.signatureRequested ||= observed.signatureCalls > 0 || observed.signedControlClicks > 0;
          assert.equal(report.walletConnected, false);
          assert.equal(report.signatureRequested, false);
          startupAliases.push({ hash, category, ok: true, inheritedSnippet: identity.inheritedSnippet });
        } finally { await direct.close(); }
      }
      row.startupAliases = startupAliases;
      row.checks.earnAliases = true;

      // Filtering uses pushState. Back/Forward must restore both the outer tab
      // and the inner category, without resurrecting another native renderer.
      await page.locator('[data-earn-tab="v2"]').click();
      await recordPanel('earn', 'v2');
      await page.locator('.app-nav a[href="#swap"]').click();
      await recordPanel('swap');
      await page.locator('.app-nav a[href="#victory"]').click();
      await recordPanel('earn', 'victory');
      await page.goBack();
      await recordPanel('swap');
      await page.goBack();
      await recordPanel('earn', 'v2');
      await page.goForward();
      await recordPanel('swap');
      await page.goForward();
      await recordPanel('earn', 'victory');
      row.checks.historyNavigation = true;

      await page.locator('.app-nav a[href="#swap"]').click();
      await recordPanel('swap');
      assert.equal(await page.locator('#treeSwapWorkspace').evaluate(node => node.parentElement.id), 'treeSwapPrimaryHost');
      assert.equal(await page.evaluate(() => document.getElementById('treeSwapWorkspace') === window.__earnNativeNodes.treeSwapWorkspace), true);
      row.checks.preservedSwap = true;
      await page.locator('.app-nav a[href="#earn"]').click();
      await recordPanel('earn', 'all');
      for (const category of ['v2', 'v3', 'victory']) {
        await page.locator(`.earn-category-group[data-earn-category="${category}"]`).scrollIntoViewIfNeeded();
        await assertTopNav(page, '#earn');
      }
      assert.equal(await page.evaluate(() => Object.entries(window.__earnNativeNodes).every(([id, node]) => document.getElementById(id) === node)), true,
        'All native node identities survive full dApp navigation.');
      const approvedNativeScripts = await page.locator('script[src]').evaluateAll(nodes => nodes.map(node => node.getAttribute('src')));
      for (const name of ['victory-center.js', 'v3-workspace.js', 'v3-transactions.js', 'earn-v2-exit.js']) {
        const matching = approvedNativeScripts.filter(src => new URL(src, page.url()).pathname.endsWith('/' + name));
        assert.equal(matching.length, 1, `${name} has one entrypoint.`);
        assert.ok(matching[0].includes('/earn-preview/native/'), `${name} reuses the approved module.`);
      }
      row.checks.uniqueNativeNodes = true;
      const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert.ok(overflow.scroll <= overflow.viewport + 1, `No document overflow: ${JSON.stringify(overflow)}`);
      row.checks.noOverflow = true;
      const observations = await page.evaluate(() => ({ ...window.__earnTestObservation,
        connected: Boolean(window.playerAddress || window.currentAccount),
        walletDialog: Boolean(document.querySelector('#treeWalletDialog[open]')),
      }));
      Object.assign(observations, await inspectDOMIdentity(page));
      report.walletConnected ||= observations.connected || observations.walletCalls > 0 || observations.walletDialog;
      report.signatureRequested ||= observations.signatureCalls > 0 || observations.signedControlClicks > 0;
      assert.equal(report.walletConnected, false);
      assert.equal(report.signatureRequested, false);
      assert.equal(report.transactionSubmitted, false);
      assert.ok(observations.unique, `IDs remain unique after navigation: ${JSON.stringify(observations.duplicateIds)}`);
      row.checks.noTransactionRequests = true;
      row.observations = observations;
      row.ok = Object.values(row.checks).every(Boolean);
      await page.screenshot({ path: path.join(directory, `v2-add-all-${width}.png`), fullPage: true });
      await page.locator('#earnAddPosition').click();
      await page.screenshot({ path: path.join(directory, `v2-add-explore-${width}.png`), fullPage: true });
    } catch (error) {
      fail(error, width);
      await page.screenshot({ path: path.join(directory, `v2-add-failed-${width}.png`), fullPage: true }).catch(() => {});
    } finally { await context.close(); }
  }
  report.checkedAt = new Date().toISOString();
  report.ok = report.errors.length === 0 && report.results.length === BROWSER_WIDTHS.length && report.results.every((row) => row.ok);
} finally {
  await browser.close();
  await fs.writeFile(path.join(directory, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ ok: report.ok, results: report.results, errors: report.errors }));
}
if (!report.ok) process.exitCode = 1;
