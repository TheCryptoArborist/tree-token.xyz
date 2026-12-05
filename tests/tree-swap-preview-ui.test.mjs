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
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const V3 = '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf';
const OWNER = '0x' + '1'.repeat(64);
const NOW = Date.parse('2026-12-05T04:00:00Z');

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
    venueLabel: venue === 'v3' ? 'SuiDEX V3' : 'Cetus', executionKind: venue + '-direct', pairId: pool, poolIds: [pool],
    tokenIn, tokenOut, amountIn: String(input), amountOut: String(out), minAmountOut: String(out - out / 100n),
    gasEstimate: null, feePercent: 0.25, priceImpactPercent: 0.1 });
  const legs = [leg('cetus', visible, visibleOut, CETUS), leg('v3', amount - visible, output - visibleOut, V3)];
  const selectedPlan = { ...timestamps, id: 'fixture-plan', type: 'split', tokenIn, tokenOut, amountIn: raw,
    amountOut: String(output), minAmountOut: String(legs.reduce((sum, item) => sum + BigInt(item.minAmountOut), 0n)),
    legs, minVisibleBps: 500, visibleAmountIn: String(visible), slippageBps: 100, outputLossBps: 10, gasEstimate: null };
  return { schemaVersion: 2, mode: 'automatic', status: 'ok', tokenIn, tokenOut, amountIn: raw,
    decimalsIn: sell ? 6 : 9, decimalsOut: sell ? 9 : 6, slippageBps: 100, ...timestamps,
    selectedPlan, baselineAmountOut: String(baseline),
    policy: { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
      gasIncludedInRanking: false, previewOnly: true },
    coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus', status: 'available', poolIds: [CETUS] }], warnings: [],
    search: { method: 'quoted portions', sampledInputBps: [500, 1000, 9000, 9500, 10000], maxParallelLegs: 2, globalOptimumClaimed: false } };
}

const response = body => ({ ok: true, status: 200, json: async () => body });
const flush = () => new Promise(resolve => setImmediate(resolve));
function boot(fetcher) {
  let now = NOW, timerId = 0;
  const timers = new Map(), listeners = {}, requests = [];
  const nodes = Object.fromEntries([...html.matchAll(/<(\w+)([^<>]*\bid="([^"]+)"[^<>]*)>/g)].map(m => {
    const element = new Element(m[1]); element.hidden = /\bhidden\b/.test(m[2]); element.disabled = /\bdisabled\b/.test(m[2]);
    element.value = /\bvalue="([^"]*)"/.exec(m[2])?.[1] || ''; return [m[3], element];
  }));
  class ClockDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }
  const window = {
    setTimeout(fn, delay) { const id = ++timerId; timers.set(id, { at: now + delay, fn }); return id; },
    clearTimeout(id) { timers.delete(id); }, setInterval() {},
    addEventListener(k, fn) { (listeners[k] ??= []).push(fn); },
    dispatchEvent(event) { for (const fn of listeners[event.type] ?? []) fn(event); },
  };
  const context = vm.createContext({ document: { createElement: tag => new Element(tag), getElementById: id => nodes[id] }, window,
    fetch: async (url, options) => { requests.push({ url, options }); const params = new URLSearchParams(url.split('?')[1]);
      return fetcher ? fetcher(url, options) : response(fixture(params.get('amountIn'), params.get('tokenIn') === TREE, now)); },
    AbortController, AbortSignal: { timeout(ms) { const controller = new AbortController();
      window.setTimeout(() => controller.abort(new DOMException('Simulation timed out. Please try again.', 'TimeoutError')), ms);
      return controller.signal; } }, URLSearchParams, structuredClone, console, Date: ClockDate, BigInt, Number, Set, Map });
  vm.runInContext(source, context);
  return { nodes, window, requests, context, read: expression => vm.runInContext(expression, context),
    async tick(ms) { now += ms; for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); } await flush(); },
    setTime(value) { now = value; } };
}

