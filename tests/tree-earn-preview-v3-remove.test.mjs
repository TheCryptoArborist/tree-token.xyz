import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import * as core from '../dapp/v3-transaction-core.js';

// Exercise the actual preview controller with the real transaction builders and
// event validators. RPC, SDK loading and the wallet boundary are deterministic;
// no connection, signing, network request or submission occurs in these tests.
const controller = readFileSync(new URL('../dapp/earn-preview/native/v3-transactions.js', import.meta.url), 'utf8')
  .replace(/^import\s[\s\S]*?from\s'[^']+';\n/gm, '')
  .replaceAll('await import(SDK_URL)', 'await testSdk()');
const owner = `0x${'1'.repeat(64)}`;
const otherOwner = `0x${'2'.repeat(64)}`;
const positionId = `0x${'3'.repeat(64)}`;

class Transaction {
  constructor() {
    this.commands = [];
    this.pure = { address: (value) => ({ value }), u64: (value) => ({ value: BigInt(value) }), u128: (value) => ({ value: BigInt(value) }) };
  }
  setSender(value) { this.sender = value; }
  object(value) { return { object: value }; }
  moveCall(call) {
    const [pkg, module, fn] = call.target.split('::');
    this.commands.push({ $kind: 'MoveCall', MoveCall: { package: pkg, module, function: fn, ...call } });
    if (fn === 'remove_liquidity' || fn === 'fee') return [{ result: 'sui' }, { result: 'tree' }];
    return { result: fn };
  }
  transferObjects(objects, address) { this.commands.push({ $kind: 'TransferObjects', TransferObjects: { objects, address } }); }
  getData() { return { commands: this.commands }; }
}

