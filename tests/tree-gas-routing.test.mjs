import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { compareTreeGasPlans, consumeTreeGasPreparation } from '../dapp/tree-gas-routing.js';
import { SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS as P } from '../dapp/tree-split-transaction.js';
import { createTreeWalletSwapExecution } from '../dapp/tree-swap-test.js';

const OWNER = `0x${'123'.padStart(64, '0')}`;
const OTHER = `0x${'456'.padStart(64, '0')}`;
const GENESIS = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const GAS_REF = { objectId: `0x${'abc'.padStart(64, '0')}`, version: '12', digest: 'KnownGasObjectDigest' };
const copy = value => structuredClone(value);
const encode = value => new TextEncoder().encode(JSON.stringify(value));
const decode = bytes => JSON.parse(new TextDecoder().decode(bytes));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function fixtures(buy = false) {
  const amountIn = '10000000000', tokenIn = buy ? SUI_TYPE : TREE_TYPE, tokenOut = buy ? TREE_TYPE : SUI_TYPE;
  const now = Date.now(), generatedAt = new Date(now).toISOString(), expiresAt = new Date(now + 30000).toISOString();
  const gross = buy ? 400000000000n : 260000000n;
  function plan(names, amountOut) {
    const legs = names.map((name, index) => {
      const amount = index ? 500000000n : BigInt(amountIn) - 500000000n * BigInt(names.length - 1);
      const output = index ? amountOut / 20n : amountOut - amountOut / 20n * BigInt(names.length - 1);
      const cetus = name === 'cetus', v2 = name === 'v2', turbos = name === 'turbos';
      return { id: cetus ? 'cetus' : v2 ? 'suidex-v2' : turbos ? 'turbos' : 'suidex-v3', type: 'direct',
        venue: cetus ? 'cetus' : v2 ? 'suidex' : turbos ? 'turbos' : 'v3', venueLabel: name,
        executionKind: cetus ? 'cetus-direct' : v2 ? 'suidex-v2-direct' : turbos ? 'turbos-direct' : 'suidex-v3-direct',
        pairId: P[name], poolIds: [P[name]], tokenIn, tokenOut, amountIn: String(amount),
        amountOut: String(output), minAmountOut: String(output - output / 100n),
        coinAType: cetus || turbos ? TREE_TYPE : SUI_TYPE, coinBType: cetus || turbos ? SUI_TYPE : TREE_TYPE,
        aToB: cetus || turbos ? !buy : buy, ...(turbos ? { feeType: '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1::fee10000bps::FEE10000BPS' } : {}), priceImpactPercent: 0.1, feePercent: 0.25, gasEstimate: null };
    });
    const sum = key => String(legs.reduce((n, leg) => n + BigInt(leg[key]), 0n));
    return { id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), type: legs.length === 1 ? 'direct' : 'split',
      tokenIn, tokenOut, amountIn, amountOut: sum('amountOut'), minAmountOut: sum('minAmountOut'), legs,
      visibleAmountIn: String(legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue)).reduce((n, leg) => n + BigInt(leg.amountIn), 0n)), minVisibleBps: 500,
      slippageBps: 100, outputLossBps: 0, gasEstimate: null, generatedAt, expiresAt };
  }
  const candidates = [plan(['v3', 'cetus', 'v2', 'turbos'], gross), plan(['v2', 'cetus', 'v3', 'turbos'], gross - gross / 4000n),
    plan(['cetus', 'v2', 'v3', 'turbos'], gross - gross / 2000n)];
  return { schemaVersion: 2, mode: 'automatic', status: 'ok', tokenIn, tokenOut, amountIn,
    decimalsIn: buy ? 9 : 6, decimalsOut: buy ? 6 : 9, slippageBps: 100, generatedAt, expiresAt,
    baselineAmountOut: String(gross), baselineKind: 'sampled-aggregate', selectedPlan: candidates[0], gasCandidates: candidates,
    policy: { id: 'tree-four-pool-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
      gasIncludedInRanking: false, previewOnly: true, minParallelLegs: 4, requiredPoolIds: [P.v2, P.v3, P.cetus, P.turbos] },
    gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8, eligibleSubsets: 3, candidateCount: 3, requiresWallet: true, globalOptimumClaimed: false },
    search: { maxParallelLegs: 6, globalOptimumClaimed: false, complete: true }, coverage: [], warnings: [] };
}

