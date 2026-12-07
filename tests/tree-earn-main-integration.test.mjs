import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { buildEarnMainHTML, sectionSpan, EARN_MAIN_ENTRY_REPLACEMENTS } from '../scripts/tree-earn-main-html.mjs';
import { mountEarnWorkspace } from '../dapp/earn-main/workspace.js';
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const main = read('production/normal-swap-static/index.html');
const preview = read('dapp/earn-preview/index.html');
const routerSource = read('dapp/earn-main/panel-router.js');
const OWNER_A = `0x${'a'.repeat(64)}`;
const OWNER_B = `0x${'b'.repeat(64)}`;
const POSITION_ID = `0x${'1'.repeat(64)}`;
const promoted = buildEarnMainHTML(main, preview);
const INNER_IDS = ['earn', 'v3', 'victory'];

test('promotion preserves each unrelated full dApp section and navigation byte-for-byte', () => {
  for (const id of ['swap', 'limit', 'stats', 'removed', 'canopy-draw', 'leaderboard', 'documents']) {
    assert.equal(sectionSpan(promoted, id).html, sectionSpan(main, id).html, id);
  }
  assert.equal(promoted.match(/<header class="app-shell">[\s\S]*?<\/header>/)[0], main.match(/<header class="app-shell">[\s\S]*?<\/header>/)[0]);
  assert.equal(promoted.match(/<footer>[\s\S]*?<\/footer>/)[0], main.match(/<footer>[\s\S]*?<\/footer>/)[0]);
});

