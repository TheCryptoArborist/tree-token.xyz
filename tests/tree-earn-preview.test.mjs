import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {
  categoryFromHash, keyboardTabIndex, countSummary, createOwnerBoundary, mountEarnWorkspace,
} from '../dapp/earn-preview/workspace.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const markup = read('dapp/earn-preview/index.html');
const adapterSource = read('dapp/earn-preview/workspace.js');
const routerSource = read('dapp/earn-preview/panel-router.js');
const OWNER_A = `0x${'a'.repeat(64)}`;
const OWNER_B = `0x${'b'.repeat(64)}`;
const POSITION_ID = `0x${'1'.repeat(64)}`;

test('category links accept native aliases and preview categories without interpreting unknown routes', () => {
  for (const hash of [undefined, null, '', '#', '#earn', '#earn-all', '#all']) assert.equal(categoryFromHash(hash), 'all');
  for (const category of ['v2', 'v3', 'victory']) {
    for (const hash of [`#${category}`, `#earn-${category}`, `#EARN-${category.toUpperCase()}`]) {
      assert.equal(categoryFromHash(hash), category, hash);
    }
  }
  for (const hash of ['#swap', '#limit', '#earn-v4', '#earn-v3?owner=other', '#earn-v3/claim', '##v3']) {
    assert.equal(categoryFromHash(hash), 'all', hash);
  }
});

test('keyboard navigation wraps the four categories and supports Home/End without consuming other keys', () => {
  assert.equal(keyboardTabIndex('ArrowRight', 3), 0);
  assert.equal(keyboardTabIndex('ArrowLeft', 0), 3);
  assert.equal(keyboardTabIndex('ArrowRight', 1), 2);
  assert.equal(keyboardTabIndex('ArrowLeft', 2), 1);
  assert.equal(keyboardTabIndex('Home', 3), 0);
  assert.equal(keyboardTabIndex('End', 0), 3);
  for (const key of ['Tab', 'Enter', ' ', 'Escape', 'ArrowDown']) assert.equal(keyboardTabIndex(key, 1), null);
});

test('counts distinguish unknown, partial, verified empty and complete position scans', () => {
  assert.deepEqual(countSummary({ v2: null, v3: null, victory: null }), { total: '—', complete: false });
  assert.deepEqual(countSummary({ v2: 0, v3: null, victory: null }), { total: '0+', complete: false });
  assert.deepEqual(countSummary({ v2: 1, v3: null, victory: 3 }), { total: '4+', complete: false });
  assert.deepEqual(countSummary({ v2: 0, v3: 0, victory: 0 }), { total: '0', complete: true });
  assert.deepEqual(countSummary({ v2: 1, v3: 2, victory: 3 }), { total: '6', complete: true });
  for (const invalid of [undefined, '2', -1, 0.5, NaN, Infinity]) {
    assert.deepEqual(countSummary({ v2: 1, v3: invalid, victory: 0 }), { total: '1+', complete: false });
  }
});

test('owner boundary permits first connection and repeated same-account events', () => {
  const boundary = createOwnerBoundary();
  assert.equal(boundary.update(null), false);
  assert.equal(boundary.update(OWNER_A), false);
  assert.equal(boundary.update(OWNER_A.toUpperCase()), false);
  assert.equal(boundary.pending, false);
});

test('restored owner, account change and disconnect permanently invalidate the old document', () => {
  for (const next of [OWNER_B, '', null]) {
    const boundary = createOwnerBoundary(OWNER_A);
    assert.equal(boundary.update(OWNER_A), false);
    assert.equal(boundary.update(next), true);
    for (const lateOwner of [OWNER_A, OWNER_B, null]) assert.equal(boundary.update(lateOwner), true);
    assert.equal(boundary.pending, true);
  }
});