function connect(app, owner = OWNER) {
  app.window.getWalletConnectionState = () => ({ connected: true, address: owner, name: 'Fixture wallet' });
  app.window.dispatchEvent({ type: 'tree:wallet-changed' });
}

function installSimulation(app, { wait, buildWait, gasCost = '1000000', inspectError, waitForAbort = false } = {}) {
  const calls = { validate: [], build: [], simulate: [], inspect: [], signed: 0 };
  const client = { core: { async simulateTransaction(args) { calls.simulate.push(args);
    if (waitForAbort) return new Promise((resolve, reject) => args.signal.addEventListener('abort', () => reject(args.signal.reason), { once: true }));
    return wait ? await wait : { fixture: true }; } } };
  app.window.initSuiClient = () => client;
  app.window.signAndExecuteTransactionBlock = () => { calls.signed++; throw new Error('Signing is forbidden in this test.'); };
  app.window.__simulationModules = { Transaction: class {}, transactionModule: {
    validateSplitPlan(plan, options) { calls.validate.push({ plan, options }); },
    async buildSplitTransaction(args) { calls.build.push(args); return { async build() { if (buildWait) await buildWait(); return new Uint8Array([1, 2, 3]); } }; },
    inspectSplitSimulation(args) { calls.inspect.push(args); if (inspectError) throw new Error(inspectError);
      return { success: true, amountOut: args.plan.amountOut, minAmountOut: args.plan.minAmountOut, gasCost, warnings: [] }; },
  } };
  app.read('loadSimulationModules = async () => window.__simulationModules');
  return calls;
}

test('one automatically selected quote replaces comparison choices and starts without a wallet', async () => {
  const app = boot(); await flush();
  assert.equal(new URLSearchParams(app.requests[0].url.split('?')[1]).get('mode'), 'automatic');
  assert.equal(app.nodes.expectedOutput.textContent, '399,600');
  assert.match(app.nodes.minimumReceived.textContent, /395,604 TREE/);
  assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation');
  assert.equal(app.nodes.simulateButton.textContent, 'Connect wallet to simulate');
  assert.equal(app.nodes.simulateButton.disabled, false);
  assert.equal(app.nodes.routeDetails.hidden, false); assert.equal(app.nodes.routeDetails.open, false);
  assert.match(app.nodes.allocationDetails.textContent, /0\.5 SUI/);
  assert.match(app.nodes.allocationDetails.textContent, /Cetus/);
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

test('insufficient visible share or meaningful SUI activity is rejected', async () => {
  const underShare = fixture(); underShare.selectedPlan.legs[0].amountIn = '400000000'; underShare.selectedPlan.legs[1].amountIn = '9600000000'; underShare.selectedPlan.visibleAmountIn = '400000000';
  const app = boot(async () => response(underShare)); await flush(); assert.equal(app.read('state.quote'), null); assert.match(app.nodes.quoteStatus.textContent, /participation/);
  const sell = fixture('10000000000', true); const plan = sell.selectedPlan;
  plan.legs[0].amountOut = '1000000'; plan.legs[1].amountOut = String(BigInt(plan.amountOut) - 1000000n);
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

test('an unresponsive simulation aborts after 15 seconds and restores the form', async () => {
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
    assert.equal(app.nodes.networkCost.textContent, 'Estimate with simulation', change);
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

test('preview keeps the pinned builder/wallet imports and contains no signing or submission path', () => {
  assert.match(source, /import\('\/scripts\/wallet\.js'\)/);
  assert.match(source, /import\('\/dapp\/tree-split-transaction\.js'\)/);
  assert.match(source, /@mysten\/sui@2\.23\.1\/transactions/);
  assert.doesNotMatch(source, /\.signAndExecute|\.signTransaction|\.executeTransaction\(/);
  assert.match(html, /It does not send transactions/);
});