// Record the real builder's pool objects and serialized funding. This double
// isolates scheduling and accounting; acceptance separately uses browser SDK
// 2.23.1, actual owner coin objects, and full checked mainnet simulations.
class RecordingTransaction {
  constructor() {
    this.data = { sender: null, gasData: { price: null, budget: null, payment: null, owner: null }, objects: [] };
    this.gas = {}; this.pure = Object.fromEntries(['u64', 'u128', 'u256', 'bool', 'address'].map(key => [key, value => ({ [key]: String(value) })]));
  }
  static from(bytes) { const tx = new RecordingTransaction(); tx.data = decode(bytes); return tx; }
  setSender(value) { this.data.sender = value; this.data.gasData.owner = value; }
  setGasPrice(value) { this.data.gasData.price = value; }
  setGasPayment(value) { this.data.gasData.payment = copy(value); }
  setExpiration(value) { this.data.expiration = copy(value); }
  object(id) { this.data.objects.push(id); return { id }; }
  splitCoins(_coin, amounts) { return amounts.map(amount => ({ amount })); }
  makeMoveVec({ elements }) { return { elements }; }
  mergeCoins() {}
  transferObjects() {}
  moveCall() { return [{}, {}, {}]; }
  getData() { return copy(this.data); }
  async getDigest() { return hash(encode(this.data)); }
  async build({ client }) {
    await client.beforeBuild?.(this);
    this.data.gasData.price ??= '1000'; this.data.gasData.payment ??= [copy(GAS_REF)];
    this.data.gasData.budget = '50000000';
    return encode(this.data);
  }
}
function harness({ buy = false, gas = [3000000n, 1000000n, 2000000n], output, beforeSimulation, mutateReceipt, beforeBuild, chain = GENESIS } = {}) {
  const quote = fixtures(buy), calls = { network: 0, build: 0, simulate: 0, list: 0, execute: 0, active: 0, maxActive: 0, bytes: [], funding: [] };
  const client = { async beforeBuild(tx) { calls.build++; await beforeBuild?.(tx); }, core: {
    async getChainIdentifier() { calls.network++; return { chainIdentifier: chain }; },
    async listCoins() { calls.list++; return { objects: [{ objectId: '0xdef', balance: '20000000000' }], hasNextPage: false }; },
    async simulateTransaction(options) {
      assert.equal(options.checksEnabled, true); assert.equal(options.doGasSelection, false);
      assert.equal(options.include.transaction, true); assert.equal(options.include.balanceChanges, true);
      assert(options.signal instanceof AbortSignal); calls.simulate++; calls.active++;
      calls.maxActive = Math.max(calls.maxActive, calls.active);
      const bytes = options.transaction, data = decode(bytes), poolIds = new Set(data.objects.filter(id => Object.values(P).includes(id)));
      const index = quote.gasCandidates.findIndex(plan => plan.legs[0].pairId === [...poolIds][0] && plan.legs.length === poolIds.size && plan.legs.every(leg => poolIds.has(leg.pairId)));
      assert(index >= 0); const plan = quote.gasCandidates[index];
      calls.bytes.push(new Uint8Array(bytes)); calls.funding.push(copy(data.gasData));
      try {
        await beforeSimulation?.(index, options);
        const cost = gas[index], out = output?.[index] ?? BigInt(plan.amountOut), rebate = cost < 0n ? 1000000n - cost : 0n;
        const result = { $kind: 'Transaction', Transaction: { digest: hash(bytes), bcs: new Uint8Array(bytes), status: { success: true },
          transaction: { sender: OWNER, gasData: copy(data.gasData) },
          effects: { transactionDigest: hash(bytes), status: { success: true }, gasUsed: {
            computationCost: String(cost < 0n ? 1000000n : cost), storageCost: '0', storageRebate: String(rebate), nonRefundableStorageFee: '999999999' },
            gasObject: { inputOwner: { $kind: 'AddressOwner', AddressOwner: OWNER } } },
          balanceChanges: [{ address: OWNER, coinType: TREE_TYPE, amount: buy ? String(out) : `-${plan.amountIn}` },
            { address: OWNER, coinType: SUI_TYPE, amount: buy ? String(-BigInt(plan.amountIn) - cost) : String(out - cost) }], events: [] } };
        return mutateReceipt?.(result, index) ?? result;
      } finally { calls.active--; }
    },
    executeTransaction() { calls.execute++; throw new Error('Forbidden submission.'); },
  } };
  return { quote, client, calls, run: extra => compareTreeGasPlans({ Transaction: RecordingTransaction, client, owner: OWNER, quote, ...extra }) };
}
function wrapper(quote, comparison) {
  return { ...copy(quote), selectedPlan: copy(comparison.plan), schemaVersion: 3, mode: 'wallet-test', policy: { ...quote.policy, previewOnly: false } };
}

