import assert from 'node:assert/strict';
import test from 'node:test';
import { Pools } from 'aftermath-ts-sdk';
import {
  AFTERMATH_BOOM_LP, AFTERMATH_BOOM_POOL, AFTERMATH_BOOM_UNDERLYING,
  AFTERMATH_DAO_TYPE_ORIGIN, AFTERMATH_SHOCK_LP, AFTERMATH_SHOCK_POOL,
  AFTERMATH_TYPE_ORIGIN, AFTERMATH_PROTOCOL_VAULT, AFTERMATH_PROTOCOL_VAULT_TYPE, AFTERMATH_SWAP_PACKAGE, AFTERMATH_DAO_SWAP_PACKAGE,
  BOOM_TYPE, CETUS_BOOM_POOL, CETUS_GLOBAL_CONFIG, CETUS_QUOTE_PACKAGE, SHOCK_TYPE,
  SUIDEX_SHOCK_POOL, SUIDEX_V2_TYPE_ORIGIN, createExternalTreeQuoteProvider, createExternalSimulationQueue,
  parseCetusExactInputResult, parseAftermathExactInputResult, validateAftermathPool,
  type CetusReadRequest, type AftermathReadRequest, type ExternalPoolObject,
} from '../netlify/lib/tree-external-swap-quotes.ts';
import { CETUS_CLMM_PACKAGE, CETUS_TREE_POOL_ID } from '../netlify/lib/cetus-tree-constants.ts';
import { SUI_TYPE, TREE_TYPE } from '../netlify/lib/tree-swap-route.ts';

const shared = { $kind: 'Shared', Shared: { initialSharedVersion: '1' } };
const resultType = '0x996c4d9480708fb8b92aa7acf819fb0497b5ec8e65ba06601cae2fb6db3312c3::fetcher_script::CalculatedSwapResultEvent';
const request = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '1000000000', slippageBps: 100 };
const quoteSender = `0x${'1'.padStart(64, '0')}`;

function cetusObject(id: string, coinA: string, fee: number, spacing: number): ExternalPoolObject {
  return {
    objectId: id, owner: shared, type: `${CETUS_CLMM_PACKAGE}::pool::Pool<${coinA},${SUI_TYPE}>`,
    json: { id, fee_rate: String(fee), tick_spacing: spacing, is_pause: false, liquidity: '90264740845980', current_sqrt_price: '3006281103846332356' },
  };
}

function aftermathObject(boom: boolean): ExternalPoolObject {
  const id = boom ? AFTERMATH_BOOM_UNDERLYING : AFTERMATH_SHOCK_POOL;
  return {
    objectId: id,
    owner: boom ? { $kind: 'ObjectOwner', ObjectOwner: '0xdc35a8a96d163aafc743b63f84d2a627c9bffbf8c52c05f51aa9764e4a68a1e7' } : shared,
    type: `${AFTERMATH_TYPE_ORIGIN}::pool::Pool<${boom ? AFTERMATH_BOOM_LP : AFTERMATH_SHOCK_LP}>`,
    json: {
      id, name: boom ? 'Tree Boom' : 'Tree-Shock', creator: '0x1', coin_decimals: 'BgY=',
      decimal_scalars: ['1000000000000000000', '1000000000000000000'],
      fees_deposit: ['0', '0'], fees_swap_in: ['100000000000000', '100000000000000'], fees_swap_out: ['0', '0'], fees_withdraw: ['0', '0'],
      flatness: '0', illiquid_lp_supply: '1000', lp_decimals: 6, lp_supply: { value: '7027459625584' },
      type_names: [(boom ? BOOM_TYPE : SHOCK_TYPE).slice(2), TREE_TYPE.slice(2)],
      normalized_balances: boom ? ['7676108056557000000000000000000', '6447807981756000000000000000000'] : ['143710298629950000000000000000000', '1027121603252000000000000000000'],
      weights: boom ? ['500000000000000000', '500000000000000000'] : ['498000000000000000', '502000000000000000'],
    },
  };
}

