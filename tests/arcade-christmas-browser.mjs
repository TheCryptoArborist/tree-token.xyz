import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fingerprint } from '../scripts/release-preserved-production.mjs';
import { ADDED_PATHS, BROWSER_WIDTHS, BROWSER_SCENARIOS, CHRISTMAS_BROWSER_CHECKS } from '../scripts/release-arcade-christmas.mjs';

// Actual candidate HTML, JS, CSS, wallet bridge and images. All API responses and
// Wallet Standard accounts are synthetic. Payment code is never replaced or used.
const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.resolve(root, process.env.ARCADE_CHRISTMAS_REVIEW_OUTPUT || '.netlify/arcade-christmas-review');
const A = '0x' + 'a'.repeat(64), B = '0x' + 'b'.repeat(64);
const SESSION = 'tree-arcade:daily-growth:session:v1';
const WALLET = 'Synthetic Christmas Wallet', DIGEST = '2'.repeat(44);
const DAY = 86_400_000;
const INITIAL = Date.parse('2026-12-07T11:58:00.000Z');
const ANCHOR = Date.parse('2026-12-07T12:00:00.000Z');
const FOREST = '#arcade-attendance-forest', ADVENT = '#arcade-advent-grove';
const FIRST_NAMES = ['Christmas Lights', 'Christmas Wreath', 'Gingerbread Grove', 'Christmas Stockings',
  'Golden Bells', 'Snowman’s Rest', 'Reindeer Grove'];
const FIRST_LABELS = ['Christmas lights', 'Wreath', 'Gingerbread', 'Stockings', 'Golden bells', 'Snowman', 'Reindeer'];
const requiredAssets = ['/scripts/arcade-advent-grove.js', '/scripts/arcade-attendance-forest.js', '/styles/arcade-organization.css'];
const replacedLegacyImages = new Set(['/assets/arcade-growth/tree-spark.webp', '/assets/arcade-growth/nftree-scout.webp',
  '/assets/arcade-growth/tree-force-vanguard.webp', '/assets/arcade-growth/thickquidity-legend.webp']);
const retainedLogo = '/assets/tree-command-logo-v2-512.png';
// A cancelled image is not ignored: only these exact reviewed paths are eligible
// for independent HTTP/MIME/hash/browser-decode proof before the zero-error gate.
const verifiableCancellations = new Set([...replacedLegacyImages, retainedLogo, ...ADDED_PATHS]);
const report = {
  schemaVersion: 1, result: 'failed', checkedAt: new Date().toISOString(), viewportWidths: BROWSER_WIDTHS,
  noWalletOrPaymentActions: true, syntheticWalletOnly: true, syntheticDataOnly: true, localAssetOverrides: false,
  expectedScenarioCount: BROWSER_WIDTHS.length * BROWSER_SCENARIOS.length,
  checks: Object.fromEntries(CHRISTMAS_BROWSER_CHECKS.map(name => [name, false])),
  viewports: [], screenshots: [], failures: [], browserErrors: [], assetFailures: [], unexpectedWrites: [],
  unsupportedAPIReads: [], artwork: [], verifiedImageCancellations: [], standalonePreview: null,
  evidence: {
    application: 'Exact candidate HTML, CSS, modules, wallet bridge and static illustrations; no local asset or payment-module replacements.',
    wallet: 'Fresh browser contexts use a synthetic Wallet Standard provider and fabricated A/B sessions. Only fake personal-message signatures are possible; on-chain methods throw.',
    network: 'All API traffic is intercepted. Explicit synthetic sign-in, sign-out and free-check-in responses may be fulfilled locally; no API write is forwarded.',
    recovery: 'A consistent mocked monthly GET is observed before dispatching the confirmed-recovery presentation event. No checkout, payment adapter, wallet transaction or recovery API write is exercised.',
    artwork: 'The release helper verifies all 31 original PNG hashes. This browser review verifies their same-candidate 256px WebP variants by HTTP, MIME, source-plan binding and native browser decoding once per viewport, plus the actual rendered 256/768px artwork.',
  },
};
fs.mkdirSync(output, { recursive: true });
const dateKey = time => new Date(time).toISOString().slice(0, 10);
const utcDay = key => Date.parse(key + 'T00:00:00.000Z');
const dates = (...days) => days.map(day => '2026-12-' + String(day).padStart(2, '0'));
const imagePath = day => '/assets/arcade-seasonal/christmas-2026/day-' + String(day).padStart(2, '0') + '.png';
const imageCDN = (pathname, size = 256) => '/.netlify/images?url=' + encodeURIComponent(pathname)
  + '&w=' + size + '&fit=contain&fm=webp&q=85';
let origin, browser, plan;

function artworkSpec(value, expectedSize) {
  const url = new URL(value, origin), pathname = url.searchParams.get('url'), size = Number(url.searchParams.get('w'));
  assert.equal(url.origin, origin); assert.equal(url.pathname, '/.netlify/images');
  assert(ADDED_PATHS.includes(pathname), 'Artwork source must be an approved Christmas date');
  assert([256, 768].includes(size), 'Only reviewed thumbnail and feature sizes are allowed');
  if (expectedSize !== undefined) assert.equal(size, expectedSize);
  assert.deepEqual([...url.searchParams.entries()].sort(), [['url', pathname], ['w', String(size)],
    ['fit', 'contain'], ['fm', 'webp'], ['q', '85']].sort());
  assert(!url.hash && !url.username && !url.password);
  return { path: pathname, size, url: url.href };
}
function assertArtwork(value, day, size) {
  const spec = artworkSpec(value, size); assert.equal(spec.path, imagePath(day)); return spec;
}
async function parallelMap(values, action, concurrency = 6) {
  const results = new Array(values.length);
  let next = 0, failure = null;
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, async () => {
    while (!failure && next < values.length) {
      const index = next++;
      try { results[index] = await action(values[index]); } catch (error) { failure ||= error; }
    }
  }));
  if (failure) throw failure;
  return results;
}