test('a lower gross sell wins on actual net SUI; gas budgets, price and nonrefundable fee are not extra costs', async () => {
  const h = harness(), result = await h.run();
  assert.equal(result.plan.id, h.quote.gasCandidates[1].id);
  assert.equal(result.summary.objective, 'net-sui-output');
  assert.equal(result.summary.netSuiOutput, String(BigInt(result.plan.amountOut) - 1000000n));
  assert.equal(result.summary.gasCost, '1000000'); assert.equal(result.summary.changed, true);
  assert.equal(result.summary.measuredCount, 3); assert.equal(result.summary.complete, true);
  assert.equal(result.summary.globalOptimumClaimed, false); assert.equal(h.calls.execute, 0);
  assert.equal(h.calls.list, 1); assert.equal(h.calls.maxActive, 2);
  assert(h.calls.funding.every(gas => gas.price === '1000' && JSON.stringify(gas.payment) === JSON.stringify([GAS_REF])));
});

test('buy ranks TREE per total SUI with exact rational arithmetic, retaining signed storage rebates', async () => {
  const h = harness({ buy: true, gas: [5000000n, 1000000n, 3000000n] }), result = await h.run();
  assert.equal(result.plan.id, h.quote.gasCandidates[1].id);
  assert.equal(result.summary.objective, 'tree-per-total-sui'); assert.equal(result.summary.totalSuiCost, '10001000000');
  assert.equal(result.summary.netSuiOutput, null); assert.equal(h.calls.list, 0);
  const rebate = harness({ buy: true, gas: [1000000n, -5000000n, 1000000n] }), rebated = await rebate.run();
  assert.equal(rebated.plan.id, rebate.quote.gasCandidates[1].id); assert.equal(rebated.summary.totalSuiCost, '9995000000');
  assert.equal(rebated.summary.gasCost, '-5000000');
  assert(result.plan.legs.length >= 4); assert(rebated.plan.legs.length >= 4);
  assert(h.quote.gasCandidates.every(plan => plan.type === 'split' && plan.legs.length >= 4));
});

test('single-route buy selections and injected single-route buy candidates fail before any build or RPC', async () => {
  for (const target of ['selected', 'candidate']) {
    const h = harness({ buy: true }), plan = copy(h.quote.gasCandidates[1]), leg = copy(plan.legs.find(item => item.venue === 'cetus'));
    Object.assign(leg, { amountIn: plan.amountIn, amountOut: plan.amountOut,
      minAmountOut: String(BigInt(plan.amountOut) - BigInt(plan.amountOut) / 100n) });
    Object.assign(plan, { type: 'direct', legs: [leg], id: `${leg.id}:${leg.amountIn}`,
      visibleAmountIn: plan.amountIn, minAmountOut: leg.minAmountOut });
    if (target === 'selected') { h.quote.selectedPlan = plan; h.quote.gasCandidates[0] = plan; }
    else h.quote.gasCandidates[1] = plan;
    await assert.rejects(h.run(), /required|four|Cetus.*Turbos/i);
    assert.equal(h.calls.network, 0); assert.equal(h.calls.build, 0); assert.equal(h.calls.simulate, 0);
  }
});