function fixtures(): Map<string, ExternalPoolObject> {
  return new Map([
    [CETUS_GLOBAL_CONFIG, { objectId: CETUS_GLOBAL_CONFIG, owner: shared, type: `${CETUS_CLMM_PACKAGE}::config::GlobalConfig`, json: { id: CETUS_GLOBAL_CONFIG, package_version: '15' } }],
    [CETUS_TREE_POOL_ID, cetusObject(CETUS_TREE_POOL_ID, TREE_TYPE, 2500, 60)],
    [CETUS_BOOM_POOL, cetusObject(CETUS_BOOM_POOL, BOOM_TYPE, 10000, 200)],
    [AFTERMATH_PROTOCOL_VAULT, {
      objectId: AFTERMATH_PROTOCOL_VAULT, owner: shared, type: AFTERMATH_PROTOCOL_VAULT_TYPE,
      json: { id: AFTERMATH_PROTOCOL_VAULT, version: '1', fee_percentages: { total_protocol_fee: '500000000000000' } },
    }],
    [AFTERMATH_BOOM_UNDERLYING, aftermathObject(true)],
    [AFTERMATH_SHOCK_POOL, aftermathObject(false)],
    [AFTERMATH_BOOM_POOL, {
      objectId: AFTERMATH_BOOM_POOL, owner: shared,
      type: `${AFTERMATH_DAO_TYPE_ORIGIN}::pool::DaoFeePool<${AFTERMATH_BOOM_LP}>`,
      json: { id: AFTERMATH_BOOM_POOL, fee_bps: 200, fee_recipient: `0x${'0'.repeat(64)}`, pool_id: AFTERMATH_BOOM_UNDERLYING },
    }],
    [SUIDEX_SHOCK_POOL, {
      objectId: SUIDEX_SHOCK_POOL, owner: shared,
      type: `${SUIDEX_V2_TYPE_ORIGIN}::pair::Pair<${SUI_TYPE},${SHOCK_TYPE}>`,
      json: { id: SUIDEX_SHOCK_POOL, reserve0: '202498872443', balance0: '202498872443', reserve1: '1072249266908305', balance1: '1072249266908305' },
    }],
  ]);
}

function cetusResult(read: CetusReadRequest, output?: string) {
  const amount = BigInt(read.amountIn);
  const fee = amount * BigInt(read.feeRate) / 1_000_000n;
  const factor = read.id === CETUS_TREE_POOL_ID ? 37n : 44n;
  return {
    $kind: 'Transaction', Transaction: { status: { success: true }, events: [{
      packageId: CETUS_QUOTE_PACKAGE, module: 'fetcher_script', eventType: resultType,
      json: { data: {
        amount_in: (amount - fee).toString(), fee_amount: fee.toString(), fee_rate: String(read.feeRate),
        amount_out: output ?? (read.aToB ? amount / factor : amount * factor).toString(),
        after_sqrt_price: '3006484955616592490', is_exceed: false,
      } },
    }] },
  };
}

function aftermathResult(read: AftermathReadRequest, output?: string) {
  const input = BigInt(read.amountIn);
  // Deterministic native-response fixture, intentionally independent of SDK math.
  const buying = read.coinOutType === TREE_TYPE;
  const amountOut = output ?? (read.isDao ? input * (buying ? 80n : 110n) / 100n : buying ? input / 145n : input * 138n).toString();
  const net = input * (read.isDao ? 98n : 100n) / 100n * 9995n / 10000n;
  return {
    $kind: 'Transaction', Transaction: { status: { success: true }, events: [{
      packageId: read.isDao ? AFTERMATH_DAO_SWAP_PACKAGE : AFTERMATH_SWAP_PACKAGE, module: 'swap',
      eventType: '0xc4049b2d1cc0f6e017fda8260e4377cecd236bd7f56a54fee120816e72e2e0dd::events::SwapEventV2',
      json: { pool_id: read.underlyingPoolId, issuer: quoteSender, referrer: null,
        types_in: [read.coinInType.slice(2)], types_out: [read.coinOutType.slice(2)],
        amounts_in: [net.toString()], amounts_out: [amountOut] },
    }], balanceChanges: [
      { address: quoteSender, coinType: SUI_TYPE, amount: '-3749999' },
      { address: quoteSender, coinType: read.coinOutType, amount: amountOut },
    ] },
    // Misleading input/decimals return slots must never become the output quote.
    commandResults: [{ returnValues: [{ bcs: new Uint8Array(8).fill(255) }] }, { returnValues: [{ bcs: new Uint8Array([9]) }] }],
  };
}