// A deliberately small DOM fixture: native loaders and wallet actions are inert
// sentinels, not imported modules. The real adapter and preview router run here.
// Actual HTML layout and browser behavior are covered by the separate browser gate.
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
  for (const [, name, value] of selector.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)) {
    const actual = node.getAttribute(name);
    if (actual === null || (value !== undefined && actual !== value)) return false;
  }
  return true;
}
class FixtureElement extends FixtureEventTarget {
  constructor(doc, tag = 'div', id = '', attrs = {}) {
    super(); this.doc = doc; this.tagName = tag.toUpperCase(); this.id = id; this.attrs = {};
    this.children = []; this.dataset = {}; this.hidden = false; this.disabled = false; this.inert = false;
    this.className = ''; this._text = ''; this.offsetTop = 120;
    this.classList = {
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
  append(...nodes) {
    for (const node of nodes) {
      if (node.parentElement) node.parentElement.children = node.parentElement.children.filter((child) => child !== node);
      node.parentElement = this; this.children.push(node);
    }
  }
  querySelectorAll(selector) { return descendants(this).filter((node) => selector.split(',').some((part) => matches(node, part, this))); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return matches(this, selector, this) ? this : this.parentElement?.closest(selector) || null; }
  focus() { this.doc.activeElement = this; }
  click() {
    if (this.disabled) return;
    this.doc.clicks.push(this.id || `[data-v3-tab="${this.dataset.v3Tab}"]`);
    this.dispatchEvent({ type: 'click', bubbles: true });
  }
}

function fixture({ owner = '', v3Ready = true, victoryReady = true } = {}) {
  const doc = new FixtureEventTarget();
  doc.clicks = []; doc.createElement = (tag) => new FixtureElement(doc, tag);
  doc.body = new FixtureElement(doc, 'body');
  doc.getElementById = (id) => descendants(doc.body).find((node) => node.id === id) || null;
  doc.querySelectorAll = (selector) => doc.body.querySelectorAll(selector);
  doc.querySelector = (selector) => doc.body.querySelector(selector);
  const add = (id, parent = doc.body, attrs = {}, tag = 'div') => {
    const node = new FixtureElement(doc, tag, id, attrs); parent.append(node); return node;
  };
  const root = add('earnWorkspace');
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
  win.location = { pathname: '/dapp/earn-preview/', hash: '#earn', reload: () => reloads.push(win.location.pathname + win.location.hash), assign: (url) => { win.assigned = url; } };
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
  runInNewContext(routerSource, { window: win, document: doc, location: win.location, history: win.history,
    CustomEvent: class { constructor(type, { detail }) { this.type = type; this.detail = detail; } } });
  return { doc, win, root, sections, add, addV3Tabs, forbiddenClicks, reloads, flush, mutate, wallet, ready, emitVictory,
    get victorySnapshot() { return victorySnapshot; } };
}

const INITIAL_VIEWS = ['victoryLocksTab', 'earnPositionsTab', '[data-v3-tab="positions"]'];
test('mount and category navigation select native views once without wallet, MAX or signed-action clicks', () => {
  const f = fixture();
  const original = { ...f.sections };
  const api = mountEarnWorkspace(f.doc, f.win);
  assert.deepEqual(f.doc.clicks, INITIAL_VIEWS);
  for (const category of ['v2', 'v3', 'victory', 'all', 'v2', 'all']) { api.selectCategory(category); f.flush(); }
  assert.deepEqual(f.doc.clicks, INITIAL_VIEWS);
  assert.deepEqual(f.forbiddenClicks, []);
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
  for (const [id, node] of Object.entries(original)) assert.equal(f.doc.getElementById(id), node);
  assert.equal(mountEarnWorkspace(f.doc, f.win), undefined);
  assert.deepEqual(f.doc.clicks, INITIAL_VIEWS);
});

test('V3 readiness initializes views once even if the readiness event repeats', () => {
  const f = fixture({ v3Ready: false });
  mountEarnWorkspace(f.doc, f.win);
  assert.deepEqual(f.doc.clicks, ['victoryLocksTab']);
  f.addV3Tabs();
  f.doc.dispatchEvent({ type: 'tree:v3-workspace-ready' });
  f.doc.dispatchEvent({ type: 'tree:v3-workspace-ready' });
  assert.deepEqual(f.doc.clicks, ['victoryLocksTab', 'earnPositionsTab', '[data-v3-tab="positions"]']);
  assert.equal(f.root.dataset.nativeReady, 'true');
  assert.deepEqual(f.forbiddenClicks, []);
});

test('late VICTORY initialization cannot reset the positions view or click unbound native tabs', () => {
  const f = fixture({ victoryReady: false });
  mountEarnWorkspace(f.doc, f.win);
  assert.deepEqual(f.doc.clicks, []);
  assert.notEqual(f.root.dataset.nativeReady, 'true');
  f.win.TREE_VICTORY_WORKSPACE_READY = true;
  f.doc.dispatchEvent({ type: 'tree:victory-workspace-ready' });
  f.doc.dispatchEvent({ type: 'tree:victory-workspace-ready' });
  f.doc.dispatchEvent({ type: 'tree:v3-workspace-ready' });
  assert.equal(f.doc.getElementById('victoryLocksTab').getAttribute('aria-selected'), 'true');
  assert.deepEqual(f.doc.clicks, ['victoryLocksTab', 'earnPositionsTab', '[data-v3-tab="positions"]']);
  assert.equal(f.root.dataset.nativeReady, 'true');
  assert.equal(f.doc.body.dataset.earnView, 'positions');
  assert.deepEqual(f.forbiddenClicks, []);
});

test('native readiness preserves an Explore or management choice made while modules were loading', () => {
  for (const kind of ['explore', 'victory', 'reinvest']) {
    const f = fixture({ victoryReady: false }); const api = mountEarnWorkspace(f.doc, f.win);
    if (kind === 'explore') api.openExplore(); else api.openManage(kind);
    assert.deepEqual(f.doc.clicks, []);
    f.win.TREE_VICTORY_WORKSPACE_READY = true;
    f.doc.dispatchEvent({ type: 'tree:victory-workspace-ready' });
    assert.equal(f.doc.body.dataset.earnView, kind === 'explore' ? 'explore' : 'manage');
    if (kind !== 'explore') assert.equal(f.doc.getElementById(kind === 'reinvest' ? 'victoryReinvestTab' : 'victoryLockerTab').getAttribute('aria-selected'), 'true');
    assert.deepEqual(f.forbiddenClicks, []);
  }
});

test('reward shortcuts focus their positions without reloading readers or opening financial actions', () => {
  const f = fixture({ owner: OWNER_A });
  mountEarnWorkspace(f.doc, f.win); f.ready();
  const originalCards = [...f.doc.getElementById('v3PositionList').children];
  f.doc.clicks.length = 0;
  for (const [id, category] of [['earnV2RewardsLink', 'v2'], ['earnV3RewardsLink', 'v3'], ['earnVictoryRewardsLink', 'victory']]) {
    f.doc.getElementById(id).click(); f.flush();
    assert.equal(f.doc.body.dataset.earnCategory, category);
    assert.equal(f.doc.body.dataset.earnView, 'positions');
    assert.equal(f.doc.activeElement, f.doc.getElementById('earnCategoryPanel'));
    assert.ok(f.doc.getElementById('earnCategoryDescription').textContent.length > 40);
    assert.equal(f.doc.getElementById('earnCategoryDescription').hidden, false);
  }
  assert.deepEqual(f.doc.clicks, ['earnV2RewardsLink', 'earnV3RewardsLink', 'earnVictoryRewardsLink']);
  assert.deepEqual(f.doc.getElementById('v3PositionList').children, originalCards);
  assert.deepEqual(f.forbiddenClicks, []);
  f.wallet(OWNER_B);
  f.doc.getElementById('earnV3RewardsLink').click(); f.flush();
  assert.equal(f.doc.body.dataset.earnCategory, 'victory', 'an obsolete wallet document cannot navigate back into its positions');
  assert.equal(f.root.inert, true);
});

test('explicit Add actions open native forms and Back restores positions without invoking their submit controls', () => {
  const f = fixture(); const api = mountEarnWorkspace(f.doc, f.win);
  f.doc.clicks.length = 0;
  api.openExplore(); assert.equal(f.doc.body.dataset.earnView, 'explore');
  assert.equal(f.doc.getElementById('earnCategoryDescription').hidden, true);
  for (const [kind, expected] of [
    ['v2', ['earnRoutesTab', 'earnV2ZapOpen']], ['v3', ['[data-v3-tab="zap"]']],
    ['victory', ['victoryLockerTab']], ['reinvest', ['victoryReinvestTab']],
  ]) {
    f.doc.clicks.length = 0; api.openManage(kind);
    assert.equal(f.doc.body.dataset.earnView, 'manage'); assert.deepEqual(f.doc.clicks, expected);
    assert.equal(f.doc.getElementById('earnCategoryDescription').hidden, true);
    api.backToPositions(); f.flush(); assert.equal(f.doc.body.dataset.earnView, 'positions');
    assert.equal(f.doc.getElementById('earnCategoryDescription').hidden, false);
  }
  assert.deepEqual(f.forbiddenClicks, []);
  assert(!f.doc.clicks.includes('dappWallet'));
});

test('native route aliases filter the existing groups and keep unrelated destinations on the canonical dApp', () => {
  const f = fixture(); mountEarnWorkspace(f.doc, f.win); f.doc.clicks.length = 0;
  for (const [alias, category] of [['v3', 'v3'], ['victory', 'victory'], ['v2', 'v2'], ['earn', 'all']]) {
    f.win.TREE_PANEL_ROUTER.showPanel(alias);
    assert.equal(f.doc.body.dataset.earnCategory, category);
    assert.equal(f.doc.body.dataset.activePanel, 'earn');
    assert.equal(f.doc.querySelectorAll('.earn-category-group').filter((node) => !node.hidden).length, category === 'all' ? 3 : 1);
  }
  assert.deepEqual(f.doc.clicks, []);
  f.win.TREE_PANEL_ROUTER.showPanel('swap'); assert.equal(f.win.assigned, '/dapp/#swap');
});

test('native Compound enters management once and Back returns to its original V3 or All context', () => {
  for (const origin of ['v3', 'all']) {
    const f = fixture({ owner: OWNER_A });
    const compound = f.add('nativeCompound', f.sections.v3, { 'data-v3-compound-position': POSITION_ID }, 'button');
    const reinvest = f.add('victoryReinvestView', f.sections.victory); reinvest.hidden = true;
    let nativeCalls = 0;
    // The native section handler runs between the hub capture and bubble handlers.
    // Its exported compound opener switches views directly, without clicking a tab.
    f.sections.v3.addEventListener('click', (event) => {
      if (!event.target.closest('[data-v3-compound-position]')) return;
      nativeCalls++;
      f.win.history.pushState({ panelId: 'victory' }, '', '#victory');
      f.win.TREE_PANEL_ROUTER.showPanel('victory');
      f.doc.getElementById('victoryLocksTab').setAttribute('aria-selected', 'false');
      f.doc.getElementById('victoryReinvestTab').setAttribute('aria-selected', 'true');
      reinvest.hidden = false;
    });
    const api = mountEarnWorkspace(f.doc, f.win);
    api.selectCategory(origin); f.flush(); compound.focus(); f.doc.clicks.length = 0;
    compound.click(); f.flush();
    assert.equal(nativeCalls, 1);
    assert.deepEqual(f.doc.clicks, ['nativeCompound'], 'adapter must not repeat native Compound or click a reinvest tab');
    assert.equal(f.doc.body.dataset.earnView, 'manage');
    assert.equal(f.doc.body.dataset.earnCategory, 'victory');
    assert.equal(f.doc.getElementById('earnManageBar').hidden, false);
    assert.equal(reinvest.hidden, false);
    assert.equal(f.doc.getElementById('earnManageTitle').textContent, 'Reinvest wallet VICTORY');
    f.doc.getElementById('earnBackToPositions').click(); f.flush();
    assert.equal(f.doc.body.dataset.earnView, 'positions');
    assert.equal(f.doc.body.dataset.earnCategory, origin);
    assert.equal(f.doc.activeElement, compound, 'Back restores the originating position control');
    assert.equal(nativeCalls, 1); assert.deepEqual(f.forbiddenClicks, []);
  }
});

test('native hash-only history preserves the canonical review pathname after alias routing', () => {
  const f = fixture(); mountEarnWorkspace(f.doc, f.win);
  for (const alias of ['victory', 'v3', 'earn']) {
    const nativeState = { panelId: alias };
    f.win.history.pushState(nativeState, '', `#${alias}`);
    assert.equal(f.win.location.pathname, '/dapp/', 'fixture reproduces hash resolution against the HTML asset base');
    f.win.TREE_PANEL_ROUTER.showPanel(alias);
    assert.equal(f.win.location.pathname, '/dapp/earn-preview/');
    assert.equal(f.win.location.hash, `#${alias}`);
    assert.equal(f.win.history.state, nativeState, 'replaceState preserves the native navigation state');
    assert.equal(f.win.history.replacements.at(-1), `https://tree-token.xyz/dapp/earn-preview/#${alias}`);
  }
  assert.equal(f.win.history.replacements.length, 3);
  f.win.TREE_PANEL_ROUTER.showPanel('v3');
  assert.equal(f.win.history.replacements.length, 3, 'already-canonical navigation does not add another history replacement');
});

test('DOM summaries count actual positions once and retain separate token reward labels', () => {
  const f = fixture({ owner: OWNER_A }); mountEarnWorkspace(f.doc, f.win);
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—', 'uninitialized native data is not verified empty');
  f.ready();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '6');
  assert.equal(f.doc.getElementById('earnFarmRewards').textContent, '12.345');
  assert.equal(f.doc.getElementById('earnLockRewards').textContent, '7.5 VICTORY');
  assert.equal(f.doc.getElementById('earnLockSuiRewards').textContent, 'Claimable weekly SUI: 0.002 SUI');
  assert.equal(f.doc.getElementById('earnVictoryPrincipal').textContent, '6 VICTORY');
  f.doc.getElementById('earnV2PositionRefresh').disabled = true; f.mutate();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '5+');
  assert.equal(f.doc.getElementById('earnFarmRewards').textContent, '—');
  f.doc.getElementById('v3PositionStatus').className = 'v3-status error'; f.mutate();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '3+');
  f.doc.getElementById('victoryStatus').className = 'status error';
  f.emitVictory({ ...f.victorySnapshot, revision: 2, locks: { status: 'error', records: null } });
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
  assert.equal(f.doc.getElementById('earnLockRewards').textContent, '—');
});

