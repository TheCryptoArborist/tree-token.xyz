// Read-only, source-bound reproductions. No application source is modified.
// Run: node docs/audits/tree-dapp-secondary-source-fixtures.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const expectedSource = '76e2bbc1879a71cb950092606c99f3d335b91394';
const expectedDeploy = '6b1631a2c93863bc27049226';
const recordPath = 'production/tree-compact-swap-release-20261206.json';
const record = JSON.parse(read(recordPath));
assert.equal(record.sourceCommit, expectedSource);
assert.equal(record.candidateId, expectedDeploy);

const bindings = {
  '/dapp/index.html': 'production/normal-swap-static/index.html',
  '/dapp/app.js': 'production/stats-market-static/app.js',
  '/dapp/panel-router.js': 'dapp/panel-router.js',
  '/scripts/profile-studio.js': 'scripts/profile-studio.js',
  '/dapp/victory-center.js': 'dapp/victory-center.js',
  '/dapp/victory-v3-reinvest-core.js': 'dapp/victory-v3-reinvest-core.js',
  '/dapp/earn-transactions-core.js': 'dapp/earn-transactions-core.js',
  '/dapp/v3-transaction-core.js': 'dapp/v3-transaction-core.js',
  '/dapp/victory-transaction-core.js': 'dapp/victory-transaction-core.js',
};
const sourceBindings = Object.entries(bindings).map(([publicPath, sourcePath]) => {
  const sha1 = crypto.createHash('sha1').update(fs.readFileSync(path.join(root, sourcePath))).digest('hex');
  assert.equal(sha1, record.files[publicPath], `${sourcePath} is not the preserved published source`);
  return { publicPath, sourcePath, sha1 };
});

const app = read(bindings['/dapp/app.js']);
const profile = read(bindings['/scripts/profile-studio.js']);
const nav = read(bindings['/dapp/panel-router.js']);
const html = read(bindings['/dapp/index.html']);
const victory = read(bindings['/dapp/victory-center.js']);
function extract(source, start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, `Missing exact source boundary: ${start}`);
  return source.slice(a, b);
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const forbidden = { externalFetchAttempts: 0, walletConnections: 0, signatures: 0, submissions: 0 };
const savedFetch = globalThis.fetch;
globalThis.fetch = () => { forbidden.externalFetchAttempts += 1; throw new Error('External networking is prohibited in this fixture'); };
const results = [];