function harness() {
  const objects = fixtures();
  const calls = new Map<string, number>();
  const readQuotes: CetusReadRequest[] = [];
  const aftermathQuotes: AftermathReadRequest[] = [];
  let time = 1000;
  const quote = createExternalTreeQuoteProvider({
    now: () => time,
    getObject: async (id) => { calls.set(id, (calls.get(id) || 0) + 1); return structuredClone(objects.get(id)!); },
    simulateCetus: async (read) => { readQuotes.push(read); return cetusResult(read); },
    simulateAftermath: async (read) => { aftermathQuotes.push(read); return aftermathResult(read); },
  });
  return { objects, calls, readQuotes, aftermathQuotes, quote, advance: (ms: number) => { time += ms; } };
}

test('Cetus reads explicit output and adds fee to exact input without losing integer precision', () => {
  const read = { id: CETUS_TREE_POOL_ID, coinA: TREE_TYPE, coinB: SUI_TYPE, feeRate: 2500, tickSpacing: 60, aToB: false, amountIn: '9007199254740993' };
  const parsed = parseCetusExactInputResult(cetusResult(read, '123456789'), read);
  assert.equal(parsed.amountOut, 123456789n);
  assert.equal(parsed.feeAmount, BigInt(read.amountIn) * 2500n / 1_000_000n);
  for (const mutate of [
    (result: ReturnType<typeof cetusResult>) => { result.Transaction.events[0].json.data.amount_in = '9007199254740993'; },
    (result: ReturnType<typeof cetusResult>) => { result.Transaction.events[0].json.data.is_exceed = true; },
    (result: ReturnType<typeof cetusResult>) => { result.Transaction.events[0].json.data.fee_rate = '10000'; },
    (result: ReturnType<typeof cetusResult>) => { result.Transaction.events[0].eventType = resultType.replace('CalculatedSwapResultEvent', 'calculatedSwapResultEvent'); },
    (result: ReturnType<typeof cetusResult>) => { result.Transaction.status.success = false; },
  ]) {
    const invalid = cetusResult(read, '123456789');
    mutate(invalid);
    assert.throws(() => parseCetusExactInputResult(invalid, read));
  }
});

test('complete Aftermath routes include the bridge input, both fees, and the DAO fee', async () => {
  const { quote } = harness();
  const result = await quote(request);
  assert.equal(result.routes.length, 3);
  assert.ok(result.coverage.every((entry) => entry.status === 'available'));
  assert.deepEqual(result.routes.map((entry) => entry.id), result.coverage.map((entry) => entry.id));
  const boom = result.routes.find((candidate) => candidate.id === 'aftermath-boom')!;
  const shock = result.routes.find((candidate) => candidate.id === 'aftermath-shock')!;
  assert.deepEqual(boom.poolIds, [CETUS_BOOM_POOL, AFTERMATH_BOOM_POOL]);
  assert.deepEqual(shock.poolIds, [SUIDEX_SHOCK_POOL, AFTERMATH_SHOCK_POOL]);
  assert.equal(boom.hops![0].amountOut, boom.hops![1].amountIn);
  assert.equal(boom.amountOut, boom.hops![1].amountOut);
  assert.equal(boom.hops![1].executionKind, 'aftermath-dao-direct');
  assert.equal(boom.hops![1].adapterData?.daoFeeBps, 200);
  assert.ok(boom.feePercent > 2.9 && boom.feePercent < 3.1);
  assert.ok(shock.feePercent > 0.3);
  assert.equal(boom.gasEstimate, null);
  assert.equal(boom.minAmountOut, (BigInt(boom.amountOut) - BigInt(boom.amountOut) / 100n).toString());
  // A 50/50 BOOM pool cannot produce more than its reserve-ratio spot output,
  // and the explicit 2% DAO charge must be priced before pool price impact.
  const maximumAfterDao = BigInt(boom.hops![0].amountOut) * 98n * 6_447_807_981_756n / (100n * 7_676_108_056_557n);
  assert.ok(BigInt(boom.amountOut) < maximumAfterDao);
});