function installSyntheticWallet({ A, B, SESSION, WALLET, scenarioTime, sessionExpiresAt, seedWallet }) {
  const audit = {
    connections: [], disconnects: 0, signatures: [], forbiddenActions: [], paymentAttempts: [],
    paymentMode: 'reject', forest: [], attendance: [], recovery: [],
    setup: { scenarioTime, initialBrowserTime: Date.now(), sessionExpiresAt, seeded: false },
  };
  Object.defineProperty(window, '__arcadeChristmasReview', { value: audit });
  const accounts = [A, B].map((address, index) => ({
    address, publicKey: new Uint8Array(32).fill(index + 1), chains: ['sui:mainnet'],
    features: ['sui:signPersonalMessage'], label: `Synthetic account ${index ? 'B' : 'A'}`,
  }));
  let authorized = [...accounts];
  const listeners = new Set();
  const changed = () => { for (const callback of listeners) callback({ accounts: [...authorized] }); };
  const forbidden = (name) => async () => {
    audit.forbiddenActions.push(name);
    throw new Error(`Forest browser review forbids on-chain wallet action: ${name}`);
  };
  const wallet = {
    version: '1.0.0', name: WALLET, chains: ['sui:mainnet'],
    icon: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiByeD0iMTAiIGZpbGw9IiM4MGYxYzIiLz48dGV4dCB4PSIyMCIgeT0iMjgiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtc2l6ZT0iMjQiPlQ8L3RleHQ+PC9zdmc+',
    get accounts() { return [...authorized]; },
    features: {
      'standard:connect': { version: '1.0.0', async connect(options = {}) {
        audit.connections.push({ silent: Boolean(options.silent) }); authorized = [...accounts]; changed();
        return { accounts: [...authorized] };
      } },
      'standard:disconnect': { version: '1.0.0', async disconnect() { audit.disconnects++; authorized = []; changed(); } },
      'standard:events': { version: '1.0.0', on(event, callback) {
        if (event === 'change') listeners.add(callback);
        return () => listeners.delete(callback);
      } },
      'sui:signPersonalMessage': { version: '1.1.0', async signPersonalMessage({ account, message }) {
        if (!authorized.some((entry) => entry.address === account.address)) throw new Error('Synthetic account is not authorized');
        audit.signatures.push({ address: account.address, message: new TextDecoder().decode(message) });
        return { signature: `synthetic-christmas-signature-${account.address.slice(-1)}` };
      } },
      'sui:signTransaction': { version: '2.0.0', signTransaction: forbidden('signTransaction') },
      'sui:signAndExecuteTransaction': { version: '2.0.0', signAndExecuteTransaction: forbidden('signAndExecuteTransaction') },
      'sui:signTransactionBlock': { version: '1.0.0', signTransactionBlock: forbidden('signTransactionBlock') },
      'sui:signAndExecuteTransactionBlock': { version: '1.0.0', signAndExecuteTransactionBlock: forbidden('signAndExecuteTransactionBlock') },
    },
  };
  window.addEventListener('wallet-standard:app-ready', (event) => event.detail.register(wallet));
  window.dispatchEvent(new CustomEvent('wallet-standard:register-wallet', { detail: ({ register }) => register(wallet) }));
  // Only the first navigation is seeded. Reload after sign-out must stay out.
  const sentinel = 'tree-arcade:forest-review:seeded';
  if (seedWallet && !sessionStorage.getItem(sentinel)) {
    sessionStorage.setItem(sentinel, '1');
    audit.setup.seeded = true;
    localStorage.setItem(SESSION, JSON.stringify({
      version: 1, token: (seedWallet === B ? 'b' : 'a').repeat(64), wallet: seedWallet, walletId: WALLET, walletName: WALLET,
      // Init-script execution order relative to Playwright Clock is not
      // guaranteed. Bind expiry to the same explicit scenario time instead
      // of whichever Date implementation is installed when this script runs.
      expiresAt: sessionExpiresAt,
    }));
  }
  // Pure observation: neither these listeners nor the observer write app state.
  document.addEventListener('arcade-attendance-state', (event) => {
    const d = event.detail || {};
    audit.attendance.push({ at: performance.now(), wallet: d.wallet, sessionActive: d.sessionActive,
      loading: d.loading, fresh: d.fresh, error: d.error, dateKey: d.progress?.dateKey,
      count: d.progress?.attendance?.checkedInDays, streak: d.progress?.attendance?.streak,
      serverTime: d.clock?.serverTime });
  }, true);
  document.addEventListener('arcade-attendance-recovered', (event) => {
    const d = event.detail || {};
    audit.recovery.push({ at: performance.now(), wallet: d.wallet, dateKey: d.dateKey || d.receipt?.dateKey });
  }, true);
  let previous = '';
  new MutationObserver(() => {
    const node = document.querySelector('#arcade-attendance-forest');
    if (!node) return;
    const value = { at: performance.now(), state: node.dataset.forestState,
      animation: node.dataset.forestAnimation || '', count: node.querySelector('[data-forest-count]')?.textContent,
      streak: node.querySelector('[data-forest-streak]')?.textContent,
      status: node.querySelector('[data-forest-status]')?.textContent,
      dates: [...node.querySelectorAll('g[data-forest-tree][data-date]')].map((tree) => tree.dataset.date).sort() };
    const key = JSON.stringify({ ...value, at: 0 });
    if (key !== previous) { previous = key; audit.forest.push(value); }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['data-forest-state', 'data-forest-animation', 'data-date'] });
}