test('V2 completed-empty differs from uninitialized data and invalid position links do not establish ownership', () => {
  const f = fixture({ owner: OWNER_A }); mountEarnWorkspace(f.doc, f.win);
  const status = f.doc.getElementById('earnV2PositionStatus');
  const link = f.doc.getElementById('earnV2PositionLink');
  status.textContent = 'No staked SUI/TREE V2 farm position was found for this wallet.';
  f.doc.getElementById('earnV2ClaimableVictory').textContent = '0 VICTORY'; f.mutate();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '0+');
  assert.equal(f.doc.getElementById('earnFarmRewards').textContent, '0');
  status.className = 'status success'; status.textContent = 'Your live SUI/TREE V2 farm position is loaded.';
  link.hidden = false;
  for (const href of ['#', 'https://other.example/mainnet/object/' + POSITION_ID, 'https://suiscan.xyz/mainnet/object/not-an-object']) {
    link.href = href; f.mutate();
    assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
    assert.equal(f.doc.getElementById('earnFarmRewards').textContent, '—');
  }
  link.href = `https://suiscan.xyz/mainnet/object/${POSITION_ID}`; f.mutate();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '1+');
});

test('owner change blocks native areas and clears old summaries despite late renders or navigation', () => {
  const f = fixture({ owner: OWNER_A }); const api = mountEarnWorkspace(f.doc, f.win); f.ready();
  f.doc.clicks.length = 0; f.wallet(OWNER_B);
  assert.equal(f.root.inert, true); assert.equal(f.doc.getElementById('earnPositionViews').hidden, true);
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
  assert.equal(f.doc.getElementById('earnFarmRewards').textContent, '—');
  assert.equal(f.doc.getElementById('earnLockRewards').textContent, '—');
  assert.deepEqual(f.reloads, ['/dapp/earn-preview/#earn']);
  f.ready(); api.selectCategory('v3'); api.openManage('reinvest'); api.openExplore(); f.flush();
  assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
  assert.equal(f.doc.getElementById('earnPositionViews').hidden, true); assert.equal(f.root.inert, true);
  assert.deepEqual(f.doc.clicks, []); assert.deepEqual(f.forbiddenClicks, []);
});

