import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createTreeSwapTestController, readPending, validateWalletTestQuote, walletTestEligibility,
  TREE_SWAP_TEST_STORAGE_KEY, TREE_WALLET_TEST_POLICY, TREE_WALLET_TEST_EXECUTION,
  TREE_WALLET_TEST_BUY_EXECUTION, validateWalletSwapQuote, createTreeWalletSwapExecution,
  TREE_WALLET_SWAP_LIMITS } from '../dapp/tree-swap-test.js';
import { TREE_TYPE, SUI_TYPE, TREE_SPLIT_POOLS as POOLS } from '../dapp/tree-split-transaction.js';
import { compareTreeGasPlans } from '../dapp/tree-gas-routing.js';

const OWNER = `0x${'123'.padStart(64, '0')}`;
const OTHER = `0x${'456'.padStart(64, '0')}`;
const GENESIS = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const EVENT = '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent';
const toBase64 = bytes => Buffer.from(bytes).toString('base64');
const fromBase64 = value => Uint8Array.from(Buffer.from(value, 'base64'));
const copy = value => structuredClone(value);
const LIVE_BUY_CORE = JSON.parse(readFileSync(new URL('../docs/tree-live-buy-mainnet-receipt-20261206.json', import.meta.url), 'utf8')).transaction.Transaction;

function quote(now = Date.now()) {
  const leg = (cetus, input, output) => ({ id: cetus ? 'cetus' : 'suidex-v3', type: 'direct',
    venue: cetus ? 'cetus' : 'v3', venueLabel: cetus ? 'Cetus' : 'SuiDEX V3',
    executionKind: cetus ? 'cetus-direct' : 'suidex-v3-direct', pairId: cetus ? POOLS.cetus : POOLS.v3,
    poolIds: [cetus ? POOLS.cetus : POOLS.v3], tokenIn: TREE_TYPE, tokenOut: SUI_TYPE,
    amountIn: input, amountOut: output, minAmountOut: (BigInt(output) - BigInt(output) / 100n).toString(),
    coinAType: cetus ? TREE_TYPE : SUI_TYPE, coinBType: cetus ? SUI_TYPE : TREE_TYPE,
    aToB: cetus, priceImpactPercent: 0.1, feePercent: 0.25, gasEstimate: null });
  const legs = [leg(false, '8000000000', '208000000'), leg(true, '500000000', '13000000'),
    { ...leg(false, '1000000000', '26000000'), id: 'suidex-v2', venue: 'suidex', venueLabel: 'SuiDEX V2',
      executionKind: 'suidex-v2-direct', pairId: POOLS.v2, poolIds: [POOLS.v2] },
    { ...leg(true, '500000000', '13000000'), id: 'turbos', venue: 'turbos', venueLabel: 'Turbos',
      executionKind: 'turbos-direct', pairId: POOLS.turbos, poolIds: [POOLS.turbos],
      feeType: '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1::fee10000bps::FEE10000BPS' }];
  const generatedAt = new Date(now).toISOString(), expiresAt = new Date(now + 30000).toISOString();
  const selectedPlan = { id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), type: 'split',
    tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', amountOut: '260000000',
    minAmountOut: '257400000', visibleAmountIn: '1000000000', minVisibleBps: 500, slippageBps: 100,
    gasEstimate: null, generatedAt, expiresAt, legs };
  return { schemaVersion: 3, mode: 'wallet-test', status: 'ok', tokenIn: TREE_TYPE, tokenOut: SUI_TYPE,
    amountIn: '10000000000', decimalsIn: 6, decimalsOut: 9, slippageBps: 100, generatedAt, expiresAt,
    baselineAmountOut: '260500000', selectedPlan, policy: { ...TREE_WALLET_TEST_POLICY },
    execution: { ...TREE_WALLET_TEST_EXECUTION }, coverage: [], warnings: [],
    search: { method: 'bounded-grid', sampledInputBps: Array.from({ length: 20 }, (_, index) => (index + 1) * 500), maxParallelLegs: 6, globalOptimumClaimed: false } };
}

function broadQuote(count, now = Date.now()) {
  const result = quote(now), template = result.selectedPlan.legs[0];
  const BOOM = '0x3766e534b5dc6cdb7defd998debf19f72565f4a7b8224e36b050f690b71a8819::boom::BOOM';
  const SHOCK = '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK';
  const withAmounts = (route, amountIn, amountOut) => ({ ...route, amountIn, amountOut,
    minAmountOut: (BigInt(amountOut) - BigInt(amountOut) / 100n).toString() });
  const direct = (venue, id, pool, kind, input, output, a = SUI_TYPE, b = TREE_TYPE) =>
    withAmounts({ ...template, id, venue, venueLabel: id, executionKind: kind, pairId: pool, poolIds: [pool],
      coinAType: a, coinBType: b, aToB: a === TREE_TYPE }, input, output);
  const cetus = copy(result.selectedPlan.legs[1]);
  let legs;
  if (count === 3) legs = [withAmounts(template, '5000000000', '130000000'), cetus,
    direct('suidex', 'suidex-v2', POOLS.v2, 'suidex-v2-direct', '4500000000', '117000000')];
  else if (count === 6) {
    const partner = boom => {
      const type = boom ? BOOM : SHOCK, pool = boom ? POOLS.aftermathBoom : POOLS.aftermathShock;
      const first = { ...direct('aftermath', `aftermath:${pool}`, pool, boom ? 'aftermath-dao-direct' : 'aftermath-direct',
        '2000000000', '2000000000', type, TREE_TYPE), tokenOut: type,
        adapterData: boom
          ? { lpCoinType: '0x46b50c5f465a07a429a38d45f37fa6f544e38a108004e7bb3227aa2975cf911d::af_lp::AF_LP',
            underlyingPoolId: '0x2eb0b762b9625ddb82b296542662c74d297cfc508e04523f69f3ebf73c372334', daoFeePoolId: POOLS.aftermathBoom, daoFeeBps: 200 }
          : { lpCoinType: '0x3d78eae7fda5affb7139ddb6447b4384117f6d45572c31e45e216d9e81f7ce2c::af_lp::AF_LP', underlyingPoolId: POOLS.aftermathShock } };
      const bridgePool = boom ? POOLS.cetusBoom : POOLS.v2Shock;
      const second = { ...direct(boom ? 'cetus' : 'suidex', `${boom ? 'cetus' : 'suidex'}:${bridgePool}`, bridgePool,
        boom ? 'cetus-direct' : 'suidex-v2-direct', '2000000000', '52000000', boom ? type : SUI_TYPE, boom ? SUI_TYPE : type),
        tokenIn: type, aToB: boom };
      return { ...withAmounts(template, first.amountIn, second.amountOut), id: boom ? 'aftermath-boom' : 'aftermath-shock',
        type: 'multi-hop', venue: 'aftermath', venueLabel: boom ? 'Aftermath via BOOM' : 'Aftermath via SHOCK',
        executionKind: 'tree-multi-hop', pairId: pool, poolIds: [pool, bridgePool], coinAType: null, coinBType: null,
        hops: [first, second] };
    };
    legs = [withAmounts(template, '2000000000', '52000000'), cetus,
      direct('suidex', 'suidex-v2', POOLS.v2, 'suidex-v2-direct', '2500000000', '65000000'),
      { ...direct('turbos', 'turbos', POOLS.turbos, 'turbos-direct', '1000000000', '26000000', TREE_TYPE, SUI_TYPE),
        feeType: '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1::fee10000bps::FEE10000BPS' },
      partner(true), partner(false)];
  } else throw new Error('Fixture supports three or six routes.');
  const sum = field => legs.reduce((total, leg) => total + BigInt(leg[field]), 0n).toString();
  Object.assign(result.selectedPlan, { legs, id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'),
    amountIn: sum('amountIn'), amountOut: sum('amountOut'), minAmountOut: sum('minAmountOut'),
    visibleAmountIn: legs.filter(leg => leg.type === 'direct' && ['cetus', 'turbos'].includes(leg.venue))
      .reduce((total, leg) => total + BigInt(leg.amountIn), 0n).toString() });
  return result;
}

function buyQuote(now = Date.now(), count = 4) {
  const result = count === 6 ? broadQuote(count, now) : quote(now);
  const amounts = (route, input, output, tokenIn = SUI_TYPE, tokenOut = TREE_TYPE) => ({ ...route,
    tokenIn, tokenOut, amountIn: input.toString(), amountOut: output.toString(),
    minAmountOut: (output - output / 100n).toString(), aToB: route.coinAType === tokenIn });
  const legs = result.selectedPlan.legs.map(leg => {
    const input = BigInt(leg.amountIn) / 10n, output = input * 37n;
    if (leg.type === 'direct') return amounts(leg, input, output);
    const partner = leg.hops[0].tokenOut, bridgeOutput = input * 2n;
    const hops = [amounts(leg.hops[1], input, bridgeOutput, SUI_TYPE, partner),
      amounts(leg.hops[0], bridgeOutput, output, partner, TREE_TYPE)];
    return { ...amounts(leg, input, output), hops, poolIds: hops.map(hop => hop.pairId) };
  });
  const sum = field => legs.reduce((total, leg) => total + BigInt(leg[field]), 0n).toString();
  Object.assign(result.selectedPlan, { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, legs,
    id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), amountIn: sum('amountIn'),
    amountOut: sum('amountOut'), minAmountOut: sum('minAmountOut'),
    visibleAmountIn: legs.filter(leg => leg.type === 'direct' && ['cetus', 'turbos'].includes(leg.venue))
      .reduce((total, leg) => total + BigInt(leg.amountIn), 0n).toString() });
  return { ...result, tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '1000000000', decimalsIn: 9, decimalsOut: 6,
    baselineAmountOut: '37050000000', execution: { ...TREE_WALLET_TEST_BUY_EXECUTION } };
}

