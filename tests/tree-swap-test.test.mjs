import test from 'node:test';
import assert from 'node:assert/strict';
import { createTreeSwapTestController, readPending, validateWalletTestQuote, walletTestEligibility,
  TREE_SWAP_TEST_STORAGE_KEY, TREE_WALLET_TEST_POLICY, TREE_WALLET_TEST_EXECUTION } from '../dapp/tree-swap-test.js';
import { TREE_TYPE, SUI_TYPE, TREE_SPLIT_POOLS as POOLS } from '../dapp/tree-split-transaction.js';

const OWNER = `0x${'123'.padStart(64, '0')}`;
const OTHER = `0x${'456'.padStart(64, '0')}`;
const GENESIS = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const EVENT = '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent';
const toBase64 = bytes => Buffer.from(bytes).toString('base64');
const fromBase64 = value => Uint8Array.from(Buffer.from(value, 'base64'));
const copy = value => structuredClone(value);

function quote(now = Date.now()) {
  const leg = (cetus, input, output) => ({ id: cetus ? 'cetus' : 'suidex-v3', type: 'direct',
    venue: cetus ? 'cetus' : 'v3', venueLabel: cetus ? 'Cetus' : 'SuiDEX V3',
    executionKind: cetus ? 'cetus-direct' : 'suidex-v3-direct', pairId: cetus ? POOLS.cetus : POOLS.v3,
    poolIds: [cetus ? POOLS.cetus : POOLS.v3], tokenIn: TREE_TYPE, tokenOut: SUI_TYPE,
    amountIn: input, amountOut: output, minAmountOut: (BigInt(output) - BigInt(output) / 100n).toString(),
    coinAType: cetus ? TREE_TYPE : SUI_TYPE, coinBType: cetus ? SUI_TYPE : TREE_TYPE,
    aToB: cetus, priceImpactPercent: 0.1, feePercent: 0.25, gasEstimate: null });
  const legs = [leg(false, '9500000000', '247000000'), leg(true, '500000000', '13000000')];
  const generatedAt = new Date(now).toISOString(), expiresAt = new Date(now + 30000).toISOString();
  const selectedPlan = { id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), type: 'split',
    tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', amountOut: '260000000',
    minAmountOut: '257400000', visibleAmountIn: '500000000', minVisibleBps: 500, slippageBps: 100,
    gasEstimate: null, generatedAt, expiresAt, legs };
  return { schemaVersion: 3, mode: 'wallet-test', status: 'ok', tokenIn: TREE_TYPE, tokenOut: SUI_TYPE,
    amountIn: '10000000000', decimalsIn: 6, decimalsOut: 9, slippageBps: 100, generatedAt, expiresAt,
    baselineAmountOut: '260500000', selectedPlan, policy: { ...TREE_WALLET_TEST_POLICY },
    execution: { ...TREE_WALLET_TEST_EXECUTION }, coverage: [], warnings: [],
    search: { method: 'bounded-grid', sampledInputBps: [500], maxParallelLegs: 2, globalOptimumClaimed: false } };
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
  mergeCoins() {}
  transferObjects() {}
  moveCall() { return [{}, {}, {}]; }
  getData() { return { sender: this.sender, gasData: { owner: this.sender, budget: '5000000' } }; }
  async build() { return Uint8Array.from(Buffer.from(JSON.stringify({ sender: this.sender, serial: this.serial }))); }
  async getDigest() { return `${'D'.repeat(40)}${String(this.serial).replaceAll('0', 'A')}`.padEnd(44, 'B').slice(0, 44); }
  async toJSON() { return JSON.stringify(this.getData()); }
}

