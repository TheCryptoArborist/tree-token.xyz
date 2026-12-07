// Synthetic DOM/API fixtures validate browser data flow; they are not live quote evidence.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const base = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dapp/swap-preview');
const source = fs.readFileSync(path.join(base, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
const mainHtml = fs.readFileSync(path.join(base, '../../production/normal-swap-static/index.html'), 'utf8');
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const V3 = '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf';
const V2 = '0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc';
const TURBOS = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
const BOOM_POOL = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
const SHOCK_POOL = '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53';
const BOOM_BRIDGE = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
const SHOCK_BRIDGE = '0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158';
const OWNER = '0x' + '1'.repeat(64);
const NOW = Date.parse('2026-12-05T04:00:00Z');
const CANONICAL = 'https://tree-token.xyz';

class Element {
  constructor(tag) {
    this.tagName = tag; this.children = []; this.attributes = {}; this.listeners = {}; this.dataset = {}; this.style = {};
    this.className = ''; this.value = ''; this.disabled = false; this.hidden = false; this.open = false; this._text = '';
  }
  set textContent(text) { this._text = String(text); this.children = []; }
  get textContent() { return this._text + this.children.map(e => e.textContent).join(''); }
  append(...children) { for (const c of children) { c.parent = this; this.children.push(c); } }
  replaceChildren(...children) { this.children = []; this._text = ''; this.append(...children); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  removeAttribute(k) { delete this.attributes[k]; }
  addEventListener(k, fn) { (this.listeners[k] ??= []).push(fn); }
  dispatch(k, target = this) { for (const fn of this.listeners[k] ?? []) fn({ target, preventDefault() {} }); }
  focus() { this.focused = true; }
  showModal() { this.open = true; }
  close() { this.open = false; this.dispatch('close'); }
  querySelectorAll(selector) {
    const all = []; const visit = e => { for (const c of e.children) { if (selector === 'button' && c.tagName === 'button') all.push(c); visit(c); } };
    visit(this); return all;
  }
  closest(selector) { return selector.startsWith('button') && this.tagName === 'button' ? this : this.parent?.closest(selector) || null; }
}

function fixture(raw = '10000000000', sell = false, now = NOW) {
  const amount = BigInt(raw), visible = (amount * 500n + 9999n) / 10000n;
  const tokenIn = sell ? TREE : SUI, tokenOut = sell ? SUI : TREE;
  const baseline = sell ? amount / 40n : amount * 40n, output = baseline - baseline / 1000n;
  const visibleOut = output * visible / amount;
  const timestamps = { generatedAt: new Date(now).toISOString(), expiresAt: new Date(now + 30000).toISOString() };
  const leg = (venue, input, out, pool) => ({ id: venue, type: 'direct', venue,
    venueLabel: ({ v3: 'SuiDEX V3', suidex: 'SuiDEX V2', cetus: 'Cetus', turbos: 'Turbos' })[venue], executionKind: ({ v3: 'suidex-v3-direct', suidex: 'suidex-v2-direct', cetus: 'cetus-direct', turbos: 'turbos-direct' })[venue], pairId: pool, poolIds: [pool],
    tokenIn, tokenOut, amountIn: String(input), amountOut: String(out), minAmountOut: String(out - out / 100n),
    gasEstimate: null, feePercent: 0.25, priceImpactPercent: 0.1 });
  const legs = [leg('cetus', visible, visibleOut, CETUS), leg('v3', amount - visible * 3n, output - visibleOut * 3n, V3),
    leg('suidex', visible, visibleOut, V2), leg('turbos', visible, visibleOut, TURBOS)];
  const selectedPlan = { ...timestamps, id: 'fixture-plan', type: 'split', tokenIn, tokenOut, amountIn: raw,
    amountOut: String(output), minAmountOut: String(legs.reduce((sum, item) => sum + BigInt(item.minAmountOut), 0n)),
    legs, minVisibleBps: 500, visibleAmountIn: String(visible * 2n), slippageBps: 100, outputLossBps: 10, gasEstimate: null };
  return { schemaVersion: 2, mode: 'automatic', status: 'ok', tokenIn, tokenOut, amountIn: raw,
    decimalsIn: sell ? 6 : 9, decimalsOut: sell ? 9 : 6, slippageBps: 100, ...timestamps,
    selectedPlan, baselineAmountOut: String(baseline),
    policy: { id: 'tree-four-pool-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
      gasIncludedInRanking: false, previewOnly: true, minParallelLegs: 4, requiredPoolIds: [V2, V3, CETUS, TURBOS] },
    gasCandidates: [selectedPlan],
    gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8, eligibleSubsets: 1, candidateCount: 1,
      requiresWallet: true, globalOptimumClaimed: false },
    coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus', status: 'available', poolIds: [CETUS] }], warnings: [],
    search: { method: 'exhaustive quoted grid', sampledInputBps: Array.from({ length: 20 }, (_, index) => (index + 1) * 500), maxParallelLegs: 6, globalOptimumClaimed: false } };
}

const response = body => ({ ok: true, status: 200, json: async () => body });
const flush = () => new Promise(resolve => setImmediate(resolve));
function boot(fetcher, { origin = 'https://candidate--tree-token.netlify.app', search = '', runtime = null, storage = new Map(), normal = false } = {}) {
  let now = NOW, timerId = 0;
  const timers = new Map(), listeners = {}, requests = [];
  const nodes = Object.fromEntries([...(normal ? mainHtml : html).matchAll(/<(\w+)([^<>]*\bid="([^"]+)"[^<>]*)>/g)].map(m => {
    const element = new Element(m[1]); element.hidden = /\bhidden\b/.test(m[2]); element.disabled = /\bdisabled\b/.test(m[2]);
    element.value = /\bvalue="([^"]*)"/.exec(m[2])?.[1] || ''; return [m[3], element];
  }));
  if (normal) nodes.treeNormalSwap.dataset.treeSwapMode = 'live';
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const window = {
    location: { origin, search }, navigator: { clipboard: { async writeText(value) { window.copiedDigest = value; } } },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) },
    setTimeout(fn, delay) { const id = ++timerId; timers.set(id, { at: now + delay, fn }); return id; },
    clearTimeout(id) { timers.delete(id); }, setInterval() {},
    addEventListener(k, fn) { (listeners[k] ??= []).push(fn); },
    removeEventListener(k, fn) { listeners[k] = (listeners[k] || []).filter(listener => listener !== fn); },
    events: [], dispatchEvent(event) { window.events.push(event); for (const fn of listeners[event.type] ?? []) fn(event); },
  };
  const context = vm.createContext({ document: { createElement: tag => new Element(tag), getElementById: id => nodes[id] }, window,
    fetch: async (url, options) => { requests.push({ url, options }); const params = new URLSearchParams(url.split('?')[1]);
      if (url === '/api/tree-v3-overview') return response({ market: { suiUsd: 1, treeUsd: .000025 } });
      return fetcher ? fetcher(url, options) : response(params.get('mode') === 'wallet-swap'
        ? normalFixture(params.get('amountIn'), params.get('tokenIn') === TREE, now) : params.get('mode') === 'wallet-test'
        ? walletFixture(now) : fixture(params.get('amountIn'), params.get('tokenIn') === TREE, now)); },
    AbortController, AbortSignal: { timeout(ms) { const controller = new AbortController();
      window.setTimeout(() => controller.abort(new DOMException('Simulation timed out. Please try again.', 'TimeoutError')), ms);
      return controller.signal; } }, URLSearchParams, structuredClone, console, Date: ClockDate, BigInt, Number, Set, Map,
    CustomEvent: class { constructor(type, options = {}) { this.type = type; this.detail = options.detail; } } });
  if (runtime) window.__testModules = runtime.modules;
  vm.runInContext(source + (runtime ? '\nasync function loadTestModules() { return window.__testModules; }' : ''), context);
  const app = { nodes, window, requests, context, read: expression => vm.runInContext(expression, context),
    async tick(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); } await flush(); },
    setTime(value) { now = value; } };
  if (runtime) installSimulation(app);
  return app;
}

function walletFixture(now = NOW) {
  const quote = fixture('10000000000', true, now);
  quote.schemaVersion = 3; quote.mode = 'wallet-test'; quote.policy.previewOnly = false;
  quote.execution = { id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: '10000000000', requiredPool: CETUS, requiresWalletApproval: true };
  return quote;
}

function normalFixture(raw = '10000000000', sell = false, now = NOW) {
  const quote = fixture(raw, sell, now);
  quote.schemaVersion = 4; quote.mode = 'wallet-swap'; quote.policy.previewOnly = false;
  quote.execution = { id: sell ? 'tree-sell-tree-v1' : 'tree-buy-sui-v1', chain: 'sui:mainnet',
    tokenIn: quote.tokenIn, tokenOut: quote.tokenOut, amountIn: raw,
    requiredPoolIds: [V2, V3, CETUS, TURBOS], requiresWalletApproval: true };
  return quote;
}

function singleCetusFixture(now = NOW, sell = true) {
  const quote = fixture('10000000000', sell, now), plan = quote.selectedPlan;
  const leg = { ...plan.legs[0], amountIn: plan.amountIn, amountOut: plan.amountOut,
    minAmountOut: String(BigInt(plan.amountOut) - BigInt(plan.amountOut) / 100n) };
  Object.assign(plan, { type: 'direct', legs: [leg], id: `${leg.id}:${leg.amountIn}`,
    minAmountOut: leg.minAmountOut, visibleAmountIn: plan.amountIn });
  return quote;
}

function broadFixture(count = 6, sell = false, raw = '10000000000', now = NOW, walletTest = false) {
  const quote = fixture(raw, sell, now), totalIn = BigInt(raw), totalOut = BigInt(quote.selectedPlan.amountOut);
  const descriptors = [
    ['suidex-v2', 'suidex', 'SuiDEX V2', V2], ['suidex-v3', 'v3', 'SuiDEX V3', V3],
    ['cetus', 'cetus', 'Cetus', CETUS], ['turbos', 'turbos', 'Turbos', TURBOS],
    ['aftermath-boom', 'aftermath', 'Aftermath · BOOM', BOOM_POOL, BOOM_BRIDGE, 'BOOM'],
    ['aftermath-shock', 'aftermath', 'Aftermath · SHOCK', SHOCK_POOL, SHOCK_BRIDGE, 'SHOCK'],
  ];
  const chosen = descriptors.slice(0, count);
  let inputLeft = totalIn, outputLeft = totalOut;
  quote.selectedPlan.legs = chosen.map(([id, venue, label, pool, bridge, partner], index) => {
    const last = index === chosen.length - 1, amountIn = last ? inputLeft : totalIn / 20n, amountOut = last ? outputLeft : totalOut / 20n;
    inputLeft -= amountIn; outputLeft -= amountOut;
    const leg = { ...quote.selectedPlan.legs[0], id, venue, venueLabel: label, pairId: pool, poolIds: [pool],
      executionKind: bridge ? 'tree-multi-hop' : ({ v3: 'suidex-v3-direct', suidex: 'suidex-v2-direct', cetus: 'cetus-direct', turbos: 'turbos-direct' })[venue],
      type: bridge ? 'multi-hop' : 'direct', amountIn: String(amountIn), amountOut: String(amountOut), minAmountOut: String(amountOut - amountOut / 100n) };
    if (bridge) {
      leg.poolIds = sell ? [pool, bridge] : [bridge, pool];
      const partnerType = `0x${'b'.repeat(64)}::partner::${partner}`;
      leg.hops = [
        { tokenIn: quote.tokenIn, tokenOut: partnerType, pairId: leg.poolIds[0], amountIn: leg.amountIn, amountOut: '500000000' },
        { tokenIn: partnerType, tokenOut: quote.tokenOut, pairId: leg.poolIds[1], amountIn: '500000000', amountOut: leg.amountOut },
      ];
    }
    return leg;
  });
  const p = quote.selectedPlan;
  p.id = p.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
  p.minAmountOut = String(p.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
  p.visibleAmountIn = String(p.legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n));
  quote.coverage = descriptors.map(([id, venue, label, pool, bridge]) => ({ id, venue, label, status: 'available', poolIds: bridge ? [pool, bridge] : [pool] }));
  if (walletTest) { quote.schemaVersion = 3; quote.mode = 'wallet-test'; quote.policy.previewOnly = false; quote.execution = walletFixture(now).execution; }
  return quote;
}

function connectLive(app, owner = OWNER) {
  const listeners = new Set(), account = { address: owner, chains: ['sui:mainnet'] };
  const wallet = { name: 'Fixture wallet', chains: ['sui:mainnet'], accounts: [account], features: {
    'sui:signTransaction': { signTransaction() { throw new Error('UI tests never call a real wallet.'); } },
    'standard:events': { on(event, callback) { assert.equal(event, 'change'); listeners.add(callback); return () => listeners.delete(callback); } },
  } };
  app.window.currentWallet = wallet; app.window.currentAccount = account; connect(app, owner);
  return { account, wallet, changed: () => { for (const listener of listeners) listener({ accounts: wallet.accounts }); } };
}