test('first connection does not reload, same-owner events retain results, and disconnect clears them', () => {
  const f = fixture(); mountEarnWorkspace(f.doc, f.win);
  f.wallet(OWNER_A); f.ready(); f.wallet(OWNER_A);
  assert.deepEqual(f.reloads, []); assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '6');
  f.wallet(null);
  assert.deepEqual(f.reloads, ['/dapp/earn-preview/#earn']);
  assert.equal(f.root.inert, true); assert.equal(f.doc.getElementById('earnTotalPositions').textContent, '—');
});

test('refresh and connect require their explicit controls and refresh only the selected native category', () => {
  const f = fixture({ owner: OWNER_A }); const api = mountEarnWorkspace(f.doc, f.win); f.ready(); f.doc.clicks.length = 0;
  api.selectCategory('v3'); f.flush(); f.doc.getElementById('earnRefreshAll').click();
  assert.deepEqual(f.doc.clicks, ['earnRefreshAll', 'v3RefreshPositions']);
  f.doc.clicks.length = 0; api.selectCategory('all'); f.flush(); f.doc.getElementById('earnRefreshAll').click();
  assert.deepEqual(f.doc.clicks, ['earnRefreshAll', 'earnV2PositionRefresh', 'v3RefreshPositions', 'victoryRefresh']);
  f.doc.clicks.length = 0; f.doc.getElementById('earnConnectWallet').click();
  assert.deepEqual(f.doc.clicks, ['earnConnectWallet', 'dappWallet']);
  assert.deepEqual(f.forbiddenClicks, []);
});