test('four-pool policy rejects missing and downgraded requirements in both directions before RPC', async () => {
  for (const [buy, mutate] of [
    [true, q => { q.policy.id = 'tree-visible-5-v1'; delete q.policy.minParallelLegs; }],
    [true, q => { delete q.policy.minParallelLegs; }],
    [true, q => { q.policy.minParallelLegs = 1; }],
    [true, q => { q.policy.minParallelLegs = 3; }],
    [false, q => { q.policy.requiredPoolIds = [P.v2, P.v3, P.cetus]; }],
    [false, q => { q.policy.minParallelLegs = 2; }],
  ]) {
    const h = harness({ buy }); mutate(h.quote);
    await assert.rejects(h.run(), /Refresh the automatic quote/);
    assert.equal(h.calls.network, 0); assert.equal(h.calls.build, 0); assert.equal(h.calls.simulate, 0);
  }
});

test('a failed split buy alternative cannot collapse the winner to one route', async () => {
  const h = harness({ buy: true, beforeSimulation(index) { if (index === 1) throw new Error('Pool changed.'); } });
  const result = await h.run();
  assert.equal(result.summary.failedCount, 1); assert.equal(result.summary.complete, false);
  assert.equal(result.plan.type, 'split'); assert(result.plan.legs.length >= 4);
  assert.equal(h.calls.execute, 0);
});

test('sell gas winner retains all four direct pools even when another allocation has cheaper gas', async () => {
  const h = harness({ gas: [3000000n, 2000000n, 0n] }), result = await h.run();
  assert.equal(result.plan.legs.length, 4);
  assert.deepEqual(new Set(result.plan.legs.map(leg => leg.pairId)), new Set([P.v2, P.v3, P.cetus, P.turbos]));
  assert.equal(h.quote.policy.id, 'tree-four-pool-visible-5-v1');
});

test('four-pool gross winner remains selected when its extra output pays for gas', async () => {
  const h = harness({ gas: [1000000n, 1000000n, 1000000n] }), result = await h.run();
  assert.equal(result.plan.legs.length, 4); assert.equal(result.plan.id, h.quote.selectedPlan.id);
  assert.equal(result.summary.changed, false); assert.equal(result.quoteId, h.quote.selectedPlan.id);
});

test('ranking uses simulated output rather than quoted output, and fails below on-chain minimum', async () => {
  const h = harness({ gas: [1000000n, 1000000n, 1000000n], output: [258000000n, 259935000n, 259870000n] });
  const result = await h.run(); assert.equal(result.plan.id, h.quote.gasCandidates[1].id);
  const bad = harness({ output: [250000000n] });
  await assert.rejects(bad.run(), /below the protected minimum/); assert.equal(bad.calls.simulate, 1);
});

test('a failed alternative is disclosed and excluded without pretending a complete search', async () => {
  const h = harness({ beforeSimulation(index) { if (index === 1) throw new Error('Pool changed.'); } });
  const result = await h.run(); assert.equal(result.summary.complete, false);
  assert.equal(result.summary.measuredCount, 2); assert.equal(result.summary.failedCount, 1);
  assert.equal(result.candidates[1].status, 'failed'); assert.match(result.warnings[0], /2 of 3/);
  assert.notEqual(result.plan.id, h.quote.gasCandidates[1].id);
});

test('rejects other networks, fabricated gas components and returned byte substitutions', async () => {
  await assert.rejects(harness({ chain: 'wrong-network' }).run(), /mainnet/);
  await assert.rejects(harness({ mutateReceipt(result) { result.Transaction.effects.gasUsed.storageRebate = '-1'; return result; } }).run(), /gas storageRebate/);
  await assert.rejects(harness({ mutateReceipt(result) { result.Transaction.bcs[0] ^= 1; return result; } }).run(), /exact prepared transaction bytes/);
  await assert.rejects(harness({ mutateReceipt(result) { delete result.Transaction.bcs; return result; } }).run(), /exact prepared transaction bytes/);
  await assert.rejects(harness({ mutateReceipt(result) { delete result.Transaction.effects.transactionDigest; return result; } }).run(), /exact prepared transaction digest/);
  await assert.rejects(harness({ mutateReceipt(result) { result.Transaction.transaction.gasData.owner = OTHER; return result; } }).run(), /gas owner/);
});