// This controller double tests the UI contract only. The strict byte, signature,
// persistence and on-chain checks are covered by tree-swap-test.test.mjs.
function testRuntime({ prepareWait, prepareError, reviewOutput, approveWait, approvalError, approvalContextCheck = false, unresolved = false, terminalStatus = 'confirmed', loadError,
  poolVerification = true, reconcileError, reconcileWait } = {}) {
  const calls = { prepare: [], prepareOptions: [], approve: [], reconcile: 0, reconciledDigests: [], invalidate: 0, created: 0 };
  let state = { phase: 'idle', review: null, pending: null, receipt: null, error: '' }, options;
  const persist = () => options.storage.setItem('fixture:swap-attempt', JSON.stringify(state.pending));
  const emit = () => options.onChange(state);
  const receipt = () => {
    const result = { status: terminalStatus, digest: state.pending.digest, owner: state.pending.owner,
      amountIn: state.pending.plan.amountIn, amountOut: state.pending.plan.amountOut, minAmountOut: state.pending.plan.minAmountOut,
      gasCost: '1000000', checkpoint: '1', timestamp: String(NOW), cetus: { poolId: CETUS, eventCount: 1,
        amountIn: state.pending.plan.legs.find(leg => leg.venue === 'cetus').amountIn,
        amountOut: state.pending.plan.legs.find(leg => leg.venue === 'cetus').amountOut } };
    if (terminalStatus === 'confirmed' && poolVerification) result.poolVerification = {
      schemaVersion: 1, complete: true, pools: ['cetus', 'suidex', 'v3', 'turbos'].map(venue => {
        const leg = state.pending.plan.legs.find(leg => leg.venue === venue);
        return { venue, poolId: leg.pairId, eventCount: 1, amountIn: leg.amountIn, amountOut: leg.amountOut };
      }),
    };
    return result;
  };
  const controller = {
    getState: () => state, getPending: () => state.pending,
    invalidate() { calls.invalidate++; state.review = null;
      if (!['signing', 'submitting'].includes(state.phase)) state.phase = state.pending?.status === 'pending' ? 'pending' : state.receipt?.status || 'idle'; emit(); },
    async prepare(quote, preparationOptions) {
      calls.prepare.push(quote); calls.prepareOptions.push(preparationOptions);
      state.review = null; state.error = ''; state.phase = 'preparing'; emit();
      if (prepareWait) await prepareWait;
      if (prepareError) { state.error = prepareError; state.phase = 'idle'; emit(); throw new Error(prepareError); }
      state.review = Object.freeze({ id: 'review-1', owner: options.getContext().owner, chain: 'sui:mainnet', amountIn: quote.amountIn,
        expectedAmountOut: reviewOutput ?? quote.selectedPlan.amountOut, minAmountOut: quote.selectedPlan.minAmountOut, expiresAt: quote.expiresAt,
        digest: String(2 + calls.prepare.length).repeat(44), gasBudget: '5000000', gasEstimate: '1000000', plan: quote.selectedPlan, policy: quote.policy, execution: quote.execution });
      state.phase = 'prepared'; emit(); return state.review;
    },
    async approve(review) {
      const approvalContext = options.getContext();
      assert.equal(review, state.review); calls.approve.push(review); state.phase = 'signing'; emit();
      if (approveWait) await approveWait;
      if (approvalContextCheck && (approvalContext.version !== options.getContext().version
        || approvalContext.wallet !== options.getContext().wallet || approvalContext.account !== options.getContext().account)) {
        state.error = 'Wallet context changed.'; state.phase = 'idle'; state.review = null; emit(); throw new Error(state.error);
      }
      if (approvalError) { state.error = approvalError; state.phase = 'idle'; state.review = null; emit(); throw new Error(approvalError); }
      state.pending = { schemaVersion: 1, kind: review.execution.id, origin: CANONICAL, chain: 'sui:mainnet', owner: review.owner,
        digest: review.digest, bytesSHA256: 'a'.repeat(64), plan: review.plan, policy: review.policy, execution: review.execution,
        createdAt: new Date(NOW).toISOString(), submittedAt: new Date(NOW).toISOString(), status: 'pending' };
      state.review = null; state.phase = 'pending'; persist(); emit();
      if (!(typeof unresolved === 'function' ? unresolved(calls.approve.length) : unresolved)) { state.receipt = receipt(); state.pending.status = terminalStatus; state.pending.receipt = state.receipt;
        state.phase = terminalStatus; persist(); emit(); }
      return state;
    },
    async reconcile(digest) { calls.reconcile++; calls.reconciledDigests.push(digest); if (!state.pending) throw new Error('No pending transaction.');
      if (reconcileWait) await reconcileWait;
      if (reconcileError) { state.error = reconcileError; emit(); throw new Error(reconcileError); }
      state.error = '';
      state.receipt = receipt(); state.pending.status = terminalStatus; state.pending.receipt = state.receipt;
      state.phase = terminalStatus; persist(); emit(); return state; },
  };
  return { calls, controller, modules: {
    Transaction: class {}, SuiGrpcClient: class {}, fromBase64() {}, toBase64() {}, signTransaction() {},
    createTreeSwapTestController(input) { if (loadError) throw new Error(loadError); calls.created++; options = input;
      const saved = input.storage.getItem('fixture:swap-attempt'); if (saved) { state.pending = JSON.parse(saved); state.phase = state.pending.status; state.receipt = state.pending.receipt || null; }
      return controller; },
  } };
}

function connect(app, owner = OWNER) {
  app.window.getWalletConnectionState = () => ({ connected: true, address: owner, name: 'Fixture wallet' });
  app.window.dispatchEvent({ type: 'tree:wallet-changed' });
}

function installSimulation(app, { wait, buildWait, gasCost = '1000000', simulatedOutput, inspectError, waitForAbort = false, choosePlan } = {}) {
  const calls = { compare: [], validate: [], build: [], simulate: [], inspect: [], signed: 0 };
  const client = { core: { async getBalance({ coinType }) { const balance = coinType === SUI ? '1000000000000000000' : '1000000000000000';
    return { balance: { balance, coinBalance: balance, addressBalance: '0' } }; },
    async simulateTransaction(args) { calls.simulate.push(args);
    if (waitForAbort) return new Promise((resolve, reject) => args.signal.addEventListener('abort', () => reject(args.signal.reason), { once: true }));
    return wait ? await wait : { fixture: true }; } } };
  app.window.initSuiClient = () => client;
  app.window.signAndExecuteTransactionBlock = () => { calls.signed++; throw new Error('Signing is forbidden in this test.'); };
  app.window.__simulationModules = { Transaction: class {}, transactionModule: {
    validateSplitPlan(plan, options) { calls.validate.push({ plan, options }); },
    async buildSplitTransaction(args) { calls.build.push(args); return { async build() { if (buildWait) await buildWait(); return new Uint8Array([1, 2, 3]); } }; },
    inspectSplitSimulation(args) { calls.inspect.push(args); if (inspectError) throw new Error(inspectError);
      return { success: true, amountOut: simulatedOutput ?? args.plan.amountOut, minAmountOut: args.plan.minAmountOut, gasCost, warnings: [] }; },
  } };
  app.window.__simulationModules.gasModule = { async compareTreeGasPlans(args) {
    calls.compare.push(args); args.assertCurrent();
    const plan = choosePlan ? choosePlan(args.quote) : args.quote.selectedPlan;
    const { transactionModule } = app.window.__simulationModules;
    transactionModule.validateSplitPlan(plan, { owner: args.owner });
    const tx = await transactionModule.buildSplitTransaction({ Transaction: args.Transaction, client, owner: args.owner, plan });
    args.assertCurrent(); const bytes = await tx.build({ client }); args.assertCurrent();
    const controller = new AbortController(), abort = () => controller.abort(args.signal.reason);
    args.signal.addEventListener('abort', abort, { once: true });
    const timer = app.window.setTimeout(() => controller.abort(new DOMException('Simulation timed out. Please try again.', 'TimeoutError')), 15000);
    try {
      const raw = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true, signal: controller.signal,
        include: { effects: true, balanceChanges: true, events: true, transaction: true } });
      const inspection = transactionModule.inspectSplitSimulation({ result: raw, owner: args.owner, plan });
      args.assertCurrent();
      const sell = args.quote.tokenIn === TREE;
      return Object.freeze({ owner: args.owner, quoteId: args.quote.selectedPlan.id, plan, inspection,
        summary: { method: 'checked-owner-shortlist', objective: sell ? 'net-sui-output' : 'tree-per-total-sui',
          candidateCount: args.quote.gasCandidates?.length || 1, measuredCount: args.quote.gasCandidates?.length || 1,
          failedCount: 0, complete: true, globalOptimumClaimed: false,
          comparedAt: new Date(app.read('Date.now()')).toISOString(), expiresAt: args.quote.expiresAt,
          originalPlanId: args.quote.selectedPlan.id, selectedPlanId: plan.id, changed: plan.id !== args.quote.selectedPlan.id,
          gasCost, netSuiOutput: sell ? String(BigInt(inspection.amountOut) - BigInt(gasCost)) : null,
          totalSuiCost: sell ? null : String(BigInt(plan.amountIn) + BigInt(gasCost)) }, warnings: [] });
    } finally { app.window.clearTimeout(timer); args.signal.removeEventListener('abort', abort); }
  } };
  app.read('loadSimulationModules = async () => window.__simulationModules');
  return calls;
}

test('one automatically selected quote replaces comparison choices and starts without a wallet', async () => {
  const app = boot(); await flush();
  assert.equal(new URLSearchParams(app.requests[0].url.split('?')[1]).get('mode'), 'automatic');
  assert.equal(app.nodes.expectedOutput.textContent, '399,600');
  assert.match(app.nodes.minimumReceived.textContent, /395,604 TREE/);
  assert.equal(app.nodes.networkCost.textContent, 'Compare after wallet connection');
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet to simulate');
  assert.equal(app.nodes.simulateButton.disabled, false);
  assert.equal(app.nodes.routeDetails.hidden, false); assert.equal(app.nodes.routeDetails.open, false);
  assert.match(app.nodes.allocationDetails.textContent, /0\.5 SUI/);
  assert.match(app.nodes.allocationDetails.textContent, /Cetus/);
  assert.match(app.nodes.routeExplanation.textContent, /Every swap includes.*Cetus, Turbos, SuiDEX V2 and SuiDEX V3/);
  assert.equal(app.read('state.quote.policy.id'), 'tree-four-pool-visible-5-v1');
  assert.equal(app.read('state.quote.policy.minParallelLegs'), 4);
  assert.equal(app.nodes.outputLabel.textContent, 'You receive · estimated');
  assert.equal(app.nodes.gasComparisonSummary.hidden, true);
  assert.doesNotMatch(html, /<table|type="radio"|routePolicy|comparisonRows|Best single route|participation floor/i);
  assert.equal(typeof app.window.openWalletManager, 'undefined');
});

test('input edits clear old output immediately and debounce into one exact fresh request', async () => {
  const app = boot(); await flush();
  app.nodes.amountInput.value = '1.000000001'; app.nodes.amountInput.dispatch('input');
  assert.equal(app.nodes.expectedOutput.textContent, '—'); assert.equal(app.read('state.quote'), null);
  await app.tick(200); assert.equal(app.requests.length, 1);
  app.nodes.amountInput.value = '2.000000001'; app.nodes.amountInput.dispatch('input');
  await app.tick(399); assert.equal(app.requests.length, 1);
  await app.tick(1); assert.equal(app.requests.length, 2);
  assert.equal(new URLSearchParams(app.requests[1].url.split('?')[1]).get('amountIn'), '2000000001');
  assert.equal(app.read('state.quote.amountIn'), '2000000001');
});

test('buy/sell and amount presets request exact raw amounts in the new direction', async () => {
  const app = boot(); await flush(); app.nodes.sellDirection.dispatch('click'); await flush();
  assert.equal(app.read('state.quote.tokenIn'), TREE); assert.equal(app.read('state.quote.amountIn'), '10000000000');
  assert.equal(app.nodes.outputSymbol.textContent, 'SUI'); assert.equal(app.nodes.expectedOutput.textContent, '0.24975');
  const preset = app.nodes.amountPresets.children.find(button => button.dataset.amount === '1000000');
  app.nodes.amountPresets.dispatch('click', preset); await flush(); assert.equal(app.read('state.quote.amountIn'), '1000000000000');
});

test('empty, excessive-precision and invalid inputs cannot retain an executable quote', async () => {
  const app = boot(); await flush();
  for (const value of ['', '0', '-1', '1e3', '1.0000000001']) {
    const before = app.requests.length; app.nodes.amountInput.value = value; app.nodes.amountInput.dispatch('input'); await app.tick(400);
    assert.equal(app.requests.length, before); assert.equal(app.read('state.quote'), null);
    assert.equal(app.nodes.expectedOutput.textContent, '—'); assert.equal(app.nodes.simulateButton.disabled, true);
  }
});

test('late replies and stale failures cannot overwrite a changed amount or direction', async () => {
  for (const firstFails of [false, true]) {
    let resolveFirst, rejectFirst;
    const pending = new Promise((resolve, reject) => { resolveFirst = resolve; rejectFirst = reject; }); let calls = 0;
    const app = boot(async url => { const p = new URLSearchParams(url.split('?')[1]); return ++calls === 1 ? pending : response(fixture(p.get('amountIn'), p.get('tokenIn') === TREE)); });
    app.nodes.sellDirection.dispatch('click'); await flush();
    assert.equal(app.requests[0].options.signal.aborted, true);
    if (firstFails) rejectFirst(new Error('Old request failure')); else resolveFirst(response(fixture()));
    await flush(); assert.equal(app.read('state.quote.tokenIn'), TREE); assert.equal(app.nodes.expectedOutput.textContent, '0.24975');
    assert.doesNotMatch(app.nodes.quoteStatus.textContent, /Old request/);
  }
});

test('an unavailable automatic route displays its reason and never falls back to a baseline', async () => {
  const quote = fixture(); quote.status = 'unavailable'; quote.selectedPlan = null; quote.reason = 'No qualifying TREE pool can fill this amount.';
  const app = boot(async () => response(quote)); await flush();
  assert.equal(app.nodes.expectedOutput.textContent, '—'); assert.equal(app.nodes.minimumReceived.textContent, '—');
  assert.equal(app.nodes.simulateButton.textContent, 'Route unavailable'); assert.equal(app.nodes.simulateButton.disabled, true);
  assert.equal(app.nodes.routeExplanation.hidden, true); assert.match(app.nodes.quoteStatus.textContent, /No qualifying TREE pool/);
});

test('malformed identity, policy, sums, route metadata and slippage fail closed', async () => {
  const changes = [q => { q.schemaVersion = 1; }, q => { q.mode = 'comparison'; }, q => { q.tokenOut = TREE.toLowerCase(); },
    q => { q.decimalsOut = 9; }, q => { q.slippageBps = 200; }, q => { q.selectedPlan.slippageBps = 200; },
    q => { q.policy.id = 'other'; }, q => { q.policy.minVisibleBps = 0; }, q => { q.policy.minVisibleSui = '1'; },
    q => { q.policy.maxOutputLossBps = 100; }, q => { q.policy.gasIncludedInRanking = true; }, q => { q.policy.previewOnly = false; },
    q => { q.selectedPlan.minVisibleBps = 1000; }, q => { q.selectedPlan.amountOut = String(BigInt(q.selectedPlan.amountOut) + 1n); },
    q => { q.selectedPlan.legs[0].minAmountOut = String(BigInt(q.selectedPlan.legs[0].minAmountOut) - 1n); q.selectedPlan.minAmountOut = String(BigInt(q.selectedPlan.minAmountOut) - 1n); },
    q => { q.selectedPlan.legs[0].feePercent = -1; }, q => { q.selectedPlan.legs[0].priceImpactPercent = 6; },
    q => { q.selectedPlan.legs[1].poolIds = [CETUS]; q.selectedPlan.legs[1].pairId = CETUS; },
    q => { q.selectedPlan.expiresAt = new Date(NOW + 40000).toISOString(); },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(NOW + 60000).toISOString(); },
    q => { q.baselineAmountOut = String(BigInt(q.baselineAmountOut) * 2n); }, q => { q.selectedPlan = null; },
    q => { q.status = 'unavailable'; q.reason = 'Unavailable'; }];
  for (const change of changes) {
    const quote = fixture(); change(quote); const app = boot(async () => response(quote)); await flush();
    assert.equal(app.read('state.quote'), null, String(change)); assert.equal(app.nodes.expectedOutput.textContent, '—');
    assert.equal(app.nodes.quoteStatus.dataset.tone, 'error');
  }
});