test('lock disclosure and claim controls persist across loading, zero, error and tiny-positive read updates', () => {
  const f = fixture({ owner: OWNER_A }); mountEarnWorkspace(f.doc, f.win); f.ready();
  const id = (name) => f.doc.getElementById(name);
  const disclosure = id('earnVictoryLocksDisclosure');
  assert.equal(disclosure.open, false);
  const claimVictory = id('victoryClaimRewards'), claimSui = id('victoryClaimSui');
  disclosure.open = true; disclosure.querySelector('summary').focus();
  const initial = f.victorySnapshot;
  f.emitVictory({ ...initial, revision: 2, locks: { status: 'loading', records: null } });
  assert.equal(id('earnVictoryPrincipal').textContent, '—');
  assert.equal(id('victorySuiClaimableTotal').textContent, 'Checking…');
  assert.equal(id('victoryLockList').hidden, true);
  assert.equal(disclosure.open, true); assert.equal(f.doc.activeElement, disclosure.querySelector('summary'));
  f.emitVictory(initial);
  assert.equal(id('earnVictoryPrincipal').textContent, '—', 'an older revision cannot replace the current loading state');
  f.emitVictory({ ...initial, revision: 2, rewards: { ...initial.rewards, sui: { status: 'error', amountRaw: null } } });
  assert.equal(id('victorySuiClaimableTotal').textContent, '—');
  assert.match(id('earnVictorySuiStatus').textContent, /unavailable/);
  assert.equal(id('earnVictoryPrincipal').textContent, '6 VICTORY');
  f.emitVictory({ ...initial, revision: 3, rewards: { ...initial.rewards, sui: { status: 'ready', amountRaw: '0' } } });
  assert.equal(id('victorySuiClaimableTotal').textContent, '0 SUI');
  assert.match(id('earnVictorySuiStatus').textContent, /No SUI is currently claimable/);
  f.emitVictory({ ...initial, revision: 4, rewards: { ...initial.rewards, sui: { status: 'ready', amountRaw: '1' } } });
  assert.equal(id('victorySuiClaimableTotal').textContent, '0.000000001 SUI');
  assert.equal(disclosure.open, true);
  assert.equal(id('victoryClaimRewards'), claimVictory); assert.equal(id('victoryClaimSui'), claimSui);
  assert.deepEqual(f.forbiddenClicks, []);
});