function createAPI({ width, scenario, checked = [] }) {
  const history = new Map([[A, new Set(checked)], [B, new Set(dates(4))]]);
  const recovered = new Map([[A, new Set()], [B, new Set()]]);
  const api = {
    now: INITIAL, calls: [], closed: false,
    get dateKey() { return dateKey(api.now); },
    get monthKey() { return api.dateKey.slice(0, 7); },
    recover(wallet, key) { history.get(wallet).add(key); recovered.get(wallet).add(key); },
    monthly(wallet) {
      const days = history.get(wallet) || new Set();
      const current = [...days].filter(key => key.startsWith(api.monthKey + '-') && key <= api.dateKey).sort();
      let anchor = utcDay(api.dateKey) - (days.has(api.dateKey) ? 0 : DAY), streak = 0;
      while (days.has(dateKey(anchor))) { streak++; anchor -= DAY; }
      return { wallet, dateKey: api.dateKey, monthKey: api.monthKey,
        attendance: { streak, checkedInDays: current.length,
          recoveredDates: [...(recovered.get(wallet) || [])].filter(key => current.includes(key)).sort(),
          missedDates: Array.from({ length: Number(api.dateKey.slice(-2)) - 1 },
            (_, i) => api.monthKey + '-' + String(i + 1).padStart(2, '0')).filter(key => !days.has(key)) },
        monthlyReward: { requiredQuestDays: 20, verifiedQuestDays: 0, qualifyingDates: [],
          qualified: false, todayQualified: false, rewardDetails: 'To be announced', ruleVersion: 'verified-quest-days-v1' } };
    },
    growth(wallet) {
      const days = history.get(wallet) || new Set();
      const calendar = Array.from({ length: 31 }, (_, i) => {
        const key = dates(i + 1)[0];
        return { dateKey: key, checkedIn: key <= api.dateKey && days.has(key), questCompleted: false, gameIds: [] };
      });
      return { status: 'ok', authenticated: Boolean(wallet), dateKey: api.dateKey, monthKey: api.monthKey,
        configuration: { enabledGames: [], eligibleGames: [] },
        ...(wallet ? { progress: { wallet, monthKey: api.monthKey, dateKey: api.dateKey, calendar,
          checkedInDays: calendar.filter(day => day.checkedIn).length, questDays: 0,
          today: { checkedIn: days.has(api.dateKey), questCompleted: false, gameIds: [] },
          passport: { monthKey: api.monthKey, enabledGames: [], completedGameIds: [], complete: false },
          milestones: [], badges: [] } } : {}) };
    },
    async handle(route, request, url) {
      const method = request.method(), action = url.searchParams.get('action') || 'status';
      let body = null;
      try { body = request.postData() ? JSON.parse(request.postData()) : null; } catch {}
      const token = request.headers().authorization;
      const wallet = body?.wallet || (token === 'Bearer ' + 'a'.repeat(64) ? A : token === 'Bearer ' + 'b'.repeat(64) ? B : null);
      assert(wallet === null || [A, B].includes(wallet), 'Only fabricated review wallets are allowed.');
      const call = { path: url.pathname, method, action, wallet, fulfilledLocally: false };
      api.calls.push(call);
      const send = async (data, status = 200) => {
        if (api.closed) { try { await route.abort('blockedbyclient'); } catch {} return; }
        await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data),
          headers: { Date: new Date(api.now).toUTCString(), 'Cache-Control': 'no-store' } });
        call.fulfilledLocally = true;
      };
      if (url.pathname === '/api/arcade-growth'
        && ['status', 'sync', 'challenge', 'session', 'logout', 'check-in'].includes(action)
        && method === (action === 'status' ? 'GET' : 'POST')) {
        if (action === 'challenge') return send({ status: 'ok', challenge: { wallet,
          challengeId: 'synthetic-christmas-' + wallet?.slice(-1), message: 'Synthetic Christmas review only: ' + wallet,
          expiresAt: new Date(api.now + 600_000).toISOString() } });
        if (action === 'session') return send({ ...api.growth(wallet), session: { wallet,
          token: (wallet === B ? 'b' : 'a').repeat(64), expiresAt: new Date(api.now + 3_600_000).toISOString() } });
        if (action === 'logout') return send({ status: 'ok' });
        if (action === 'check-in') { assert(history.has(wallet)); history.get(wallet).add(api.dateKey); }
        return send(api.growth(wallet));
      }
      if (method === 'GET' && url.pathname === '/api/arcade-monthly' && action === 'status') {
        return send({ status: 'ok', authenticated: Boolean(wallet),
          configuration: { recovery: { price: '20000', amountBaseUnits: '20000000000',
            cutoffPolicy: 'utc-month-end-v1', cutoffEffectiveMonth: '2026-11' } },
          ...(wallet ? { progress: api.monthly(wallet) } : {}) });
      }
      if (method === 'GET' && url.pathname === '/api/arcade-completed-runs') return send({ wallet, dateKey: api.dateKey, runs: [], sources: {} });
      if (method === 'GET' && url.pathname === '/api/arcade-social') return send({ wallet, entries: [], monthlyStamps: 0, resetsAt: new Date(api.now + DAY).toISOString() });
      if (method === 'GET' && url.pathname === '/api/arcade-campaign') return send({ status: 'ok', progress: {
        wallet, campaignId: 'first-round-v1', canClaim: false, quizCompleteThisWeek: false,
        learningStamps: 0, startedAt: null, claimedAt: null,
        tasks: { checkIn: Boolean(history.get(wallet)?.has(api.dateKey)), quiz: false, game: false, share: false } } });
      if (method === 'GET' && url.pathname === '/api/arcade-events') return send({ status: 'ok', authenticated: false, events: [] });
      if (!['GET', 'HEAD'].includes(method)) {
        report.unexpectedWrites.push({ width, scenario, method, url: url.href });
        return route.abort('blockedbyclient');
      }
      report.unsupportedAPIReads.push({ width, scenario, url: url.href });
      return send({ status: 'error', message: 'Read endpoint unavailable in isolated Christmas review.' }, 503);
    },
  };
  return api;
}
async function until(check, description, timeout = 20_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { const result = await check(); if (result) return result; await new Promise(resolve => setTimeout(resolve, 50)); }
  throw new Error('Timed out: ' + description);
}
async function bounded(promise, description, timeout = 20_000) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out: ' + description)), timeout);
  })]); } finally { clearTimeout(timer); }
}
async function forestSnapshot(page) {
  return page.evaluate(() => {
    const card = document.querySelector('#arcade-attendance-forest');
    if (!card) return null;
    const visible = node => {
      if (!node || !node.getBoundingClientRect().width || !node.getBoundingClientRect().height) return false;
      for (let current = node; current && current.nodeType === 1; current = current.parentElement) {
        const css = getComputedStyle(current);
        if (css.display === 'none' || css.visibility === 'hidden' || Number(css.opacity) === 0) return false;
      }
      return true;
    };
    const text = selector => card.querySelector(selector)?.textContent.trim() || '';
    return { state: card.dataset.forestState, season: card.dataset.forestSeason, animation: card.dataset.forestAnimation || '',
      count: text('[data-forest-count]'), streak: text('[data-forest-streak]'), title: text('#attendance-forest-title'),
      dates: [...card.querySelectorAll('[data-forest-tree]')].map(node => node.dataset.date).sort(),
      imagePaths: [...card.querySelectorAll('[data-forest-tree] image')].map(node => node.getAttribute('href')).sort(),
      visible: visible(card), landscapeVisible: visible(card.querySelector('.forest-landscape')),
      embers: [...card.querySelectorAll('[data-forest-embers]')].some(visible),
      rain: visible(card.querySelector('.forest-rain')), adventVisible: visible(card.querySelector('#arcade-advent-grove')) };
  });
}
async function expectForest(page, { state, count, streak, dates: expectedDates }, label) {
  return until(async () => {
    const result = await forestSnapshot(page);
    return result && (!state || result.state === state) && (count === undefined || Number(result.count) === count)
      && (streak === undefined || parseInt(result.streak, 10) === streak)
      && (!expectedDates || JSON.stringify(result.dates) === JSON.stringify([...expectedDates].sort())) ? result : false;
  }, label);
}
async function assertSignedOut(page) {
  await until(() => page.evaluate(key => !localStorage.getItem(key) && !sessionStorage.getItem(key), SESSION), 'Session stores cleared');
  const state = await expectForest(page, { state: 'signed-out', dates: [] }, 'Signed-out grove');
  assert.equal(state.count, '—'); assert.equal(state.streak, '—');
  assert.equal(state.embers, false); assert.equal(state.rain, false); assert.equal(state.adventVisible, false);
  assert.equal(await page.locator(ADVENT + ' image').count(), 0, 'Signed-out view contains no earned artwork');
  return state;
}
async function assertCalendar(page, checked, recovered = [], today = 7) {
  const value = await page.locator(ADVENT).evaluate(section => ({
    title: section.querySelector('.advent-heading h4')?.textContent,
    mainLabel: section.querySelector('[data-advent-calendar]')?.getAttribute('aria-label'),
    bonusLabel: section.querySelector('[data-advent-bonus-calendar]')?.getAttribute('aria-label'),
    christmas: [...section.querySelectorAll('[data-advent-calendar] [data-advent-day]')].map(n => Number(n.dataset.adventDay)),
    bonus: [...section.querySelectorAll('[data-advent-bonus-calendar] [data-advent-day]')].map(n => Number(n.dataset.adventDay)),
    tiles: [...section.querySelectorAll('[data-advent-day]')].map(n => ({ day: Number(n.dataset.adventDay),
      status: n.dataset.adventStatus, disabled: n.disabled, label: n.querySelector('.advent-tile-name')?.textContent || '',
      image: n.querySelector('image')?.getAttribute('href') || '', imageCount: n.querySelectorAll('image').length })),
  }));
  assert.equal(value.title, 'Tree Hero’s Advent Grove');
  assert.match(value.mainLabel, /December 1 to 25/); assert.match(value.bonusLabel, /December 26 to 31/);
  assert.deepEqual(value.christmas, Array.from({ length: 25 }, (_, i) => i + 1));
  assert.deepEqual(value.bonus, [26, 27, 28, 29, 30, 31]);
  assert.equal(value.tiles.length, 31);
  const first = Math.min(...checked);
  for (const tile of value.tiles) {
    const saved = checked.includes(tile.day);
    const expected = saved ? recovered.includes(tile.day) ? 'recovered' : 'saved'
      : tile.day > today ? 'future' : tile.day === today ? 'today' : tile.day < first ? 'unvisited' : 'missed';
    assert.equal(tile.status, expected, 'December ' + tile.day + ' status');
    assert.equal(tile.disabled, !saved, 'Only saved dates can open');
    assert.equal(tile.imageCount, saved ? 1 : 0, 'Unvisited dates must not reveal earned art');
    if (saved) assertArtwork(tile.image, tile.day, 256);
    else assert.equal(tile.image, '', 'Unvisited dates contain no artwork');
    if (saved && tile.day <= 7) assert.equal(tile.label, FIRST_LABELS[tile.day - 1]);
  }
  return value;
}
async function assertNoOverflow(page, width, selector = FOREST) {
  const value = await page.locator(selector).evaluate(node => {
    const rect = node.getBoundingClientRect();
    return { viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
      left: rect.left, right: rect.right, scrollWidth: node.scrollWidth, clientWidth: node.clientWidth };
  });
  assert.equal(value.viewport, width);
  assert(value.pageWidth <= width + 1, 'Page must fit ' + width + 'px');
  assert(value.left >= -1 && value.right <= width + 1, 'Grove must fit the viewport');
  assert(value.scrollWidth <= value.clientWidth + 1, 'Grove content must not overflow');
  return value;
}
async function decodeURL(page, url) {
  return bounded(page.evaluate(async url => {
    const image = new Image(); image.src = url; await image.decode();
    return { url: image.currentSrc || image.src, width: image.naturalWidth, height: image.naturalHeight };
  }, url), 'image decoding: ' + url, 30_000);
}
async function verifyImage(page, context, pathname) {
  const url = origin + pathname;
  const response = await context.request.get(url, { timeout: 20_000, maxRedirects: 0 });
  assert.equal(response.status(), 200, 'Image HTTP status: ' + pathname);
  const contentType = response.headers()['content-type'] || '';
  assert.match(contentType, pathname.endsWith('.png') ? /^image\/png(?:\s*;|$)/i : /^image\/[\w.+-]+(?:\s*;|$)/i);
  const bytes = await response.body(), sha1 = crypto.createHash('sha1').update(bytes).digest('hex');
  assert.equal(sha1, plan.files[pathname], 'Image bytes must match the actual candidate plan: ' + pathname);
  const decoded = await decodeURL(page, url);
  assert(decoded.width > 0 && decoded.height > 0, 'Image must have positive decoded dimensions');
  return { path: pathname, status: response.status(), contentType, sha1, bytes: bytes.length, ...decoded };
}
async function verifyArtworkImage(page, context, value) {
  const spec = artworkSpec(value);
  const response = await context.request.get(spec.url, { timeout: 30_000, maxRedirects: 0 });
  assert.equal(response.status(), 200, 'Transformed artwork HTTP status: ' + spec.path);
  const contentType = response.headers()['content-type'] || '';
  assert.match(contentType, /^image\/webp(?:\s*;|$)/i);
  const bytes = await response.body(), transformedSHA1 = crypto.createHash('sha1').update(bytes).digest('hex');
  assert.match(plan.files[spec.path], /^[a-f0-9]{40}$/, 'Original artwork is bound to the source plan');
  const decoded = await decodeURL(page, spec.url);
  assert(decoded.width > 0 && decoded.width <= spec.size && decoded.height > 0, 'Transformed artwork must decode at its requested size');
  return { path: spec.path, requestedSize: spec.size, sourceSHA1: plan.files[spec.path], status: response.status(),
    contentType, transformedSHA1, bytes: bytes.length, ...decoded };
}
async function decodeRenderedArtwork(page) {
  const paths = await page.evaluate(() => [...new Set([...document.querySelectorAll('#arcade-attendance-forest image, #arcade-advent-grove image')]
    .map(node => node.getAttribute('href')).filter(Boolean))]);
  assert(paths.length > 0, 'Rendered Christmas artwork is present');
  return parallelMap(paths, value => verifyArtworkImage(page, page.context(), value));
}
async function verifyCancellations(page, context, pending, item, width, scenario) {
  item.verifiedImageCancellations = [];
  try {
    for (const [url, occurrences] of pending) {
      const pathname = new URL(url).pathname;
      const evidence = { occurrences, ...await (pathname === '/.netlify/images'
        ? verifyArtworkImage(page, context, url) : verifyImage(page, context, pathname)) };
      if (pathname === retainedLogo) {
        const current = await bounded(page.evaluate(async url => {
          const nodes = [...document.images].filter(n => (n.currentSrc || n.src) === url);
          return Promise.all(nodes.map(async n => { n.loading = 'eager'; await n.decode();
            return { src: n.currentSrc || n.src, width: n.naturalWidth, height: n.naturalHeight }; }));
        }, url), 'retained logo in the actual DOM');
        assert(current.length > 0 && current.every(n => n.src === url && n.width > 0 && n.height > 0));
        evidence.currentDOMImages = current;
      }
      item.verifiedImageCancellations.push(evidence);
      report.verifiedImageCancellations.push({ viewportWidth: width, scenario, ...evidence });
    }
    if ([...pending.keys()].some(url => replacedLegacyImages.has(new URL(url).pathname))) {
      const current = await bounded(page.evaluate(async () => Promise.all([...document.querySelectorAll('.growth-rank-stop img')].map(async n => {
        n.loading = 'eager'; await n.decode();
        return { src: n.currentSrc || n.src, width: n.naturalWidth, height: n.naturalHeight };
      }))), 'actual seasonal rank replacements');
      assert(current.length > 0 && current.every(n => n.width > 0 && n.height > 0
        && !replacedLegacyImages.has(new URL(n.src).pathname)), 'Current seasonal replacements must decode');
      item.rankReplacementImages = current;
    }
    assert.equal(new Set(item.verifiedImageCancellations.map(n => n.url)).size, pending.size, 'Every cancelled image is independently verified');
  } catch (error) {
    report.assetFailures.push({ width, scenario, message: 'Unresolved image cancellation: ' + error.message });
    throw error;
  }
}
async function screenshot(page, filename, selector = FOREST, motion = false) {
  await bounded(page.evaluate(() => document.fonts.ready.then(() => true)), 'displayed fonts', 30_000);
  const locator = page.locator(selector);
  await locator.scrollIntoViewIfNeeded();
  await locator.screenshot({ path: path.join(output, filename), animations: motion ? 'allow' : 'disabled', timeout: 30_000 });
  report.screenshots.push(filename);
}
async function previewCheck(page, api, width) {
  const before = api.calls.length;
  const response = await page.goto(origin + '/play/advent-preview/', { waitUntil: 'domcontentloaded' });
  assert.equal(response?.status(), 200);
  await page.locator(ADVENT).waitFor({ state: 'visible' });
  await assertCalendar(page, [1, 10], [], 25);
  assert.doesNotMatch(await page.locator('body').innerText(), /four illustrations/i);
  await page.locator('[data-preview-reveal]').click();
  assert.equal(await page.locator('[data-preview-count]').textContent(), '3 / 31');
  assertArtwork(await page.locator('[data-advent-detail] image').getAttribute('href'), 25, 768);
  await page.locator('[data-preview-recover]').click();
  assert.equal(await page.locator('[data-preview-count]').textContent(), '4 / 31');
  await assertCalendar(page, [1, 3, 10, 25], [3], 25);
  await decodeRenderedArtwork(page);
  await assertNoOverflow(page, width, ADVENT);
  await screenshot(page, 'standalone-preview-' + width + '.png', ADVENT);
  await page.locator('[data-preview-reset]').click();
  assert.equal(await page.locator('[data-preview-count]').textContent(), '2 / 31');
  assert.equal(api.calls.length, before, 'Standalone preview has no API dependency');
  return { result: 'passed', width, path: '/play/advent-preview/', origin,
    adventDays: 25, winterBonusDays: 6, revealedCount: 3, recoveredCount: 4, resetCount: 2, noAPIRequests: true };
}
function attachEvidence(page, served, cancellations, width, scenario, isClosing) {
  page.on('pageerror', error => report.browserErrors.push({ width, scenario, message: error.message }));
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.origin !== origin) return;
    served.set(url.pathname, response.status());
    if (response.status() >= 400 && ['image', 'script', 'stylesheet', 'font'].includes(response.request().resourceType()))
      report.assetFailures.push({ width, scenario, url: url.href, status: response.status() });
  });
  page.on('requestfailed', request => {
    if (isClosing()) return;
    const url = new URL(request.url()), error = request.failure()?.errorText;
    if (url.origin !== origin || !['image', 'script', 'stylesheet', 'font'].includes(request.resourceType())) return;
    let reviewedImage = !url.search && !url.hash && verifiableCancellations.has(url.pathname);
    if (url.pathname === '/.netlify/images') {
      try { artworkSpec(url.href); reviewedImage = true; } catch { reviewedImage = false; }
    }
    if (request.resourceType() === 'image' && error === 'net::ERR_ABORTED' && reviewedImage)
      cancellations.set(url.href, (cancellations.get(url.href) || 0) + 1);
    else report.assetFailures.push({ width, scenario, url: url.href, message: error });
  });
}
async function standalonePreview() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  const api = { calls: [] }, item = {}, served = new Map(), cancellations = new Map();
  let closing = false;
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.includes('/api/') || url.pathname.startsWith('/.netlify/functions/')) {
      api.calls.push(url.href);
      report.unsupportedAPIReads.push({ width: 1280, scenario: 'standalone-preview', url: url.href });
      return route.abort('blockedbyclient');
    }
    if (!['GET', 'HEAD'].includes(request.method())) {
      report.unexpectedWrites.push({ width: 1280, scenario: 'standalone-preview', method: request.method(), url: url.href });
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  const page = await context.newPage();
  attachEvidence(page, served, cancellations, 1280, 'standalone-preview', () => closing);
  try {
    report.standalonePreview = await previewCheck(page, api, 1280);
    for (const asset of ['/styles/arcade-advent-preview.css', '/scripts/arcade-advent-preview.js', '/scripts/arcade-advent-grove.js'])
      assert.equal(served.get(asset), 200, 'Actual standalone preview dependency loaded: ' + asset);
    await verifyCancellations(page, context, cancellations, item, 1280, 'standalone-preview');
    for (const errors of [report.browserErrors, report.assetFailures, report.unexpectedWrites])
      assert.equal(errors.filter(error => error.scenario === 'standalone-preview').length, 0);
  } finally { closing = true; await context.close(); }
}
async function runScenario(viewport, name) {
  const width = viewport.width, signedOut = name === 'signed-out', recovering = name === 'december-recovery';
  const initialDays = recovering ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 7];
  const api = createAPI({ width, scenario: name, checked: dates(...initialDays) });
  const item = { name, result: 'failed', apiRequests: [], observations: null };
  viewport.scenarios.push(item);
  const context = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: 1,
    serviceWorkers: 'block', reducedMotion: 'no-preference' });
  await context.addInitScript(installSyntheticWallet, { A, B, SESSION, WALLET, seedWallet: signedOut ? null : A,
    scenarioTime: INITIAL, sessionExpiresAt: new Date(INITIAL + 3_600_000).toISOString() });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.includes('/api/') || url.pathname.startsWith('/.netlify/functions/')) return api.handle(route, request, url);
    if (!['GET', 'HEAD'].includes(request.method())) {
      report.unexpectedWrites.push({ width, scenario: name, method: request.method(), url: url.href });
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  const page = await context.newPage(), served = new Map(), cancellations = new Map();
  let closing = false, setupComplete = false;
  page.setDefaultTimeout(20_000);
  await page.clock.install({ time: INITIAL });
  attachEvidence(page, served, cancellations, width, name, () => closing);
  try {
    const response = await page.goto(origin + '/play/#daily', { waitUntil: 'domcontentloaded', timeout: 45_000 });
    assert.equal(response?.status(), 200);
    await page.locator(FOREST).waitFor({ state: 'visible' });
    if (signedOut) await assertSignedOut(page);
    else {
      await until(() => page.evaluate(({ SESSION, A }) => JSON.parse(localStorage.getItem(SESSION) || 'null')?.wallet === A
        && document.getElementById('growth-wallet-state')?.textContent.includes('Signed in'), { SESSION, A }), 'Fabricated A session restored');
      await expectForest(page, { state: recovering ? 'paused' : 'growing', count: initialDays.length,
        streak: recovering ? 0 : 7, dates: dates(...initialDays) }, 'Complete saved December progress');
    }
    api.now = ANCHOR;
    await page.clock.pauseAt(ANCHOR);
    setupComplete = true;
    if (signedOut) {
      item.signedOut = await assertSignedOut(page);
      assert.equal(item.signedOut.landscapeVisible, true, 'Signed-out grove illustration remains visible');
      const artwork = await parallelMap(ADDED_PATHS, pathname => verifyArtworkImage(page, context, imageCDN(pathname)));
      assert.equal(artwork.length, 31);
      report.artwork.push({ width, images: artwork }); viewport.checks.all31Assets = true;
      await assertNoOverflow(page, width);
      await screenshot(page, 'signed-out-' + width + '.png');
    } else if (name === 'december-progress') {
      item.initial = await forestSnapshot(page);
      assert.equal(item.initial.season, 'christmas'); assert.equal(item.initial.landscapeVisible, true);
      assert.equal(item.initial.title, 'Your December grove');
      assert.equal(item.initial.embers, false);
      assert.deepEqual(item.initial.imagePaths.map(value => artworkSpec(value, 256).path).sort(), initialDays.map(imagePath).sort(),
        'One finished Christmas tree per saved date');
      item.calendar = await assertCalendar(page, initialDays);
      for (let day = 1; day <= 7; day++) {
        await page.locator(ADVENT + ' [data-advent-day="' + day + '"]').click();
        assert.equal(await page.locator('#advent-feature-title').textContent(), FIRST_NAMES[day - 1]);
        const featured = assertArtwork(await page.locator('[data-advent-detail] image').getAttribute('href'), day, 768);
        await verifyArtworkImage(page, context, featured.url);
      }
      item.renderedArtwork = await decodeRenderedArtwork(page);
      viewport.checks.calendarArtwork = true; viewport.checks.groveVisible = true; viewport.checks.progressTruth = true;
      await assertNoOverflow(page, width);
      await screenshot(page, 'december-seven-trees-' + width + '.png');
    } else if (recovering) {
      item.before = await expectForest(page, { state: 'paused', count: 5, streak: 0, dates: dates(1, 2, 3, 4, 5) }, 'Missed-day pause');
      assert.equal(item.before.landscapeVisible, true); assert.equal(item.before.embers, true); assert.equal(item.before.rain, false);
      await assertCalendar(page, [1, 2, 3, 4, 5]);
      await page.evaluate(({ A }) => document.getElementById('arcade-daily-growth').dispatchEvent(
        new CustomEvent('arcade-attendance-recovered', { detail: { wallet: A } })), { A });
      const pending = await forestSnapshot(page);
      item.receiptFreeProbeImmediate = pending;
      assert.equal(pending.count, '5'); assert.equal(pending.rain, false);
      // Daily Growth also hears this event and refreshes its saved snapshot.
      // Observe its completed fresh state before requiring paused-state art.
      item.receiptFreeProbeSettled = await expectForest(page,
        { state: 'paused', count: 5, streak: 0, dates: dates(1, 2, 3, 4, 5) }, 'Unchanged fresh attendance after receipt-free probe');
      assert.equal(item.receiptFreeProbeSettled.embers, true);
      assert.equal(item.receiptFreeProbeSettled.rain, false);
      await screenshot(page, 'december-paused-embers-' + width + '.png');
      api.recover(A, dates(6)[0]);
      const updated = api.monthly(A);
      item.confirmedFixture = updated;
      item.eventEvidence = await page.evaluate(async ({ A, DIGEST, expected }) => {
        const response = await fetch('/api/arcade-monthly?action=status', { headers: { Authorization: 'Bearer ' + 'a'.repeat(64) } });
        const data = await response.json();
        if (response.status !== 200 || JSON.stringify(data.progress) !== JSON.stringify(expected)) throw Error('Confirmed mocked monthly state differs');
        document.getElementById('arcade-daily-growth').dispatchEvent(new CustomEvent('arcade-attendance-recovered', { detail: {
          wallet: A, progress: data.progress, receipt: { dateKey: '2026-12-06', digest: DIGEST, price: '20000' },
          clock: { serverTime: Date.parse(response.headers.get('date')), monotonicAt: performance.now() },
        } }));
        return { mockedGETObserved: true, presentationEventDispatched: true, checkoutCreated: false, paymentRequested: false };
      }, { A, DIGEST, expected: updated });
      item.after = await expectForest(page, { state: 'growing', count: 6, streak: 6, dates: dates(1, 2, 3, 4, 5, 6) }, 'Confirmed recovered date');
      assert.equal(item.after.animation, 'rain'); assert.equal(item.after.rain, true);
      await assertCalendar(page, [1, 2, 3, 4, 5, 6], [6]);
      assert.equal(await page.locator('[data-advent-day="6"] .is-recovered').textContent(), '✓');
      assertArtwork(await page.locator('[data-advent-detail] image').getAttribute('href'), 6, 768);
      item.renderedArtwork = await decodeRenderedArtwork(page);
      await screenshot(page, 'december-confirmed-rain-' + width + '.png', FOREST, true);
      await page.clock.runFor(1900);
      const settled = await forestSnapshot(page);
      assert.equal(settled.count, '6'); assert.equal(settled.animation, ''); assert.equal(settled.embers, false);
      // The preserved Daily Growth client refreshes game progress both after
      // restoring a session and after the recovery presentation event. Those
      // sync POSTs are fulfilled by this fixture; they never reach a server.
      item.syntheticGrowthSyncs = api.calls.filter(call => call.method === 'POST');
      assert(item.syntheticGrowthSyncs.every(call => call.path === '/api/arcade-growth' && call.action === 'sync'
        && call.wallet === A && call.fulfilledLocally === true),
      'Only locally fulfilled A progress-sync POSTs are allowed during recovery review');
      viewport.checks.recoveryTruth = true;
    } else {
      await page.locator('#growth-connect').click();
      await page.locator('#growth-wallet-picker[open]').waitFor();
      item.clearedBeforeB = await assertSignedOut(page);
      await page.locator('[data-wallet-id="' + WALLET + '"]').click();
      await page.locator('[data-account-address="' + B + '"]').click();
      item.accountB = await expectForest(page, { state: 'growing', count: 2, streak: 1, dates: dates(4, 7) }, 'Only B saved dates');
      await assertCalendar(page, [4, 7]);
      assert.equal(await page.locator('#growth-wallet-state').getAttribute('title'), B);
      assert.equal(await page.locator('[data-advent-day="1"]').isDisabled(), true);
      await decodeRenderedArtwork(page);
      await screenshot(page, 'december-wallet-b-' + width + '.png');
      await page.locator('#growth-sign-out').click(); await assertSignedOut(page);
      await page.evaluate(() => { window.dispatchEvent(new Event('focus')); window.dispatchEvent(new Event('pageshow')); });
      await assertSignedOut(page);
      viewport.checks.walletIsolation = true;
    }
    item.layout = await assertNoOverflow(page, width);
    viewport.checks.mobileLayout = true;
    for (const asset of requiredAssets) assert.equal(served.get(asset), 200, 'Actual candidate source loaded: ' + asset);
    await verifyCancellations(page, context, cancellations, item, width, name);
    const audit = await page.evaluate(() => window.__arcadeChristmasReview);
    assert.deepEqual(audit.forbiddenActions, [], 'No on-chain wallet feature may run');
    assert.deepEqual(audit.paymentAttempts, [], 'No payment adapter may run');
    assert(!api.calls.some(call => ['intent', 'verify'].includes(call.action)), 'No recovery checkout or payment verification API call is allowed');
    for (const errors of [report.browserErrors, report.assetFailures, report.unexpectedWrites, report.unsupportedAPIReads])
      assert.equal(errors.filter(error => error.width === width && error.scenario === name).length, 0, 'No unresolved browser, asset or write errors');
    item.result = 'passed';
    console.log(width + 'px ' + name + ': passed');
  } catch (error) {
    item.setupFailed = !setupComplete;
    report.failures.push({ width, scenario: name, stage: setupComplete ? 'scenario' : 'setup', message: error.message, stack: error.stack });
    try { item.failureSnapshot = await forestSnapshot(page); } catch {}
    try { await page.screenshot({ path: path.join(output, 'failure-' + name + '-' + width + '.png'), timeout: 15_000 });
      report.screenshots.push('failure-' + name + '-' + width + '.png'); } catch {}
    console.error(width + 'px ' + name + ': ' + error.message);
  } finally {
    item.apiRequests = api.calls;
    try { item.observations = await page.evaluate(() => window.__arcadeChristmasReview); } catch {}
    closing = true; api.closed = true; await context.close();
  }
  return item;
}