function successReceipt(plan, bytes, digest) {
  const gasCost = 1200000n;
  return { $kind: 'Transaction', Transaction: { digest, bcs: new Uint8Array(bytes), status: { success: true },
    transaction: { sender: OWNER, gasData: { owner: OWNER, budget: '5000000' } },
    effects: { transactionDigest: digest, status: { success: true },
      gasUsed: { computationCost: '1000000', storageCost: '300000', storageRebate: '100000' },
      gasObject: { inputOwner: { $kind: 'AddressOwner', AddressOwner: OWNER } } },
    balanceChanges: [{ address: OWNER, coinType: TREE_TYPE, amount: `-${plan.amountIn}` },
      { address: OWNER, coinType: SUI_TYPE, amount: (BigInt(plan.amountOut) - gasCost).toString() }],
    events: [{ eventType: EVENT, sender: OWNER, json: { pool: POOLS.cetus, atob: true,
      amount_in: plan.legs[1].amountIn, amount_out: plan.legs[1].amountOut, fee_amount: '1250000' } }] } };
}
function harness({ sharedStorage = storage(), sharedLocks = locks(), signer, execute, wait, ledger, simulation } = {}) {
  let clock = Date.now();
  const q = quote(clock), account = { address: OWNER, chains: ['sui:mainnet'], features: ['sui:signTransaction'], publicKey: new Uint8Array([1, 2, 3]) };
  const wallet = { version: '1.0.0', name: 'Test wallet', chains: ['sui:mainnet'], accounts: [account],
    features: { 'sui:signTransaction': { version: '2.0.0', signTransaction() { throw new Error('Use the injected test signer.'); } } } };
  const context = { connected: true, owner: OWNER, wallet, account, chain: 'sui:mainnet', origin: 'https://tree-token.xyz', version: 1 };
  const calls = { sign: 0, execute: 0, simulate: 0, wait: 0, ledger: 0, chain: 0 };
  let lastBytes, lastDigest, final;
  const client = { core: {
    async getChainIdentifier() { calls.chain++; return { chainIdentifier: GENESIS }; },
    async listCoins() { return { objects: [{ objectId: '0xabc', balance: '20000000000' }], hasNextPage: false }; },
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
  await assert.rejects(() => h.controller.approve(copy(review)), /fresh test/);
});

test('a single explicit approval opens signer synchronously, persists first, and confirms final owner/Cetus receipt', async () => {
  const h = harness(), review = await h.controller.prepare(h.q);
  const completion = h.controller.approve(review); assert.equal(h.calls.sign, 1);
  await assert.rejects(() => h.controller.approve(review), /fresh test/);
  const state = await completion;
  assert.equal(state.phase, 'confirmed'); assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 1);
  assert.equal(state.receipt.digest, review.digest); assert.equal(state.receipt.checkpoint, '12345');
  assert.equal(state.receipt.amountOut, '260000000'); assert.equal(state.receipt.cetus.amountIn, '500000000');
  assert.equal(state.receipt.cetus.poolId, POOLS.cetus); assert.equal(h.calls.ledger, 1);
  const saved = JSON.stringify(readPending(h.storage)); assert.equal(saved.includes('signature'), false); assert.equal(saved.includes('AAECAw=='), false);
  await assert.rejects(() => h.controller.approve(review), /fresh test/);
  const next = await h.controller.prepare(quote(h.clock())); assert.notEqual(next, review); assert.equal(h.controller.getState().receipt.digest, review.digest);
});

test('wallet byte changes, expiry during approval, or live account/chain/session changes never submit', async () => {
  for (const change of [
    (h, result) => result.bytes = toBase64(new Uint8Array([1, 2, 3])),
    h => h.setClock(h.clock() + 30001), h => h.context.version++, h => h.context.chain = 'sui:testnet',
    h => h.context.account = { ...h.context.account }, h => h.context.wallet.accounts = [],
    h => h.context.account.chains = ['sui:testnet'], h => h.context.account.publicKey[0] = 9,
    h => h.controller.invalidate(),
  ]) {
    const signing = deferred(); const h = harness({ signer: () => signing.promise });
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
  await assert.rejects(() => unavailable.controller.approve(storageReview), /save the test digest/); assert.equal(unavailable.calls.execute, 0);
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
  await assert.rejects(() => reloaded.reconcile('C'.repeat(44)), /saved test digest/);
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
  await assert.rejects(() => h.controller.prepare(h.q), /current test operation/);
  await assert.rejects(() => h.controller.approve(review), /fresh test/);
  signing.resolve({ bytes: toBase64(h.bytes()), signature: 'AAECAw==' });
  await assert.rejects(() => operation, /changed/);
  assert.equal(h.calls.sign, 1); assert.equal(h.calls.execute, 0);
  assert.equal((await h.controller.prepare(h.q)).amountIn, '10000000000');
});

test('two tabs cannot race different signed tests through one persisted attempt, even if the first has finalized', async () => {
  const sharedStorage = storage(), sharedLocks = locks();
  const one = harness({ sharedStorage, sharedLocks }), two = harness({ sharedStorage, sharedLocks });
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