function setup() {
  const calls = { simulations: [], signatures: [], reviews: 0, refreshes: 0, finalities: 0 };
  const timers = new Map(), windowEvents = new Map(), documentEvents = new Map();
  let nextTimer = 0, simulationHook = null, finalityHook = null, walletHook = null;
  let amountFactor = 1n, gasBalance = 1_000_000_000n, ancestorHidden = false;
  const position = { objectId: positionId, liquidityRaw: '1000000', tickLower: 100, tickUpper: 200 };
  const pool = { verified: true, poolId: core.SUIDEX_V3_POOL, tokenX: core.SUI_COIN_TYPE, tokenY: core.TREE_COIN_TYPE, tickSpacing: 60, currentTick: 120, priceSuiPerTree: 0.00002 };
  const elements = new Map();
  function element(dataset = {}) {
    const classes = new Set();
    return { dataset, hidden: false, disabled: false, textContent: '', attrs: {},
      classList: { add: (...names) => names.forEach((name) => classes.add(name)), remove: (...names) => names.forEach((name) => classes.delete(name)), toggle(name, enabled) { if (enabled ?? !classes.has(name)) classes.add(name); else classes.delete(name); }, contains: (name) => classes.has(name) },
      setAttribute(name, value) { this.attrs[name] = value; },
    };
  }
  const values = ['status', 'summary', 'intent', 'share', 'sui', 'tree', 'minimum-sui', 'minimum-tree', 'fees', 'rewards', 'gas', 'owner', 'meta', 'close-details'];
  values.forEach((name) => elements.set(name, element()));
  const button = element({ v3RemoveSubmit: positionId });
  const percentages = [10, 25, 50, 100].map((value) => element({ v3RemovePercent: String(value) }));
  const slippages = [50, 100, 200].map((value) => element({ v3RemoveSlippage: String(value) }));
  percentages[0].classList.add('active'); slippages[0].classList.add('active');
  const panel = { ...element({ v3RemovePanel: positionId }), isConnected: true,
    closest: (selector) => selector === '[hidden]' && (panel.hidden || ancestorHidden) ? panel : null,
    querySelector(selector) {
      if (selector === '[data-v3-remove-percent].active') return percentages.find((item) => item.classList.contains('active'));
      if (selector === '[data-v3-remove-slippage].active') return slippages.find((item) => item.classList.contains('active'));
      if (selector === '[data-v3-remove-submit]') return button;
      return elements.get(selector.match(/^\[data-v3-remove-(.+)\]$/)?.[1]) || null;
    },
    querySelectorAll(selector) {
      if (selector === 'button,input,select') return [...percentages, ...slippages, button];
      if (selector === '[data-v3-remove-percent]') return percentages;
      if (selector === '[data-v3-remove-slippage]') return slippages;
      return [];
    },
  };
  function eventResult(transaction, { success = true, omitClose = false, omitReward = false, factor = amountFactor } = {}) {
    const moveCalls = transaction.commands.flatMap((command) => command.MoveCall ? [command.MoveCall] : []);
    const removal = moveCalls.find((call) => call.function === 'remove_liquidity');
    const liquidity = removal.arguments[2].value;
    const suiRaw = liquidity * 10_000n / factor;
    const treeRaw = liquidity * 20_000n / factor;
    const event = (name, json) => ({ type: `${core.SUIDEX_V3_PACKAGE}::${name}`, parsedJson: { pool_id: core.SUIDEX_V3_POOL, position_id: positionId, ...json } });
    const events = [event('liquidity::RemoveLiquidityEvent', { liquidity: String(liquidity), amount_x: String(suiRaw), amount_y: String(treeRaw) })];
    const closes = moveCalls.some((call) => call.function === 'close_position');
    if (closes) {
      events.push(event('collect::FeeCollectedEvent', { amount_x: '100', amount_y: '200' }));
      core.TREE_V3_REWARD_TOKENS.slice(omitReward ? 1 : 0).forEach((token) => events.push(event('collect::CollectPoolRewardEvent', { reward_coin_type: token.coinType, amount: '500' })));
    }
    return { Transaction: { status: { success }, events, effects: {
      gasUsed: { computationCost: '10000', storageCost: '20000', storageRebate: '5000' },
      changedObjects: closes && !omitClose ? [{ objectId: positionId, outputState: 'DoesNotExist' }] : [],
    } } };
  }
  const client = { core: {
    getBalance: async () => ({ balance: { balance: String(gasBalance) } }),
    simulateTransaction: async ({ transaction }) => {
      calls.simulations.push(transaction);
      if (simulationHook) await simulationHook(transaction);
      return eventResult(transaction);
    },
    waitForTransaction: async () => { calls.finalities += 1; return finalityHook ? finalityHook(calls.signatures.at(-1)) : eventResult(calls.signatures.at(-1)); },
  } };
  const window = { playerAddress: owner, initSuiClient: () => client,
    signAndExecuteTransactionBlock: async (transaction) => {
      calls.signatures.push(transaction);
      if (walletHook) return walletHook(transaction);
      return { digest: 'test-digest' };
    },
    addEventListener(name, fn) { windowEvents.set(name, fn); },
  };
  const document = { readyState: 'loading', visibilityState: 'visible',
    addEventListener(name, fn) { documentEvents.set(name, fn); },
    getElementById(id) { return id === 'v3RefreshPositions' ? { click: () => { calls.refreshes += 1; } } : null; },
    querySelector() { return null; },
    querySelectorAll(selector) { return selector.startsWith('[data-v3-remove-panel]') && panel.isConnected ? [panel] : []; },
  };
  const context = vm.createContext({ ...core, window, document, location: { hostname: 'tree-token.xyz' },
    testSdk: async () => ({ Transaction }),
    fetch: async () => ({ ok: true, json: async () => ({ status: 'ok', owner, pool, positions: [{ ...position }] }) }),
    confirmTransaction: () => { calls.reviews += 1; throw new Error('Removal must not open another app review.'); },
    setTimeout: (fn) => { timers.set(++nextTimer, fn); return nextTimer; }, clearTimeout: (id) => timers.delete(id),
  });
  vm.runInContext(`${controller}\nglobalThis.removal = { refreshRemovePreview, removePosition, invalidateRemovePreview, removeStateFor };`, context);
  const api = context.removal;
  return { panel, button, window, calls, position, client, elements, eventResult,
    quote: () => api.refreshRemovePreview(positionId, panel),
    remove: () => api.removePosition(positionId, panel, button),
    snapshot: () => api.removeStateFor(panel).quote,
    select: async (percentage) => { percentages.forEach((item) => item.classList.toggle('active', Number(item.dataset.v3RemovePercent) === percentage)); await api.refreshRemovePreview(positionId, panel); },
    slippage: async (value) => { slippages.forEach((item) => item.classList.toggle('active', Number(item.dataset.v3RemoveSlippage) === value)); await api.refreshRemovePreview(positionId, panel); },
    selectWithoutRefresh: (value) => percentages.forEach((item) => item.classList.toggle('active', Number(item.dataset.v3RemovePercent) === value)),
    slippageWithoutRefresh: (value) => slippages.forEach((item) => item.classList.toggle('active', Number(item.dataset.v3RemoveSlippage) === value)),
    wallet: (address) => { window.playerAddress = address; windowEvents.get('tree:wallet-changed')(); },
    hideAncestor: () => { ancestorHidden = true; },
    factor: (value) => { amountFactor = value; },
    gas: (value) => { gasBalance = value; },
    onSimulation: (fn) => { simulationHook = fn; },
    onWallet: (fn) => { walletHook = fn; },
    onFinality: (fn) => { finalityHook = fn; },
    timerCallbacks: () => [...timers.values()],
  };
}