// Explicit synthetic amount variants exercise the general execution scope;
// their prices are fixture arithmetic, not live market quotes.
function walletSwapQuote(now = Date.now(), buy = true, multiplier = 10n, count = 4) {
  const result = buy ? buyQuote(now, count) : count === 6 ? broadQuote(count, now) : quote(now);
  const scaleRoute = route => {
    for (const key of ['amountIn', 'amountOut']) route[key] = (BigInt(route[key]) * multiplier).toString();
    route.minAmountOut = (BigInt(route.amountOut) - BigInt(route.amountOut) / 100n).toString();
    route.hops?.forEach(scaleRoute);
  };
  result.selectedPlan.legs.forEach(scaleRoute);
  const plan = result.selectedPlan, sum = key => plan.legs.reduce((total, leg) => total + BigInt(leg[key]), 0n).toString();
  Object.assign(plan, { id: plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'),
    amountIn: sum('amountIn'), amountOut: sum('amountOut'), minAmountOut: sum('minAmountOut'),
    visibleAmountIn: (BigInt(plan.visibleAmountIn) * multiplier).toString() });
  Object.assign(result, { schemaVersion: 4, mode: 'wallet-swap', amountIn: plan.amountIn,
    baselineAmountOut: (BigInt(result.baselineAmountOut) * multiplier).toString() });
  result.execution = copy(createTreeWalletSwapExecution(result));
  return result;
}

const normalBuyQuote = now => walletSwapQuote(now, true);
const normalSellQuote = now => walletSwapQuote(now, false);