test('pinned RPC may omit top-level digest only while exact BCS and effects digest still match', async () => {
  const result = await harness({ mutateReceipt(result) { delete result.Transaction.digest; return result; } }).run();
  assert.equal(result.summary.complete, true);
});

test('changed gas funding is excluded instead of monetizing extra coin cleanup', async () => {
  let builds = 0;
  const h = harness({ beforeBuild(tx) { if (++builds === 2) tx.setGasPayment([{ ...GAS_REF, objectId: OTHER }]); } });
  const result = await h.run(); assert.equal(result.summary.failedCount, 1);
  assert.match(result.candidates[1].reason, /Gas selection changed/); assert.equal(h.calls.simulate, 2);
});

test('empty gas payment cannot enter a comparison using mocked address-balance gas', async () => {
  const h = harness({ beforeBuild(tx) { tx.setGasPayment([]); tx.setExpiration({ None: true }); } });
  await assert.rejects(h.run(), /requires a SUI coin/); assert.equal(h.calls.simulate, 0);
});

test('SDK compatibility reservation retains the same checked funding and replay protection for all candidates', async () => {
  const expiration = { $kind: 'ValidDuring', ValidDuring: { minEpoch: '1332', maxEpoch: '1333',
    minTimestamp: null, maxTimestamp: null, chain: GENESIS, nonce: 24 } };
  let builds = 0;
  const h = harness({ buy: true, beforeBuild(tx) {
    if (++builds === 1) { tx.setGasPayment([{ ...GAS_REF, version: '0' }]); tx.setExpiration(expiration); }
  } });
  const result = await h.run(); assert.equal(result.summary.complete, true);
  assert(h.calls.bytes.every(bytes => JSON.stringify(decode(bytes).expiration) === JSON.stringify(expiration)));
  const invalid = harness({ beforeBuild(tx) { tx.setGasPayment([{ ...GAS_REF, version: '0' }]); tx.setExpiration({ None: true }); } });
  await assert.rejects(invalid.run(), /invalid replay protection/);
});

test('nonpositive buy cost cannot produce a fabricated infinite exchange rate', async () => {
  await assert.rejects(harness({ buy: true, gas: [-10000000000n, 0n, 0n] }).run(), /nonpositive total SUI cost/);
});

test('one-use preparation binds exact winner, source quote, owner, original expiry and bytes', async () => {
  const h = harness(), result = await h.run(), q = wrapper(h.quote, result);
  assert(Object.isFrozen(result)); assert(Object.isFrozen(result.plan.legs[0]));
  assert.throws(() => consumeTreeGasPreparation(copy(result), { quote: q, owner: OWNER }), /unknown/);
  assert.throws(() => consumeTreeGasPreparation(result, { quote: q, owner: OTHER }), /no longer matches/);
  const wrong = copy(q); wrong.baselineAmountOut = '261000000';
  assert.throws(() => consumeTreeGasPreparation(result, { quote: wrong, owner: OWNER }), /no longer matches/);
  const original = copy(q); original.selectedPlan = copy(h.quote.selectedPlan);
  assert.throws(() => consumeTreeGasPreparation(result, { quote: original, owner: OWNER }), /no longer matches/);
  assert.throws(() => consumeTreeGasPreparation(result, { quote: q, owner: OWNER, now: Date.parse(q.expiresAt) }), /no longer matches/);
  const bytes = consumeTreeGasPreparation(result, { quote: q, owner: OWNER });
  assert.deepEqual(bytes, h.calls.bytes[1]);
  assert.throws(() => consumeTreeGasPreparation(result, { quote: q, owner: OWNER }), /already used/);
});