try {
  assert(!process.env.ARCADE_CHRISTMAS_LOCAL, 'Release evidence cannot use local asset overlays.');
  assert(process.env.ARCADE_CHRISTMAS_ORIGIN, 'Set the exact Christmas candidate origin.');
  const url = new URL(process.env.ARCADE_CHRISTMAS_ORIGIN);
  assert.equal(url.protocol, 'https:'); assert.equal(url.pathname, '/');
  assert(!url.search && !url.hash && !url.username && !url.password);
  origin = url.origin; report.origin = origin;
  const directory = path.join(root, '.netlify/arcade-christmas');
  plan = JSON.parse(fs.readFileSync(path.join(directory, 'plan.json')));
  const candidate = JSON.parse(fs.readFileSync(path.join(directory, 'candidate.json')));
  assert.match(plan.sourceCommit, /^[a-f0-9]{40}$/); assert.match(plan.sourceTree, /^[a-f0-9]{40}$/);
  assert.equal(candidate.sourceCommit, plan.sourceCommit); assert.equal(candidate.planSha256, fingerprint(plan));
  assert.match(candidate.id, /^[a-f0-9]{24}$/);
  assert.equal(origin, 'https://' + candidate.id + '--tree-token.netlify.app');
  Object.assign(report, { sourceCommit: plan.sourceCommit, sourceTree: plan.sourceTree,
    candidateId: candidate.id, planSha256: fingerprint(plan) });
  const modulePath = process.env.ARCADE_PLAYWRIGHT_MODULE
    || '/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
  const { chromium } = await import(modulePath.startsWith('file:') ? modulePath : pathToFileURL(modulePath).href);
  browser = await chromium.launch({ headless: true, executablePath: process.env.ARCADE_CHROMIUM_EXECUTABLE || undefined });
  viewportLoop: for (const width of BROWSER_WIDTHS) {
    const viewport = { width, checks: Object.fromEntries(CHRISTMAS_BROWSER_CHECKS.map(name => [name, false])), scenarios: [] };
    report.viewports.push(viewport);
    for (const name of BROWSER_SCENARIOS) {
      const result = await runScenario(viewport, name);
      if (result.setupFailed) { report.abortedAfterSharedSetupFailure = { width, scenario: name }; break viewportLoop; }
    }
    viewport.checks.noMissingAssets = viewport.scenarios.length === BROWSER_SCENARIOS.length
      && viewport.scenarios.every(item => item.result === 'passed') && !report.assetFailures.some(error => error.width === width);
  }
  for (const name of CHRISTMAS_BROWSER_CHECKS)
    report.checks[name] = report.viewports.length === BROWSER_WIDTHS.length && report.viewports.every(view => view.checks[name]);
  if (!report.failures.length) await standalonePreview();
  if (!report.failures.length && !report.browserErrors.length && !report.assetFailures.length && !report.unexpectedWrites.length
    && !report.unsupportedAPIReads.length
    && Object.values(report.checks).every(Boolean) && report.standalonePreview?.result === 'passed'
    && report.viewports.every(view => view.scenarios.length === BROWSER_SCENARIOS.length
      && view.scenarios.every((item, index) => item.name === BROWSER_SCENARIOS[index] && item.result === 'passed')))
    report.result = 'passed';
} catch (error) {
  report.failures.push({ message: error.message, stack: error.stack });
} finally {
  if (browser) await browser.close();
  report.checkedAt = new Date().toISOString();
  report.attemptedScenarioCount = report.viewports.reduce((n, view) => n + view.scenarios.length, 0);
  report.passedScenarioCount = report.viewports.reduce((n, view) => n + view.scenarios.filter(item => item.result === 'passed').length, 0);
  fs.writeFileSync(path.join(output, 'browser-review.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ result: report.result, origin: report.origin, checks: report.checks,
    expectedScenarioCount: report.expectedScenarioCount, attemptedScenarioCount: report.attemptedScenarioCount,
    passedScenarioCount: report.passedScenarioCount, failures: report.failures.map(({ width, scenario, message }) => ({ width, scenario, message })),
    browserErrors: report.browserErrors, assetFailures: report.assetFailures, unexpectedWrites: report.unexpectedWrites,
    standalonePreview: report.standalonePreview, screenshots: report.screenshots }, null, 2));
  if (report.result !== 'passed') process.exitCode = 1;
}