test('promoted workspace contains each approved native surface exactly once and no review-only note', () => {
  const workspace = sectionSpan(promoted, 'earnWorkspace').html;
  for (const id of INNER_IDS) {
    assert.equal(sectionSpan(workspace, id).html, sectionSpan(preview, id).html, id);
    assert.equal([...promoted.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, id);
  }
  for (const id of ['earnVictoryLocksDisclosure', 'earnV2ExitPanel', 'victoryClaimSui', 'earnV2RewardsLink']) {
    assert.equal([...promoted.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, id);
  }
  assert(!workspace.includes('Workspace preview'));
  assert(!workspace.includes('Open current Earn'));
  assert(!promoted.includes('<base'));
});

test('only one canonical router and one approved native binding per feature loads', () => {
  const sourceList = html => [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map(match => match[1]);
  const original = sourceList(main);
  const updated = sourceList(promoted);
  assert.deepEqual(updated, [...original.map(src => EARN_MAIN_ENTRY_REPLACEMENTS[src] || src),
    '/dapp/earn-preview/native/earn-v2-exit.js', '/dapp/earn-main/workspace.js']);
  assert.equal(updated.filter(src => src.includes('panel-router.js')).length, 1);
  for (const name of ['victory-center.js', 'v3-workspace.js', 'v3-transactions.js']) {
    assert.equal(updated.filter(src => src.split('?')[0].endsWith('/'+name) || src.split('?')[0] === name).length, 1, name);
  }
  assert.equal(updated.filter(src => src.includes('wallet.js')).length, 1);
});

test('promotion fails closed on an already promoted page, missing native section, or unexpected script entry', () => {
  assert.throws(() => buildEarnMainHTML(promoted, preview), /already exists/);
  assert.throws(() => buildEarnMainHTML(main.replace('id="v3"', 'id="missingV3"'), preview), /Expected exactly one section/);
  assert.throws(() => buildEarnMainHTML(main.replace('panel-router.js?v=20260826-1', 'new-router.js'), preview), /Expected one entry/);
  assert.throws(() => buildEarnMainHTML(main, preview.replace('id="earnWorkspace"', 'id="otherWorkspace"')), /Expected exactly one section/);
});

test('canonical CSS changes the main width only while Earn is the active panel', () => {
  const css = read('dapp/earn-main/workspace.css');
  assert(!css.includes('body.earn-preview'));
  assert(!/body\.earn-main\s+footer/.test(css));
  const mainSelectors = css.split('{').slice(0, -1).map(part => part.slice(part.lastIndexOf('}') + 1)).filter(part => /main:has/.test(part));
  assert.equal(mainSelectors.length, 2);
  for (const selector of mainSelectors) assert(selector.includes('body.earn-main[data-active-panel="earn"]'));
});

// Native loaders and wallet actions below are inert sentinels. These tests run
// the actual complete router and actual canonical adapter, including their
// document/window event handlers; no SDK or network is available.
class FixtureEventTarget {
  listeners = new Map();
  addEventListener(type, listener, options = {}) {
    const listeners = this.listeners.get(type) || [];
    listeners.push({ listener, capture: options === true || Boolean(options.capture) });
    this.listeners.set(type, listeners);
  }
  dispatchEvent(event) {
    event.target ||= this;
    event.preventDefault ||= () => { event.defaultPrevented = true; };
    const path = [];
    for (let node = this; node; node = node.parentElement) path.push(node);
    const invoke = (node, capture) => {
      event.currentTarget = node;
      for (const entry of node.listeners.get(event.type) || []) {
        if (entry.capture === capture) entry.listener(event);
      }
    };
    for (const node of [...path].reverse()) invoke(node, true);
    for (const node of event.bubbles ? path : [this]) invoke(node, false);
    return !event.defaultPrevented;
  }
}
const dataKey = (name) => name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
function descendants(node) { return node.children.flatMap((child) => [child, ...descendants(child)]); }
function matches(node, selector, scope) {
  selector = selector.trim();
  if (selector.startsWith(':scope > ')) return node.parentElement === scope && matches(node, selector.slice(9), scope);
  if (selector.includes(' > ')) {
    const [parent, child] = selector.split(' > ');
    return matches(node, child, scope) && node.parentElement && matches(node.parentElement, parent, scope);
  }
  const space = selector.lastIndexOf(' ');
  if (space >= 0) return matches(node, selector.slice(space + 1), scope)
    && Boolean(node.parentElement?.closest(selector.slice(0, space)));
  const tag = selector.match(/^[a-z][\w-]*/i)?.[0];
  if (tag && node.tagName !== tag.toUpperCase()) return false;
  const id = selector.match(/#([\w-]+)/)?.[1];
  if (id && !selector.startsWith('[') && node.id !== id) return false;
  for (const [, name] of selector.matchAll(/\.([\w-]+)/g)) if (!node.classList.contains(name)) return false;
  for (const [, name, operator, value] of selector.matchAll(/\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/g)) {
    const actual = node.getAttribute(name);
    if (actual === null || (value !== undefined && (operator === '^=' ? !actual.startsWith(value) : actual !== value))) return false;
  }
  return true;
}
class FixtureElement extends FixtureEventTarget {
  constructor(doc, tag = 'div', id = '', attrs = {}) {
    super(); this.doc = doc; this.tagName = tag.toUpperCase(); this.id = id; this.attrs = {};
    this.children = []; this.dataset = {}; this.hidden = false; this.disabled = false; this.inert = false;
    this.className = ''; this._text = ''; this.offsetTop = 120;
    this.classList = {
      add: (...names) => names.forEach(name => this.classList.toggle(name, true)),
      contains: (name) => this.className.split(/\s+/).includes(name),
      toggle: (name, enabled) => {
        const classes = new Set(this.className.split(/\s+/).filter(Boolean));
        if (enabled ?? !classes.has(name)) classes.add(name); else classes.delete(name);
        this.className = [...classes].join(' ');
      },
    };
    for (const [name, value] of Object.entries(attrs)) this.setAttribute(name, value);
  }
  setAttribute(name, value) {
    if (name.startsWith('data-')) this.dataset[dataKey(name)] = String(value);
    else if (name === 'class') this.className = String(value);
    else if (name === 'hidden') this.hidden = true;
    else this.attrs[name] = String(value);
  }
  getAttribute(name) {
    if (name.startsWith('data-')) return this.dataset[dataKey(name)] ?? null;
    if (name === 'class') return this.className;
    if (name === 'hidden') return this.hidden ? '' : null;
    return this.attrs[name] ?? null;
  }
  removeAttribute(name) { delete this.attrs[name]; if (name === 'hidden') this.hidden = false; }
  get href() { return this.attrs.href || ''; }
  set href(value) { this.attrs.href = value; }
  get title() { return this.attrs.title || ''; }
  get textContent() { return this._text + this.children.map((child) => child.textContent).join(''); }
  set textContent(value) { this._text = String(value); for (const child of this.children) child.parentElement = null; this.children = []; }
  get isConnected() { return this === this.doc.body || Boolean(this.parentElement?.isConnected); }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(node => node !== this);
    this.parentElement = null;
  }
  prepend(node) {
    node.remove();
    node.parentElement = this;
    this.children.unshift(node);
  }
  append(...nodes) {
    for (const node of nodes) {
      if (node.parentElement) node.parentElement.children = node.parentElement.children.filter((child) => child !== node);
      node.parentElement = this; this.children.push(node);
    }
  }
  querySelectorAll(selector) { return descendants(this).filter((node) => selector.split(',').some((part) => matches(node, part, this))); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return matches(this, selector, this) ? this : this.parentElement?.closest?.(selector) || null; }
  contains(node) { for (let current = node; current; current = current.parentElement) if (current === this) return true; return false; }
  scrollIntoView() {}
  focus() { this.doc.activeElement = this; }
  click() {
    if (this.disabled) return;
    this.doc.clicks.push(this.id || `[data-v3-tab="${this.dataset.v3Tab}"]`);
    this.dispatchEvent({ type: 'click', bubbles: true });
  }
}

function fixture({ owner = '', v3Ready = true, victoryReady = true, hash = '#earn' } = {}) {
  const doc = new FixtureEventTarget();
  doc.clicks = []; doc.createElement = (tag) => new FixtureElement(doc, tag);
  doc.body = new FixtureElement(doc, 'body');
  doc.body.parentElement = doc;
  doc.documentElement = new FixtureElement(doc, 'html');
  doc.getElementById = (id) => descendants(doc.body).find((node) => node.id === id) || null;
  doc.querySelectorAll = (selector) => doc.body.querySelectorAll(selector);
  doc.querySelector = (selector) => doc.body.querySelector(selector);
  const add = (id, parent = doc.body, attrs = {}, tag = 'div') => {
    const node = new FixtureElement(doc, tag, id, attrs); parent.append(node); return node;
  };
  const root = add('earnWorkspace');
  const nav = add('', doc.body, { class: 'app-nav' }, 'nav');
  const navLinks = {};
  for (const id of ['swap', 'limit', 'earn', 'v3', 'victory', 'stats', 'removed', 'leaderboard', 'documents']) {
    navLinks[id] = add('', nav, { href: `#${id}` }, 'a');
    if (!['earn', 'v3', 'victory'].includes(id)) add(id);
  }
  for (const id of ['canopy-draw', 'profile-studio']) add(id);
  for (const prefix of ['statsMarket', 'statsSupply', 'statsLiquidity', 'statsNftree', 'raffleDaily', 'raffleWeekly', 'raffleEntries']) {
    add(prefix+'Tab', doc.getElementById(prefix.startsWith('stats') ? 'stats' : 'canopy-draw'), {}, 'button');
    add(prefix+'Panel', doc.getElementById(prefix.startsWith('stats') ? 'stats' : 'canopy-draw'));
  }

  for (const id of ['earnExplore', 'earnManageBar', 'earnExploreTitle', 'earnViewStatus', 'earnManageTitle',
    'earnManageDescription', 'earnTotalPositions', 'earnTotalDetail', 'earnFarmRewards', 'earnLockRewards',
    'earnLockSuiRewards', 'earnWalletNote', 'earnWalletMessage', 'earnCategoryDescription']) add(id, root);
  for (const id of ['earnAddPosition', 'earnCloseExplore', 'earnBackToPositions', 'earnConnectWallet', 'earnRefreshAll']) add(id, root, {}, 'button');
  for (const [id, category] of [['earnV2RewardsLink', 'v2'], ['earnV3RewardsLink', 'v3'], ['earnVictoryRewardsLink', 'victory']]) {
    add(id, root, { 'data-earn-show': category }, 'button');
  }
  add('dappWallet', doc.body, {}, 'button');
  const categoryPanel = add('earnCategoryPanel', root), views = add('earnPositionViews', categoryPanel);
  for (const [category, suffix] of [['all', 'All'], ['v2', 'V2'], ['v3', 'V3'], ['victory', 'Victory']]) {
    const tab = add(`earnTab${suffix}`, root, { 'data-earn-tab': category }, 'button');
    add('', tab, { 'data-earn-count': category });
  }
  const sections = {};
  for (const [category, sectionId] of [['v2', 'earn'], ['v3', 'v3'], ['victory', 'victory']]) {
    const group = add('', views, { class: 'earn-category-group', 'data-earn-category': category });
    add('', group, { class: 'earn-category-placeholder' }); sections[sectionId] = add(sectionId, group);
  }
  for (const [id, parent] of [
    ['earnRoutesTab', sections.earn], ['earnPositionsTab', sections.earn], ['earnRoutesPanel', sections.earn],
    ['earnPositionsPanel', sections.earn], ['earnV2PositionRefresh', sections.earn], ['earnV2PositionStatus', sections.earn],
    ['earnV2PositionLink', sections.earn], ['earnV2ClaimableVictory', sections.earn], ['earnV2ZapOpen', sections.earn],
    ['v3PositionList', sections.v3], ['v3PositionStatus', sections.v3], ['v3ZapExistingList', sections.v3],
    ['v3RefreshPositions', sections.v3], ['victoryMyLockCount', sections.victory],
    ['victoryClaimableTotal', sections.victory], ['victorySuiClaimableTotal', sections.victory],
    ['victoryStatus', sections.victory], ['victoryRefresh', sections.victory],
  ]) add(id, parent);
  const locksDisclosure = add('earnVictoryLocksDisclosure', sections.victory, {}, 'details'); locksDisclosure.open = false;
  const locksSummary = add('', locksDisclosure, {}, 'summary'); add('earnVictoryListLabel', locksSummary);
  add('victoryLockList', locksDisclosure);
  for (const id of ['earnVictoryPrincipal', 'earnVictoryLocksStatus', 'earnVictoryRewardStatus', 'earnVictorySuiStatus']) add(id, sections.victory);
  add('earnVictoryRefresh', sections.victory, { 'data-earn-refresh': 'victory' }, 'button');
  const nativeTabs = (parent, specs) => {
    const nodes = specs.map(([id, attrs]) => add(id, parent, attrs, 'button'));
    for (const node of nodes) node.addEventListener('click', () => nodes.forEach((other) => other.setAttribute('aria-selected', String(other === node))));
    nodes[0].setAttribute('aria-selected', 'true'); return nodes;
  };
  const addV3Tabs = () => nativeTabs(sections.v3, [['', { 'data-v3-tab': 'pools' }], ['', { 'data-v3-tab': 'positions' }], ['', { 'data-v3-tab': 'zap' }]]);
  if (v3Ready) addV3Tabs();
  nativeTabs(sections.victory, [['victoryLockerTab', {}], ['victoryLocksTab', {}], ['victoryReinvestTab', {}]]);
  doc.getElementById('earnRoutesTab').setAttribute('aria-selected', 'true');
  doc.getElementById('earnV2PositionLink').hidden = true;
  doc.getElementById('earnV2PositionStatus').textContent = 'Connect your wallet to load your V2 position.';
  doc.getElementById('victoryMyLockCount').textContent = '—';
  doc.getElementById('earnV2ClaimableVictory').textContent = '— VICTORY';
  doc.getElementById('earnV2ZapOpen').addEventListener('click', () => doc.getElementById('earnV2ZapOpen').setAttribute('aria-expanded', 'true'));
  const forbiddenClicks = [];
  for (const id of ['earnZapAction', 'earnZapMax', 'earnStakeExisting', 'earnClaimVictory', 'earnV3ZapAction',
    'victoryLockAction', 'victoryClaimRewards', 'victoryClaimSui', 'victoryReinvestAction', 'victoryLockMax']) {
    add(id, root, {}, 'button').addEventListener('click', () => forbiddenClicks.push(id));
  }
  const frames = [], observers = [], reloads = [];
  const win = new FixtureEventTarget();
  win.playerAddress = owner; win.scrollY = 300;
  win.TREE_VICTORY_WORKSPACE_READY = victoryReady;
  win.location = { pathname: '/dapp/', hash, reload: () => reloads.push(win.location.pathname + win.location.hash), assign: (url) => { win.assigned = url; } };
  doc.baseURI = 'https://tree-token.xyz/dapp/';
  const applyHistory = (method, state, url) => {
    const target = new URL(url, doc.baseURI);
    win.location.pathname = target.pathname; win.location.hash = target.hash;
    win.history.state = state; win.history[method].push(target.href);
  };
  win.history = {
    state: null, pushes: [], replacements: [],
    pushState: (state, _unused, url) => applyHistory('pushes', state, url),
    replaceState: (state, _unused, url) => applyHistory('replacements', state, url),
  };
  win.requestAnimationFrame = (callback) => frames.push(callback);
  win.scrollTo = ({ top }) => { win.scrollY = top; };
  win.MutationObserver = class { constructor(callback) { observers.push(callback); } observe() {} };
  const flush = () => { while (frames.length) frames.shift()(); };
  const mutate = () => { for (const callback of observers) callback(); flush(); };
  const wallet = (next) => { win.playerAddress = next; win.dispatchEvent({ type: 'tree:wallet-changed' }); flush(); };
  let victorySnapshot;
  const emitVictory = (next) => {
    victorySnapshot = next;
    win.TREE_VICTORY_READ_STATE = () => victorySnapshot;
    win.dispatchEvent({ type: 'tree:victory-read-state', detail: next });
    flush();
  };
  const ready = () => {
    const id = (name) => doc.getElementById(name);
    id('earnV2PositionRefresh').disabled = false; id('earnV2PositionStatus').className = 'status success';
    id('earnV2PositionStatus').textContent = 'Your live SUI/TREE V2 farm position is loaded.';
    id('earnV2PositionLink').hidden = false; id('earnV2PositionLink').href = `https://suiscan.xyz/mainnet/object/${POSITION_ID}`;
    id('earnV2ClaimableVictory').textContent = '12.345 VICTORY';
    id('v3PositionStatus').className = 'v3-status ok';
    for (let index = 0; index < 2; index++) {
      add('', id('v3PositionList'), { class: 'v3-position-card' });
      add('', id('v3ZapExistingList'), { class: 'v3-position-card v3-zap-existing-card' });
    }
    id('victoryRefresh').disabled = false; id('victoryStatus').className = 'status success';
    id('victoryMyLockCount').textContent = '3'; id('victoryClaimableTotal').textContent = '7.5 VICTORY';
    id('victorySuiClaimableTotal').textContent = '0.002 SUI';
    emitVictory({ version: 1, chain: 'sui:mainnet', owner: win.playerAddress, revision: 1,
      locks: { status: 'ready', records: [1, 2, 3].map((value) => ({ id: String(value), amountRaw: String(value * 1_000_000), lockPeriod: 90 })) },
      rewards: { victory: { status: 'ready', amountRaw: '7500000' }, sui: { status: 'ready', amountRaw: '2000000' } },
    });
    mutate();
  };
  win.CustomEvent = class { constructor(type, { detail } = {}) { this.type = type; this.detail = detail; } };
  runInNewContext(routerSource, { window: win, document: doc, location: win.location, history: win.history,
    Element: FixtureElement, CustomEvent: win.CustomEvent, Event: win.CustomEvent, requestAnimationFrame: win.requestAnimationFrame });
  flush();

  return { doc, win, root, sections, add, nav, navLinks, addV3Tabs, forbiddenClicks, reloads, flush, mutate, wallet, ready, emitVictory,
    get victorySnapshot() { return victorySnapshot; } };
}

function mountFixture(options) {
  const f = fixture(options);
  f.api = mountEarnWorkspace(f.doc, f.win);
  f.flush();
  return f;
}

test('direct Earn and legacy V3/VICTORY links activate the unified panel and matching filter', () => {
  for (const [hash, category, shortcut] of [
    ['#earn', 'all', 'earn'], ['#earn-v2', 'v2', 'earn'], ['#v2', 'v2', 'earn'],
    ['#v3', 'v3', 'earn'], ['#earn-v3', 'v3', 'earn'],
    ['#victory', 'victory', 'earn'], ['#earn-victory', 'victory', 'earn'],
  ]) {
    const f = mountFixture({ hash });
    assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, 'earn', hash);
    assert.equal(f.doc.body.dataset.activePanel, 'earn', hash);
    assert.equal(f.doc.body.dataset.earnCategory, category, hash);
    assert.equal(f.root.hidden, false, hash);
    assert.equal(f.navLinks[shortcut].getAttribute('aria-selected'), 'true', hash);
    for (const id of INNER_IDS) assert.equal(f.sections[id].hidden, false, id);
    assert.equal(f.win.location.pathname, '/dapp/');
    assert.deepEqual(f.forbiddenClicks, []);
  }
});

test('full navigation keeps every unrelated panel reachable and only the selected outer panel visible', () => {
  const f = mountFixture();
  const nodes = { ...f.sections };
  assert.equal(f.nav.querySelector('a[href="#limit"]'), null);
  assert.equal(f.nav.querySelector('a[href="#v3"]'), null);
  assert.equal(f.nav.querySelector('a[href="#victory"]'), null);
  for (const id of ['swap', 'limit', 'stats', 'removed', 'leaderboard', 'documents', 'earn']) {
    f.navLinks[id].click(); f.flush();
    const expected = ['earn', 'v3', 'victory'].includes(id) ? 'earn' : id;
    assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, expected, id);
    assert.equal(f.root.hidden, expected !== 'earn', id);
    for (const other of ['swap', 'limit', 'stats', 'removed', 'leaderboard', 'documents']) {
      assert.equal(f.doc.getElementById(other).hidden, other !== expected, id+' '+other);
    }
  }
  for (const id of INNER_IDS) assert.equal(f.doc.getElementById(id), nodes[id]);
  assert.deepEqual(f.forbiddenClicks, []);
});

test('non-Earn hash changes preserve the existing Earn filter and do not restore its scroll or focus', () => {
  const f = mountFixture({ hash: '#earn-v3' });
  f.win.scrollY = 415;
  f.win.location.hash = '#documents';
  f.win.dispatchEvent({ type: 'hashchange' }); f.flush();
  assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, 'documents');
  assert.equal(f.doc.body.dataset.earnCategory, 'v3');
  assert.equal(f.win.scrollY, 0);
  assert.equal(f.root.hidden, true);
  f.win.location.hash = '#earn-v2';
  f.win.dispatchEvent({ type: 'popstate' }); f.flush();
  assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, 'earn');
  assert.equal(f.doc.body.dataset.earnCategory, 'v2');
  f.win.location.hash = '#documents';
  f.win.dispatchEvent({ type: 'popstate' }); f.flush();
  assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, 'documents');
  assert.equal(f.doc.body.dataset.earnCategory, 'v2');
});