test('single-route buy selections, injected singleton candidates and downgraded buy policies fail before wallet or build', async () => {
  const changes = [
    q => { q.selectedPlan = singleCetusFixture(NOW, false).selectedPlan; },
    q => { q.gasCandidates.push(singleCetusFixture(NOW, false).selectedPlan); },
    q => { delete q.gasCandidates; },
    q => { q.gasCandidates = []; },
    q => { q.policy.id = 'tree-visible-5-v1'; delete q.policy.minParallelLegs; },
    q => { delete q.policy.minParallelLegs; },
    q => { q.policy.minParallelLegs = 1; },
    q => { q.policy.minParallelLegs = 3; },
    q => { q.policy.extra = true; },
  ];
  for (const change of changes) {
    const quote = fixture(); change(quote);
    const app = boot(async () => response(quote)); let connections = 0;
    app.window.openWalletManager = () => { connections++; };
    const simulation = installSimulation(app); await flush(); await app.read('primaryAction()');
    assert.equal(app.read('state.quote'), null, String(change)); assert.equal(app.nodes.expectedOutput.textContent, '—');
    assert.equal(app.nodes.quoteStatus.dataset.tone, 'error'); assert.equal(connections, 0);
    assert.equal(simulation.compare.length, 0); assert.equal(simulation.build.length, 0); assert.equal(simulation.signed, 0);
  }
});

test('sell quotes reject old or weakened participation policies', async () => {
  for (const mutate of [q => { q.policy.id = 'tree-visible-5-v1'; }, q => { q.policy.minParallelLegs = 2; }]) {
    const quote = fixture('10000000000', true); mutate(quote);
    const app = boot(async url => response(new URLSearchParams(url.split('?')[1]).get('tokenIn') === TREE ? quote : fixture()));
    await flush(); app.nodes.sellDirection.dispatch('click'); await flush();
    assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /routing policy/);
  }
});

test('insufficient visible share or meaningful SUI activity is rejected', async () => {
  const underShare = fixture(); underShare.selectedPlan.legs[0].amountIn = '200000000'; underShare.selectedPlan.legs[3].amountIn = '200000000'; underShare.selectedPlan.legs[1].amountIn = '9100000000'; underShare.selectedPlan.visibleAmountIn = '400000000';
  const app = boot(async () => response(underShare)); await flush(); assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /participation/);
  const sell = fixture('10000000000', true); const plan = sell.selectedPlan;
  plan.legs[0].amountOut = '1000000'; plan.legs[3].amountOut = '1000000'; plan.legs[1].amountOut = String(BigInt(plan.amountOut) - 2000000n - BigInt(plan.legs[2].amountOut));
  for (const leg of plan.legs) leg.minAmountOut = String(BigInt(leg.amountOut) - BigInt(leg.amountOut) / 100n);
  plan.minAmountOut = String(plan.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
  const other = boot(async url => response(new URLSearchParams(url.split('?')[1]).get('tokenIn') === TREE ? sell : fixture()));
  await flush(); other.nodes.sellDirection.dispatch('click'); await flush(); assert.equal(other.read('state.quote'), null); assert.match(other.nodes.quoteStatus.textContent, /participation/);
});

test('expired quotes clear prices and simulation measurements and offer refresh', async () => {
  const app = boot(); await flush(); connect(app); installSimulation(app); await app.read('simulateSwap()');
  assert.equal(app.nodes.networkCost.textContent, '0.001 SUI');
  await app.tick(30001); app.read('updateFreshness()');
  assert.equal(app.nodes.expectedOutput.textContent, '—'); assert.equal(app.nodes.minimumReceived.textContent, '—');
  assert.equal(app.read('state.measurement'), null); assert.equal(app.nodes.simulationResult.hidden, true);
  assert.equal(app.nodes.simulateButton.textContent, 'Refresh quote'); assert.match(app.nodes.quoteFreshness.textContent, /expired/);
  await app.read('primaryAction()'); assert.equal(app.read('quoteIsFresh()'), true); assert.equal(app.nodes.simulateButton.textContent, 'Simulate swap');
});

test('pool warnings and endpoint errors are text-only and actionable', async () => {
  const quote = fixture(); quote.coverage[0].reason = '<img src=x onerror=alert(1)>'; quote.warnings = ['<script>alert(1)</script>'];
  const app = boot(async () => response(quote)); await flush();
  assert.match(app.nodes.coverageList.textContent, /<img/); assert.match(app.nodes.quoteWarnings.textContent, /<script/);
  const tags = e => [e.tagName, ...e.children.flatMap(tags)];
  assert.equal(tags(app.nodes.coverageList).includes('img'), false); assert.equal(tags(app.nodes.quoteWarnings).includes('script'), false);
  const failed = boot(async () => ({ ok: false, status: 503, json: async () => ({ message: 'Pool state could not be refreshed.' }) }));
  await flush(); assert.equal(failed.read('state.quote'), null); assert.equal(failed.nodes.quoteStatus.textContent, 'Pool state could not be refreshed.');
});

test('connect action only opens the unchanged wallet manager; simulation requires a separate click', async () => {
  const app = boot(); await flush(); let connections = 0;
  app.window.openWalletManager = async () => { connections++; connect(app); };
  const calls = installSimulation(app);
  await app.read('primaryAction()'); assert.equal(connections, 1); assert.equal(calls.simulate.length, 0); assert.equal(app.nodes.simulateButton.textContent, 'Simulate swap');
  await app.read('primaryAction()'); assert.equal(calls.simulate.length, 1); assert.equal(calls.signed, 0);
});

test('simulation uses the exact selected plan, checked balances and owner-bound gas without signing', async () => {
  const app = boot(); await flush(); connect(app); const calls = installSimulation(app);
  await app.read('simulateSwap()');
  assert.equal(calls.build.length, 1); assert.equal(calls.build[0].owner, OWNER);
  assert.equal(calls.build[0].plan.id, app.read('selectedPlan().id'));
  assert.equal(calls.simulate[0].checksEnabled, true);
  assert.ok(calls.simulate[0].signal instanceof AbortSignal);
  assert.equal(calls.simulate[0].signal.aborted, false);
  assert.deepEqual(JSON.parse(JSON.stringify(calls.simulate[0].include)), { effects: true, balanceChanges: true, events: true, transaction: true });
  assert.equal(calls.inspect[0].owner, OWNER); assert.equal(calls.signed, 0);
  assert.equal(app.nodes.networkCost.textContent, '0.001 SUI'); assert.equal(app.nodes.simulationResult.hidden, false);
  assert.match(app.nodes.simulationResult.textContent, /Simulation passed/); assert.match(app.nodes.simulationStatus.textContent, /No transaction was sent/);
});

test('a malformed singleton buy gas result never becomes a simulated allocation or live review', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime });
  await flush(); connectLive(app); app.nodes.buyDirection.dispatch('click'); await flush();
  const simulation = installSimulation(app, { choosePlan: () => singleCetusFixture(NOW, false).selectedPlan });
  await app.read('primaryAction()');
  assert.equal(app.read('state.gasComparison'), null); assert.equal(app.read('state.measurement'), null);
  assert.equal(app.read('selectedPlan().legs.length'), 4); assert.equal(app.nodes.simulationResult.hidden, true);
  assert.equal(app.nodes.gasComparisonSummary.hidden, true); assert.equal(app.nodes.outputLabel.textContent, 'You receive · estimated');
  assert.match(app.nodes.simulationStatus.textContent, /invalid allocation/);
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0); assert.equal(simulation.signed, 0);
});

test('matching comparison context cannot retain a singleton buy plan or a changed buy policy', async () => {
  for (const change of ['plan', 'policy']) {
    const app = boot(); await flush(); connect(app); installSimulation(app); await app.read('simulateSwap()');
    assert.equal(app.read('currentGasComparison() !== null'), true);
    if (change === 'plan') {
      app.window.invalidPlan = singleCetusFixture(NOW, false).selectedPlan;
      app.read('state.gasComparison = { ...state.gasComparison, plan: window.invalidPlan }');
    } else {
      app.read('state.quote.policy.minParallelLegs = 1; state.gasComparisonContext.sourceKey = JSON.stringify(state.quote)');
    }
    assert.equal(app.read('currentGasComparison()'), null, change);
    app.read('renderQuote()');
    assert.equal(app.read('state.measurement'), null); assert.equal(app.read('state.gasComparison'), null);
    assert.equal(app.nodes.simulationResult.hidden, true); assert.equal(app.nodes.gasComparisonSummary.hidden, true);
    assert.equal(app.nodes.outputLabel.textContent, 'You receive · estimated');
  }
});

test('gas comparison can select a lower gross split buy while canonical buys remain simulation-only', async () => {
  const quote = broadFixture(6), lower = fixture().selectedPlan;
  lower.legs[1].amountOut = String(BigInt(lower.legs[1].amountOut) - 100000000n);
  lower.legs[1].minAmountOut = String(BigInt(lower.legs[1].amountOut) - BigInt(lower.legs[1].amountOut) / 100n);
  lower.amountOut = String(BigInt(lower.amountOut) - 100000000n);
  lower.minAmountOut = String(lower.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
  quote.gasCandidates = [quote.selectedPlan, lower]; quote.gasSearch.candidateCount = quote.gasSearch.eligibleSubsets = 2;
  const runtime = testRuntime(), app = boot(async url => response(new URLSearchParams(url.split('?')[1]).get('tokenIn') === TREE
    ? fixture('10000000000', true) : quote), { origin: CANONICAL, runtime });
  await flush(); connectLive(app); app.nodes.buyDirection.dispatch('click'); await flush();
  const simulation = installSimulation(app, { choosePlan: q => q.gasCandidates[1] });
  await app.read('primaryAction()');
  assert.equal(simulation.compare.length, 1); assert.equal(app.read('selectedPlan().id'), lower.id);
  assert.equal(app.read('selectedPlan().legs.length'), 4); assert.equal(app.read('state.quote.selectedPlan.legs.length'), 6);
  assert.equal(app.nodes.expectedOutput.textContent, '399,500');
  assert.match(app.nodes.gasComparisonSummary.textContent, /TREE received per total SUI spent/);
  assert.match(app.nodes.routeExplanation.textContent, /Every swap includes.*Cetus, Turbos, SuiDEX V2 and SuiDEX V3/);
  assert.equal(app.nodes.simulationResult.hidden, false); assert.equal(app.nodes.testReview.hidden, true);
  assert.equal(app.nodes.approveSwapButton.disabled, true);
  await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0); assert.equal(simulation.signed, 0);
});

test('an unresponsive comparison aborts at its bounded deadline and restores the form', async () => {
  const app = boot(); await flush(); connect(app); const calls = installSimulation(app, { waitForAbort: true });
  const pending = app.read('simulateSwap()'); await flush();
  assert.equal(app.nodes.amountInput.disabled, true);
  await app.tick(14999); assert.equal(calls.simulate[0].signal.aborted, false);
  await app.tick(1); await pending;
  assert.equal(calls.simulate[0].signal.aborted, true); assert.equal(app.read('state.simulating'), false);
  assert.equal(app.nodes.amountInput.disabled, false); assert.equal(app.nodes.simulateButton.disabled, false);
  assert.equal(app.read('state.measurement'), null); assert.equal(app.nodes.simulationResult.hidden, true);
  assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
  assert.match(app.nodes.simulationStatus.textContent, /timed out/); assert.equal(calls.signed, 0);
});

test('zero and negative measured gas remain distinct from unknown gas', async () => {
  for (const [gasCost, display] of [['0', '0 SUI'], ['-552529', '−0.000552529 SUI']]) {
    const app = boot(); await flush(); connect(app); installSimulation(app, { gasCost }); await app.read('simulateSwap()');
    assert.equal(app.nodes.networkCost.textContent, display);
  }
});

test('input, direction, quote refresh and wallet changes clear every simulation result', async () => {
  for (const change of ['input', 'direction', 'refresh', 'wallet']) {
    const app = boot(); await flush(); connect(app); installSimulation(app); await app.read('simulateSwap()');
    if (change === 'input') { app.nodes.amountInput.value = '20'; app.nodes.amountInput.dispatch('input'); }
    if (change === 'direction') { app.nodes.sellDirection.dispatch('click'); await flush(); }
    if (change === 'refresh') await app.read('requestQuote()');
    if (change === 'wallet') connect(app, '0x' + '2'.repeat(64));
    assert.equal(app.read('state.measurement'), null, change); assert.equal(app.nodes.simulationResult.hidden, true, change);
    assert.equal(app.read('state.gasComparison'), null, change); assert.equal(app.nodes.gasComparisonSummary.hidden, true, change);
    assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation', change);
  }
});