test('Aftermath takes typed native output, not input/decimals return slots or stale SDK fee math', async () => {
  const read: AftermathReadRequest = { pairId: AFTERMATH_SHOCK_POOL, underlyingPoolId: AFTERMATH_SHOCK_POOL,
    lpCoinType: AFTERMATH_SHOCK_LP, coinInType: SHOCK_TYPE, coinOutType: TREE_TYPE, amountIn: '9007199254740993', isDao: false };
  assert.equal(parseAftermathExactInputResult(aftermathResult(read, '123456789'), read), 123456789n);
  for (const mutate of [
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.events[0].json.amounts_out = [read.amountIn]; },
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.events[0].json.amounts_out = ['9']; },
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.events[0].json.pool_id = AFTERMATH_BOOM_POOL; },
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.events[0].json.types_out = [TREE_TYPE.slice(2).replace('TREE', 'tree')]; },
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.balanceChanges[1].address = '0x2'; },
    (result: ReturnType<typeof aftermathResult>) => { result.Transaction.status.success = false; },
  ]) {
    const invalid = aftermathResult(read, '123456789'); mutate(invalid);
    assert.throws(() => parseAftermathExactInputResult(invalid, read));
  }
  const { quote, aftermathQuotes } = harness();
  const routes = (await quote(request)).routes;
  const boom = routes.find((route) => route.id === 'aftermath-boom')!;
  const hop = boom.hops![1];
  assert.equal(hop.amountOut, (BigInt(hop.amountIn) * 80n / 100n).toString());
  assert.equal(hop.adapterData?.quoteSource, 'native-allowlisted-swap-simulation');
  assert.equal(hop.adapterData?.protocolFeePercent, 0.05);
  assert.equal(Pools.constants.feePercentages.totalProtocol, 0.00005, 'shared SDK constant must remain unchanged');
  assert.equal(aftermathQuotes.length, 2);
});