test('native reward shortcuts route directly to V2/V3 while preserving wallet header ownership', () => {
  const f = mountFixture({ hash: '#victory' });
  f.doc.getElementById('dappWallet').textContent = 'Slush · original shared manager';
  for (const [id, category] of [['v2', 'v2'], ['v3', 'v3']]) {
    f.win.history.pushState({ panelId: id }, '', '#'+id);
    f.win.TREE_PANEL_ROUTER.showPanel(id); f.flush();
    assert.equal(f.doc.body.dataset.earnCategory, category);
    assert.equal(f.doc.body.dataset.earnView, 'positions');
  }
  f.mutate();
  assert.equal(f.doc.getElementById('dappWallet').textContent, 'Slush · original shared manager');
  assert.deepEqual(f.forbiddenClicks, []);
});

test('inner filters synchronize legacy top shortcuts without remounting or clicking a signed action', () => {
  const f = mountFixture();
  const originalClicks = f.doc.clicks.length;
  for (const [tab, shortcut, category] of [['earnTabV3', 'earn', 'v3'], ['earnTabVictory', 'earn', 'victory'], ['earnTabV2', 'earn', 'v2']]) {
    f.doc.getElementById(tab).click(); f.flush();
    assert.equal(f.navLinks[shortcut].getAttribute('aria-selected'), 'true');
    assert.equal(f.win.location.hash, '#earn-'+category);
  }
  assert.equal(f.doc.clicks.length - originalClicks, 3);
  assert.deepEqual(f.forbiddenClicks, []);
  assert.equal(mountEarnWorkspace(f.doc, f.win), undefined);
});