test('a lower gross-output gas winner replaces the displayed allocation and is passed unchanged into live review', async () => {
  const quote = broadFixture(6, true), lower = fixture('10000000000', true).selectedPlan;
  const reduction = 100000n;
  lower.legs[1].amountOut = String(BigInt(lower.legs[1].amountOut) - reduction);
  lower.legs[1].minAmountOut = String(BigInt(lower.legs[1].amountOut) - BigInt(lower.legs[1].amountOut) / 100n);
  lower.amountOut = String(BigInt(lower.amountOut) - reduction);
  lower.minAmountOut = String(lower.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
  lower.id = lower.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
  quote.gasCandidates = [quote.selectedPlan, lower];
  const grossId = quote.selectedPlan.id, grossOutput = quote.selectedPlan.amountOut;
  const runtime = testRuntime(), app = boot(async () => response(quote), { origin: CANONICAL, runtime });
  await flush(); connectLive(app); const simulation = installSimulation(app, { choosePlan: q => q.gasCandidates[1] });
  await app.read('primaryAction()');
  assert.equal(simulation.compare.length, 1); assert.equal(app.requests.length, 2);
  assert.equal(app.read('state.quote.selectedPlan.id'), grossId); assert.equal(app.read('state.quote.selectedPlan.amountOut'), grossOutput);
  assert.equal(app.read('state.quote.policy.gasIncludedInRanking'), false); assert.equal(app.read('state.quote.policy.previewOnly'), true);
  assert.equal(app.read('selectedPlan().id'), lower.id); assert.equal(app.nodes.expectedOutput.textContent, '0.24965');
  assert.equal(app.nodes.allocationDetails.children.length, 5);
  assert.match(app.nodes.gasComparisonSummary.textContent, /2 successful allocations.*SUI received after network cost/);
  assert.match(app.nodes.gasComparisonSummary.textContent, /Network cost changed.*bounded comparison/);
  assert.equal(runtime.calls.prepare[0].selectedPlan, app.read('state.gasComparison.plan'));
  assert.equal(runtime.calls.prepareOptions[0].gasComparison, app.read('state.gasComparison'));
  assert.equal(runtime.calls.approve.length, 0); assert.equal(app.nodes.approveSwapButton.disabled, false);
});

test('single-Cetus selected plans and candidates are rejected before comparison or review', async () => {
  for (const initialSingle of [false, true]) {
    const single = singleCetusFixture(), quote = initialSingle ? single : fixture('10000000000', true);
    quote.gasCandidates = initialSingle ? [single.selectedPlan] : [quote.selectedPlan, single.selectedPlan];
    const runtime = testRuntime(), app = boot(async () => response(quote), { origin: CANONICAL, runtime });
    await flush(); connectLive(app); const simulation = installSimulation(app);
    await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
    assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /Every TREE swap must include/);
    assert.equal(simulation.compare.length, 0); assert.equal(runtime.calls.prepare.length, 0);
    assert.equal(runtime.calls.approve.length, 0); assert.equal(app.nodes.testReview.hidden, true);
  }
});

test('the receive headline uses checked output and the final review takes precedence over the earlier comparison', async () => {
  const simulationOnly = boot(); await flush(); connect(simulationOnly);
  installSimulation(simulationOnly, { simulatedOutput: '399500000000' });
  await simulationOnly.read('primaryAction()');
  assert.equal(simulationOnly.nodes.expectedOutput.textContent, '399,500');
  assert.equal(simulationOnly.nodes.outputLabel.textContent, 'You receive · simulated');
  assert.equal(simulationOnly.read('selectedPlan().amountOut'), '399600000000');
  const runtime = testRuntime({ reviewOutput: '249600000' });
  const app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app);
  installSimulation(app, { simulatedOutput: '249650000' }); await app.read('primaryAction()');
  assert.equal(app.read('state.measurement.result.amountOut'), '249650000');
  assert.equal(app.nodes.expectedOutput.textContent, '0.2496');
  assert.equal(app.nodes.outputLabel.textContent, 'You receive · simulated');
  assert.equal(app.read('selectedPlan().amountOut'), '249750000');
});

test('each missing core pool is rejected even when a broader Aftermath route preserves route count', async () => {
  for (const pool of [V2, V3, CETUS, TURBOS]) for (const sell of [false, true]) {
    const quote = broadFixture(6, sell), plan = quote.selectedPlan;
    const omitted = plan.legs.find(leg => leg.pairId === pool), receiver = plan.legs.find(leg => leg !== omitted);
    for (const key of ['amountIn', 'amountOut']) receiver[key] = String(BigInt(receiver[key]) + BigInt(omitted[key]));
    plan.legs = plan.legs.filter(leg => leg !== omitted);
    for (const leg of plan.legs) leg.minAmountOut = String(BigInt(leg.amountOut) - BigInt(leg.amountOut) / 100n);
    plan.minAmountOut = String(plan.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
    plan.visibleAmountIn = String(plan.legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n));
    const app = boot(async () => response(quote), { origin: sell ? CANONICAL : 'https://candidate--tree-token.netlify.app' });
    await flush();
    assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /Every TREE swap must include/);
    assert.equal(app.nodes.expectedOutput.textContent, '—'); assert.equal(app.nodes.approveSwapButton.disabled, true);
  }
});

test('a failed final preparation clears the preceding gas measurement and comparison', async () => {
  const runtime = testRuntime({ prepareError: 'The final checked simulation failed.' });
  const app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app);
  await app.read('primaryAction()');
  assert.equal(runtime.calls.prepare.length, 1); assert.equal(app.read('state.gasComparison'), null);
  assert.equal(app.read('state.measurement'), null); assert.equal(app.read('state.testQuote'), null);
  assert.equal(app.nodes.simulationResult.hidden, true); assert.equal(app.nodes.gasComparisonSummary.hidden, true);
  assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.approveSwapButton.disabled, true);
  assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
  assert.equal(app.nodes.outputLabel.textContent, 'You receive · estimated');
  assert.match(app.nodes.testStatus.textContent, /final checked simulation failed/);
});

test('replaced or mutated original quotes cannot retain measured output under the same selected-plan identity', async () => {
  for (const change of ['replacement', 'mutation']) {
    const app = boot(); await flush(); connect(app); installSimulation(app, { simulatedOutput: '399500000000' });
    await app.read('primaryAction()'); const originalId = app.read('state.quote.selectedPlan.id');
    app.read(change === 'replacement' ? 'state.quote = structuredClone(state.quote)' : 'state.quote.baselineAmountOut = String(BigInt(state.quote.baselineAmountOut) - 1n)');
    app.read('renderQuote()');
    assert.equal(app.read('state.quote.selectedPlan.id'), originalId, change);
    assert.equal(app.read('state.gasComparison'), null, change); assert.equal(app.read('state.measurement'), null, change);
    assert.equal(app.nodes.expectedOutput.textContent, '399,600', change);
    assert.equal(app.nodes.outputLabel.textContent, 'You receive · estimated', change);
    assert.equal(app.nodes.simulationResult.hidden, true, change); assert.equal(app.nodes.gasComparisonSummary.hidden, true, change);
  }
});

test('a source quote change during final preparation cannot restore the old comparison or review', async () => {
  for (const change of ['replacement', 'mutation']) {
    let resolve; const prepareWait = new Promise(done => { resolve = done; });
    const runtime = testRuntime({ prepareWait }), app = boot(undefined, { origin: CANONICAL, runtime });
    await flush(); connectLive(app); const pending = app.read('primaryAction()'); await flush();
    assert.equal(runtime.calls.prepare.length, 1, change);
    app.read(change === 'replacement' ? 'state.quote = structuredClone(state.quote)' : 'state.quote.baselineAmountOut = String(BigInt(state.quote.baselineAmountOut) - 1n)');
    resolve(); await pending;
    assert.equal(app.read('state.gasComparison'), null, change); assert.equal(app.read('state.measurement'), null, change);
    assert.equal(app.nodes.testReview.hidden, true, change); assert.equal(app.nodes.approveSwapButton.disabled, true, change);
    assert.equal(runtime.calls.approve.length, 0, change);
  }
});

test('a gas result cannot omit a core pool after the original quote passed', async () => {
  for (const pool of [V2, V3, CETUS, TURBOS]) {
    const quote = broadFixture(6, true), invalid = structuredClone(quote.selectedPlan);
    invalid.legs = invalid.legs.filter(leg => leg.pairId !== pool);
    const runtime = testRuntime(), app = boot(async () => response(quote), { origin: CANONICAL, runtime });
    await flush(); connectLive(app); installSimulation(app, { choosePlan: () => invalid });
    await app.read('primaryAction()');
    assert.equal(app.read('state.gasComparison'), null); assert.equal(app.read('state.measurement'), null);
    assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
    assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.simulationResult.hidden, true);
    assert.match(app.nodes.simulationStatus.textContent, /invalid allocation/);
  }
});

test('late comparisons are aborted and discarded after input, account or network changes', async () => {
  for (const change of ['input', 'account', 'network']) {
    let resolve; const wait = new Promise(done => { resolve = done; });
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime });
    await flush(); const live = connectLive(app); const simulation = installSimulation(app, { wait });
    const action = app.read('primaryAction()'); await flush();
    assert.equal(simulation.compare.length, 1, change);
    if (change === 'input') { app.nodes.amountInput.value = '20000'; app.nodes.amountInput.dispatch('input'); }
    if (change === 'account') { app.window.currentAccount = { ...live.account }; live.changed(); }
    if (change === 'network') { live.account.chains = ['sui:testnet']; live.changed(); }
    assert.equal(simulation.compare[0].signal.aborted, true, change);
    resolve({ fixture: true }); await action;
    assert.equal(app.read('state.gasComparison'), null, change); assert.equal(app.read('state.measurement'), null, change);
    assert.equal(app.nodes.simulationResult.hidden, true, change); assert.equal(app.nodes.gasComparisonSummary.hidden, true, change);
    assert.equal(runtime.calls.prepare.length, 0, change); assert.equal(runtime.calls.approve.length, 0, change);
  }
});

test('late simulation after a wallet switch away and back cannot restore a stale result', async () => {
  let resolve; const wait = new Promise(done => { resolve = done; });
  const app = boot(); await flush(); connect(app); installSimulation(app, { wait });
  const pending = app.read('simulateSwap()'); await flush();
  connect(app, '0x' + '2'.repeat(64)); connect(app, OWNER); resolve({ fixture: true }); await pending;
  assert.equal(app.read('state.measurement'), null); assert.equal(app.nodes.simulationResult.hidden, true);
  assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
});

test('simulation failure or quote expiry during building cannot show successful output or gas', async () => {
  const app = boot(); await flush(); connect(app); installSimulation(app, { inspectError: 'Exact input debit did not match.' });
  await app.read('simulateSwap()'); assert.equal(app.read('state.measurement'), null); assert.equal(app.nodes.simulationResult.hidden, true);
  assert.match(app.nodes.simulationStatus.textContent, /Exact input debit/); assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
  const expired = boot(); await flush(); connect(expired);
  const calls = installSimulation(expired, { buildWait: async () => expired.setTime(NOW + 31000) });
  await expired.read('simulateSwap()'); assert.equal(calls.simulate.length, 0); assert.equal(expired.read('state.measurement'), null);
  assert.equal(expired.nodes.expectedOutput.textContent, '—'); assert.equal(expired.nodes.simulateButton.textContent, 'Refresh quote');
});

test('preview preserves pinned dependencies and delegates live signing to the strict isolated controller', () => {
  assert.match(source, /import\('\/scripts\/wallet\.js'\)/);
  assert.match(source, /import\('\/dapp\/tree-split-transaction\.js'\)/);
  assert.match(source, /@mysten\/sui@2\.23\.1\/transactions/);
  assert.match(source, /@mysten\/wallet-standard@0\.21\.14/);
  assert.match(source, /import\('\/dapp\/tree-swap-test\.js'\)/);
  assert.doesNotMatch(source, /\.signAndExecute|\.signTransaction\(|\.executeTransaction\(/);
  assert.match(html, /This is a real transaction/);
  assert.match(html, /Approve swap in wallet/);
});

test('canonical page starts the exact sell test without asking for a signature or connecting a wallet', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime }); await flush();
  assert.equal(app.nodes.amountInput.value, '10000'); assert.equal(app.read('state.direction'), 'sell');
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet to review');
  assert.equal(app.nodes.modeBadge.textContent, 'Limited live test');
  assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.approveSwapButton.disabled, true);
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  assert.equal(typeof app.window.openWalletManager, 'undefined');
  assert.equal(app.requests.length, 1); assert.match(app.requests[0].url, /mode=automatic/);
});

test('candidate and noncanonical origins allow simulation but cannot prepare or approve a real swap', async () => {
  for (const origin of ['https://candidate--tree-token.netlify.app', 'http://tree-token.xyz', 'https://tree-token.xyz.evil.test', 'https://www.tree-token.xyz']) {
    const runtime = testRuntime(), app = boot(undefined, { origin, runtime }); await flush(); connectLive(app); installSimulation(app);
    app.nodes.sellDirection.dispatch('click'); await flush(); await app.read('primaryAction()');
    assert.equal(app.nodes.simulateButton.textContent, 'Simulate swap', origin);
    assert.equal(app.nodes.simulationResult.hidden, false, origin);
    assert.equal(app.nodes.approveSwapButton.hidden, true, origin);
    await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
    assert.equal(runtime.calls.created, 0, origin); assert.equal(runtime.calls.prepare.length, 0, origin); assert.equal(runtime.calls.approve.length, 0, origin);
    assert.ok(app.requests.every(request => !request.url.includes('wallet-test')), origin);
  }
});

test('live review wraps the fresh automatic winner in schema3 and requires a separate approval gesture', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app);
  assert.equal(app.nodes.simulateButton.textContent, 'Review test swap');
  await app.read('primaryAction()');
  assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.prepare[0].schemaVersion, 3);
  assert.equal(app.requests.length, 2); assert.ok(app.requests.every(request => request.url.includes('mode=automatic')));
  assert.equal(app.read('state.quote.mode'), 'automatic'); assert.equal(app.read('state.quote.policy.previewOnly'), true);
  assert.equal(app.read('state.quote.policy.gasIncludedInRanking'), false);
  assert.equal(runtime.calls.prepareOptions[0].gasComparison, app.read('state.gasComparison'));
  assert.equal(runtime.calls.approve.length, 0);
  assert.equal(app.nodes.testReview.hidden, false); assert.equal(app.nodes.approveSwapButton.disabled, false);
  assert.equal(app.nodes.simulateButton.hidden, true);
  assert.match(app.nodes.testReviewDetails.textContent, /10,000 TREE/); assert.match(app.nodes.testReviewDetails.textContent, /0\.005 SUI/);
  assert.match(app.nodes.testReviewDetails.textContent, /Cetus 5%/); assert.match(app.nodes.testReviewDetails.textContent, new RegExp(OWNER));
  assert.match(app.nodes.testReviewExpiry.textContent, /30s/);
  await app.read('approveTestSwap()');
  assert.equal(runtime.calls.approve.length, 1); assert.equal(app.nodes.testReview.hidden, true);
  assert.match(app.nodes.receiptDetails.textContent, /Test swap confirmed/); assert.match(app.nodes.receiptDetails.textContent, /0\.24975 SUI/);
  assert.equal(app.nodes.indexingNote.hidden, false); assert.match(app.nodes.testStatus.textContent, /verified on Sui Mainnet/);
  assert.match(app.nodes.transactionLink.href, /^https:\/\/suiscan\.xyz\/mainnet\/tx\//);
  await app.read('copyTestDigest()'); assert.equal(app.window.copiedDigest, '3'.repeat(44));
});