test('inline quote loads amounts and minimums without opening a wallet or modal', async () => {
  const app = setup(); await app.quote();
  assert.equal(app.calls.simulations.length, 2);
  assert.equal(app.calls.signatures.length, 0); assert.equal(app.calls.reviews, 0);
  assert.equal(app.button.disabled, false); assert.equal(app.button.textContent, 'Remove liquidity');
  assert.equal(app.elements.get('sui').textContent, '1 SUI');
  assert.equal(app.elements.get('tree').textContent, '2000 TREE');
  assert.equal(app.elements.get('minimum-sui').textContent, '0.995 SUI');
  assert.equal(app.elements.get('minimum-tree').textContent, '1990 TREE');
  assert.equal(app.elements.get('close-details').hidden, true);
});

test('one removal action preserves displayed minima, makes one wallet request, and waits for verified finality', async () => {
  const app = setup(); await app.select(25); const quote = app.snapshot(); await app.remove();
  assert.equal(app.calls.reviews, 0); assert.equal(app.calls.signatures.length, 1);
  const call = app.calls.signatures[0].commands.find((command) => command.MoveCall?.function === 'remove_liquidity').MoveCall;
  assert.equal(call.arguments[2].value, quote.liquidityRaw);
  assert.equal(call.arguments[3].value, quote.minSuiRaw); assert.equal(call.arguments[4].value, quote.minTreeRaw);
  assert.equal(app.calls.finalities, 1); assert.equal(app.calls.refreshes, 1);
  assert.match(app.elements.get('status').textContent, /Liquidity removed successfully/);
  assert.equal(app.snapshot(), null);
});

test('100% explicitly closes the position and retains fees, all rewards and deletion in one transaction', async () => {
  const app = setup(); await app.select(100);
  assert.equal(app.button.textContent, 'Withdraw all & close position');
  assert.match(app.elements.get('intent').textContent, /permanently close/);
  assert.equal(app.elements.get('close-details').hidden, false);
  assert.match(app.elements.get('fees').textContent, /SUI \+ .* TREE/);
  assert.match(app.elements.get('rewards').textContent, /VICTORY.*TREE.*wBTC/);
  await app.remove();
  const calls = app.calls.signatures[0].commands.flatMap((command) => command.MoveCall ? [command.MoveCall.function] : []);
  assert.deepEqual(calls, ['remove_liquidity', 'fee', 'reward', 'reward', 'reward', 'close_position']);
  assert.match(app.elements.get('status').textContent, /position closed successfully/);
});

test('wallet rejection creates no retry and no successful receipt', async () => {
  const app = setup(); await app.quote(); app.onWallet(() => { throw new Error('User rejected the request'); });
  await app.remove();
  assert.equal(app.calls.signatures.length, 1); assert.equal(app.calls.finalities, 0); assert.equal(app.calls.refreshes, 0);
  assert.equal(app.calls.reviews, 0); assert.match(app.elements.get('status').textContent, /cancelled in your wallet/);
  assert.equal(app.button.disabled, false);
});

test('repeated clicks during current-state validation cannot create duplicate wallet requests', async () => {
  const app = setup(); await app.quote();
  let release, started; const waiting = new Promise((resolve) => { release = resolve; });
  const entered = new Promise((resolve) => { started = resolve; });
  app.onSimulation(async () => { started(); await waiting; });
  const first = app.remove(); await entered; await app.remove(); assert.equal(app.calls.signatures.length, 0);
  release(); await first; assert.equal(app.calls.signatures.length, 1);
});

test('changing the wallet during validation invalidates the displayed intent before signing', async () => {
  const app = setup(); await app.quote();
  let once = true; app.onSimulation(() => { if (once) { once = false; app.wallet(otherOwner); } });
  await app.remove();
  assert.equal(app.calls.signatures.length, 0); assert.equal(app.calls.finalities, 0); assert.equal(app.snapshot(), null);
  assert.equal(app.button.disabled, true);
});

test('an account change without a wallet event is caught before signing', async () => {
  const app = setup(); await app.quote();
  app.onSimulation(() => { app.window.playerAddress = otherOwner; });
  await app.remove(); assert.equal(app.calls.signatures.length, 0); assert.equal(app.snapshot(), null);
});

test('changing slippage while final validation is pending requires another explicit action', async () => {
  const app = setup(); await app.quote();
  let once = true; app.onSimulation(() => { if (once) { once = false; app.slippageWithoutRefresh(200); } });
  await app.remove();
  assert.equal(app.calls.signatures.length, 0); assert.equal(app.snapshot().slippage, 200);
  assert.match(app.elements.get('status').textContent, /Amounts refreshed/);
});