function singleQuote(venue = 'cetus', now = Date.now()) {
  const result = quote(now), plan = result.selectedPlan;
  const source = venue === 'cetus' ? plan.legs[1] : venue === 'v3' ? plan.legs[0]
    : broadQuote(6, now).selectedPlan.legs[venue === 'v2' ? 2 : venue === 'turbos' ? 3 : 4];
  const leg = { ...copy(source), amountIn: plan.amountIn, amountOut: plan.amountOut, minAmountOut: plan.minAmountOut };
  if (leg.hops) {
    const [first, last] = leg.hops;
    Object.assign(first, { amountIn: leg.amountIn, amountOut: leg.amountIn,
      minAmountOut: String(BigInt(leg.amountIn) - BigInt(leg.amountIn) / 100n) });
    Object.assign(last, { amountIn: first.amountOut, amountOut: leg.amountOut, minAmountOut: leg.minAmountOut });
  }
  Object.assign(plan, { type: 'direct', legs: [leg], id: `${leg.id}:${leg.amountIn}`,
    visibleAmountIn: ['cetus', 'turbos'].includes(venue) ? leg.amountIn : '0' });
  return result;
}
function storage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}
function locks() {
  let previous = Promise.resolve();
  return { request(_name, options, callback) {
    assert.equal(options.mode, 'exclusive');
    const result = previous.then(callback); previous = result.catch(() => {}); return result;
  } };
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

// The protected builder has separate real-SDK command tests. This recording
// transaction isolates controller timing, signing, durable state and receipts;
// production preparation is additionally exercised with the pinned live SDK.
let sequence = 0;
class RecordingTransaction {
  constructor() {
    this.serial = ++sequence; this.sender = null; this.gas = {};
    this.pure = Object.fromEntries(['u64', 'u128', 'u256', 'bool', 'address'].map(key => [key, value => ({ [key]: String(value) })]));
  }
  static from(bytes) {
    const value = JSON.parse(Buffer.from(bytes).toString());
    const result = new RecordingTransaction(); result.sender = value.sender; result.serial = value.serial; return result;
  }
  setSender(owner) { this.sender = owner; }
  object(id) { return { id }; }
  splitCoins(_coin, amounts) { return amounts.map(amount => ({ amount })); }
  makeMoveVec({ elements }) { return { elements }; }
  mergeCoins() {}
  transferObjects() {}
  moveCall() { return [{}, {}, {}]; }
  getData() { return { sender: this.sender, gasData: { owner: this.sender, budget: '5000000', price: '1000',
    payment: [{ objectId: `0x${'def'.padStart(64, '0')}`, version: '1', digest: 'G'.repeat(44) }] } }; }
  async build() { return Uint8Array.from(Buffer.from(JSON.stringify({ sender: this.sender, serial: this.serial }))); }
  async getDigest() { return `${'D'.repeat(40)}${String(this.serial).replaceAll('0', 'A')}`.padEnd(44, 'B').slice(0, 44); }
  async toJSON() { return JSON.stringify(this.getData()); }
}

function successReceipt(plan, bytes, digest) {
  const gasCost = 1200000n;
  const buy = plan.tokenIn === SUI_TYPE;
  // Preserve actual SDK shapes for transaction inputs, calls, writes and event
  // origins. Values below are explicit controller test doubles, not live trades.
  const proof = copy(LIVE_BUY_CORE), inputs = proof.transaction.inputs, commands = proof.transaction.commands;
  commands[15].MoveCall.function = buy ? 'swap_exact_tokens0_for_tokens1_composable' : 'swap_exact_tokens1_for_tokens0_composable';
  commands[29].MoveCall.function = buy ? 'swap_b_a_with_return_' : 'swap_a_b_with_return_';
  const eventSpecs = [[0, POOLS.cetus], [2, POOLS.v2], [3, POOLS.v3], [5, POOLS.turbos]];
  const events = eventSpecs.flatMap(([index, pool]) => {
    const leg = plan.legs.find(leg => leg.type === 'direct' && leg.pairId === pool);
    if (!leg) return [];
    const event = proof.events[index], data = event.json; event.sender = OWNER;
    if (pool === POOLS.cetus) Object.assign(data, { atob: !buy, amount_in: leg.amountIn, amount_out: leg.amountOut });
    if (pool === POOLS.v2) Object.assign(data, { sender: OWNER,
      amount0_in: buy ? leg.amountIn : '0', amount1_in: buy ? '0' : leg.amountIn,
      amount0_out: buy ? '0' : leg.amountOut, amount1_out: buy ? leg.amountOut : '0' });
    if (pool === POOLS.v3) Object.assign(data, { sender: OWNER, x_for_y: buy,
      amount_x: buy ? leg.amountIn : leg.amountOut, amount_y: buy ? leg.amountOut : leg.amountIn });
    if (pool === POOLS.turbos) Object.assign(data, { recipient: OWNER, a_to_b: !buy,
      amount_a: buy ? leg.amountOut : leg.amountIn, amount_b: buy ? leg.amountIn : leg.amountOut });
    return [event];
  });
  return { $kind: 'Transaction', Transaction: { digest, bcs: new Uint8Array(bytes), status: { success: true },
    transaction: { sender: OWNER, gasData: { owner: OWNER, budget: '5000000' }, inputs, commands },
    effects: { transactionDigest: digest, status: { success: true },
      gasUsed: { computationCost: '1000000', storageCost: '300000', storageRebate: '100000' },
      gasObject: { inputOwner: { $kind: 'AddressOwner', AddressOwner: OWNER } }, changedObjects: proof.effects.changedObjects },
    balanceChanges: [{ address: OWNER, coinType: TREE_TYPE, amount: buy ? plan.amountOut : `-${plan.amountIn}` },
      { address: OWNER, coinType: SUI_TYPE, amount: (buy ? -BigInt(plan.amountIn) - gasCost : BigInt(plan.amountOut) - gasCost).toString() }],
    events } };
}
function harness({ sharedStorage = storage(), sharedLocks = locks(), signer, execute, wait, ledger, simulation, quoteValue } = {}) {
  let clock = Date.now();
  const q = quoteValue ? copy(quoteValue) : quote(clock), account = { address: OWNER, chains: ['sui:mainnet'], features: ['sui:signTransaction'], publicKey: new Uint8Array([1, 2, 3]) };
  const wallet = { version: '1.0.0', name: 'Test wallet', chains: ['sui:mainnet'], accounts: [account],
    features: { 'sui:signTransaction': { version: '2.0.0', signTransaction() { throw new Error('Use the injected test signer.'); } } } };
  const context = { connected: true, owner: OWNER, wallet, account, chain: 'sui:mainnet', origin: 'https://tree-token.xyz', version: 1 };
  const calls = { sign: 0, execute: 0, simulate: 0, wait: 0, ledger: 0, chain: 0 };
  let lastBytes, lastDigest, final;
  const client = { core: {
    async getChainIdentifier() { calls.chain++; return { chainIdentifier: GENESIS }; },
    async listCoins() { return { objects: [{ objectId: '0xabc', balance: (BigInt(q.amountIn) * 2n).toString() }], hasNextPage: false }; },
    async simulateTransaction(options) {
      calls.simulate++; assert.equal(options.checksEnabled, true); assert.equal(options.include.transaction, true);
      assert.equal(options.signal instanceof AbortSignal, true);
      lastBytes = new Uint8Array(options.transaction); lastDigest = await RecordingTransaction.from(lastBytes).getDigest();
      final = successReceipt(q.selectedPlan, lastBytes, lastDigest);
      return simulation ? simulation(copy(final), options) : copy(final);
    },
    async executeTransaction(options) {
      calls.execute++; assert.equal(options.transaction instanceof Uint8Array, true);
      const saved = readPending(sharedStorage); assert.equal(saved.status, 'pending'); assert.equal(saved.digest, lastDigest);
      assert.equal(JSON.stringify(saved).includes('signature'), false);
      assert.equal(options.signatures.length, 1);
      return execute ? execute(options, copy(final)) : copy(final);
    },
    async waitForTransaction(options) {
      calls.wait++; assert.equal(options.digest, readPending(sharedStorage).digest); assert.equal(options.include.bcs, true);
      return wait ? wait(options, copy(final)) : copy(final);
    },
  }, ledgerService: { async getTransaction(request) {
    calls.ledger++; assert.equal(request.digest, readPending(sharedStorage).digest);
    const value = { response: { transaction: { digest: request.digest, checkpoint: 12345n,
      timestamp: { seconds: BigInt(Math.floor(clock / 1000)), nanos: 123000000 }, effects: { status: { success: true } } } } };
    return ledger ? ledger(value) : value;
  } } };
  const signTransaction = (selectedWallet, input) => {
    calls.sign++; assert.equal(selectedWallet, wallet); assert.equal(input.account, account); assert.equal(input.chain, 'sui:mainnet');
    return signer ? signer(input, { bytes: lastBytes, digest: lastDigest })
      : Promise.resolve({ bytes: toBase64(lastBytes), signature: 'AAECAw==' });
  };
  const options = { client, Transaction: RecordingTransaction, signTransaction, fromBase64, toBase64,
    getContext: () => context, storage: sharedStorage, locks: sharedLocks, now: () => clock };
  const controller = createTreeSwapTestController(options);
  return { controller, options, q, context, calls, client, storage: sharedStorage,
    setClock: value => clock = value, clock: () => clock,
    final: () => copy(final), bytes: () => lastBytes, digest: () => lastDigest };
}

test('fixed test quote checks canonical assets, exact amounts, policy, slippage, plan identity and direct Cetus share', () => {
  assert.equal(validateWalletTestQuote(quote()).mode, 'wallet-test');
  for (const change of [
    q => q.schemaVersion = 2, q => q.mode = 'automatic', q => q.status = 'unavailable',
    q => q.amountIn = '10000000001', q => q.tokenIn = SUI_TYPE, q => q.decimalsIn = 9,
    q => q.slippageBps = 300, q => q.policy.previewOnly = true, q => q.policy.maxOutputLossBps = 100,
    q => q.execution.requiredPool = POOLS.turbos, q => q.execution.requiresWalletApproval = false,
    q => q.selectedPlan.id += ':other', q => q.selectedPlan.minVisibleBps = 0,
    q => q.selectedPlan.legs[1].pairId = POOLS.cetusBoom, q => q.baselineAmountOut = '300000000',
    q => q.selectedPlan.minAmountOut = '1', q => q.generatedAt = new Date(Date.now() - 1000).toISOString(),
    q => q.search.globalOptimumClaimed = true, q => q.selectedPlan.gasEstimate = '1000',
  ]) { const q = quote(); change(q); assert.throws(() => validateWalletTestQuote(q)); }
});

test('the buy scope accepts exactly one SUI with its own execution descriptor and unchanged protections', () => {
  assert.equal(validateWalletTestQuote(buyQuote()).execution.id, 'tree-buy-1-sui-v1');
  assert.equal(validateWalletTestQuote(quote()).execution.id, 'tree-sell-10000-v1');
  for (const change of [
    q => q.amountIn = '999999999', q => q.amountIn = '1000000001',
    q => q.amountIn = '10000000000', q => q.amountIn = '100000000000',
    q => q.execution = { ...TREE_WALLET_TEST_EXECUTION },
    q => q.execution.amountIn = '10000000000', q => q.execution.requiresWalletApproval = false,
    q => q.tokenOut = SUI_TYPE, q => q.decimalsIn = 6, q => q.decimalsOut = 9,
    q => q.slippageBps = 300, q => q.policy.previewOnly = true,
    q => q.policy.id = 'tree-visible-5-v1', q => q.policy.maxOutputLossBps = 100,
    q => q.selectedPlan.legs.find(leg => leg.venue === 'cetus').aToB = true,
    q => q.baselineAmountOut = '40000000000',
    q => {
      const plan = q.selectedPlan, cetus = plan.legs.find(leg => leg.venue === 'cetus');
      cetus.amountIn = '49999999'; plan.legs[0].amountIn = '800000001';
      plan.visibleAmountIn = '99999999'; plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    },
  ]) { const q = buyQuote(); change(q); assert.throws(() => validateWalletTestQuote(q)); }
  const sell = quote(); sell.execution = { ...TREE_WALLET_TEST_BUY_EXECUTION };
  assert.throws(() => validateWalletTestQuote(sell), /execution scope/);
});

test('normal execution binds either direction and exact canonical input within the existing quote bounds', () => {
  for (const buy of [true, false]) {
    const tokenIn = buy ? SUI_TYPE : TREE_TYPE, tokenOut = buy ? TREE_TYPE : SUI_TYPE;
    const cap = buy ? TREE_WALLET_SWAP_LIMITS.sui : TREE_WALLET_SWAP_LIMITS.tree;
    for (const amountIn of ['1', '1000000000', '10000000000', cap]) {
      const execution = createTreeWalletSwapExecution({ tokenIn, tokenOut, amountIn });
      assert.equal(execution.id, buy ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1');
      assert.deepEqual(execution, { id: buy ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1', chain: 'sui:mainnet',
        tokenIn, tokenOut, amountIn, requiredPoolIds: [POOLS.v2, POOLS.v3, POOLS.cetus, POOLS.turbos], requiresWalletApproval: true });
      assert(Object.isFrozen(execution)); assert(Object.isFrozen(execution.requiredPoolIds));
    }
    for (const amountIn of ['0', '01', '-1', '1.1', '1e9', '', (BigInt(cap) + 1n).toString(), (1n << 64n).toString(), 1])
      assert.throws(() => createTreeWalletSwapExecution({ tokenIn, tokenOut, amountIn }));
    for (const count of [4, 6]) for (const multiplier of [1n, 10n, 100n]) {
      const q = walletSwapQuote(Date.now(), buy, multiplier, count);
      assert.equal(validateWalletSwapQuote(q), q);
      assert.throws(() => validateWalletTestQuote(q), /wallet-test/);
    }
  }
  assert.throws(() => createTreeWalletSwapExecution({ tokenIn: SUI_TYPE, tokenOut: SUI_TYPE, amountIn: '1' }), /exact SUI and TREE/);
  assert.throws(() => createTreeWalletSwapExecution({ tokenIn: TREE_TYPE.replace('TREE', 'tree'), tokenOut: SUI_TYPE, amountIn: '1' }));
  assert.throws(() => validateWalletSwapQuote(buyQuote()), /wallet-swap/);
  assert.throws(() => validateWalletSwapQuote(quote()), /wallet-swap/);
});

test('normal quotes reject amount, direction, scope and policy tampering before network work', async () => {
  for (const makeQuote of [normalBuyQuote, normalSellQuote]) for (const mutate of [
    q => q.schemaVersion = 3, q => q.mode = 'wallet-test', q => q.status = 'unavailable',
    q => q.amountIn = '0', q => q.amountIn = `0${q.amountIn}`, q => q.amountIn = (BigInt(q.amountIn) + 1n).toString(),
    q => q.amountIn = (BigInt(q.tokenIn === SUI_TYPE ? TREE_WALLET_SWAP_LIMITS.sui : TREE_WALLET_SWAP_LIMITS.tree) + 1n).toString(),
    q => q.tokenIn = q.tokenOut, q => q.decimalsIn = q.decimalsOut, q => q.slippageBps = 300,
    q => q.execution.amountIn = (BigInt(q.amountIn) + 1n).toString(),
    q => q.execution.id = q.tokenIn === SUI_TYPE ? 'tree-sell-tree-v1' : 'tree-buy-sui-v1',
    q => q.execution.tokenOut = q.tokenIn, q => q.execution.chain = 'sui:testnet',
    q => q.execution.requiredPoolIds.reverse(), q => q.execution.requiredPoolIds.pop(),
    q => q.execution.requiresWalletApproval = false, q => q.execution.maxAmountIn = '18446744073709551615',
    q => q.policy.previewOnly = true, q => q.policy.id = 'tree-visible-5-v1', q => q.policy.requiredPoolIds = [POOLS.cetus],
    q => q.policy.maxOutputLossBps = 100, q => q.selectedPlan.legs[0].priceImpactPercent = 5.01,
    q => q.selectedPlan.legs[0].minAmountOut = '1', q => q.baselineAmountOut = (BigInt(q.baselineAmountOut) * 2n).toString(),
    q => q.selectedPlan.legs.find(leg => leg.venue === 'cetus').pairId = POOLS.cetusBoom,
    q => q.search.globalOptimumClaimed = true, q => q.selectedPlan.gasEstimate = '1',
  ]) {
    const q = makeQuote(); mutate(q); const h = harness({ quoteValue: q });
    await assert.rejects(() => h.controller.prepare(h.q));
    assert.equal(h.calls.chain, 0); assert.equal(h.calls.simulate, 0);
    assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('normal buys and sells prepare four or six routes without signing and preserve separate one-use approval', async () => {
  for (const buy of [true, false]) for (const count of [4, 6]) {
    const h = harness({ quoteValue: walletSwapQuote(Date.now(), buy, 10n, count) });
    const review = await h.controller.prepare(h.q);
    assert.equal(review.amountIn, buy ? '10000000000' : '100000000000');
    assert.deepEqual(review.execution, h.q.execution); assert.equal(review.plan.legs.length, count);
    assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0); assert.equal(h.calls.simulate, 1);
    assert(Object.isFrozen(review.execution.requiredPoolIds));
    const state = await h.controller.approve(review);
    assert.equal(state.phase, 'confirmed'); assert.equal(state.pending.kind, h.q.execution.id);
    assert.equal(state.receipt.amountIn, h.q.amountIn); assert.equal(state.receipt.amountOut, h.q.selectedPlan.amountOut);
    assert.equal(state.receipt.poolVerification.pools.length, 4);
    assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
    await assert.rejects(() => h.controller.approve(review), /fresh swap/);
    assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
  }
});

test('normal swaps cannot omit any mandatory direct pool or weaken direct Cetus visibility', async () => {
  for (const makeQuote of [normalBuyQuote, normalSellQuote]) {
    for (const pool of [POOLS.v2, POOLS.v3, POOLS.cetus, POOLS.turbos]) {
      const q = makeQuote(), plan = q.selectedPlan;
      const removed = plan.legs.find(leg => leg.pairId === pool);
      plan.legs = plan.legs.filter(leg => leg !== removed);
      for (const key of ['amountIn', 'amountOut', 'minAmountOut'])
        plan.legs[0][key] = (BigInt(plan.legs[0][key]) + BigInt(removed[key])).toString();
      plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
      plan.visibleAmountIn = plan.legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue))
        .reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n).toString();
      const h = harness({ quoteValue: q }); await assert.rejects(() => h.controller.prepare(h.q));
      assert.equal(h.calls.chain, 0); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
    }
    const q = makeQuote(), plan = q.selectedPlan, cetus = plan.legs.find(leg => leg.venue === 'cetus');
    cetus.amountIn = (BigInt(cetus.amountIn) - 1n).toString();
    plan.legs[0].amountIn = (BigInt(plan.legs[0].amountIn) + 1n).toString();
    plan.visibleAmountIn = (BigInt(plan.visibleAmountIn) - 1n).toString();
    plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    assert.throws(() => validateWalletSwapQuote(q), /5%/);
  }
  const tiny = walletSwapQuote(), plan = tiny.selectedPlan;
  for (const leg of plan.legs) leg.amountIn = (BigInt(leg.amountIn) / 100n).toString();
  tiny.amountIn = plan.amountIn = '100000000'; plan.visibleAmountIn = '10000000';
  plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
  tiny.execution = createTreeWalletSwapExecution(tiny);
  assert.throws(() => validateWalletSwapQuote(tiny), /0.01 SUI/);
});

test('buy reviews retain all four direct pools with optional Aftermath and do not request signing', async () => {
  for (const count of [4, 6]) {
    const h = harness({ quoteValue: buyQuote(Date.now(), count) });
    const review = await h.controller.prepare(h.q);
    assert.equal(review.amountIn, '1000000000'); assert.equal(review.expectedAmountOut, '37000000000');
    assert.equal(review.plan.tokenIn, SUI_TYPE); assert.equal(review.plan.tokenOut, TREE_TYPE);
    assert.equal(review.execution.id, TREE_WALLET_TEST_BUY_EXECUTION.id);
    assert.equal(review.plan.legs.length, count); assert.equal(review.gasEstimate, '1200000');
    assert.equal(review.gasBudget, '5000000'); assert.equal(Object.isFrozen(review), true);
    assert.equal(h.calls.simulate, 1); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
    assert.equal(h.controller.getPending(), null);
  }
});

test('no direct core pool can be omitted from an exact one-SUI buy even if its amount is reallocated', async () => {
  for (const poolId of [POOLS.v2, POOLS.v3, POOLS.cetus, POOLS.turbos]) {
    const q = buyQuote(), plan = q.selectedPlan;
    const omitted = plan.legs.find(leg => leg.pairId === poolId);
    plan.legs = plan.legs.filter(leg => leg.pairId !== poolId);
    const recipient = plan.legs.find(leg => ['suidex', 'v3'].includes(leg.venue));
    for (const field of ['amountIn', 'amountOut', 'minAmountOut'])
      recipient[field] = (BigInt(recipient[field]) + BigInt(omitted[field])).toString();
    plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    plan.visibleAmountIn = plan.legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue))
      .reduce((total, leg) => total + BigInt(leg.amountIn), 0n).toString();
    const h = harness({ quoteValue: q });
    await assert.rejects(() => h.controller.prepare(q), /Every TREE swap requires/);
    assert.equal(h.calls.simulate, 0); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('eligibility requires explicit mainnet authorization, authorized account and supported sign-only versions', () => {
  const h = harness(); assert.deepEqual(walletTestEligibility(h.context), { eligible: true });
  for (const change of [
    context => context.origin = 'https://other.netlify.app', context => context.connected = false,
    context => context.chain = 'sui:testnet', context => context.wallet.chains = ['sui'],
    context => context.account.chains = ['sui'], context => context.wallet.accounts = [],
    context => context.account.features = [], context => context.account.publicKey = null,
    context => context.wallet.features['sui:signTransaction'].version = '1.0.0',
    context => { delete context.wallet.features['sui:signTransaction']; context.wallet.features['sui:signAndExecuteTransaction'] = { version: '2.0.0' }; },
  ]) { const x = harness(); change(x.context); assert.equal(walletTestEligibility(x.context).eligible, false); }
  const legacy = harness(); delete legacy.context.wallet.features['sui:signTransaction'];
  legacy.context.wallet.features['sui:signTransactionBlock'] = { version: '1.0.0', signTransactionBlock() {} };
  legacy.context.account.features = ['sui:signTransactionBlock'];
  assert.equal(walletTestEligibility(legacy.context).eligible, true);
});

test('preparation does owner-checked simulation, exposes gas and frozen review, and never signs or broadcasts', async () => {
  const h = harness(), review = await h.controller.prepare(h.q);
  assert.equal(review.owner, OWNER); assert.equal(review.amountIn, '10000000000');
  assert.equal(review.expectedAmountOut, '260000000'); assert.equal(review.gasEstimate, '1200000'); assert.equal(review.gasBudget, '5000000');
  assert.equal(Object.isFrozen(review.plan.legs[0]), true); assert.equal('bytes' in review, false);
  assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0); assert.equal(h.calls.simulate, 1);
  assert.equal(h.controller.getPending(), null);
  await assert.rejects(() => h.controller.approve(copy(review)), /fresh swap/);
});

function automaticGasQuote(walletQuote) {
  const automatic = { ...copy(walletQuote), schemaVersion: 2, mode: 'automatic',
    policy: { ...walletQuote.policy, previewOnly: true } };
  delete automatic.execution;
  automatic.gasCandidates = [copy(automatic.selectedPlan)];
  automatic.gasSearch = { method: 'quoted-subset-shortlist', maxCandidates: 8, candidateCount: 1,
    eligibleSubsets: 1, requiresWallet: true, globalOptimumClaimed: false };
  return automatic;
}

function gasWalletQuote(automatic, comparison) {
  return { ...automatic, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...automatic.policy, previewOnly: false },
    execution: { ...(automatic.tokenIn === SUI_TYPE ? TREE_WALLET_TEST_BUY_EXECUTION : TREE_WALLET_TEST_EXECUTION) },
    selectedPlan: comparison.plan };
}