test('other canonical amounts including 10 SUI buys retain unsigned simulation', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app);
  const simulation = installSimulation(app);
  app.nodes.amountInput.value = '20000'; await app.read('requestQuote()'); await app.read('primaryAction()');
  assert.equal(simulation.simulate.length, 1); assert.equal(runtime.calls.prepare.length, 0);
  assert.match(app.nodes.simulationHint.textContent, /1 SUI buy or a 10,000 TREE sell/);
  app.nodes.buyDirection.dispatch('click'); await flush(); await app.read('primaryAction()');
  assert.equal(simulation.simulate.length, 2); assert.equal(runtime.calls.approve.length, 0);
});

test('the canonical buy link selects exactly 1 SUI and requires separate connection, review and approval', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime });
  await flush();
  assert.equal(app.nodes.amountInput.value, '1'); assert.equal(app.read('state.direction'), 'buy');
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet to review');
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  app.window.openWalletManager = async () => connectLive(app);
  await app.read('primaryAction()');
  assert.equal(app.nodes.simulateButton.textContent, 'Review test swap');
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  await app.read('primaryAction()');
  const reviewed = runtime.calls.prepare[0];
  assert.equal(reviewed.execution.id, 'tree-buy-1-sui-v1');
  assert.equal(reviewed.tokenIn, SUI); assert.equal(reviewed.tokenOut, TREE); assert.equal(reviewed.amountIn, '1000000000');
  assert.equal(reviewed.selectedPlan.legs.length, 4); assert.equal(runtime.calls.approve.length, 0);
  assert.match(app.nodes.testReviewDetails.textContent, /You pay1 SUIExpected output39,960 TREE/);
  assert.match(app.nodes.realTransactionNote.textContent, /spend 1 SUI to buy TREE/);
  assert.equal(app.nodes.approveSwapButton.disabled, false);
  await app.read('approveTestSwap()');
  assert.equal(runtime.calls.approve.length, 1); assert.equal(app.read('state.testPending.kind'), 'tree-buy-1-sui-v1');
  assert.match(app.nodes.receiptDetails.textContent, /Spent1 SUIReceived39,960 TREE/);
  assert.doesNotMatch(app.nodes.receiptDetails.textContent, /Sold|10,000 TREE/);
});

test('buy-test eligibility rejects other amounts, swapped execution IDs and noncanonical origins', async () => {
  for (const value of ['0.999999999', '1.000000001', '2', '10', '100']) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime });
    await flush(); connectLive(app); app.nodes.amountInput.value = value;
    await app.read('requestQuote()'); await app.read('primaryAction()');
    assert.equal(runtime.calls.prepare.length, 0, value); assert.equal(runtime.calls.approve.length, 0, value);
    assert.equal(app.nodes.simulationResult.hidden, false, value); assert.equal(app.nodes.approveSwapButton.disabled, true, value);
  }
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime });
  await flush();
  assert.throws(() => app.read(`validateQuote({ ...state.quote, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...state.quote.policy, previewOnly: false }, execution: TEST_EXECUTION }, currentRequest(), { walletTest: true })`), /exact 1 SUI buy or 10,000 TREE sell/);
  for (const origin of ['https://candidate--tree-token.netlify.app', 'https://tree-token.xyz.evil.test']) {
    const alternate = testRuntime(), other = boot(undefined, { origin, search: '?test=buy-1-sui', runtime: alternate });
    await flush();
    assert.equal(other.nodes.amountInput.value, '1'); assert.equal(other.read('state.direction'), 'buy');
    assert.equal(other.nodes.simulateButton.textContent, 'Connect wallet to simulate');
    connectLive(other); await other.read('requestQuote()');
    await other.read('primaryAction()'); await other.read('approveTestSwap()');
    assert.equal(alternate.calls.prepare.length, 0); assert.equal(alternate.calls.approve.length, 0);
  }
});

test('a prepared 1 SUI buy is invalidated by input, direction, expiry or wallet changes', async () => {
  for (const change of ['input', 'direction', 'expiry', 'wallet']) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime });
    await flush(); connectLive(app); await app.read('prepareTestSwap()');
    assert.equal(app.nodes.testReview.hidden, false, change);
    if (change === 'input') { app.nodes.amountInput.value = '10'; app.nodes.amountInput.dispatch('input'); }
    if (change === 'direction') { app.nodes.sellDirection.dispatch('click'); await flush(); }
    if (change === 'expiry') { await app.tick(30001); app.read('updateFreshness()'); }
    if (change === 'wallet') connectLive(app, '0x' + '2'.repeat(64));
    await app.read('approveTestSwap()');
    assert.equal(runtime.calls.approve.length, 0, change); assert.equal(app.nodes.approveSwapButton.disabled, true, change);
  }
});

test('a pending buy survives reload into the sell view and cannot produce a second approval', async () => {
  const storage = new Map(), runtime = testRuntime({ unresolved: true });
  const app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime, storage });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(app.read('state.testPending.kind'), 'tree-buy-1-sui-v1');
  app.nodes.sellDirection.dispatch('click'); await flush(); await app.read('prepareTestSwap()');
  assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.approve.length, 1);
  const recovered = testRuntime(), reloaded = boot(undefined, { origin: CANONICAL, runtime: recovered, storage });
  await flush(); assert.equal(reloaded.read('state.direction'), 'sell');
  assert.equal(reloaded.nodes.simulateButton.textContent, 'Check confirmation');
  await reloaded.read('primaryAction()');
  assert.equal(recovered.calls.reconcile, 1); assert.equal(recovered.calls.approve.length, 0);
  assert.match(reloaded.nodes.receiptDetails.textContent, /Spent1 SUIReceived39,960 TREE/);
});

test('malformed or unavailable refreshed automatic responses never prepare or enable approval', async () => {
  const mutations = [
    q => { q.schemaVersion = 3; }, q => { q.mode = 'wallet-test'; }, q => { q.policy.previewOnly = false; },
    q => { q.policy.gasIncludedInRanking = true; }, q => { q.amountIn = '20000000000'; },
    q => { q.selectedPlan.legs[0].venue = 'turbos'; },
    q => { q.status = 'unavailable'; q.selectedPlan = null; q.reason = 'Cetus participation is unavailable for this trade.'; },
  ];
  for (const mutate of mutations) {
    const quote = fixture('10000000000', true); mutate(quote); const runtime = testRuntime(); let requests = 0;
    const app = boot(async () => response(++requests === 1 ? fixture('10000000000', true) : quote), { origin: CANONICAL, runtime });
    await flush(); connectLive(app); await app.read('prepareTestSwap()');
    assert.equal(runtime.calls.prepare.length, 0); assert.equal(app.nodes.testReview.hidden, true);
    assert.equal(app.nodes.approveSwapButton.disabled, true); assert.match(app.nodes.quoteStatus.textContent, /quote|response|Cetus|routing|participation/i);
  }
});

test('review expires or invalidates on amount, direction, refresh, cancellation and wallet changes', async () => {
  for (const change of ['input', 'direction', 'refresh', 'cancel', 'expiry', 'wallet', 'chain', 'silent-chain', 'account']) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); const connected = connectLive(app);
    await app.read('prepareTestSwap()'); assert.equal(app.nodes.testReview.hidden, false, change);
    if (change === 'input') { app.nodes.amountInput.value = '20000'; app.nodes.amountInput.dispatch('input'); }
    if (change === 'direction') { app.nodes.buyDirection.dispatch('click'); await flush(); }
    if (change === 'refresh') await app.read('requestQuote()');
    if (change === 'cancel') app.nodes.cancelReviewButton.dispatch('click');
    if (change === 'expiry') { await app.tick(30001); app.read('updateFreshness()'); }
    if (change === 'wallet') connectLive(app, '0x' + '2'.repeat(64));
    if (change === 'chain') { connected.account.chains = ['sui:testnet']; connected.changed(); }
    if (change === 'silent-chain') connected.wallet.chains = ['sui:testnet'];
    if (change === 'account') { app.window.currentAccount = { ...connected.account }; connected.changed(); }
    await app.read('approveTestSwap()');
    assert.equal(runtime.calls.approve.length, 0, change); assert.equal(app.nodes.approveSwapButton.disabled, true, change);
    assert.equal(app.nodes.testReview.hidden, true, change);
  }
});

test('a same-address switch away and back during preparation cannot revive its review', async () => {
  let resolve; const prepareWait = new Promise(done => { resolve = done; });
  const runtime = testRuntime({ prepareWait }), app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); const live = connectLive(app);
  const preparing = app.read('prepareTestSwap()'); await flush();
  live.account.chains = ['sui:testnet']; live.changed(); live.account.chains = ['sui:mainnet']; live.changed();
  resolve(); await preparing;
  assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.approveSwapButton.disabled, true);
  await app.read('approveTestSwap()'); assert.equal(runtime.calls.approve.length, 0);
});

test('a refreshed automatic quote owns its lifetime independently of the previous quote', async () => {
  let resolve; const waitingQuote = new Promise(done => { resolve = done; });
  const runtime = testRuntime(); let requests = 0;
  const app = boot(() => ++requests === 1 ? Promise.resolve(response(fixture('10000000000', true))) : waitingQuote, { origin: CANONICAL, runtime });
  await flush(); connectLive(app); const preparing = app.read('prepareTestSwap()'); await flush();
  assert.equal(app.nodes.expectedOutput.textContent, '—');
  await app.tick(31000); app.read('updateFreshness()');
  assert.equal(app.requests.at(-1).options.signal.aborted, false);
  resolve(response(fixture('10000000000', true, NOW + 31000))); await preparing;
  assert.equal(app.nodes.testReview.hidden, false); assert.match(app.nodes.testReviewExpiry.textContent, /30s/);
  assert.equal(runtime.calls.approve.length, 0);
});

test('signing stays single-flight while a wallet prompt is open, even after quote expiry', async () => {
  let resolve; const approveWait = new Promise(done => { resolve = done; });
  const runtime = testRuntime({ approveWait, approvalError: 'The quote expired before broadcast. No transaction was sent.' });
  const app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app); await app.read('prepareTestSwap()');
  const waiting = app.read('approveTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(runtime.calls.approve.length, 1); assert.equal(app.nodes.amountInput.disabled, true);
  await app.tick(31000); app.read('updateFreshness()');
  assert.equal(app.read('state.approving'), true); assert.equal(app.nodes.amountInput.disabled, true);
  resolve(); await waiting;
  assert.equal(app.read('state.approving'), false); assert.equal(app.nodes.testAttempt.hidden, true);
  assert.match(app.nodes.testStatus.textContent, /expired/); assert.equal(runtime.calls.approve.length, 1);
});

test('unknown submission persists across reload and reconciles without another approval or wallet connection', async () => {
  const storage = new Map(), runtime = testRuntime({ unresolved: true });
  const app = boot(undefined, { origin: CANONICAL, runtime, storage }); await flush(); connectLive(app);
  await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(app.nodes.simulateButton.textContent, 'Check confirmation'); assert.equal(app.nodes.checkSwapButton.hidden, false);
  assert.equal(app.nodes.indexingNote.hidden, true); assert.match(app.nodes.testStatus.textContent, /not yet confirmed/);
  await app.read('prepareTestSwap()'); await app.read('approveTestSwap()'); assert.equal(runtime.calls.approve.length, 1);
  const recovered = testRuntime(), reloaded = boot(undefined, { origin: CANONICAL, runtime: recovered, storage }); await flush();
  assert.equal(reloaded.nodes.testDigest.textContent, '3'.repeat(44)); assert.equal(reloaded.nodes.simulateButton.textContent, 'Check confirmation');
  assert.equal(typeof reloaded.window.openWalletManager, 'undefined'); assert.equal(recovered.calls.approve.length, 0);
  await reloaded.read('primaryAction()');
  assert.equal(recovered.calls.reconcile, 1); assert.equal(recovered.calls.approve.length, 0);
  assert.match(reloaded.nodes.receiptDetails.textContent, /Test swap confirmed/); assert.equal(reloaded.nodes.checkSwapButton.hidden, true);
});

function receiptPoolRows(app) {
  const rows = [];
  const visit = element => { if (element.className === 'receipt-pool') rows.push(element); element.children.forEach(visit); };
  visit(app.nodes.receiptDetails); return rows;
}

test('confirmed buy and sell receipts show four exact verified pools with direction-correct actual amounts', async () => {
  for (const buy of [true, false]) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, search: buy ? '?test=buy-1-sui' : '', runtime });
    await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
    const rows = receiptPoolRows(app);
    assert.equal(rows.length, 4);
    assert.deepEqual(rows.map(row => row.children[0].children[0].textContent), ['Cetus ↗', 'SuiDEX V2 ↗', 'SuiDEX V3 ↗', 'Turbos ↗']);
    assert.deepEqual(rows.map(row => row.children[0].children[0].href),
      [CETUS, V2, V3, TURBOS].map(id => `https://suiscan.xyz/mainnet/object/${id}`));
    assert.ok(rows.every(row => row.children[0].children[1].textContent === 'Verified on-chain'));
    assert.equal(rows[0].children[1].textContent, buy ? '0.05 SUI → 1,998 TREE' : '500 TREE → 0.0124875 SUI');
    assert.equal(rows[2].children[1].textContent, buy ? '0.85 SUI → 33,966 TREE' : '8,500 TREE → 0.2122875 SUI');
    assert.equal(rows[0].children[2].textContent, '5% of swap input');
    assert.match(app.nodes.receiptDetails.textContent, /4 of 4 verified/);
    assert.match(app.nodes.testStatus.textContent, /activity in all four required pools were verified/);
    assert.equal(app.nodes.checkSwapButton.hidden, true);
    app.nodes[buy ? 'sellDirection' : 'buyDirection'].dispatch('click'); await flush();
    assert.equal(receiptPoolRows(app)[0].children[1].textContent, buy ? '0.05 SUI → 1,998 TREE' : '500 TREE → 0.0124875 SUI');
  }
  assert.match(html, /DEX Screener indexing is not checked automatically/);
  assert.match(html, new RegExp(`id="cetusPairLink" href="https://dexscreener\\.com/sui/${CETUS}"`));
  assert.match(html, new RegExp(`id="turbosPairLink" href="https://dexscreener\\.com/sui/${TURBOS}"`));
});