test('native lock rerender restores matching history disclosure and focus without stealing a later focus choice', () => {
  const f = fixture({ owner: OWNER_A }); mountEarnWorkspace(f.doc, f.win); f.ready();
  const list = f.doc.getElementById('victoryLockList');
  const addCard = () => {
    const card = f.add('', list, { class: 'victory-user-lock', 'data-victory-lock-id': '1' }, 'article');
    const heading = f.add('', card, {}, 'strong'); heading.textContent = 'Lock #1';
    const grid = f.add('', card, { class: 'victory-user-lock-grid' });
    for (let i = 0; i < 8; i++) f.add('', grid).textContent = String(i);
    return card;
  };
  let card = addCard(); f.mutate();
  let history = card.querySelector('details'); history.open = true;
  history.dispatchEvent({ type: 'toggle' }); history.querySelector('summary').focus();
  f.win.dispatchEvent({ type: 'tree:victory-locks-rendering' });
  list.textContent = ''; f.doc.activeElement = f.doc.body; card = addCard(); f.mutate();
  history = card.querySelector('details');
  assert.equal(history.open, true); assert.equal(f.doc.activeElement, history.querySelector('summary'));
  f.win.dispatchEvent({ type: 'tree:victory-locks-rendering' });
  list.textContent = ''; f.doc.getElementById('earnVictoryRefresh').focus(); card = addCard(); f.mutate();
  assert.equal(card.querySelector('details').open, true);
  assert.equal(f.doc.activeElement, f.doc.getElementById('earnVictoryRefresh'));
  assert.deepEqual(f.forbiddenClicks, []);
});