test('TREE sells reverse the actual pools and quote the second hop using first-hop output', async () => {
  const { quote, readQuotes } = harness();
  const result = await quote({ ...request, tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000' });
  const boom = result.routes.find((candidate) => candidate.id === 'aftermath-boom')!;
  const shock = result.routes.find((candidate) => candidate.id === 'aftermath-shock')!;
  assert.deepEqual(boom.poolIds, [AFTERMATH_BOOM_POOL, CETUS_BOOM_POOL]);
  assert.deepEqual(shock.poolIds, [AFTERMATH_SHOCK_POOL, SUIDEX_SHOCK_POOL]);
  assert.equal(boom.hops![0].tokenIn, TREE_TYPE);
  assert.equal(boom.hops![0].tokenOut, BOOM_TYPE);
  assert.equal(boom.hops![1].tokenOut, SUI_TYPE);
  assert.equal(readQuotes.find((read) => read.id === CETUS_BOOM_POOL)!.amountIn, boom.hops![0].amountOut);
  assert.equal(shock.hops![1].amountIn, shock.hops![0].amountOut);
});

test('DAO wrapper identity, underlying pool, decimals, fees and exact case fail closed', () => {
  const objects = fixtures();
  const pool = objects.get(AFTERMATH_BOOM_UNDERLYING)!;
  const wrapper = objects.get(AFTERMATH_BOOM_POOL)!;
  assert.equal(validateAftermathPool(pool, wrapper).daoFeePoolObject!.feeBps, 200n);
  const change = (object: ExternalPoolObject, field: string, value: unknown) => ({ ...object, json: { ...(object.json as object), [field]: value } });
  assert.throws(() => validateAftermathPool(pool, change(wrapper, 'fee_bps', 201)), /2% fee changed/);
  assert.throws(() => validateAftermathPool(pool, change(wrapper, 'pool_id', AFTERMATH_SHOCK_POOL)), /wrapper/);
  assert.throws(() => validateAftermathPool(change(pool, 'coin_decimals', 'Bgk='), wrapper), /decimals/);
  assert.throws(() => validateAftermathPool(change(pool, 'fees_swap_in', ['10000000000000', '100000000000000']), wrapper), /trading fee/);
  assert.throws(() => validateAftermathPool(change(pool, 'type_names', [BOOM_TYPE.slice(2).replace('BOOM', 'boom'), TREE_TYPE.slice(2)]), wrapper), /assets/);
  assert.throws(() => validateAftermathPool({ ...pool, type: pool.type.replace('Pool', 'pool') }, wrapper), /identity/);
});

test('an unavailable Aftermath pool is reported without removing healthy alternatives', async () => {
  const { objects, quote } = harness();
  const object = objects.get(AFTERMATH_BOOM_POOL)!;
  object.json = { ...(object.json as object), fee_bps: 300 };
  const result = await quote(request);
  assert.equal(result.routes.length, 2);
  assert.equal(result.coverage.find((entry) => entry.id === 'aftermath-boom')!.status, 'unavailable');
  assert.match(result.coverage.find((entry) => entry.id === 'aftermath-boom')!.reason!, /2% fee/);
  assert.ok(result.routes.some((entry) => entry.venue === 'cetus'));
  assert.ok(result.routes.some((entry) => entry.id === 'aftermath-shock'));
});

test('quote sweeps share only fresh bounded pool reads and expire the cache', async () => {
  const { quote, calls, advance } = harness();
  await Promise.all(['100000000', '300000000', '500000000'].map((amountIn) => quote({ ...request, amountIn })));
  assert.equal(calls.size, 8);
  assert.ok([...calls.values()].every((count) => count === 1));
  advance(5001);
  await quote(request);
  assert.ok([...calls.values()].every((count) => count === 2));
});

test('a lookalike token identifier is rejected before legacy normalization', async () => {
  await assert.rejects(() => harness().quote({ ...request, tokenOut: TREE_TYPE.replace('::TREE', '::tree') }), /exact SUI\/TREE/);
});

test('a retired Cetus deployment is unavailable even when a historical view getter can quote', async () => {
  const { objects, quote, readQuotes } = harness();
  const config = objects.get(CETUS_GLOBAL_CONFIG)!;
  config.json = { ...(config.json as object), package_version: '17' };
  const result = await quote(request);
  assert.equal(result.coverage.find((entry) => entry.id === 'cetus-tree')!.status, 'unavailable');
  assert.equal(result.coverage.find((entry) => entry.id === 'aftermath-boom')!.status, 'unavailable');
  assert.match(result.coverage.find((entry) => entry.id === 'cetus-tree')!.reason!, /retired or the protocol is paused/);
  assert.equal(readQuotes.length, 0);
  assert.equal(result.routes[0].id, 'aftermath-shock');
});

test('cached object and simulation observations retain their original expiry instead of gaining another 30 seconds', async () => {
  const { quote, calls, advance, readQuotes } = harness();
  const original = await quote(request);
  assert.equal(Date.parse(original.expiresAt!), 31000);
  const originalSimulations = readQuotes.length;
  advance(4000);
  assert.equal(Date.parse((await quote(request)).expiresAt!), 31000);
  assert.equal(readQuotes.length, originalSimulations);
  const second = { ...request, amountIn: '500000000' };
  assert.equal(Date.parse((await quote(second)).expiresAt!), 31000, 'new simulations still depend on older cached pool observations');
  assert.ok([...calls.values()].every(count => count === 1));
  advance(1001);
  assert.equal(Date.parse((await quote(second)).expiresAt!), 35000, 'refreshed objects do not rejuvenate a reused simulation');
  assert.ok([...calls.values()].every(count => count === 2));
});

test('one request signal shares its grid cache, while different request signals have independently aged observations', async () => {
  const { quote, calls, advance } = harness();
  const first = new AbortController(), second = new AbortController();
  await Promise.all(['100000000', '300000000'].map(amountIn => quote({ ...request, amountIn }, { signal: first.signal })));
  assert.ok([...calls.values()].every(count => count === 1));
  advance(4000);
  assert.equal(Date.parse((await quote(request, { signal: first.signal })).expiresAt!), 31000);
  assert.equal(Date.parse((await quote(request, { signal: second.signal })).expiresAt!), 35000);
  assert.ok([...calls.values()].every(count => count === 2));
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(yes => { resolve = yes; });
  return { promise, resolve };
}

test('aborting one request cancels its operations without poisoning another request cache or result', { timeout: 3000 }, async () => {
  const objects = fixtures(), first = new AbortController(), second = new AbortController();
  const gates = new Map([[first.signal, deferred<void>()], [second.signal, deferred<void>()]]);
  const simulationSignals: AbortSignal[] = [];
  const wait = async (signal?: AbortSignal) => {
    assert(signal); simulationSignals.push(signal);
    signal.throwIfAborted();
    let onAbort!: () => void;
    const abort = new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason); signal.addEventListener('abort', onAbort, { once: true });
    });
    try { await Promise.race([gates.get(signal)!.promise, abort]); }
    finally { signal.removeEventListener('abort', onAbort); }
  };
  const quote = createExternalTreeQuoteProvider({
    getObject: async (id, context) => { context?.signal?.throwIfAborted(); return structuredClone(objects.get(id)!); },
    simulateCetus: async (read, context) => { await wait(context?.signal); return cetusResult(read); },
    simulateAftermath: async (read, context) => { await wait(context?.signal); return aftermathResult(read); },
  });
  const aborted = quote(request, { signal: first.signal }), healthy = quote(request, { signal: second.signal });
  const rejected = assert.rejects(aborted, /collection deadline/);
  while (!simulationSignals.includes(second.signal)) await new Promise(resolve => setImmediate(resolve));
  first.abort(new Error('collection deadline')); await rejected;
  assert.equal(second.signal.aborted, false);
  gates.get(second.signal)!.resolve();
  assert.equal((await healthy).routes.length, 3);
  const callsBefore = simulationSignals.filter(signal => signal === second.signal).length;
  assert.equal((await quote(request, { signal: second.signal })).routes.length, 3);
  assert.equal(simulationSignals.filter(signal => signal === second.signal).length, callsBefore);
  await assert.rejects(() => quote(request, { signal: first.signal }), /collection deadline/);
});