test('an older confirmed four-pool receipt can refresh its exact digest without wallet connection or another swap', async () => {
  const storage = new Map(), original = testRuntime({ poolVerification: false });
  const app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime: original, storage });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  const digest = app.nodes.testDigest.textContent;
  const refreshed = testRuntime(), reloaded = boot(undefined, { origin: CANONICAL, runtime: refreshed, storage }); await flush();
  assert.equal(receiptPoolRows(reloaded).length, 0);
  assert.match(reloaded.nodes.receiptDetails.textContent, /This saved receipt checked Cetus activity/);
  assert.doesNotMatch(reloaded.nodes.testStatus.textContent, /all four required pools were verified/);
  assert.equal(reloaded.nodes.checkSwapButton.hidden, false);
  assert.equal(reloaded.nodes.checkSwapButton.textContent, 'Check all pool activity');
  assert.equal(typeof reloaded.window.openWalletManager, 'undefined');
  await reloaded.read('checkTestConfirmation()');
  assert.deepEqual(refreshed.calls.reconciledDigests, [digest]);
  assert.equal(refreshed.calls.prepare.length, 0); assert.equal(refreshed.calls.approve.length, 0);
  assert.equal(reloaded.requests.length, 1, 'receipt refresh does not request another swap quote');
  assert.equal(receiptPoolRows(reloaded).length, 4); assert.equal(reloaded.nodes.testDigest.textContent, digest);
  assert.equal(reloaded.nodes.checkSwapButton.hidden, true);
});

test('a failed pool refresh preserves a confirmed older receipt and offers another read-only check', async () => {
  const storage = new Map(), original = testRuntime({ poolVerification: false });
  const app = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime: original, storage });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  const before = storage.get('fixture:swap-attempt');
  const runtime = testRuntime({ reconcileError: 'Pool verification is temporarily unavailable.' });
  const reloaded = boot(undefined, { origin: CANONICAL, runtime, storage }); await flush();
  await reloaded.read('checkTestConfirmation()');
  assert.match(reloaded.nodes.testStatus.textContent, /Pool verification is temporarily unavailable/);
  assert.match(reloaded.nodes.receiptDetails.textContent, /Test swap confirmed/);
  assert.equal(receiptPoolRows(reloaded).length, 0); assert.equal(reloaded.nodes.checkSwapButton.hidden, false);
  assert.equal(reloaded.nodes.checkSwapButton.textContent, 'Check all pool activity');
  assert.equal(reloaded.read('state.testPending.status'), 'confirmed');
  assert.equal(storage.get('fixture:swap-attempt'), before);
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
});

test('pool refresh is serialized and cannot prepare or approve another swap while it is in progress', async () => {
  const storage = new Map(), original = testRuntime({ poolVerification: false });
  const app = boot(undefined, { origin: CANONICAL, runtime: original, storage });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  let finish; const wait = new Promise(resolve => { finish = resolve; });
  const runtime = testRuntime({ reconcileWait: wait }), reloaded = boot(undefined, { origin: CANONICAL, runtime, storage });
  await flush(); const checking = reloaded.read('checkTestConfirmation()'); await flush();
  assert.equal(reloaded.nodes.checkSwapButton.disabled, true);
  assert.equal(reloaded.nodes.checkSwapButton.textContent, 'Checking pool activity…');
  assert.equal(reloaded.nodes.simulateButton.disabled, true);
  await reloaded.read('checkTestConfirmation()'); await reloaded.read('prepareTestSwap()'); await reloaded.read('approveTestSwap()');
  assert.equal(runtime.calls.reconcile, 1); assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  finish(); await checking;
  assert.equal(receiptPoolRows(reloaded).length, 4);
});

test('partial, duplicate or mismatched proof never renders a complete four-pool verification', async () => {
  const mutations = [
    proof => { proof.complete = false; }, proof => { proof.schemaVersion = 2; },
    proof => { proof.pools.pop(); }, proof => { proof.pools[3] = { ...proof.pools[0] }; },
    proof => { proof.pools[3].poolId = CETUS; }, proof => { proof.pools[2].amountIn = '1'; },
    proof => { proof.pools[1].amountOut = '0'; }, proof => { proof.pools[0].eventCount = 2; },
  ];
  for (const mutate of mutations) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime });
    await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
    mutate(runtime.controller.getState().receipt.poolVerification); app.read('renderTestState()');
    assert.equal(receiptPoolRows(app).length, 0);
    assert.doesNotMatch(app.nodes.receiptDetails.textContent, /4 of 4 verified/);
    assert.doesNotMatch(app.nodes.testStatus.textContent, /all four required pools were verified/);
  }
});

test('legacy policy receipts remain Cetus-only and optional Aftermath is not labeled verified', async () => {
  const legacyRuntime = testRuntime({ poolVerification: false }), old = boot(undefined, { origin: CANONICAL, runtime: legacyRuntime });
  await flush(); connectLive(old); await old.read('prepareTestSwap()'); await old.read('approveTestSwap()');
  legacyRuntime.controller.getState().pending.policy.id = 'tree-visible-5-v1'; old.read('renderTestState()');
  assert.equal(old.nodes.checkSwapButton.hidden, true);
  assert.match(old.nodes.receiptDetails.textContent, /earlier receipt verified Cetus activity/);
  assert.equal(receiptPoolRows(old).length, 0);
  const runtime = testRuntime(), app = boot(async () => response(broadFixture(6, false, '1000000000')),
    { origin: CANONICAL, search: '?test=buy-1-sui', runtime });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(receiptPoolRows(app).length, 4);
  assert.ok(receiptPoolRows(app).every(row => !row.textContent.includes('Aftermath')));
  assert.match(app.nodes.receiptDetails.textContent, /also used an optional Aftermath route/);
  assert.match(app.nodes.receiptDetails.textContent, /checks above cover the four required direct pools/);
});

test('on-chain failure never displays a successful swap or external indexing claim', async () => {
  const runtime = testRuntime({ terminalStatus: 'failed' }), app = boot(undefined, { origin: CANONICAL, runtime });
  await flush(); connectLive(app); await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.match(app.nodes.receiptDetails.textContent, /failed on-chain/); assert.doesNotMatch(app.nodes.receiptDetails.textContent, /confirmed|Verified on-chain/);
  assert.equal(app.nodes.indexingNote.hidden, true); assert.equal(app.nodes.checkSwapButton.hidden, true);
});

test('a new unresolved attempt cannot display the prior successful receipt under its new digest', async () => {
  const runtime = testRuntime({ unresolved: count => count > 1 });
  const app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); connectLive(app);
  await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(app.nodes.testDigest.textContent, '3'.repeat(44));
  assert.match(app.nodes.receiptDetails.textContent, /Test swap confirmed/); assert.equal(app.nodes.indexingNote.hidden, false);
  await app.read('prepareTestSwap()'); await app.read('approveTestSwap()');
  assert.equal(app.read('state.testReceipt.digest'), '3'.repeat(44));
  assert.equal(app.nodes.testDigest.textContent, '4'.repeat(44));
  assert.match(app.nodes.transactionLink.href, new RegExp('4'.repeat(44) + '$'));
  assert.match(app.nodes.receiptDetails.textContent, /Confirmation pending/);
  assert.doesNotMatch(app.nodes.receiptDetails.textContent, /Test swap confirmed|Received|Verified on-chain/);
  assert.equal(app.nodes.indexingNote.hidden, true); assert.equal(app.nodes.checkSwapButton.hidden, false);
  assert.match(app.nodes.testStatus.textContent, /not yet confirmed/);
  assert.equal(app.nodes.simulateButton.textContent, 'Check confirmation');
  await app.read('copyTestDigest()'); assert.equal(app.window.copiedDigest, '4'.repeat(44));
});

test('missing mainnet declarations, changed origin or unavailable persistence fail closed', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime }); await flush(); const live = connectLive(app);
  live.wallet.chains = ['sui']; await app.read('prepareTestSwap()'); assert.equal(runtime.calls.prepare.length, 0);
  assert.match(app.nodes.testStatus.textContent, /Mainnet account/);
  live.wallet.chains = ['sui:mainnet']; await app.read('prepareTestSwap()'); app.window.location.origin = 'https://candidate--tree-token.netlify.app';
  await app.read('approveTestSwap()'); assert.equal(runtime.calls.approve.length, 0);
  const failed = boot(undefined, { origin: CANONICAL, runtime: testRuntime({ loadError: 'Storage is unavailable.' }) }); await flush();
  assert.equal(failed.nodes.simulateButton.disabled, true); assert.match(failed.nodes.testStatus.textContent, /Storage is unavailable/);
});

test('four, five and six-route automatic quotes show every allocation and simulate the entire plan in both directions', async () => {
  for (const count of [4, 5, 6]) for (const sell of [false, true]) {
    const app = boot(async url => { const params = new URLSearchParams(url.split('?')[1]);
      return response(broadFixture(count, params.get('tokenIn') === TREE, params.get('amountIn'))); });
    await flush(); if (sell) { app.nodes.sellDirection.dispatch('click'); await flush(); }
    connect(app); const simulation = installSimulation(app);
    assert.equal(app.nodes.allocationDetails.children.length, count + 1);
    assert.equal(app.nodes.routeSummary.textContent, `${count} selected · 8 pools checked`);
    assert.match(app.nodes.routeCaption.textContent, new RegExp(`${count} routes selected`));
    assert.match(app.nodes.routeExplanation.textContent, /Only these selected routes/);
    assert.match(app.nodes.routeExplanation.textContent, /Both Aftermath paths are considered/);
    assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
    if (count === 6) {
      for (const label of ['SuiDEX V2', 'SuiDEX V3', 'Cetus', 'Turbos', 'Aftermath · BOOM', 'Aftermath · SHOCK'])
        assert.ok(app.nodes.allocationDetails.textContent.includes(label), label);
      assert.match(app.nodes.allocationDetails.textContent, sell ? /TREE → BOOM → SUI/ : /SUI → BOOM → TREE/);
      assert.match(app.nodes.allocationDetails.textContent, sell ? /TREE → SHOCK → SUI/ : /SUI → SHOCK → TREE/);
    }
    await app.read('primaryAction()');
    assert.equal(simulation.build[0].plan.legs.length, count);
    assert.equal(simulation.simulate.length, 1); assert.equal(simulation.signed, 0);
    assert.equal(app.nodes.simulationResult.hidden, false);
  }
});

test('eligible four, five and six-route 10,000 TREE winners keep all selected routes in the separate wallet review', async () => {
  for (const count of [4, 5, 6]) {
    const runtime = testRuntime();
    const app = boot(async url => response(broadFixture(count, true, '10000000000', NOW, url.includes('mode=wallet-test'))), { origin: CANONICAL, runtime });
    await flush(); connectLive(app);
    assert.equal(app.nodes.simulateButton.textContent, 'Review test swap');
    await app.read('primaryAction()');
    assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.prepare[0].selectedPlan.legs.length, count);
    assert.equal(runtime.calls.prepare[0].search.maxParallelLegs, 6);
    assert.equal(app.nodes.testReview.hidden, false); assert.equal(app.nodes.approveSwapButton.disabled, false);
    assert.equal(runtime.calls.approve.length, 0);
    assert.match(app.nodes.testReviewDetails.textContent, /Cetus 5%/);
    if (count === 6) assert.match(app.nodes.testReviewDetails.textContent, /Aftermath · BOOM.*Aftermath · SHOCK/);
  }
});

test('ineligible automatic winners stay available for simulation without requesting a narrower live quote', async () => {
  for (const shape of ['small-cetus-share', 'small-cetus-output']) {
    const quote = broadFixture(6, true), p = quote.selectedPlan, cetus = p.legs.find(leg => leg.venue === 'cetus');
    if (shape === 'no-cetus') {
      p.legs[0].amountIn = String(BigInt(p.legs[0].amountIn) + BigInt(cetus.amountIn));
      p.legs[0].amountOut = String(BigInt(p.legs[0].amountOut) + BigInt(cetus.amountOut));
      p.legs = p.legs.filter(leg => leg !== cetus);
    } else if (shape === 'single-turbos') {
      p.legs = [{ ...cetus, amountIn: p.amountIn, amountOut: p.amountOut }]; p.type = 'direct';
      Object.assign(p.legs[0], { id: 'turbos', venue: 'turbos', venueLabel: 'Turbos', pairId: TURBOS, poolIds: [TURBOS] });
    } else if (shape === 'small-cetus-share') {
      const moved = BigInt(p.amountIn) / 100n;
      cetus.amountIn = String(BigInt(cetus.amountIn) - moved); p.legs[0].amountIn = String(BigInt(p.legs[0].amountIn) + moved);
    } else {
      const moved = BigInt(cetus.amountOut) - 9000000n;
      cetus.amountOut = '9000000'; p.legs[0].amountOut = String(BigInt(p.legs[0].amountOut) + moved);
    }
    for (const leg of p.legs) leg.minAmountOut = String(BigInt(leg.amountOut) - BigInt(leg.amountOut) / 100n);
    p.minAmountOut = String(p.legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n));
    p.visibleAmountIn = String(p.legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n));
    p.id = p.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    const runtime = testRuntime(), app = boot(async () => response(quote), { origin: CANONICAL, runtime });
    await flush(); connectLive(app); const simulation = installSimulation(app);
    assert.equal(app.nodes.simulateButton.textContent, 'Simulate swap', shape);
    assert.match(app.nodes.simulationHint.textContent, /supports simulation/, shape);
    await app.read('primaryAction()'); await app.read('prepareTestSwap()');
    assert.equal(simulation.simulate.length, 2, shape); assert.equal(runtime.calls.prepare.length, 0, shape);
    assert.equal(runtime.calls.approve.length, 0, shape); assert.equal(app.nodes.testReview.hidden, true, shape);
    assert.ok(app.requests.every(request => !request.url.includes('wallet-test')), shape);
  }
});

test('broader UI rejects excessive routes, overlap, inconsistent final-leg totals and false search guarantees', async () => {
  for (const mutate of [
    q => { q.selectedPlan.legs.push({ ...q.selectedPlan.legs[0] }); },
    q => { q.selectedPlan.legs[5].poolIds = [V2, SHOCK_BRIDGE]; q.selectedPlan.legs[5].pairId = V2; },
    q => { q.selectedPlan.legs[5].amountOut = String(BigInt(q.selectedPlan.legs[5].amountOut) + 1n); },
    q => { q.search.maxParallelLegs = 7; }, q => { q.search.globalOptimumClaimed = true; },
    q => { q.search.sampledInputBps = [500, 500]; }, q => { q.search.sampledInputBps = [0, 500]; },
  ]) {
    const quote = broadFixture(6); mutate(quote);
    const app = boot(async () => response(quote)); await flush();
    assert.equal(app.read('state.quote'), null); assert.equal(app.nodes.expectedOutput.textContent, '—');
    assert.equal(app.nodes.testReview.hidden, true);
  }
});