test('existing Stats and Canopy inner tabs keep their native panel handlers', () => {
  const f = mountFixture();
  for (const [tab, panel, other] of [['statsLiquidityTab', 'statsLiquidityPanel', 'statsMarketPanel'], ['raffleEntriesTab', 'raffleEntriesPanel', 'raffleDailyPanel']]) {
    f.doc.getElementById(tab).click(); f.flush();
    assert.equal(f.doc.getElementById(panel).hidden, false);
    assert.equal(f.doc.getElementById(other).hidden, true);
    assert.equal(f.doc.getElementById(tab).getAttribute('aria-selected'), 'true');
  }
});

test('delayed native readiness and account changes retain the existing safety boundary', () => {
  const f = mountFixture({ owner: OWNER_A, hash: '#earn-v3', v3Ready: false, victoryReady: false });
  assert.notEqual(f.root.dataset.nativeReady, 'true');
  f.addV3Tabs(); f.doc.dispatchEvent({ type: 'tree:v3-workspace-ready' });
  assert.notEqual(f.root.dataset.nativeReady, 'true');
  f.win.TREE_VICTORY_WORKSPACE_READY = true;
  f.doc.dispatchEvent({ type: 'tree:victory-workspace-ready' }); f.flush();
  assert.equal(f.root.dataset.nativeReady, 'true');
  const count = f.doc.clicks.length;
  f.doc.dispatchEvent({ type: 'tree:victory-workspace-ready' });
  f.doc.dispatchEvent({ type: 'tree:v3-workspace-ready' }); f.flush();
  assert.equal(f.doc.clicks.length, count);
  f.wallet(OWNER_B);
  assert.equal(f.root.inert, true);
  assert.equal(f.doc.getElementById('earnPositionViews').hidden, true);
  assert.equal(f.reloads.length, 1);
  assert.deepEqual(f.forbiddenClicks, []);
});