test('an aborted queued simulation is removed before execution while other requests retain their capacity', { timeout: 3000 }, async () => {
  const run = createExternalSimulationQueue(), gates = Array.from({ length: 3 }, () => deferred<number>());
  const started: number[] = [];
  const active = gates.map((gate, index) => run(async () => { started.push(index); return gate.promise; }));
  assert.deepEqual(started, [0, 1, 2]);
  const cancelled = new AbortController();
  const discarded = run(async () => { started.push(3); return 3; }, cancelled.signal);
  const rejected = assert.rejects(discarded, /collection deadline/);
  const other = run(async () => { started.push(4); return 4; });
  cancelled.abort(new Error('collection deadline')); await rejected;
  assert.deepEqual(started, [0, 1, 2]);
  gates[0].resolve(0); assert.equal(await other, 4);
  gates[1].resolve(1); gates[2].resolve(2);
  assert.deepEqual(await Promise.all(active), [0, 1, 2]); assert.deepEqual(started, [0, 1, 2, 4]);
  await assert.rejects(() => run(async () => { started.push(5); return 5; }, cancelled.signal), /collection deadline/);
  assert.equal(started.includes(5), false);
});

test('an active cancelled simulation releases its slot without starting further work for that cancelled request', { timeout: 3000 }, async () => {
  const run = createExternalSimulationQueue(), controller = new AbortController();
  const gates = Array.from({ length: 3 }, () => deferred<number>());
  const active = gates.map((gate, index) => run(async () => gate.promise, index === 0 ? controller.signal : undefined));
  const rejected = assert.rejects(active[0], /collection deadline/);
  let cancelledStarted = false;
  const cancelledQueued = run(async () => { cancelledStarted = true; return 3; }, controller.signal);
  const queuedRejected = assert.rejects(cancelledQueued, /collection deadline/);
  const healthyQueued = run(async () => 4);
  controller.abort(new Error('collection deadline')); await Promise.all([rejected, queuedRejected]);
  assert.equal(await healthyQueued, 4); assert.equal(cancelledStarted, false);
  gates.forEach((gate, index) => gate.resolve(index)); await Promise.all(active.slice(1));
});