test('a slower obsolete preview cannot replace the newer percentage and closure intent', async () => {
  const app = setup();
  let release, started; const waiting = new Promise((resolve) => { release = resolve; });
  const entered = new Promise((resolve) => { started = resolve; });
  app.onSimulation(async (transaction) => {
    const liquidity = transaction.commands.find((command) => command.MoveCall?.function === 'remove_liquidity').MoveCall.arguments[2].value;
    if (liquidity === 100000n) { started(); await waiting; }
  });
  const older = app.quote(); await entered; await app.select(100); release(); await older;
  assert.equal(app.snapshot().percentage, 100); assert.equal(app.snapshot().closesPosition, true);
  assert.equal(app.button.textContent, 'Withdraw all & close position'); assert.equal(app.button.disabled, false);
  assert.equal(app.calls.signatures.length, 0);
});

test('an ambiguous wallet failure is not retried or treated as a confirmed removal', async () => {
  const app = setup(); await app.quote(); app.onWallet(() => { throw new Error('Wallet connection interrupted'); });
  await app.remove();
  assert.equal(app.calls.signatures.length, 1); assert.equal(app.calls.finalities, 0); assert.equal(app.calls.refreshes, 0);
  assert.equal(app.snapshot(), null); assert.equal(app.button.disabled, true);
});

for (const change of ['liquidity', 'range', 'percentage', 'slippage']) {
  test(`changed ${change} requires a refreshed inline intent without an automatic signature`, async () => {
    const app = setup(); await app.quote();
    if (change === 'liquidity') app.position.liquidityRaw = '500000';
    if (change === 'range') app.position.tickLower = 80;
    if (change === 'percentage') app.selectWithoutRefresh(100);
    if (change === 'slippage') await app.slippage(200);
    if (change === 'slippage') { assert.equal(app.calls.signatures.length, 0); assert.equal(app.snapshot().slippage, 200); return; }
    await app.remove();
    assert.equal(app.calls.signatures.length, 0); assert.equal(app.calls.finalities, 0);
    assert.match(app.elements.get('status').textContent, /Amounts refreshed/);
    assert.ok(app.snapshot());
  });
}

test('a minimum-output failure refreshes the quote but never lowers minima and submits from the old click', async () => {
  const app = setup(); await app.quote(); const previousMinimum = app.snapshot().minSuiRaw;
  app.factor(2n); await app.remove();
  assert.equal(app.calls.signatures.length, 0); assert.equal(app.calls.reviews, 0);
  assert.ok(app.snapshot().minSuiRaw < previousMinimum);
  assert.match(app.elements.get('status').textContent, /Amounts refreshed/);
});

for (const condition of ['closed-panel', 'detached-panel', 'hidden-tab']) {
  test(`${condition} cancels pending intent before wallet authorization`, async () => {
    const app = setup(); await app.quote();
    app.onSimulation(() => {
      if (condition === 'closed-panel') app.panel.hidden = true;
      if (condition === 'detached-panel') app.panel.isConnected = false;
      if (condition === 'hidden-tab') app.hideAncestor();
    });
    await app.remove(); assert.equal(app.calls.signatures.length, 0);
  });
}

test('an unavailable gas reserve is explained without requesting a wallet', async () => {
  const app = setup(); await app.quote(); app.gas(1n); await app.remove();
  assert.equal(app.calls.signatures.length, 0); assert.match(app.elements.get('status').textContent, /0.05 SUI/);
  assert.equal(app.button.disabled, false);
});

for (const failure of ['failed-status', 'missing-close', 'missing-reward']) {
  test(`finalized ${failure} cannot become a success receipt`, async () => {
    const app = setup(); await app.select(100);
    app.onFinality((transaction) => app.eventResult(transaction, { success: failure !== 'failed-status', omitClose: failure === 'missing-close', omitReward: failure === 'missing-reward' }));
    await app.remove();
    assert.equal(app.calls.signatures.length, 1); assert.equal(app.calls.refreshes, 0);
    assert.doesNotMatch(app.elements.get('status').textContent, /successfully/);
    assert.equal(app.button.disabled, true); assert.equal(app.snapshot(), null);
  });
}

test('background refreshes never sign or request an extra review', async () => {
  const app = setup(); await app.quote();
  for (const callback of app.timerCallbacks()) await callback();
  // Timer work is asynchronous but neither branch contains a wallet request.
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(app.calls.signatures.length, 0); assert.equal(app.calls.reviews, 0);
  assert.equal(app.button.disabled, false);
});