test('gas comparison hands its exact winning bytes to a fresh owner-checked review without rebuilding or signing', async () => {
  const h = harness(), automatic = automaticGasQuote(h.q);
  const comparison = await compareTreeGasPlans({ Transaction: RecordingTransaction, client: h.client, owner: OWNER, quote: automatic });
  const winningBytes = new Uint8Array(h.bytes()), winningDigest = h.digest();
  const review = await h.controller.prepare(gasWalletQuote(automatic, comparison), { gasComparison: comparison });
  assert.equal(h.calls.simulate, 2, 'comparison and final review each perform a checked simulation');
  assert.deepEqual(h.bytes(), winningBytes, 'the final review must simulate the bytes selected by the comparison');
  assert.equal(review.digest, winningDigest); assert.equal(review.plan.id, comparison.plan.id);
  assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  await assert.rejects(() => h.controller.prepare(gasWalletQuote(automatic, comparison), { gasComparison: comparison }), /already used|unknown/);
  assert.equal(h.calls.simulate, 2, 'consumed comparisons cannot silently rebuild');
});

test('buy preparation consumes the exact checked gas winner once and preserves the original quote expiry', async () => {
  const h = harness({ quoteValue: buyQuote() }), automatic = automaticGasQuote(h.q);
  const comparison = await compareTreeGasPlans({ Transaction: RecordingTransaction, client: h.client, owner: OWNER, quote: automatic });
  const bytes = new Uint8Array(h.bytes()), digest = h.digest();
  const q = gasWalletQuote(automatic, comparison), review = await h.controller.prepare(q, { gasComparison: comparison });
  assert.deepEqual(h.bytes(), bytes); assert.equal(review.digest, digest);
  assert.equal(review.expiresAt, automatic.expiresAt); assert.equal(review.execution.id, TREE_WALLET_TEST_BUY_EXECUTION.id);
  assert.equal(h.calls.simulate, 2); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  await assert.rejects(() => h.controller.prepare(q, { gasComparison: comparison }), /already used|unknown/);
  assert.equal(h.calls.simulate, 2);
});