try {
  {
    const list = { innerHTML: '<p>Loading verified burn transactions…</p>', replaceChildren(...children) { this.children = children; this.innerHTML = ''; } };
    const number = { dataset: { burn: 'zeroAddressBalance' }, textContent: 'snapshot' };
    const statuses = [];
    const context = vm.createContext({
      burnUrl: '/api/tree-burn-overview', burnQuantity: new Intl.NumberFormat('en-US'),
      compactBurnQuantity: new Intl.NumberFormat('en-US', { notation: 'compact' }), quantity: new Intl.NumberFormat('en-US'),
      document: {
        querySelectorAll: (selector) => selector === '[data-burn]' ? [number] : [],
        getElementById: (id) => id === 'burnRecentList' ? list : null,
        createElement: () => ({ append() {} }),
      },
      renderBurnProgress() {},
      setGroupState(group, state, source, timestamp) { statuses.push({ group, state, source, timestamp }); },
      setBurnState(state, source, timestamp) { statuses.push({ group: 'burn', state, source, timestamp }); },
      fetch: async () => ({ ok: true, json: async () => ({ status: 'ok', zeroAddressBalance: 123456, totalTransactions: 4,
        generatedAt: '2026-12-07T04:30:00Z', source: 'Controlled fresh response', recentBurns: [{ digest: 'ExampleDigest', amount: 1 }] }) }),
    });
    vm.runInContext(extract(app, 'function renderBurnOverview(', '\nasync function loadBurnOverview(')
      + extract(app, 'async function loadBurnOverview(', '\nfunction showWarnings('), context);
    let directError;
    try { vm.runInContext('renderBurnOverview({recentBurns:[{digest:"ExampleDigest"}]})', context); }
    catch (error) { directError = `${error.name}: ${error.message}`; }
    assert.equal(directError, 'ReferenceError: compact is not defined');
    await vm.runInContext('loadBurnOverview()', context);
    assert.equal(number.textContent, '123,456');
    assert.equal(list.innerHTML, '<p>Loading verified burn transactions…</p>');
    assert.equal(statuses.at(-2).state, 'Snapshot');
    results.push({ id: 'burn-nonempty-history', reproduced: true, evidence: { directError, freshHeadline: number.textContent,
      retainedHistory: list.innerHTML, finalStatuses: statuses.slice(-2) }, limitation: 'Conditional on nonempty recentBurns; no live burn response was fetched.' });
  }
  {
    const start = "link.addEventListener('click', (event) => {";
    const callback = extract(nav, start, '\n  });').slice(start.length);
    const observations = [];
    for (const hash of ['#stats', '#swap']) {
      let showPanelCalls = 0, historyWrites = 0;
      new Function('event', 'link', 'panels', 'location', 'history', 'showPanel', callback)(
        { preventDefault() {} }, { getAttribute: () => '#stats' }, new Map([['stats', {}]]), { hash },
        { pushState() { historyWrites += 1; } }, () => { showPanelCalls += 1; });
      observations.push({ initialHash: hash, clicked: '#stats', showPanelCalls, historyWrites });
    }
    assert.equal(observations[0].showPanelCalls, 2);
    assert.equal(observations[1].showPanelCalls, 1);
    results.push({ id: 'duplicate-active-tab-dispatch', reproduced: true, evidence: observations });
  }
  {
    const requests = [], renders = [], cacheWrites = [];
    const context = vm.createContext({ dashboardUrl: '/api/tree-dashboard',
      fetch: () => { const request = deferred(); requests.push(request); return request.promise; },
      setGroupState() {}, renderSnapshot() {}, renderMarket(data, state) { renders.push({ price: data.price, state }); },
      writeDashboardCache(data) { cacheWrites.push(data.data.price); }, readDashboardCache: () => null, showWarnings() {}, console,
    });
    vm.runInContext(extract(app, 'async function loadDashboard()', '\nfunction setChartState('), context);
    const older = vm.runInContext('loadDashboard()', context), newer = vm.runInContext('loadDashboard()', context);
    const response = (price) => ({ ok: true, json: async () => ({ snapshot: {}, live: { status: 'ok', source: 'fixture', data: { price } },
      generatedAt: price === 1 ? '2026-12-07T04:00:00Z' : '2026-12-07T04:01:00Z' }) });
    requests[1].resolve(response(2)); await newer;
    requests[0].resolve(response(1)); await older;
    assert.deepEqual(renders, [{ price: 2, state: 'Live' }, { price: 1, state: 'Live' }]);
    assert.equal(cacheWrites.at(-1), 1);
    results.push({ id: 'stats-out-of-order-refresh', reproduced: true, evidence: { mockRequests: requests.length, renders, finalCachedPrice: cacheWrites.at(-1) } });
  }
  {
    const requests = [], revoked = [];
    const els = { download: { disabled: false }, upload: { value: '' }, zoom: { value: '1' }, status: { textContent: '' } };
    const state = { photo: { id: 'default' }, assets: { defaultPhoto: { id: 'default' } }, objectUrl: null, ready: true };
    let id = 0;
    const context = vm.createContext({ profileState: state, profileEls: els,
      URL: { createObjectURL: () => `blob:${++id}`, revokeObjectURL: (url) => revoked.push(url) },
      loadImage: (url) => { const request = deferred(); requests.push({ url, ...request }); return request.promise; },
      clampProfileOffsets() {}, renderProfileCanvas() {},
    });
    vm.runInContext(extract(profile, 'function revokeProfileObjectUrl()', '\nfunction downloadProfileCanvas()'), context);
    const older = vm.runInContext("loadProfileFile({target:{files:[{type:'image/png'}]}})", context);
    const newer = vm.runInContext("loadProfileFile({target:{files:[{type:'image/png'}]}})", context);
    requests[1].resolve({ id: 'newer-photo' }); await newer;
    const afterNewer = state.photo.id;
    requests[0].reject(new Error('Older photo decode failed')); await older;
    assert.equal(afterNewer, 'newer-photo'); assert.equal(state.photo.id, 'default');
    assert.ok(revoked.includes('blob:2'));
    results.push({ id: 'profile-older-decode-failure', reproduced: true, evidence: { afterNewer, finalPhoto: state.photo.id, finalStatus: els.status.textContent, revoked },
      limitation: 'Controlled image promises; no user photo was opened, uploaded or modified.' });
  }
  {
    const navigation = extract(html, '<nav class="app-nav"', '</nav>');
    const ids = [...navigation.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
    assert.equal(ids.length, 9);
    const navLinks = ids.map((id) => ({ id, attrs: { href: `#${id}` }, getAttribute(name) { return this.attrs[name]; },
      setAttribute(name, value) { this.attrs[name] = value; }, classList: { toggle() {} } }));
    const context = vm.createContext({ navLinks, panels: new Map([...ids, 'profile-studio'].map((id) => [id, {}])) });
    vm.runInContext(extract(nav, 'function updateNav(', '\nfunction showPanel('), context);
    vm.runInContext("updateNav('profile-studio')", context);
    const tabbableHashTabs = navLinks.filter((link) => link.attrs.tabindex === '0').length;
    assert.equal(tabbableHashTabs, 0);
    results.push({ id: 'embedded-profile-navigation-tabstops', reproduced: true, evidence: { inPageTabCount: ids.length, tabbableHashTabs,
      selectedHashTabs: navLinks.filter((link) => link.attrs['aria-selected'] === 'true').length },
      limitation: 'The separate /play/profile-studio/ link remains a normal focusable anchor; this fixture concerns the in-page tab strip.' });
  }
  {
    // These local modules are pure builders/validators; no transaction is built or submitted here.
    const { validateVictoryV3Quote } = await import(pathToFileURL(path.join(root, 'dapp/victory-v3-reinvest-core.js')));
    const { VICTORY_SUI_POOL } = await import(pathToFileURL(path.join(root, 'dapp/earn-transactions-core.js')));
    const { SUIDEX_V3_POOL, SUI_COIN_TYPE, TREE_COIN_TYPE, TREE_V3_TICK_SPACING } = await import(pathToFileURL(path.join(root, 'dapp/v3-transaction-core.js')));
    const targetA = '0x' + 'a'.repeat(64), targetB = '0x' + 'b'.repeat(64);
    const positions = [
      { objectId: targetA, inRange: true, tickLower: -TREE_V3_TICK_SPACING * 10, tickUpper: TREE_V3_TICK_SPACING * 10 },
      { objectId: targetB, inRange: true, tickLower: -TREE_V3_TICK_SPACING * 20, tickUpper: TREE_V3_TICK_SPACING * 20 },
    ];
    const state = { reinvest: { destination: 'v3', mode: 'complete', slippageBps: 100, v3Target: targetA, v3Range: '10',
      v3Pool: { sqrtPriceRaw: 1000n }, v3Positions: positions, quote: null, quoting: false } };
    const requests = [];
    const context = vm.createContext({ state, VICTORY_SUI_POOL, SUIDEX_V3_POOL, SUI_COIN_TYPE, TREE_COIN_TYPE, URLSearchParams,
      reinvestAmounts: () => ({ reinvestRaw: 10000n, totalRaw: 10000n, lockRaw: 0n }), render() {}, setReinvestStatus() {},
      client: { core: { getObject: async () => ({ json: {} }) } }, loadVictoryV3Context: async () => ({}),
      selectedV3Position: () => positions.find((p) => p.objectId === state.reinvest.v3Target),
      selectedV3Ticks: () => { const p = positions.find((p) => p.objectId === state.reinvest.v3Target); return { lower: p.tickLower, upper: p.tickUpper }; },
      objectJson: (r) => r.json,
      quoteVictoryToSui: ({ amountIn, slippageBps }) => ({ pairId: VICTORY_SUI_POOL, amountIn, minAmountOut: 1000n, priceImpactBps: 0n, slippageBps }),
      optimalV3ZapSwapRaw: () => 600n, v3RangeText: () => state.reinvest.v3Target,
      fetch: (url) => new Promise((resolve) => {
        const query = new URL(url, 'https://fixture.invalid').searchParams, amountIn = query.get('amountIn');
        requests.push({ slippageBps: query.get('slippageBps'), resolve: () => resolve({ ok: true, json: async () => ({ status: 'ok', routes: [{
          executionKind: 'suidex-v3-direct', pairId: SUIDEX_V3_POOL, amountIn, amountOut: amountIn,
          minAmountOut: (BigInt(amountIn) * 99n / 100n).toString(), priceImpactBps: '0',
        }] }) }) });
      }),
    });
    vm.runInContext(extract(victory, 'async function requestReinvestQuote()', '\nfunction scheduleReinvestQuote()'), context);
    const pending = vm.runInContext('requestReinvestQuote()', context);
    await new Promise(setImmediate); assert.equal(requests.length, 1);
    requests[0].resolve(); await new Promise(setImmediate); assert.equal(requests.length, 2);
    state.reinvest.v3Target = targetB; state.reinvest.v3Range = '20'; state.reinvest.slippageBps = 50;
    requests[1].resolve(); await pending;
    const quote = state.reinvest.quote;
    assert.equal(quote.positionId, targetA); assert.equal(quote.slippageBps, 50);
    assert.equal(quote.tickLower, positions[0].tickLower);
    assert.equal(validateVictoryV3Quote(quote, 10000n, 50), quote);
    results.push({ id: 'victory-v3-stale-input-context', reproduced: true, evidence: {
      requestedSlippageBps: requests.map((r) => Number(r.slippageBps)),
      selected: { positionId: targetB, slippageBps: 50, ticks: [positions[1].tickLower, positions[1].tickUpper] },
      committed: { positionId: quote.positionId, slippageBps: quote.slippageBps, ticks: [quote.tickLower, quote.tickUpper], minSwapOutRaw: quote.minSwapOutRaw.toString() },
      acceptedByPublishedValidator: true,
    }, limitation: 'Quote/read dependencies are controlled. This does not execute the wallet approval or transaction builder.' });
  }
  assert.equal(results.length, 6);
  assert.equal(forbidden.externalFetchAttempts, 0);
  const output = {
    schemaVersion: 1, checkedAt: new Date().toISOString(), result: 'six-published-source-behaviors-reproduced',
    applicationSource: expectedSource, deployId: expectedDeploy, publishedInventory: recordPath, sourceBindings,
    methodology: 'Exact published function/callback extraction with controlled DOM/read/image dependencies; one real pure quote validator. No live network, browser performance, wallet or transaction execution. Reproducing a defect is not a fix or application test pass.',
    forbidden, results,
  };
  const outputPath = fileURLToPath(new URL('./tree-dapp-secondary-source-fixtures.json', import.meta.url));
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n');
  console.log(JSON.stringify({ result: output.result, cases: results.length, forbidden, output: path.relative(root, outputPath) }, null, 2));
} finally {
  globalThis.fetch = savedFetch;
}