test('compact VICTORY refresh delegates only to its existing read control and rejects another owner snapshot', () => {
  const f = fixture({ owner: OWNER_A }); mountEarnWorkspace(f.doc, f.win); f.ready(); f.doc.clicks.length = 0;
  f.doc.getElementById('earnVictoryRefresh').click();
  assert.deepEqual(f.doc.clicks, ['earnVictoryRefresh', 'victoryRefresh']);
  f.emitVictory({ ...f.victorySnapshot, owner: OWNER_B, revision: 10, locks: { status: 'ready', records: [] } });
  assert.equal(f.doc.getElementById('earnVictoryPrincipal').textContent, '6 VICTORY');
  f.doc.getElementById('victoryRefresh').disabled = true; f.mutate(); f.doc.clicks.length = 0;
  f.doc.getElementById('earnVictoryRefresh').click();
  assert.deepEqual(f.doc.clicks, []);
  assert.deepEqual(f.forbiddenClicks, []);
});

test('preview preserves canonical wallet and farm modules and isolates native presentation/exit modules', () => {
  const scripts = [...markup.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)].map((match) => match[1]);
  const paths = scripts.map((src) => new URL(src, 'https://tree-token.xyz').pathname);
  const nativePaths = [
    '/dapp/interaction-bootstrap.js', '/scripts/wallet.js', '/dapp/earn-transactions.js',
    '/dapp/earn-preview/native/victory-center.js', '/dapp/earn-v3-zap.js', '/dapp/earn-preview/native/v3-workspace.js',
    '/dapp/earn-preview/native/v3-transactions.js', '/dapp/v3-rebalance-test.js', '/dapp/earn-preview/native/earn-v2-exit.js',
  ];
  assert.deepEqual([...paths].sort(), [...nativePaths, '/dapp/earn-preview/workspace.js', '/dapp/earn-preview/panel-router.js'].sort());
  assert.equal(new Set(paths).size, paths.length);
  for (const src of scripts) assert.equal(new URL(src, 'https://tree-token.xyz').origin, 'https://tree-token.xyz');
  assert.doesNotMatch(markup, /<script\b[^>]*\bonload\s*=|<script\b(?![^>]*\bsrc=)[^>]*>\s*\S/i);
  for (const id of ['earnWorkspace', 'earn', 'v3', 'victory', 'earnV2PositionLink', 'victoryLockList', 'dappWallet',
    'victoryClaimRewards', 'victoryClaimSui', 'victoryMyLockCount', 'earnVictoryPrincipal', 'earnV2ManageLiquidity', 'earnV2ExitPanel']) {
    assert.equal([...markup.matchAll(new RegExp(`\\bid="${id}"`, 'g'))].length, 1, `${id} must retain one original native identity`);
  }
  assert.match(markup, /<base href="\/dapp\/">/);
  assert.match(markup, /<details id="earnVictoryLocksDisclosure" class="earn-victory-locks">/);
  assert.ok(markup.indexOf('id="victoryClaimRewards"') < markup.indexOf('id="earnVictoryLocksDisclosure"'));
  assert.ok(markup.indexOf('id="victoryClaimSui"') < markup.indexOf('id="earnVictoryLocksDisclosure"'));
  assert.match(markup, /id="earnV2ManageLiquidity"[^>]*aria-expanded="false"[^>]*aria-controls="earnV2ExitPanel"/);
  assert.match(markup, /<section id="earnV2ExitPanel" hidden/);
});

test('new adapter and router cannot construct, sign, submit or independently fetch wallet data', () => {
  for (const source of [adapterSource, routerSource]) {
    assert.doesNotMatch(source, /\b(?:import|require)\s*(?:\(|\{|['"])/);
    assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|getBalance|listBalances|listOwnedObjects|initSuiClient|signTransaction|signAndExecuteTransaction|signPersonalMessage|executeTransaction|executeTransactionBlock)\s*\(/);
    assert.doesNotMatch(source, /\bnew\s+(?:Transaction|TransactionBlock|SuiClient|SuiGrpcClient)\b/);
    assert.doesNotMatch(source, /\b(?:localStorage|sessionStorage|indexedDB)\b|document\.cookie/);
    assert.doesNotMatch(source, /\.innerHTML\s*=|\.outerHTML\s*=|\.cloneNode\s*\(/, 'native nodes and their attached listeners must be preserved');
    assert.doesNotMatch(source, /earnZapAction|earnZapMax|earnStakeExisting|earnClaimVictory|earnV3ZapAction|victoryLockAction|victoryClaimRewards|victoryClaimSui|victoryReinvestAction|data-victory-unlock|data-v3-[\w-]*submit|data-turbos-locked-claim/);
  }
});