test('normal swaps hand the exact gas-winning bytes into a new checked review with the original amount and expiry', async () => {
  for (const makeQuote of [normalBuyQuote, normalSellQuote]) {
    const h = harness({ quoteValue: makeQuote() }), automatic = automaticGasQuote(h.q);
    const comparison = await compareTreeGasPlans({ Transaction: RecordingTransaction, client: h.client, owner: OWNER, quote: automatic });
    const bytes = new Uint8Array(h.bytes()), digest = h.digest();
    const q = { ...automatic, schemaVersion: 4, mode: 'wallet-swap', policy: { ...automatic.policy, previewOnly: false },
      execution: copy(h.q.execution), selectedPlan: comparison.plan };
    const wrong = copy(q); wrong.execution.amountIn = (BigInt(wrong.amountIn) + 1n).toString();
    await assert.rejects(() => h.controller.prepare(wrong, { gasComparison: comparison }), /execution scope/);
    assert.equal(h.calls.simulate, 1, 'invalid execution metadata must not consume or resimulate a gas preparation');
    const review = await h.controller.prepare(q, { gasComparison: comparison });
    assert.deepEqual(h.bytes(), bytes); assert.equal(review.digest, digest);
    assert.equal(review.amountIn, h.q.amountIn); assert.deepEqual(review.execution, h.q.execution);
    assert.equal(review.expiresAt, automatic.expiresAt); assert.equal(h.calls.simulate, 2);
    assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
    await assert.rejects(() => h.controller.prepare(q, { gasComparison: comparison }), /already used|unknown/);
    assert.equal(h.calls.simulate, 2);
  }
});

test('historical single-Cetus attempts still reconcile, but legacy quotes cannot prepare new transactions', async () => {
  const legacy = singleQuote();
  legacy.policy = { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
    maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false };
  const tx = new RecordingTransaction(); tx.setSender(OWNER);
  const bytes = await tx.build(), digest = await tx.getDigest();
  const timestamp = legacy.generatedAt;
  const record = { schemaVersion: 1, kind: 'tree-sell-10000-v1', origin: 'https://tree-token.xyz', chain: 'sui:mainnet',
    owner: OWNER, digest, bytesSHA256: createHash('sha256').update(bytes).digest('hex'),
    plan: copy(legacy.selectedPlan), baselineAmountOut: legacy.baselineAmountOut, policy: copy(legacy.policy),
    execution: { ...TREE_WALLET_TEST_EXECUTION }, createdAt: timestamp, submittedAt: timestamp, status: 'pending' };
  const saved = storage(); saved.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(record));
  assert.equal(readPending(saved).plan.legs.length, 1);
  assert.equal(TREE_SWAP_TEST_STORAGE_KEY, 'tree.wallet-test.attempt.v1');
  const h = harness({ sharedStorage: saved, wait: () => successReceipt(legacy.selectedPlan, bytes, digest) });
  h.context.connected = false; h.context.wallet = null; h.context.account = null; h.context.owner = null;
  const result = await h.controller.reconcile();
  assert.equal(result.phase, 'confirmed'); assert.equal(result.receipt.digest, digest);
  assert.equal(result.receipt.cetus.amountIn, '10000000000');
  assert.equal(Object.hasOwn(result.receipt, 'poolVerification'), false);
  assert.equal(readPending(saved).status, 'confirmed');
  const misrepresented = copy(readPending(saved)), corrupt = storage();
  misrepresented.receipt.poolVerification = { schemaVersion: 1, complete: true, pools: [] };
  corrupt.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(misrepresented));
  assert.throws(() => readPending(corrupt), /historical route/);
  assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  assert.throws(() => validateWalletTestQuote(legacy), /policy/);
  const fresh = harness({ quoteValue: legacy });
  await assert.rejects(() => fresh.controller.prepare(legacy), /policy/);
  assert.equal(fresh.calls.simulate, 0); assert.equal(fresh.calls.sign, 0); assert.equal(fresh.calls.execute, 0);
});