test('optional search metadata reports incomplete checks without changing the single-quote flow', async () => {
  const quote = broadFixture(6); quote.search.complete = false; quote.search.gridStepBps = 500;
  quote.search.quotedAmountCount = 18; quote.search.requestedAmountCount = 20; quote.search.candidateAllocations = 5000;
  quote.search.baselineKind = 'sampled-aggregate';
  const app = boot(async () => response(quote)); await flush();
  assert.equal(app.read('state.quote.selectedPlan.legs.length'), 6);
  assert.match(app.nodes.routeExplanation.textContent, /Some quote checks did not finish/);
  assert.match(app.nodes.routeExplanation.textContent, /allocation search is incomplete/);
  assert.doesNotMatch(html, /<table|type="radio"|routePolicy|comparisonRows/);
});

async function enterMainAmount(app, amount) {
  app.nodes.amountInput.value = amount;
  app.nodes.amountInput.dispatch('input');
  await app.tick(600);
  await flush();
}

test('main swap starts with a blank buy and requests the server wallet-swap envelope for ordinary amounts', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush();
  assert.equal(app.read('NORMAL_SWAP'), true);
  assert.equal(app.read('state.direction'), 'buy'); assert.equal(app.nodes.amountInput.value, '');
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet');
  assert.equal(app.requests.filter(item => item.url.startsWith('/api/tree-swap-plan')).length, 0);
  assert.equal(app.nodes.modeBadge.textContent, 'Automatic routing');
  await enterMainAmount(app, '1.25');
  assert.equal(app.read('state.quote.schemaVersion'), 4); assert.equal(app.read('state.quote.mode'), 'wallet-swap');
  assert.match(app.requests.at(-1).url, /mode=wallet-swap/);
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet');
  connectLive(app); await flush();
  await app.tick(600);
  assert.equal(runtime.calls.prepare.length, 1, app.nodes.simulationStatus.textContent + app.nodes.quoteStatus.textContent + app.nodes.testStatus.textContent);
  const quote = runtime.calls.prepare[0];
  assert.equal(quote.schemaVersion, 4); assert.equal(quote.mode, 'wallet-swap');
  assert.equal(quote.amountIn, '1250000000'); assert.equal(quote.execution.id, 'tree-buy-sui-v1');
  assert.equal(quote.policy.previewOnly, false); assert.equal(quote.execution.amountIn, quote.amountIn);
  assert.equal(quote.selectedPlan.legs.length, 4);
  assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.approveSwapButton.hidden, true);
  assert.equal(app.nodes.simulateButton.textContent, 'Swap'); assert.equal(app.nodes.simulateButton.disabled, false);
  assert.equal(app.read('currentTestReview().amountIn'), '1250000000');
  assert.doesNotMatch(app.nodes.simulationHint.textContent + app.nodes.previewNote.textContent, /live test|10,000 TREE sell|simulation-only/i);
  assert.equal(runtime.calls.approve.length, 0);
  const comparison = app.read('window.__simulationModules');
  assert.ok(comparison);
  assert.equal(app.read('gasComparisonQuote(state.quote).schemaVersion'), 2);
  assert.equal(app.read('gasComparisonQuote(state.quote).mode'), 'automatic');
  assert.equal(app.read('gasComparisonQuote(state.quote).execution'), undefined);
  assert.equal(app.read('gasComparisonQuote(state.quote).generatedAt === state.quote.generatedAt'), true);
  assert.equal(app.read('gasComparisonQuote(state.quote).gasCandidates === state.quote.gasCandidates'), true);
});

test('main ordinary sells use the four-pool controller and report the exact reviewed amount', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await flush();
  app.nodes.sellDirection.dispatch('click');
  assert.equal(app.nodes.amountInput.value, ''); assert.equal(app.nodes.mainReserveRow.hidden, true);
  await enterMainAmount(app, '12,500.123456');
  assert.equal(app.nodes.simulateButton.textContent, 'Swap');
  const quote = runtime.calls.prepare[0];
  assert.equal(quote.execution.id, 'tree-sell-tree-v1'); assert.equal(quote.execution.amountIn, '12500123456');
  assert.equal(quote.execution.tokenIn, TREE); assert.equal(quote.execution.tokenOut, SUI);
  assert.equal(quote.selectedPlan.legs.length, 4);
  assert.equal(app.read('currentTestReview().amountIn'), '12500123456');
  await app.read('primaryAction()');
  assert.match(app.nodes.receiptDetails.textContent, /Swap confirmedSold12,500\.123456 TREE/);
  assert.match(app.nodes.receiptDetails.textContent, /4 of 4 verified/);
  assert.equal(app.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted').length, 0);
});

test('main rejects a downgraded, weakened or mismatched wallet-swap descriptor before preparation', async () => {
  for (const mutate of [
    q => { q.schemaVersion = 2; q.mode = 'automatic'; q.policy.previewOnly = true; delete q.execution; },
    q => { q.execution.id = 'tree-buy-1-sui-v1'; },
    q => { q.execution.amountIn = '1000000000'; },
    q => { q.execution.tokenIn = TREE; },
    q => { q.execution.requiredPoolIds.pop(); },
    q => { q.execution.requiresWalletApproval = false; },
    q => { q.execution.extra = true; },
    q => { q.policy.previewOnly = true; },
    q => { q.gasCandidates = []; },
    q => { q.selectedPlan.legs = q.selectedPlan.legs.filter(leg => leg.venue !== 'turbos'); },
  ]) {
    const runtime = testRuntime(), app = boot(async () => { const quote = normalFixture(); mutate(quote); return response(quote); },
      { origin: CANONICAL, runtime, normal: true });
    await flush(); connectLive(app); await enterMainAmount(app, '10');
    assert.equal(app.read('state.quote'), null); assert.equal(app.nodes.expectedOutput.textContent, '—');
    assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  }
});

test('main MAX preserves exact balances, gas and optional NFTree reserve in both directions', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true }); await flush();
  let sui = '27000000000', tree = '1234567891';
  app.window.initSuiClient().core.getBalance = async ({ coinType }) => ({ balance: { balance: coinType === SUI ? sui : tree, coinBalance: coinType === SUI ? sui : tree } });
  connectLive(app); await flush();
  assert.match(app.nodes.mainInputBalance.textContent, /Balance 27/);
  await app.read('useMainMax()'); assert.equal(app.nodes.amountInput.value, '26.9');
  app.nodes.mainReserveNftree.checked = true; app.nodes.mainReserveNftree.dispatch('change');
  await app.read('useMainMax()'); assert.equal(app.nodes.amountInput.value, '1.9');
  await enterMainAmount(app, '3');
  assert.equal(app.nodes.simulateButton.disabled, true);
  assert.match(app.nodes.mainBalanceNotice.textContent, /Keep 25 SUI/);
  app.nodes.mainReserveNftree.checked = false; app.nodes.mainReserveNftree.dispatch('change');
  await app.tick(600);
  assert.equal(app.nodes.simulateButton.disabled, false, app.nodes.mainBalanceNotice.textContent + app.nodes.quoteStatus.textContent + app.nodes.testStatus.textContent);
  app.nodes.sellDirection.dispatch('click'); await app.read('useMainMax()');
  assert.equal(app.nodes.amountInput.value, '1234.567891');
  sui = '50000000'; await app.read('loadMainBalances()');
  assert.equal(app.nodes.simulateButton.disabled, true);
  assert.match(app.nodes.mainBalanceNotice.textContent, /Insufficient SUI/);
  assert.equal(runtime.calls.approve.length, 0);
});

test('main automatic preparation stops on fresh balance failure and a reserve edit invalidates ready bytes', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await flush();
  const client = app.window.initSuiClient(), getBalance = client.core.getBalance;
  client.core.getBalance = async () => { throw new Error('Offline'); };
  await enterMainAmount(app, '10');
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  assert.match(app.nodes.quoteStatus.textContent, /balances could not be checked/);
  client.core.getBalance = getBalance;
  await app.tick(5000);
  assert.equal(runtime.calls.prepare.length, 1); assert.ok(app.read('currentTestReview()'));
  assert.equal(app.nodes.testReview.hidden, true);
  app.nodes.mainReserveNftree.checked = true; app.nodes.mainReserveNftree.dispatch('change');
  assert.equal(app.read('currentTestReview()'), null); assert.equal(app.nodes.simulateButton.disabled, true);
  await app.read('approveTestSwap()'); assert.equal(runtime.calls.approve.length, 0);
});

test('only a newly confirmed main buy emits the existing Challenge event and cached receipts never replay it', async () => {
  const storage = new Map(), runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, storage, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2');
  await app.read('primaryAction()');
  const events = app.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted');
  assert.equal(events.length, 1); assert.equal(events[0].detail.wallet, OWNER);
  assert.equal(events[0].detail.digest, runtime.controller.getState().receipt.digest);
  assert.equal(events[0].detail.estimatedUsd, 2);
  assert.match(app.nodes.receiptDetails.textContent, /Swap confirmedSpent2 SUI/);
  app.read('renderTestState(); applyTestControllerState(state.testController.getState())');
  assert.equal(app.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted').length, 1);
  const reloaded = boot(undefined, { origin: CANONICAL, runtime: testRuntime(), storage, normal: true });
  await flush(); connectLive(reloaded); await flush();
  assert.match(reloaded.nodes.receiptDetails.textContent, /Swap confirmedSpent2 SUI/);
  assert.equal(reloaded.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted').length, 0);
});

test('main shares unresolved receipt recovery with the bounded preview and never emits for incomplete proof', async () => {
  const storage = new Map(), firstRuntime = testRuntime({ unresolved: true });
  const first = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime: firstRuntime, storage });
  await flush(); connectLive(first); await first.read('primaryAction()'); await first.read('approveTestSwap()');
  assert.equal(first.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted').length, 0);
  const runtime = testRuntime({ poolVerification: false }), app = boot(undefined, { origin: CANONICAL, runtime, storage, normal: true });
  await flush(); connectLive(app); await flush();
  assert.equal(app.nodes.simulateButton.textContent, 'Check confirmation');
  await app.read('primaryAction()');
  assert.equal(runtime.calls.approve.length, 0); assert.equal(runtime.calls.reconcile, 1);
  assert.match(app.nodes.receiptDetails.textContent, /Spent1 SUI/);
  assert.equal(app.window.events.filter(event => event.type === 'tree:qualifying-purchase-submitted').length, 0);
});

test('main exact quote bounds and noncanonical origin cannot expand wallet authority', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true }); await flush();
  await enterMainAmount(app, '1000000000.000000001');
  assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /supported quote size/);
  app.nodes.sellDirection.dispatch('click'); await enterMainAmount(app, '1000000000.000001');
  assert.equal(app.read('state.quote'), null); assert.equal(runtime.calls.prepare.length, 0);
  const otherRuntime = testRuntime(), other = boot(undefined, { runtime: otherRuntime, normal: true });
  await flush(); connectLive(other); await enterMainAmount(other, '2'); await other.read('primaryAction()');
  assert.equal(otherRuntime.calls.prepare.length, 0); assert.equal(otherRuntime.calls.approve.length, 0);
  assert.equal(other.nodes.modeBadge.textContent, 'Preview'); assert.equal(other.nodes.approveSwapButton.hidden, true);
});

test('main wallet button waits for the existing bootstrap instead of importing another wallet module', async () => {
  const app = boot(undefined, { origin: CANONICAL, runtime: testRuntime(), normal: true }); await flush();
  let opened = 0;
  const connecting = app.read('connectWallet()');
  await flush(); assert.equal(app.read('state.connecting'), true);
  app.window.openWalletManager = async () => { opened++; };
  app.window.dispatchEvent({ type: 'tree:wallet-manager-ready' });
  await connecting;
  assert.equal(opened, 1); assert.equal(app.read('state.connecting'), false);
  assert.doesNotMatch(app.nodes.simulationStatus.textContent, /import|unavailable|failed/i);
});

test('a delayed main MAX never overwrites a newer amount, direction, reserve or wallet choice', async () => {
  for (const change of ['amount', 'direction', 'reserve', 'wallet', 'edit-away-and-back']) {
    const app = boot(undefined, { origin: CANONICAL, runtime: testRuntime(), normal: true });
    await flush(); connectLive(app); await enterMainAmount(app, '7');
    let release; const held = new Promise(resolve => { release = resolve; });
    const client = app.window.initSuiClient(), getBalance = client.core.getBalance;
    client.core.getBalance = async args => { await held; return getBalance(args); };
    const max = app.read('useMainMax()'); await flush();
    let expected = '7';
    if (change === 'amount' || change === 'edit-away-and-back') {
      app.nodes.amountInput.value = '2'; app.nodes.amountInput.dispatch('input'); expected = '2';
      if (change === 'edit-away-and-back') { app.nodes.amountInput.value = '7'; app.nodes.amountInput.dispatch('input'); expected = '7'; }
    } else if (change === 'direction') { app.nodes.sellDirection.dispatch('click'); expected = ''; }
    else if (change === 'reserve') { app.nodes.mainReserveNftree.checked = true; app.nodes.mainReserveNftree.dispatch('change'); }
    else connectLive(app, '0x' + '2'.repeat(64));
    release(); await max; await flush();
    assert.equal(app.nodes.amountInput.value, expected, change);
    assert.equal(app.read('state.balancesLoading'), false, change);
  }
});

test('main Sell MAX and amount eligibility use coin-held TREE while disclosing an address balance', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true }); await flush();
  app.window.initSuiClient().core.getBalance = async ({ coinType }) => ({ balance: coinType === SUI
    ? { balance: '10000000000', coinBalance: '10000000000', addressBalance: '0' }
    : { balance: '100000000000', coinBalance: '25000000000', addressBalance: '75000000000' } });
  connectLive(app); await flush(); app.nodes.sellDirection.dispatch('click');
  await app.read('useMainMax()'); assert.equal(app.nodes.amountInput.value, '25000');
  assert.match(app.nodes.mainInputBalance.textContent, /Balance 100,000/);
  assert.match(app.nodes.mainBalanceNotice.textContent, /25,000 TREE is available to swap.*address balance is not supported/);
  await enterMainAmount(app, '50000');
  assert.equal(app.nodes.simulateButton.disabled, true);
  await app.read('primaryAction()');
  assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  assert.match(app.nodes.mainBalanceNotice.textContent, /Only 25,000 TREE is available/);
});

test('fresh main automatic balance check is single-flight before gas preparation', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await flush();
  let release; const held = new Promise(resolve => { release = resolve; });
  const client = app.window.initSuiClient(), getBalance = client.core.getBalance;
  client.core.getBalance = async args => { await held; return getBalance(args); };
  await enterMainAmount(app, '2');
  assert.equal(app.nodes.simulateButton.textContent, 'Preparing swap…');
  assert.equal(app.nodes.simulateButton.disabled, true);
  assert.equal(app.nodes.amountInput.disabled, false);
  await app.read('primaryAction()'); await app.read('primaryAction()');
  release(); await flush(); await flush();
  assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.approve.length, 0);
  assert.equal(app.nodes.simulateButton.textContent, 'Swap');
});