test('buy preparation binds the minimum-route policy without changing its unsigned one-use byte handoff', async () => {
  const h = harness({ buy: true }), result = await h.run(), quote = { ...copy(h.quote), selectedPlan: copy(result.plan) };
  for (const mutate of [q => { q.policy.minParallelLegs = 1; }, q => { q.policy.id = 'tree-visible-5-v1'; }]) {
    const changed = copy(quote); mutate(changed);
    assert.throws(() => consumeTreeGasPreparation(result, { quote: changed, owner: OWNER }), /no longer matches/);
  }
  const bytes = consumeTreeGasPreparation(result, { quote, owner: OWNER });
  const index = h.quote.gasCandidates.findIndex(plan => plan.id === result.plan.id);
  assert.deepEqual(bytes, h.calls.bytes[index]); assert.equal(h.calls.execute, 0);
  assert.throws(() => consumeTreeGasPreparation(result, { quote, owner: OWNER }), /already used/);
});

test('normal wallet-swap handoffs retain exact owner, amount, four-pool policy, expiry and winning bytes in either direction', async () => {
  for (const buy of [true, false]) {
    const h = harness({ buy }), result = await h.run();
    const quote = { ...copy(h.quote), schemaVersion: 4, mode: 'wallet-swap',
      policy: { ...h.quote.policy, previewOnly: false }, execution: createTreeWalletSwapExecution(h.quote),
      selectedPlan: copy(result.plan) };
    for (const mutate of [
      q => q.schemaVersion = 3, q => q.mode = 'automatic', q => q.policy.previewOnly = true,
      q => q.amountIn = (BigInt(q.amountIn) + 1n).toString(), q => q.tokenIn = q.tokenOut,
      q => q.policy.requiredPoolIds = [P.cetus], q => q.policy.maxOutputLossBps = 100,
      q => q.expiresAt = new Date(Date.parse(q.expiresAt) + 1000).toISOString(),
    ]) {
      const changed = copy(quote); mutate(changed);
      assert.throws(() => consumeTreeGasPreparation(result, { quote: changed, owner: OWNER }), /no longer matches/);
    }
    assert.throws(() => consumeTreeGasPreparation(result, { quote, owner: OTHER }), /no longer matches/);
    const bytes = consumeTreeGasPreparation(result, { quote, owner: OWNER });
    const selectedIndex = h.quote.gasCandidates.findIndex(plan => plan.id === result.plan.id);
    assert.deepEqual(bytes, h.calls.bytes[selectedIndex]); assert.equal(h.calls.execute, 0);
    assert.throws(() => consumeTreeGasPreparation(result, { quote, owner: OWNER }), /already used/);
  }
});

test('cancellation and wallet-context changes discard pending measurements and never return a handle', async () => {
  const abort = new AbortController(); let release, started;
  const ready = new Promise(resolve => { started = resolve; });
  const h = harness({ beforeSimulation() { started(); return new Promise(resolve => { release = resolve; }); } });
  const pending = h.run({ signal: abort.signal }); await ready; abort.abort(new Error('Wallet changed.'));
  await assert.rejects(pending, /Wallet changed/); release(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.calls.simulate, 1); assert.equal(h.calls.execute, 0);
  let current = true;
  const changed = harness({ beforeSimulation() { current = false; } });
  await assert.rejects(changed.run({ assertCurrent() { if (!current) throw new Error('Input changed.'); } }), /Input changed/);
});

test('candidate mutation, expiry extension, missing original and visibility-policy changes fail before RPC', async () => {
  for (const mutate of [
    q => q.policy.gasIncludedInRanking = true,
    q => q.gasCandidates[1].minVisibleBps = 0,
    q => q.gasCandidates[1].expiresAt = new Date(Date.now() + 60000).toISOString(),
    q => { q.gasCandidates = q.gasCandidates.slice(1); q.gasSearch.candidateCount = 2; },
    q => q.gasSearch.candidateCount = 9,
    q => q.baselineAmountOut = '300000000',
  ]) {
    const h = harness(); mutate(h.quote); await assert.rejects(h.run()); assert.equal(h.calls.simulate, 0);
  }
});