function installOriginalDashboardNavigation(f) {
  const source = read('dapp/app.js');
  const start = source.indexOf('function initCommandNavigation() {');
  const end = source.indexOf('\nfunction initDocumentActions()', start);
  assert(start >= 0 && end > start);
  const intersectionCallbacks = [];
  class DashboardIntersectionObserver {
    constructor(callback) { intersectionCallbacks.push(callback); }
    observe() {}
  }
  f.win.IntersectionObserver = DashboardIntersectionObserver;
  runInNewContext(source.slice(start, end) + '\ninitCommandNavigation();', {
    window: f.win, document: f.doc, location: f.win.location, IntersectionObserver: DashboardIntersectionObserver,
  });
  return intersectionCallbacks;
}

test('later original dashboard startup cannot leave an Earn alias visually highlighted as Swap', () => {
  const f = mountFixture({ hash: '#earn-v3' });
  installOriginalDashboardNavigation(f);
  // Reproduces the actual preserved initializer: it knows #v3, not #earn-v3.
  assert.equal(f.navLinks.swap.classList.contains('active'), true);
  assert.equal(f.navLinks.earn.getAttribute('aria-selected'), 'true');
  f.mutate();
  assert.equal(f.navLinks.swap.classList.contains('active'), false);
  assert.equal(f.navLinks.earn.classList.contains('active'), true);
  assert.equal(f.win.TREE_PANEL_ROUTER.activePanelId, 'earn');
  assert.equal(f.doc.body.dataset.earnCategory, 'v3');
  assert.deepEqual(f.forbiddenClicks, []);
});

test('original dashboard scroll observers cannot change the selected top tab or trigger a reconciliation loop', () => {
  const f = mountFixture();
  const callbacks = installOriginalDashboardNavigation(f);
  assert.equal(callbacks.length, 1);
  callbacks[0]([{ isIntersecting: true, intersectionRatio: 1, target: f.doc.getElementById('stats') }]);
  assert.equal(f.navLinks.stats.classList.contains('active'), true);
  const toggles = [];
  for (const [id, link] of Object.entries(f.navLinks)) {
    const toggle = link.classList.toggle;
    link.classList.toggle = (...args) => { toggles.push(id); return toggle(...args); };
  }
  f.mutate();
  assert.equal(f.navLinks.earn.classList.contains('active'), true);
  assert.equal(f.navLinks.stats.classList.contains('active'), false);
  assert.equal(f.doc.body.dataset.earnCategory, 'all');
  assert.deepEqual(toggles.sort(), ['earn', 'stats']);
  toggles.length = 0;
  f.mutate(); f.mutate();
  assert.deepEqual(toggles, [], 'An already correct navigation state must cause no further class writes.');
  assert.deepEqual(f.forbiddenClicks, []);
});