test('main settled input coalesces into one quote and one unsigned preparation before a single Swap click', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await flush();
  const simulations = installSimulation(app);
  for (const amount of ['1', '2', '3']) {
    app.nodes.amountInput.value = amount; app.nodes.amountInput.dispatch('input'); await app.tick(200);
  }
  assert.equal(runtime.calls.prepare.length, 0);
  assert.equal(app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length, 0);
  await app.tick(400); await flush();
  assert.equal(app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length, 1);
  assert.equal(simulations.compare.length, 1); assert.equal(runtime.calls.prepare.length, 1);
  assert.equal(runtime.calls.prepare[0].amountIn, '3000000000');
  assert.equal(runtime.calls.approve.length, 0);
  assert.equal(app.nodes.testReview.hidden, true); assert.equal(app.nodes.approveSwapButton.hidden, true);
  const review = app.read('currentTestReview()');
  const action = app.read('primaryAction()');
  assert.equal(runtime.calls.approve.length, 1, 'The existing controller is invoked before the click handler yields.');
  assert.equal(runtime.calls.approve[0], review, 'The exact prepared review is passed directly.');
  await action;
  assert.equal(app.nodes.amountInput.value, '');
  await app.tick(60000);
  assert.equal(runtime.calls.approve.length, 1); assert.equal(runtime.calls.prepare.length, 1);
  await enterMainAmount(app, '4');
  assert.equal(runtime.calls.prepare.length, 2); assert.equal(app.nodes.simulateButton.textContent, 'Swap');
  assert.equal(runtime.calls.approve.length, 1, 'New input rearms unsigned preparation without another purchase.');
});

test('main edits cancel an old unsigned comparison and only the latest amount is prepared', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await flush();
  let release; const hold = new Promise(resolve => { release = resolve; });
  const simulations = installSimulation(app, { wait: hold });
  await enterMainAmount(app, '1');
  assert.equal(simulations.compare.length, 1); assert.equal(app.nodes.amountInput.disabled, false);
  assert.equal(app.nodes.sellDirection.disabled, false);
  app.nodes.amountInput.value = '2'; app.nodes.amountInput.dispatch('input');
  assert.equal(simulations.compare[0].signal.aborted, true);
  assert.equal(app.read('currentTestReview()'), null); assert.equal(app.nodes.expectedOutput.textContent, '—');
  await app.tick(600);
  assert.equal(simulations.compare.length, 1, 'The new generation waits for the old work to settle.');
  release({ fixture: true }); await flush(); await flush(); await app.tick(0); await flush();
  assert.equal(simulations.compare.length, 2); assert.equal(runtime.calls.prepare.length, 1);
  assert.equal(runtime.calls.prepare[0].amountIn, '2000000000'); assert.equal(runtime.calls.approve.length, 0);
  assert.equal(app.read('currentTestReview().amountIn'), '2000000000');
});

test('main direction and wallet changes cannot revive a cancelled preparation', async () => {
  for (const change of ['direction', 'wallet-away-and-back', 'network']) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
    await flush(); const wallet = connectLive(app); await flush();
    let release; const hold = new Promise(resolve => { release = resolve; });
    const simulations = installSimulation(app, { wait: hold });
    await enterMainAmount(app, '1');
    if (change === 'direction') app.nodes.sellDirection.dispatch('click');
    else if (change === 'wallet-away-and-back') { connectLive(app, '0x' + '2'.repeat(64)); connectLive(app); }
    else { wallet.wallet.chains = ['sui:testnet']; wallet.changed(); }
    assert.equal(simulations.compare[0].signal.aborted, true, change);
    release({ fixture: true }); await flush(); await flush();
    assert.equal(app.read('currentTestReview()'), null, change);
    assert.equal(runtime.calls.approve.length, 0, change);
    if (change === 'direction') assert.equal(app.nodes.amountInput.value, '');
    else if (change === 'network') { await app.tick(600); assert.equal(runtime.calls.prepare.length, 0); }
  }
});

test('hidden main tab or panel cancels prepared bytes and performs no scheduled quote work until visible', async () => {
  for (const hidden of ['document', 'panel']) {
    const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
    await flush(); connectLive(app); await enterMainAmount(app, '2');
    assert.ok(app.read('currentTestReview()'));
    const before = app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length;
    if (hidden === 'document') app.read('document.hidden = true'); else app.nodes.treeNormalSwap.hidden = true;
    app.read('syncMainVisibility()');
    assert.equal(app.read('currentTestReview()'), null);
    await app.tick(90000); app.read('syncMainVisibility(); updateFreshness()');
    assert.equal(app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length, before);
    assert.equal(runtime.calls.approve.length, 0);
    if (hidden === 'document') app.read('document.hidden = false'); else app.nodes.treeNormalSwap.hidden = false;
    app.read('syncMainVisibility()'); await app.tick(0); await flush();
    assert.equal(runtime.calls.prepare.length, 2); assert.equal(app.nodes.simulateButton.textContent, 'Swap');
  }
});

test('main failures have two delayed retries then pause, while unattended success also stops', async () => {
  const runtime = testRuntime(); let requests = 0;
  const app = boot(async (_url, _options) => { requests++;
    const quote = normalFixture('2000000000', false, NOW + (requests === 1 ? 600 : requests === 2 ? 5600 : 20600));
    quote.status = 'unavailable'; quote.selectedPlan = null; quote.gasCandidates = []; quote.reason = 'A required pool is unavailable.';
    return response(quote);
  }, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2');
  assert.equal(requests, 1); await app.tick(4999); assert.equal(requests, 1);
  await app.tick(1); assert.equal(requests, 2); await app.tick(15000); assert.equal(requests, 3);
  assert.equal(app.read('state.mainPaused'), true); assert.equal(app.nodes.simulateButton.textContent, 'Refresh quote');
  await app.tick(60000); assert.equal(requests, 3); assert.equal(runtime.calls.approve.length, 0);
  const active = boot(undefined, { origin: CANONICAL, runtime: testRuntime(), normal: true });
  await flush(); connectLive(active); await enterMainAmount(active, '2');
  const count = active.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length;
  await active.tick(121000); active.read('syncMainVisibility(); updateFreshness()');
  await active.tick(60000);
  assert.equal(active.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length, count);
  assert.equal(active.read('currentTestReview()'), null);
  active.read('mainActivity()'); await active.tick(0); await flush();
  assert.ok(active.read('currentTestReview()'));
});

test('main expiry refreshes checked bytes without signing and a stale click cannot use the old review', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2');
  const first = app.read('currentTestReview()');
  await app.tick(25000); await flush();
  const second = app.read('currentTestReview()');
  assert.notEqual(second, first); assert.equal(runtime.calls.prepare.length, 2); assert.equal(runtime.calls.approve.length, 0);
  app.setTime(Date.parse(second.expiresAt) + 1);
  await app.read('primaryAction()'); assert.equal(runtime.calls.approve.length, 0);
  await app.tick(0); await flush();
  assert.ok(app.read('currentTestReview()')); assert.equal(runtime.calls.prepare.length, 3);
  assert.equal(runtime.calls.approve.length, 0);
});

test('main signing freezes automatic refresh and ignores repeated action clicks without mutating its review', async () => {
  let release; const held = new Promise(resolve => { release = resolve; });
  const runtime = testRuntime({ approveWait: held }), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2');
  const review = app.read('currentTestReview()'), beforeRequests = app.requests.length;
  const action = app.read('primaryAction()'); assert.equal(runtime.calls.approve.length, 1);
  const invalidations = runtime.calls.invalidate;
  assert.equal(app.nodes.amountInput.disabled, true); assert.equal(app.nodes.sellDirection.disabled, true);
  await app.tick(60000); app.read('watchWalletContext(); syncMainVisibility(); updateFreshness(); renderQuote()');
  await app.read('primaryAction()'); await app.read('requestQuote()');
  app.nodes.sellDirection.dispatch('click'); app.nodes.mainReserveNftree.dispatch('change');
  assert.equal(runtime.calls.approve.length, 1); assert.equal(runtime.calls.prepare.length, 1);
  assert.equal(runtime.calls.invalidate, invalidations); assert.equal(app.requests.length, beforeRequests);
  assert.equal(runtime.controller.getState().review, review); assert.equal(app.nodes.amountInput.value, '2');
  release(); await action;
  assert.equal(runtime.calls.approve.length, 1);
});

test('main Route dialog is read-only, returns focus and avoids rerendering unchanged comparison data', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2');
  app.read('window.renderCount = 0; mainComparisonSource = null; mainComparisonRenderer = () => { window.renderCount++; }; renderMainComparison()');
  const count = app.window.renderCount;
  app.nodes.mainRouteButton.dispatch('click');
  assert.equal(app.nodes.mainRouteDialog.open, true); assert.equal(app.window.renderCount, count);
  app.read('updateControls(); updateFreshness(); renderMainComparison()');
  assert.equal(app.window.renderCount, count); assert.equal(runtime.calls.approve.length, 0);
  app.nodes.mainRouteDialog.dispatch('cancel');
  assert.equal(app.nodes.mainRouteDialog.open, false); assert.equal(app.nodes.mainRouteButton.focused, true);
  app.nodes.mainRouteButton.dispatch('click'); app.nodes.mainRouteClose.dispatch('click');
  assert.equal(app.nodes.mainRouteDialog.open, false); assert.equal(runtime.calls.approve.length, 0);
});

test('main confirmed receipt is compact by default and preserves opened proof content across timer renders', async () => {
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
  await flush(); connectLive(app); await enterMainAmount(app, '2'); await app.read('primaryAction()');
  assert.equal(app.nodes.mainReceiptDetails.open, false);
  assert.match(app.nodes.mainReceiptSummary.textContent, /Swap confirmed2 SUI/);
  assert.match(app.nodes.receiptDetails.textContent, /4 of 4 verified/);
  app.nodes.mainReceiptDetails.open = true;
  const child = app.nodes.receiptDetails.children[0];
  app.read('updateControls(); updateFreshness(); renderTestState()');
  assert.equal(app.nodes.mainReceiptDetails.open, true); assert.equal(app.nodes.receiptDetails.children[0], child);
  assert.equal(app.nodes.testStatus.textContent, '');
});

test('main genuine wallet changes during signing revoke the context revision without changing the in-flight review', async () => {
  for (const change of ['network', 'account', 'wallet']) {
    let release; const hold = new Promise(resolve => { release = resolve; });
    const runtime = testRuntime({ approveWait: hold, approvalContextCheck: true });
    const app = boot(undefined, { origin: CANONICAL, runtime, normal: true });
    await flush(); const original = connectLive(app); await enterMainAmount(app, '2');
    const review = app.read('currentTestReview()'), revision = app.read('getTestContext().version');
    const action = app.read('primaryAction()'), invalidations = runtime.calls.invalidate;
    original.changed(); app.window.dispatchEvent({ type: 'tree:wallet-changed' });
    assert.equal(app.read('getTestContext().version'), revision, 'Duplicate same-context notifications do not revoke approval.');
    if (change === 'network') {
      original.account.chains = ['sui:testnet']; original.changed();
      original.account.chains = ['sui:mainnet']; original.changed();
    } else if (change === 'account') {
      const replacement = { ...original.account };
      app.window.currentAccount = replacement; original.wallet.accounts = [replacement]; original.changed();
      app.window.currentAccount = original.account; original.wallet.accounts = [original.account]; original.changed();
    } else {
      connectLive(app, '0x' + '2'.repeat(64));
      app.window.currentWallet = original.wallet; app.window.currentAccount = original.account; connect(app);
    }
    assert.ok(app.read('getTestContext().version') > revision, change);
    assert.equal(runtime.calls.invalidate, invalidations, 'Only the session revision changes during signing.');
    assert.equal(runtime.controller.getState().review, review);
    assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.approve.length, 1);
    release(); await action;
    assert.equal(runtime.controller.getState().pending, null, 'The protected controller sees the changed revision before any submission.');
    await app.tick(60000);
    assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.approve.length, 1);
  }
});

test('main disconnected Route opens the current quote without another request on canonical and candidate origins', async () => {
  for (const origin of [CANONICAL, 'https://candidate--tree-token.netlify.app']) {
    const runtime = testRuntime(), app = boot(undefined, { origin, runtime, normal: true });
    await flush(); await enterMainAmount(app, '1.25');
    const quote = app.read('state.quote'), output = app.nodes.expectedOutput.textContent;
    const before = app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length;
    assert.equal(before, 1);
    app.nodes.mainRouteButton.dispatch('click'); await app.tick(0); await flush();
    assert.equal(app.nodes.mainRouteDialog.open, true); assert.equal(app.read('state.quote'), quote);
    assert.equal(app.nodes.expectedOutput.textContent, output);
    assert.equal(app.requests.filter(r => r.url.startsWith('/api/tree-swap-plan')).length, before);
    assert.equal(runtime.calls.prepare.length, 0); assert.equal(runtime.calls.approve.length, 0);
  }
});

test('main early input resumes unsigned preparation after a boot-restored pending swap is reconciled', async () => {
  const storage = new Map(), originalRuntime = testRuntime({ unresolved: true });
  const original = boot(undefined, { origin: CANONICAL, search: '?test=buy-1-sui', runtime: originalRuntime, storage });
  await flush(); connectLive(original); await original.read('primaryAction()'); await original.read('approveTestSwap()');
  assert.equal(original.read('unresolvedAttempt()'), true);
  const runtime = testRuntime(), app = boot(undefined, { origin: CANONICAL, runtime, storage, normal: true });
  connectLive(app);
  app.nodes.amountInput.value = '2'; app.nodes.amountInput.dispatch('input');
  await flush(); await app.tick(600);
  assert.equal(app.read('unresolvedAttempt()'), true); assert.equal(app.nodes.simulateButton.textContent, 'Check confirmation');
  assert.equal(runtime.calls.prepare.length, 0);
  await app.read('primaryAction()'); await app.tick(0); await flush();
  assert.equal(runtime.calls.reconcile, 1); assert.equal(app.read('unresolvedAttempt()'), false);
  assert.equal(runtime.calls.prepare.length, 1); assert.equal(runtime.calls.prepare[0].amountIn, '2000000000');
  assert.equal(app.nodes.simulateButton.textContent, 'Swap'); assert.equal(app.nodes.simulateButton.disabled, false);
  assert.equal(runtime.calls.approve.length, 0, 'Reconciliation never submits the new input.');
});