test('single Cetus, Turbos, SuiDEX and bridge routes cannot replace four-pool participation', async () => {
  for (const venue of ['cetus', 'turbos', 'v2', 'v3', 'bridge']) {
    const h = harness({ quoteValue: singleQuote(venue) });
    await assert.rejects(() => h.controller.prepare(h.q), /Cetus|visibility|visible/i, venue);
    assert.equal(h.calls.simulate, 0, venue); assert.equal(h.calls.sign, 0, venue); assert.equal(h.calls.execute, 0, venue);
  }
  for (const single of [true, false]) {
    const q = single ? singleQuote() : quote(); q.selectedPlan.type = single ? 'split' : 'direct';
    const h = harness({ quoteValue: q });
    await assert.rejects(() => h.controller.prepare(h.q), /type|shape|route|plan/i);
    assert.equal(h.calls.simulate, 0); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('no required direct pool can be omitted even when other valid routes preserve all monetary totals', async () => {
  for (const poolId of [POOLS.v2, POOLS.v3, POOLS.cetus, POOLS.turbos]) {
    const q = broadQuote(6), plan = q.selectedPlan;
    const removed = plan.legs.find(leg => leg.pairId === poolId);
    plan.legs = plan.legs.filter(leg => leg.pairId !== poolId);
    const recipient = plan.legs.find(leg => leg.venue === 'suidex' || leg.venue === 'v3');
    for (const field of ['amountIn', 'amountOut', 'minAmountOut'])
      recipient[field] = (BigInt(recipient[field]) + BigInt(removed[field])).toString();
    plan.id = plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    plan.visibleAmountIn = plan.legs.filter(leg => leg.type === 'direct' && ['cetus', 'turbos'].includes(leg.venue))
      .reduce((total, leg) => total + BigInt(leg.amountIn), 0n).toString();
    const h = harness({ quoteValue: q });
    await assert.rejects(() => h.controller.prepare(q), /Every TREE swap requires/);
    assert.equal(h.calls.simulate, 0); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
  for (const mutate of [
    q => q.policy.requiredPoolIds.pop(),
    q => q.policy.requiredPoolIds.reverse(),
    q => q.policy.requiredPoolIds[0] = POOLS.v2Shock,
    q => q.policy.minParallelLegs = 2,
  ]) {
    const q = copy(quote()); mutate(q);
    assert.throws(() => validateWalletTestQuote(q), /wallet-test policy/);
  }
});

test('unknown, copied, stale and mismatched gas preparations fail before another simulation or approval', async () => {
  for (const kind of ['unknown', 'copied', 'stale', 'changed-baseline']) {
    const h = harness(), automatic = automaticGasQuote(h.q);
    const comparison = await compareTreeGasPlans({ Transaction: RecordingTransaction, client: h.client, owner: OWNER, quote: automatic });
    const walletQuote = gasWalletQuote(automatic, comparison);
    const handle = kind === 'unknown' ? {} : kind === 'copied' ? copy(comparison) : comparison;
    if (kind === 'stale') h.setClock(h.clock() + 30001);
    if (kind === 'changed-baseline') walletQuote.baselineAmountOut = String(BigInt(walletQuote.baselineAmountOut) - 1n);
    await assert.rejects(() => h.controller.prepare(walletQuote, { gasComparison: handle }), /unknown|expired|no longer matches/i, kind);
    assert.equal(h.calls.simulate, 1, kind); assert.equal(h.calls.sign, 0, kind); assert.equal(h.calls.execute, 0, kind);
    assert.equal(h.controller.getState().review, null, kind);
  }
});

test('four- and six-route allocations prepare the exact bounded test, including optional Aftermath paths', async () => {
  for (const count of [4, 6]) {
    const h = harness({ quoteValue: count === 4 ? quote() : broadQuote(count) });
    assert.equal(walletTestEligibility(h.context).eligible, true);
    const reviewed = await h.controller.prepare(h.q);
    assert.equal(reviewed.plan.legs.length, count); assert.equal(reviewed.amountIn, '10000000000');
    assert.equal(reviewed.expectedAmountOut, '260000000'); assert.equal(reviewed.minAmountOut, '257400000');
    assert.equal(reviewed.plan.legs.reduce((total, leg) => total + BigInt(leg.amountIn), 0n), 10000000000n);
    assert.equal(reviewed.plan.legs.filter(leg => leg.type === 'multi-hop').length, count === 6 ? 2 : 0);
    assert.equal(reviewed.plan.visibleAmountIn, count === 6 ? '1500000000' : '1000000000');
    assert.equal(h.calls.simulate, 1); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('broader allocations preserve count, exact sums, pool disjointness and direct Cetus requirements before preparation', async () => {
  for (const mutate of [
    q => q.selectedPlan.amountIn = '10000000001',
    q => q.selectedPlan.amountOut = '260000001',
    q => q.selectedPlan.minAmountOut = '257399999',
    q => q.selectedPlan.legs[5].hops[1].amountIn = '1999999999',
    q => q.selectedPlan.visibleAmountIn = q.amountIn,
    q => q.search.maxParallelLegs = 2,
    q => q.search.maxParallelLegs = 7,
    q => {
      // Preserve all monetary totals while making the distant final leg reuse
      // the first route's exact allowlisted pool: overlap must still reject it.
      const replaced = q.selectedPlan.legs[5];
      q.selectedPlan.legs[5] = { ...copy(q.selectedPlan.legs[0]), amountIn: replaced.amountIn,
        amountOut: replaced.amountOut, minAmountOut: replaced.minAmountOut };
      q.selectedPlan.id = q.selectedPlan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    },
    q => {
      // A Cetus bridge remains present, but it cannot stand in for direct TREE
      // participation when the actual direct route contributes less than 5%.
      q.selectedPlan.legs[1].amountIn = '499999999'; q.selectedPlan.legs[0].amountIn = '2000000001';
      q.selectedPlan.visibleAmountIn = '1499999999';
      q.selectedPlan.id = q.selectedPlan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    },
    q => {
      q.selectedPlan.legs.push(copy(q.selectedPlan.legs[0]));
      q.selectedPlan.id = q.selectedPlan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+');
    },
  ]) {
    const q = broadQuote(6); mutate(q); const h = harness({ quoteValue: q });
    await assert.rejects(() => h.controller.prepare(h.q));
    assert.equal(h.calls.simulate, 0); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('a single explicit approval opens signer synchronously, persists first, and confirms all four required pools', async () => {
  const h = harness(), review = await h.controller.prepare(h.q);
  const completion = h.controller.approve(review); assert.equal(h.calls.sign, 1);
  await assert.rejects(() => h.controller.approve(review), /fresh swap/);
  const state = await completion;
  assert.equal(state.phase, 'confirmed'); assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
  assert.equal(state.receipt.digest, review.digest); assert.equal(state.receipt.checkpoint, '12345');
  assert.equal(state.receipt.amountOut, '260000000'); assert.equal(state.receipt.cetus.amountIn, '500000000');
  assert.equal(state.receipt.cetus.poolId, POOLS.cetus); assert.equal(h.calls.ledger, 1);
  assert.equal(state.receipt.poolVerification.complete, true);
  assert.deepEqual(state.receipt.poolVerification.pools.map(pool => pool.venue), ['cetus', 'suidex', 'v3', 'turbos']);
  assert.equal(state.receipt.poolVerification.pools.reduce((sum, pool) => sum + BigInt(pool.amountOut), 0n), 260000000n);
  const saved = JSON.stringify(readPending(h.storage)); assert.equal(saved.includes('signature'), false); assert.equal(saved.includes('AAECAw=='), false);
  await assert.rejects(() => h.controller.approve(review), /fresh swap/);
  const next = await h.controller.prepare(quote(h.clock())); assert.notEqual(next, review); assert.equal(h.controller.getState().receipt.digest, review.digest);
});

test('a buy requires a separate one-use approval and confirms only the matching buy receipt', async () => {
  const h = harness({ quoteValue: buyQuote() }), review = await h.controller.prepare(h.q);
  assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  const operation = h.controller.approve(review); assert.equal(h.calls.sign, 1);
  await assert.rejects(() => h.controller.approve(review), /fresh swap/);
  const result = await operation, saved = readPending(h.storage);
  assert.equal(result.phase, 'confirmed'); assert.equal(h.calls.execute, 1);
  assert.equal(saved.kind, 'tree-buy-1-sui-v1'); assert.equal(saved.execution.id, saved.kind);
  assert.equal(result.receipt.amountIn, '1000000000'); assert.equal(result.receipt.amountOut, '37000000000');
  assert.equal(result.receipt.cetus.amountIn, '50000000'); assert.equal(result.receipt.cetus.amountOut, '1850000000');
  assert.deepEqual(result.receipt.poolVerification.pools.map(pool => pool.poolId), [POOLS.cetus, POOLS.v2, POOLS.v3, POOLS.turbos]);
  assert.equal(result.receipt.poolVerification.pools.reduce((sum, pool) => sum + BigInt(pool.amountOut), 0n), 37000000000n);
  assert.equal(result.receipt.gasCost, '1200000'); assert.equal(saved.plan.tokenIn, SUI_TYPE);
  assert.equal(saved.plan.tokenOut, TREE_TYPE); assert.equal(JSON.stringify(saved).includes('signature'), false);
  await assert.rejects(() => h.controller.approve(review), /fresh swap/);
  assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
});

test('a cached confirmed four-pool trade can gain complete evidence without a wallet, signing or submission', async () => {
  for (const makeQuote of [quote, buyQuote]) {
    const h = harness({ quoteValue: makeQuote() });
    const confirmed = await h.controller.approve(await h.controller.prepare(h.q));
    const old = copy(readPending(h.storage)); delete old.receipt.poolVerification;
    h.storage.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(old));
    assert.equal(readPending(h.storage).status, 'confirmed');
    h.context.connected = false; h.context.wallet = null; h.context.account = null; h.context.owner = null;
    const controller = createTreeSwapTestController(h.options), before = copy(h.calls);
    assert.equal(controller.getState().phase, 'confirmed');
    assert.equal(Object.hasOwn(controller.getState().receipt, 'poolVerification'), false);
    const refreshed = await controller.reconcile(confirmed.receipt.digest);
    assert.equal(refreshed.phase, 'confirmed'); assert.equal(refreshed.receipt.digest, confirmed.receipt.digest);
    assert.deepEqual(refreshed.receipt.poolVerification, confirmed.receipt.poolVerification);
    assert.equal(readPending(h.storage).receipt.poolVerification.complete, true);
    assert.equal(h.calls.sign, before.sign); assert.equal(h.calls.execute, before.execute);
    assert.equal(h.calls.simulate, before.simulate); assert.equal(h.calls.wait, before.wait + 1);
  }
});

test('failed read-only enrichment preserves a cached confirmed receipt and never requests another trade', async () => {
  for (const alreadyVerified of [false, true]) {
    const h = harness({ quoteValue: buyQuote() });
    await h.controller.approve(await h.controller.prepare(h.q));
    const saved = copy(readPending(h.storage));
    if (!alreadyVerified) delete saved.receipt.poolVerification;
    h.storage.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(saved));
    h.context.connected = false; h.context.wallet = null; h.context.account = null; h.context.owner = null;
    h.client.core.waitForTransaction = async () => {
      h.calls.wait++; const response = h.final(); response.Transaction.events.pop(); return response;
    };
    const controller = createTreeSwapTestController(h.options), before = copy(h.calls);
    const result = await controller.reconcile(saved.digest);
    assert.equal(result.phase, 'confirmed'); assert.deepEqual(result.receipt, saved.receipt);
    assert.match(result.error, /confirmed receipt could not be refreshed/);
    assert.deepEqual(readPending(h.storage), saved);
    assert.equal(h.calls.sign, before.sign); assert.equal(h.calls.execute, before.execute);
    assert.equal(h.calls.simulate, before.simulate);
  }
});

test('cached complete pool proof must stay bound to the saved plan, Cetus proof and output', async () => {
  const h = harness({ quoteValue: buyQuote() });
  await h.controller.approve(await h.controller.prepare(h.q));
  const saved = copy(readPending(h.storage));
  for (const change of [
    record => record.receipt.poolVerification = null,
    record => record.receipt.poolVerification.complete = false,
    record => record.receipt.poolVerification.pools.pop(),
    record => record.receipt.poolVerification.pools[1] = copy(record.receipt.poolVerification.pools[0]),
    record => record.receipt.poolVerification.pools.reverse(),
    record => record.receipt.poolVerification.pools[1].amountIn = '1',
    record => record.receipt.poolVerification.pools[2].amountOut = '1',
    record => record.receipt.poolVerification.pools[3].poolId = POOLS.cetus,
    record => record.receipt.poolVerification.pools[0].eventCount = 2,
    record => record.receipt.poolVerification.pools[0].extra = true,
    record => record.receipt.cetus.amountOut = (BigInt(record.receipt.cetus.amountOut) + 1n).toString(),
    record => record.receipt.amountOut = (BigInt(record.receipt.amountOut) + 1n).toString(),
  ]) {
    const changed = copy(saved), target = storage(); change(changed);
    target.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(changed));
    assert.throws(() => readPending(target));
  }
  assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
});

test('missing non-Cetus evidence blocks preparation and leaves submitted receipts unresolved without resubmission', async () => {
  for (const index of [1, 2, 3]) for (const makeQuote of [quote, buyQuote]) {
    const pre = harness({ quoteValue: makeQuote(), simulation: response => {
      response.Transaction.events.splice(index, 1); return response;
    } });
    await assert.rejects(() => pre.controller.prepare(pre.q));
    assert.equal(pre.calls.sign, 0); assert.equal(pre.calls.execute, 0);
    assert.equal(pre.controller.getState().review, null);
    const post = harness({ quoteValue: makeQuote(), wait: async (_options, response) => {
      response.Transaction.events.splice(index, 1); return response;
    } });
    const result = await post.controller.approve(await post.controller.prepare(post.q));
    assert.equal(result.phase, 'pending'); assert.equal(result.receipt, null);
    await post.controller.reconcile();
    assert.equal(post.calls.sign, 1); assert.equal(post.calls.execute, 1);
    assert.equal(readPending(post.storage).status, 'pending');
    await assert.rejects(() => post.controller.prepare(post.q), /unresolved/);
  }
});

test('buy simulation rejects sell-direction Cetus events and incorrect input or output balance accounting', async () => {
  for (const mutate of [
    result => result.Transaction.events[0].json.atob = true,
    result => result.Transaction.events[0].json.amount_in = '500000000',
    result => result.Transaction.events[0].json.amount_out = '1',
    result => result.Transaction.balanceChanges[0].amount = '-1000000000',
    result => result.Transaction.balanceChanges[1].amount = '-1000000000',
  ]) {
    const h = harness({ quoteValue: buyQuote(), simulation: result => { mutate(result); return result; } });
    await assert.rejects(() => h.controller.prepare(h.q));
    assert.equal(h.controller.getState().review, null); assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
  const h = harness({ quoteValue: buyQuote(), wait: async (_options, final) => {
    final.Transaction.events[0].json.atob = true; return final;
  } });
  const state = await h.controller.approve(await h.controller.prepare(h.q));
  assert.equal(state.phase, 'pending'); assert.equal(state.receipt, null);
  await assert.rejects(() => h.controller.prepare(quote()), /unresolved/);
  assert.equal(h.calls.execute, 1);
});

test('wallet byte changes, expiry during approval, or live account/chain/session changes never submit', async () => {
  for (const makeQuote of [quote, buyQuote, normalBuyQuote, normalSellQuote]) for (const change of [
    (h, result) => result.bytes = toBase64(new Uint8Array([1, 2, 3])),
    h => h.setClock(h.clock() + 30001), h => h.context.version++, h => h.context.chain = 'sui:testnet',
    h => h.context.account = { ...h.context.account }, h => h.context.wallet.accounts = [],
    h => h.context.account.chains = ['sui:testnet'], h => h.context.account.publicKey[0] = 9,
    h => h.controller.invalidate(),
  ]) {
    const signing = deferred(); const h = harness({ quoteValue: makeQuote(), signer: () => signing.promise });
    const review = await h.controller.prepare(h.q), result = { bytes: toBase64(h.bytes()), signature: 'AAECAw==' };
    const approved = h.controller.approve(review); change(h, result); signing.resolve(result);
    await assert.rejects(() => approved); assert.equal(h.calls.execute, 0); assert.equal(h.controller.getPending(), null);
  }
});

test('wallet rejection, unsupported tab coordination, and failed storage never broadcast or automatically re-sign', async () => {
  const rejected = harness({ signer: async () => { throw new Error('user rejected: arbitrary private wallet payload'); } });
  const review = await rejected.controller.prepare(rejected.q);
  await assert.rejects(() => rejected.controller.approve(review), /declined or not completed/);
  assert.equal(rejected.controller.getState().error.includes('private wallet payload'), false);
  assert.equal(rejected.calls.execute, 0); assert.equal(rejected.controller.getPending(), null);
  const noLocks = harness({ sharedLocks: {} }), noLockReview = await noLocks.controller.prepare(noLocks.q);
  await assert.rejects(() => noLocks.controller.approve(noLockReview), /Web Locks/); assert.equal(noLocks.calls.sign, 0);
  const unavailable = harness(), storageReview = await unavailable.controller.prepare(unavailable.q);
  unavailable.storage.setItem = () => { throw new Error('quota'); };
  await assert.rejects(() => unavailable.controller.approve(storageReview), /save the swap digest/); assert.equal(unavailable.calls.execute, 0);
});

test('ambiguous submission persists digest and only reconciliation is available, including after reload without a wallet', async () => {
  const h = harness({ execute: async () => { throw new Error('connection lost after send'); } });
  const review = await h.controller.prepare(h.q), pending = await h.controller.approve(review);
  assert.equal(pending.phase, 'pending'); assert.equal(h.calls.execute, 1); assert.equal(h.calls.wait, 0);
  await assert.rejects(() => h.controller.prepare(h.q), /unresolved/);
  h.context.connected = false; h.context.wallet = null; h.context.account = null; h.context.owner = null;
  const reloaded = createTreeSwapTestController(h.options); assert.equal(reloaded.getPending().digest, review.digest);
  const recovered = await reloaded.reconcile(); assert.equal(recovered.phase, 'confirmed');
  assert.equal(h.calls.execute, 1); assert.equal(h.calls.sign, 1);
  await assert.rejects(() => reloaded.reconcile('C'.repeat(44)), /saved swap digest/);
});

test('pending buys and sells share a cross-direction lock and recover without a wallet or new submission', async () => {
  for (const makeQuote of [quote, buyQuote, normalBuyQuote, normalSellQuote]) {
    const h = harness({ quoteValue: makeQuote(), execute: async () => { throw new Error('connection lost after send'); } });
    const review = await h.controller.prepare(h.q), state = await h.controller.approve(review);
    const other = h.q.tokenIn === SUI_TYPE ? quote(h.clock()) : buyQuote(h.clock());
    assert.equal(state.phase, 'pending'); assert.equal(state.pending.kind, h.q.execution.id);
    await assert.rejects(() => h.controller.prepare(other), /unresolved/);
    const saved = readPending(h.storage);
    for (const mutate of [
      record => record.kind = other.execution.id,
      record => record.execution = { ...other.execution },
      record => record.plan.amountIn = (BigInt(record.plan.amountIn) + 1n).toString(),
      ...(h.q.tokenIn === SUI_TYPE ? [record => record.policy = {
        id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
        gasIncludedInRanking: false, previewOnly: false,
      }] : []),
    ]) {
      const changed = copy(saved), corrupt = storage(); mutate(changed);
      corrupt.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(changed)); assert.throws(() => readPending(corrupt));
    }
    h.context.connected = false; h.context.wallet = null; h.context.account = null; h.context.owner = null;
    const reloaded = createTreeSwapTestController(h.options);
    const recovered = await reloaded.reconcile();
    assert.equal(recovered.phase, 'confirmed'); assert.equal(recovered.pending.kind, h.q.execution.id);
    assert.equal(recovered.receipt.digest, review.digest); assert.equal(recovered.receipt.amountOut, h.q.selectedPlan.amountOut);
    assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
  }
});

test('normal confirmed records require complete matching four-pool proof while fixed legacy records remain recoverable', async () => {
  for (const makeQuote of [normalBuyQuote, normalSellQuote]) {
    const h = harness({ quoteValue: makeQuote() });
    await h.controller.approve(await h.controller.prepare(h.q));
    const record = readPending(h.storage);
    for (const mutate of [
      saved => delete saved.receipt.poolVerification,
      saved => saved.receipt.poolVerification.pools.pop(),
      saved => saved.execution.amountIn = (BigInt(saved.execution.amountIn) + 1n).toString(),
      saved => saved.execution.tokenIn = saved.execution.tokenOut,
      saved => saved.kind = 'tree-buy-1-sui-v1',
      saved => saved.policy = { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
        maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false },
    ]) {
      const saved = copy(record), corrupt = storage(); mutate(saved);
      corrupt.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(saved));
      assert.throws(() => readPending(corrupt));
    }
    const offline = createTreeSwapTestController({ storage: h.storage, getContext: () => ({ origin: 'https://tree-token.xyz' }) });
    assert.equal(offline.getPending().kind, h.q.execution.id);
    assert.equal(offline.getState().receipt.poolVerification.pools.length, 4);
    assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
  }
  for (const makeQuote of [quote, buyQuote]) {
    const h = harness({ quoteValue: makeQuote() }); await h.controller.approve(await h.controller.prepare(h.q));
    const saved = copy(readPending(h.storage)); delete saved.receipt.poolVerification;
    h.storage.setItem(TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(saved));
    assert.equal(readPending(h.storage).status, 'confirmed');
  }
});

test('not-found receipt, wrong digest, changed bytes, foreign owner and spoofed Cetus events remain unresolved', async () => {
  for (const mutate of [
    result => result.Transaction.digest = 'C'.repeat(44), result => result.Transaction.effects.transactionDigest = 'C'.repeat(44),
    result => result.Transaction.bcs[0] ^= 1, result => delete result.Transaction.bcs,
    result => result.Transaction.bcs = new Uint8Array(), result => result.Transaction.transaction.sender = OTHER,
    result => result.Transaction.balanceChanges[0].amount = '-9999999999',
    result => result.Transaction.balanceChanges[1].amount = '1',
    result => result.Transaction.events[0].eventType = '0xbad::pool::SwapEvent',
    result => result.Transaction.events[0].json.pool = POOLS.cetusBoom,
    result => result.Transaction.events[0].sender = OTHER,
    result => result.Transaction.events[0].json.atob = false,
    result => result.Transaction.events[0].json.amount_in = '498750000',
    result => result.Transaction.events[0].json.amount_out = '1',
    result => result.Transaction.events.push(copy(result.Transaction.events[0])),
  ]) {
    const h = harness({ wait: async (_options, final) => { mutate(final); return final; } });
    const review = await h.controller.prepare(h.q), state = await h.controller.approve(review);
    assert.equal(state.phase, 'pending'); assert.equal(state.receipt, null); assert.equal(h.controller.getPending().status, 'pending');
    assert.equal(h.calls.execute, 1); await assert.rejects(() => h.controller.prepare(h.q), /unresolved/);
  }
  const missing = harness({ wait: async () => { throw new Error('not found'); } });
  await missing.controller.approve(await missing.controller.prepare(missing.q));
  await missing.controller.reconcile(); assert.equal(missing.calls.execute, 1); assert.equal(missing.calls.wait, 2);
});

test('finality requires the same finalized digest, checkpoint, timestamp and effects status', async () => {
  for (const mutate of [
    value => value.response.transaction.digest = 'C'.repeat(44), value => delete value.response.transaction.checkpoint,
    value => value.response.transaction.checkpoint = 0n, value => delete value.response.transaction.timestamp,
    value => value.response.transaction.effects.status.success = false,
  ]) {
    const h = harness({ ledger: value => { mutate(value); return value; } });
    const state = await h.controller.approve(await h.controller.prepare(h.q));
    assert.equal(state.phase, 'pending'); assert.equal(state.receipt, null);
  }
});

test('a finalized failed transaction records gas without claiming output and permits a new explicit preparation', async () => {
  const h = harness({ wait: async (_options, result) => {
    const core = result.Transaction; core.status = { success: false }; core.effects.status = { success: false };
    core.balanceChanges = [{ address: OWNER, coinType: SUI_TYPE, amount: '-1200000' }]; core.events = [];
    return { $kind: 'FailedTransaction', FailedTransaction: core };
  }, ledger: value => { value.response.transaction.effects.status.success = false; return value; } });
  const state = await h.controller.approve(await h.controller.prepare(h.q));
  assert.equal(state.phase, 'failed'); assert.equal(state.receipt.amountOut, null); assert.equal(state.receipt.cetus, null);
  assert.equal(Object.hasOwn(state.receipt, 'poolVerification'), false);
  assert.equal(state.receipt.gasCost, '1200000'); assert.equal(h.calls.execute, 1);
  assert.equal((await h.controller.prepare(quote(h.clock()))).amountIn, '10000000000');
});

test('persisted metadata is bounded, rejects secret fields and is usable without any wallet or RPC dependency', async () => {
  assert.equal(readPending(storage()), null);
  const h = harness({ execute: async () => { throw new Error('unknown'); } });
  await h.controller.approve(await h.controller.prepare(h.q));
  const record = readPending(h.storage); assert.equal(Object.isFrozen(record.plan), true);
  const offline = createTreeSwapTestController({ storage: h.storage, getContext: () => ({ origin: 'https://tree-token.xyz' }) });
  assert.equal(offline.getPending().digest, record.digest); assert.equal(h.calls.execute, 1);
  for (const changed of ['{broken', JSON.stringify({ ...record, signature: 'secret' }),
    JSON.stringify({ ...record, plan: { ...record.plan, minAmountOut: '1' } }),
    JSON.stringify({ ...record, bytesSHA256: 'bad' }), JSON.stringify({ ...record, chain: 'sui:testnet' })]) {
    const s = storage(); s.setItem(TREE_SWAP_TEST_STORAGE_KEY, changed); assert.throws(() => readPending(s));
  }
  assert.throws(() => readPending({ getItem() { throw new Error('blocked'); } }), /storage access/);
});

test('mainnet identity, checked simulation and direct Cetus event are required before displaying an approvable review', async () => {
  const wrongChain = harness(); wrongChain.client.core.getChainIdentifier = async () => ({ chainIdentifier: 'other' });
  await assert.rejects(() => wrongChain.controller.prepare(wrongChain.q), /not connected to Sui mainnet/);
  assert.equal(wrongChain.calls.simulate, 0);
  for (const mutate of [
    result => result.Transaction.digest = 'C'.repeat(44), result => result.Transaction.bcs[0] ^= 1,
    result => result.Transaction.balanceChanges[0].amount = '0', result => result.Transaction.events[0].json.pool = POOLS.cetusBoom,
    result => result.Transaction.events[0].json.amount_out = '1', result => result.Transaction.effects.status.success = false,
  ]) {
    const h = harness({ simulation: result => { mutate(result); return result; } });
    await assert.rejects(() => h.controller.prepare(h.q)); assert.equal(h.controller.getState().review, null);
    assert.equal(h.calls.sign, 0); assert.equal(h.calls.execute, 0);
  }
});

test('stale asynchronous simulation cannot restore a review after input or wallet invalidation', async () => {
  const simulated = deferred(), h = harness({ simulation: () => simulated.promise });
  const preparation = h.controller.prepare(h.q);
  while (!h.calls.simulate) await new Promise(resolve => setImmediate(resolve));
  h.controller.invalidate(); simulated.resolve(h.final());
  await assert.rejects(() => preparation, /changed/);
  assert.equal(h.controller.getState().review, null); assert.equal(h.controller.getState().phase, 'idle');
});

test('invalidating an open signing prompt never enables another preparation or approval until it settles', async () => {
  const signing = deferred(), h = harness({ signer: () => signing.promise });
  const review = await h.controller.prepare(h.q), operation = h.controller.approve(review);
  h.controller.invalidate();
  await assert.rejects(() => h.controller.prepare(h.q), /current swap operation/);
  await assert.rejects(() => h.controller.approve(review), /fresh swap/);
  signing.resolve({ bytes: toBase64(h.bytes()), signature: 'AAECAw==' });
  await assert.rejects(() => operation, /changed/);
  assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 0);
  assert.equal((await h.controller.prepare(h.q)).amountIn, '10000000000');
});

test('two tabs cannot race different signed tests through one persisted attempt, even if the first has finalized', async () => {
  const sharedStorage = storage(), sharedLocks = locks();
  const one = harness({ sharedStorage, sharedLocks }), two = harness({ quoteValue: buyQuote(), sharedStorage, sharedLocks });
  const [r1, r2] = await Promise.all([one.controller.prepare(one.q), two.controller.prepare(two.q)]);
  const results = await Promise.allSettled([one.controller.approve(r1), two.controller.approve(r2)]);
  assert.equal(results.filter(value => value.status === 'fulfilled').length, 1);
  assert.equal(results.filter(value => value.status === 'rejected').length, 1);
  assert.equal(one.calls.execute + two.calls.execute, 1);
  assert.equal(readPending(sharedStorage).status, 'confirmed');
});

test('a tab opened before another submission discovers its saved digest and exposes recovery without reload', async () => {
  const sharedStorage = storage(), sharedLocks = locks(), changes = [];
  const first = harness({ sharedStorage, sharedLocks, execute: async () => { throw new Error('unknown'); } });
  const second = harness({ sharedStorage, sharedLocks });
  const observer = createTreeSwapTestController({ ...second.options, onChange: snapshot => changes.push(snapshot) });
  const submitted = await first.controller.approve(await first.controller.prepare(first.q));
  assert.equal(observer.getState().pending, null);
  await assert.rejects(() => observer.prepare(second.q), /unresolved/);
  assert.equal(observer.getState().phase, 'pending'); assert.equal(observer.getState().pending.digest, submitted.pending.digest);
  assert.equal(changes.at(-1).pending.digest, submitted.pending.digest); assert.equal(observer.getState().review, null);
  assert.equal(second.calls.sign, 0); assert.equal(second.calls.execute, 0);
});

test('saving a new pending attempt clears the preceding receipt instead of associating it with the new digest', async () => {
  const h = harness(); const first = await h.controller.approve(await h.controller.prepare(h.q));
  const next = await h.controller.prepare(quote(h.clock()));
  assert.equal(h.controller.getState().receipt.digest, first.receipt.digest);
  h.client.core.executeTransaction = async () => { h.calls.execute++; throw new Error('unknown'); };
  const state = await h.controller.approve(next);
  assert.equal(state.phase, 'pending'); assert.equal(state.receipt, null);
  assert.notEqual(state.pending.digest, first.receipt.digest); assert.equal(state.pending.digest, next.digest);
});
