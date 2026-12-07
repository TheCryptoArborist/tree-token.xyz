import test from 'node:test';
import assert from 'node:assert/strict';
import { Transaction } from '@mysten/sui/transactions';
import { buildSplitTransaction, inspectSplitSimulation, validateSplitPlan, validateTreePoolParticipation,
  TREE_REQUIRED_POOL_IDS, SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS as P, TREE_SPLIT_MAX_ROUTES } from '../dapp/tree-split-transaction.js';

const OWNER = `0x${'123'.padStart(64, '0')}`;
const SHOCK = '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK';
const BOOM = '0x3766e534b5dc6cdb7defd998debf19f72565f4a7b8224e36b050f690b71a8819::boom::BOOM';
const FEE = '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1::fee10000bps::FEE10000BPS';
function route(id = 'suidex-v3', input = '900000000', output = '34000000000', sell = false) {
  const spec = id === 'suidex-v3' ? ['v3', P.v3, 'suidex-v3-direct', SUI_TYPE, TREE_TYPE]
    : id === 'suidex-v2' ? ['suidex', P.v2, 'suidex-v2-direct', SUI_TYPE, TREE_TYPE]
      : id === 'turbos' ? ['turbos', P.turbos, 'turbos-direct', TREE_TYPE, SUI_TYPE]
        : ['cetus', P.cetus, 'cetus-direct', TREE_TYPE, SUI_TYPE];
  return { id, type: 'direct', venue: spec[0], venueLabel: id, pairId: spec[1], poolIds: [spec[1]], executionKind: spec[2],
    tokenIn: sell ? TREE_TYPE : SUI_TYPE, tokenOut: sell ? SUI_TYPE : TREE_TYPE,
    amountIn: input, amountOut: output, minAmountOut: (BigInt(output) - BigInt(output) / 100n).toString(),
    coinAType: spec[3], coinBType: spec[4], aToB: (sell ? TREE_TYPE : SUI_TYPE) === spec[3],
    feeType: id === 'turbos' ? FEE : undefined, feePercent: 0.25, gasEstimate: null, priceImpactPercent: 0.1 };
}
function plan(legs = [route(), route('cetus', '100000000', '3770000000')], policy = 1000) {
  const total = field => legs.reduce((sum, leg) => sum + BigInt(leg[field]), 0n).toString();
  const now = Date.now();
  return { id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), type: legs.length === 1 ? 'direct' : 'split',
    tokenIn: legs[0].tokenIn, tokenOut: legs[0].tokenOut, amountIn: total('amountIn'), amountOut: total('amountOut'), minAmountOut: total('minAmountOut'),
    visibleAmountIn: legs.filter(leg => leg.type === 'direct' && ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n).toString(),
    legs, slippageBps: 100, minVisibleBps: policy, generatedAt: new Date(now).toISOString(), expiresAt: new Date(now + 30000).toISOString() };
}
function simulation(p, { gas = 1000n, output = BigInt(p.amountOut), input = BigInt(p.amountIn), synthetic = false } = {}) {
  const buy = p.tokenIn === SUI_TYPE;
  return { $kind: 'Transaction', Transaction: { status: { success: true }, effects: { status: { success: true },
    gasUsed: { computationCost: '1000', storageCost: '2000', storageRebate: (3000n - gas).toString() },
    gasObject: { inputOwner: { $kind: 'AddressOwner', AddressOwner: OWNER } } },
    balanceChanges: [
      { address: OWNER, coinType: SUI_TYPE, amount: (buy ? -(synthetic ? 0n : input) - gas : output - gas).toString() },
      { address: OWNER, coinType: TREE_TYPE, amount: (buy ? output : -(synthetic ? 0n : input)).toString() },
    ] }, commandResults: [{ returnValues: [{ bcs: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) }] }] };
}
const trustedFixtureCoin = async ({ tx, coinType }) => tx.moveCall({ target: '0x2::coin::zero', typeArguments: [coinType], arguments: [] });

function aftermathRoute(name, input, output, sell) {
  const boom = name === 'boom', partner = boom ? BOOM : SHOCK;
  const pool = boom ? P.aftermathBoom : P.aftermathShock, bridgePool = boom ? P.cetusBoom : P.v2Shock;
  const intermediate = '500000000';
  const money = (amountIn, amountOut) => ({ amountIn, amountOut, minAmountOut: String(BigInt(amountOut) - BigInt(amountOut) / 100n) });
  const bridge = { ...route(boom ? 'cetus' : 'suidex-v2', input, output, sell),
    id: `${boom ? 'cetus' : 'suidex'}:${bridgePool}`, pairId: bridgePool, poolIds: [bridgePool],
    tokenIn: sell ? partner : SUI_TYPE, tokenOut: sell ? SUI_TYPE : partner,
    coinAType: boom ? BOOM : SUI_TYPE, coinBType: boom ? SUI_TYPE : SHOCK,
    aToB: boom ? sell : !sell, ...money(sell ? intermediate : input, sell ? output : intermediate) };
  const after = { ...route('cetus', input, output, sell), id: `aftermath:${pool}`, venue: 'aftermath',
    executionKind: boom ? 'aftermath-dao-direct' : 'aftermath-direct', pairId: pool, poolIds: [pool],
    tokenIn: sell ? TREE_TYPE : partner, tokenOut: sell ? partner : TREE_TYPE, coinAType: partner, coinBType: TREE_TYPE, aToB: !sell,
    ...money(sell ? input : intermediate, sell ? intermediate : output), adapterData: boom ? {
      lpCoinType: '0x46b50c5f465a07a429a38d45f37fa6f544e38a108004e7bb3227aa2975cf911d::af_lp::AF_LP',
      underlyingPoolId: '0x2eb0b762b9625ddb82b296542662c74d297cfc508e04523f69f3ebf73c372334', daoFeePoolId: pool, daoFeeBps: 200,
    } : { lpCoinType: '0x3d78eae7fda5affb7139ddb6447b4384117f6d45572c31e45e216d9e81f7ce2c::af_lp::AF_LP', underlyingPoolId: pool } };
  const hops = sell ? [after, bridge] : [bridge, after];
  return { ...hops.at(-1), id: `aftermath-${name}`, type: 'multi-hop', venue: 'aftermath', venueLabel: `Aftermath ${name}`,
    executionKind: 'tree-multi-hop', pairId: pool, poolIds: hops.map(hop => hop.pairId), tokenIn: sell ? TREE_TYPE : SUI_TYPE,
    tokenOut: sell ? SUI_TYPE : TREE_TYPE, ...money(input, output), hops };
}

function broadPlan(count, sell = false) {
  const names = count === 3 ? ['suidex-v2', 'cetus', 'boom']
    : count === 4 ? ['suidex-v3', 'cetus', 'turbos', 'shock']
      : ['suidex-v2', 'suidex-v3', 'cetus', 'turbos', 'boom', 'shock'];
  const legs = names.map((name, index) => {
    const input = String((sell ? 1000000000n : 100000000n) + BigInt(index));
    const output = String((sell ? 26000000n : 3500000000n) + BigInt(index) * 1000n);
    return ['boom', 'shock'].includes(name) ? aftermathRoute(name, input, output, sell) : route(name, input, output, sell);
  });
  return plan(legs, 500);
}

function decodedU64(data, argument) {
  const encoded = data.inputs[argument?.Input]?.Pure?.bytes;
  if (!encoded) return null;
  const buffer = Buffer.from(encoded, 'base64'); return buffer.length === 8 ? buffer.readBigUInt64LE() : null;
}

test('exact, fresh 90/10 plan validates; type identifiers retain case', () => {
  const p = plan(); assert.equal(validateSplitPlan(p, { owner: OWNER }), p);
  const bad = structuredClone(p); bad.legs[0].coinAType = '0x2::sui::sui';
  assert.throws(() => validateSplitPlan(bad), /coin order/);
});

test('required participation checks each direct TREE/SUI pool in both directions before construction', async () => {
  assert.deepEqual(TREE_REQUIRED_POOL_IDS, [P.v2, P.v3, P.cetus, P.turbos]);
  for (const sell of [false, true]) {
    const legs = ['suidex-v2', 'suidex-v3', 'cetus', 'turbos']
      .map(id => route(id, '1000000000', sell ? '26000000' : '35000000000', sell));
    const p = plan(legs, 500);
    assert.equal(validateTreePoolParticipation(p), p);
    assert.equal(validateSplitPlan(p, { owner: OWNER, requireAllTreePools: true }), p);
    await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin, requireAllTreePools: true });
    for (let index = 0; index < legs.length; index++) {
      const missing = plan(legs.filter((_, i) => i !== index), 500);
      assert.throws(() => validateTreePoolParticipation(missing), /Every TREE swap requires/);
      let fundingRead = false;
      await assert.rejects(() => buildSplitTransaction({ Transaction, owner: OWNER, plan: missing,
        requireAllTreePools: true, coinProvider: async () => { fundingRead = true; } }), /Every TREE swap requires/);
      assert.equal(fundingRead, false);
    }
    const zero = structuredClone(p); zero.legs[3].amountIn = '0';
    assert.throws(() => validateTreePoolParticipation(zero), /range/);
    const forged = structuredClone(p); forged.legs[3].venue = 'cetus';
    assert.throws(() => validateTreePoolParticipation(forged), /Unrecognized/);
    const bridge = plan([...legs.slice(1), aftermathRoute('shock', '1000000000', sell ? '26000000' : '35000000000', sell)], 500);
    assert.equal(validateSplitPlan(bridge), bridge);
    assert.throws(() => validateTreePoolParticipation(bridge), /Every TREE swap requires/);
  }
  assert.equal(validateSplitPlan(plan()).legs.length, 2, 'Legacy generic construction stays available outside the required-pool context.');
});

test('reject mismatched totals, fractional units, broad slippage, expired quote and unrecognized target pool', () => {
  for (const mutate of [
    p => p.amountIn = '999999999', p => p.amountOut = '1.5', p => p.minAmountOut = '1',
    p => p.expiresAt = new Date(Date.now() - 1).toISOString(), p => p.legs[0].pairId = P.cetus,
    p => p.legs[0].minAmountOut = '1', p => p.legs[1].executionKind = 'unknown-router',
    p => p.slippageBps = 500, p => delete p.slippageBps,
  ]) { const p = plan(); mutate(p); assert.throws(() => validateSplitPlan(p, { owner: OWNER })); }
});

test('reject spoofed visibility, insufficient visible share and duplicate pools', () => {
  const p = plan(); p.visibleAmountIn = p.amountIn; assert.throws(() => validateSplitPlan(p), /Visible input/);
  const small = plan([route('suidex-v3', '999000000'), route('cetus', '1000000')]);
  assert.throws(() => validateSplitPlan(small), /visible-pool/);
  assert.throws(() => validateSplitPlan(plan([route(), route()])), /overlap/);
});

test('build one shared PTB, pre-split exact legs, enforce each returned output minimum and bind sender', async () => {
  const p = plan(); const tx = await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin });
  const data = tx.getData(); assert.equal(data.sender, OWNER);
  assert.equal(data.gasData.budget, null); assert.equal(data.gasData.payment, null);
  const calls = data.commands.filter(command => command.$kind === 'MoveCall').map(command => command.MoveCall);
  assert.ok(calls.some(call => call.module === 'trade' && call.function === 'flash_swap'));
  assert.ok(calls.some(call => call.module === 'pool' && call.function === 'swap_pay_amount'));
  assert.equal(data.commands.filter(command => command.$kind === 'SplitCoins').length, 4); // pre-split + repayment + two minimum guards
  const firstSplit = data.commands.find(command => command.$kind === 'SplitCoins');
  assert.equal(firstSplit.SplitCoins.amounts.length, 2);
  assert.equal(data.commands.filter(command => command.$kind === 'MergeCoins').length, 3); // two guards + final merge
});

test('Turbos can share PTB with V2 without a separate transaction or unprotected output', async () => {
  const p = plan([route('suidex-v2'), route('turbos', '100000000', '3700000000')]);
  const tx = await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin });
  const calls = tx.getData().commands.filter(command => command.$kind === 'MoveCall').map(command => command.MoveCall);
  assert.ok(calls.some(call => call.function === 'swap_exact_tokens0_for_tokens1_composable'));
  const turbos = calls.find(call => call.function === 'swap_b_a_with_return_');
  assert.ok(turbos); assert.equal(turbos.arguments.length, 10);
  const turbosIndex = tx.getData().commands.findIndex(command => command.MoveCall?.function === 'swap_b_a_with_return_');
  const exactInputGuard = calls.find(call => call.module === 'coin' && call.function === 'destroy_zero'
    && call.arguments[0].NestedResult?.[0] === turbosIndex && call.arguments[0].NestedResult?.[1] === 1);
  assert.ok(exactInputGuard, 'Turbos leftover input must be zero, so partial fills abort.');
});

test('Aftermath multihop consumes prior output directly; static pool/LP/DAO metadata is mandatory', async () => {
  const first = { ...route('suidex-v2', '1000000000', '5000000'), id: `suidex:${P.v2Shock}`, pairId: P.v2Shock, poolIds: [P.v2Shock], tokenOut: SHOCK, coinBType: SHOCK };
  const last = { ...route('cetus', '5000000', '35000000000'), id: `aftermath:${P.aftermathShock}`, venue: 'aftermath', executionKind: 'aftermath-direct', pairId: P.aftermathShock, poolIds: [P.aftermathShock], tokenIn: SHOCK, tokenOut: TREE_TYPE, coinAType: SHOCK, coinBType: TREE_TYPE, aToB: true,
    adapterData: { lpCoinType: '0x3d78eae7fda5affb7139ddb6447b4384117f6d45572c31e45e216d9e81f7ce2c::af_lp::AF_LP', underlyingPoolId: P.aftermathShock } };
  const leg = { ...last, id: 'aftermath-shock', type: 'multi-hop', executionKind: 'tree-multi-hop', tokenIn: SUI_TYPE, amountIn: first.amountIn, poolIds: [P.v2Shock, P.aftermathShock], hops: [first, last] };
  const p = plan([leg], 0); const tx = await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin });
  const commands = tx.getData().commands;
  const firstIndex = commands.findIndex(command => command.MoveCall?.function === 'swap_exact_tokens0_for_tokens1_composable');
  const second = commands.find(command => command.MoveCall?.function === 'swap_exact_in').MoveCall;
  assert.equal(second.arguments[6].Result, firstIndex);
  const bad = structuredClone(p); bad.legs[0].hops[1].adapterData.lpCoinType = TREE_TYPE;
  assert.throws(() => validateSplitPlan(bad), /Aftermath pool metadata/);
  const falseVisibility = structuredClone(p); falseVisibility.visibleAmountIn = falseVisibility.amountIn;
  assert.throws(() => validateSplitPlan(falseVisibility), /Visible input/);
});

test('owner accounting ignores arbitrary u64 results and applies correct SUI gas adjustment in both directions', () => {
  for (const p of [plan(), plan([route('cetus', '10000000000', '260000000', true)], 0)]) {
    const inspected = inspectSplitSimulation({ result: simulation(p), owner: OWNER, plan: p });
    assert.equal(inspected.amountOut, p.amountOut); assert.equal(inspected.gasCost, '1000');
    const rebate = inspectSplitSimulation({ result: simulation(p, { gas: -500n }), owner: OWNER, plan: p });
    assert.equal(rebate.amountOut, p.amountOut); assert.equal(rebate.gasCost, '-500');
  }
});

test('reject failed effects, missing output, partial spend, foreign gas owner, and unrelated asset debit', () => {
  const p = plan();
  for (const mutate of [
    r => r.Transaction.status.success = false,
    r => r.Transaction.balanceChanges.pop(),
    r => r.Transaction.balanceChanges[0].amount = '-1000',
    r => r.Transaction.effects.gasObject.inputOwner.AddressOwner = '0xabc',
    r => r.Transaction.balanceChanges.push({ address: OWNER, coinType: SHOCK, amount: '-1' }),
  ]) { const r = simulation(p); mutate(r); assert.throws(() => inspectSplitSimulation({ result: r, owner: OWNER, plan: p })); }
});

test('synthetic fixtures must be explicitly identified and cannot pass real-wallet input validation', () => {
  const p = plan(); const result = simulation(p, { synthetic: true });
  assert.throws(() => inspectSplitSimulation({ result, owner: OWNER, plan: p }), /consume exactly/);
  const inspected = inspectSplitSimulation({ result, owner: OWNER, plan: p, syntheticInput: true });
  assert.match(inspected.warnings[0], /Synthetic input/);
});

test('address-balance gas requires returned sender and gas-owner identity when there is no gas object', () => {
  const p = plan(); const result = simulation(p);
  result.Transaction.effects.gasObject = { inputOwner: null };
  assert.throws(() => inspectSplitSimulation({ result, owner: OWNER, plan: p }), /identify its sender/);
  result.Transaction.transaction = { sender: OWNER, gasData: { owner: OWNER } };
  assert.equal(inspectSplitSimulation({ result, owner: OWNER, plan: p }).amountOut, p.amountOut);
  result.Transaction.transaction.sender = '0x456';
  assert.throws(() => inspectSplitSimulation({ result, owner: OWNER, plan: p }), /sender or gas owner/);
});

test('three, four and six complete routes compose exact allocations and per-route minima in both directions', async () => {
  assert.equal(TREE_SPLIT_MAX_ROUTES, 6);
  for (const count of [3, 4, 6]) for (const sell of [false, true]) {
    const p = broadPlan(count, sell); assert.equal(validateSplitPlan(p, { owner: OWNER }), p);
    const tx = await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin });
    const data = tx.getData();
    assert.equal(data.sender, OWNER); assert.equal(data.gasData.budget, null); assert.equal(data.gasData.payment, null);
    const split = data.commands.find(command => command.SplitCoins).SplitCoins;
    assert.deepEqual(split.amounts.map(argument => decodedU64(data, argument)), p.legs.map(leg => BigInt(leg.amountIn)));
    const minimums = data.commands.filter(command => command.SplitCoins?.amounts.length === 1)
      .map(command => decodedU64(data, command.SplitCoins.amounts[0])).filter(value => value !== null);
    for (const leg of p.legs) assert.ok(minimums.includes(BigInt(leg.minAmountOut)), `${count} routes: missing ${leg.id} minimum`);
    const finalMerge = data.commands.at(-2).MergeCoins;
    assert.equal(finalMerge.sources.length, count - 1);
    assert.equal(data.commands.at(-1).TransferObjects.objects.length, 1);
    const poolInputs = new Set(data.inputs.map(input => input.UnresolvedObject?.objectId).filter(Boolean));
    for (const pool of p.legs.flatMap(leg => leg.poolIds)) assert.ok(poolInputs.has(pool), `${count} routes: missing pool ${pool}`);
    const inspected = inspectSplitSimulation({ result: simulation(p), owner: OWNER, plan: p });
    assert.equal(inspected.amountIn, p.amountIn); assert.equal(inspected.amountOut, p.amountOut);
    assert.equal(inspected.minAmountOut, p.minAmountOut);
  }
});

test('both Aftermath paths consume actual previous-hop output inside a six-route transaction', async () => {
  for (const sell of [false, true]) {
    const p = broadPlan(6, sell), tx = await buildSplitTransaction({ Transaction, owner: OWNER, plan: p, coinProvider: trustedFixtureCoin });
    const data = tx.getData(), commands = data.commands;
    const objectId = argument => data.inputs[argument?.Input]?.UnresolvedObject?.objectId;
    for (const name of ['boom', 'shock']) {
      const pool = name === 'boom' ? P.aftermathBoom : P.aftermathShock, partner = name === 'boom' ? BOOM : SHOCK;
      const afterIndex = commands.findIndex(command => command.MoveCall?.function === 'swap_exact_in' && objectId(command.MoveCall.arguments[0]) === pool);
      assert.ok(afterIndex >= 0);
      if (sell) {
        const consumer = commands.find(command => name === 'boom'
          ? command.MoveCall?.module === 'coin' && command.MoveCall.function === 'value' && command.MoveCall.typeArguments[0] === partner
          : command.MoveCall?.function === 'swap_exact_tokens1_for_tokens0_composable' && objectId(command.MoveCall.arguments[2]) === P.v2Shock);
        assert.equal(consumer.MoveCall.arguments[name === 'boom' ? 0 : 3].Result, afterIndex);
      } else {
        const previousIndex = commands.findIndex(command => name === 'boom'
          ? command.MoveCall?.function === 'from_balance' && command.MoveCall.typeArguments[0] === partner
          : command.MoveCall?.function === 'swap_exact_tokens0_for_tokens1_composable' && objectId(command.MoveCall.arguments[2]) === P.v2Shock);
        assert.ok(previousIndex >= 0 && previousIndex < afterIndex);
        assert.equal(commands[afterIndex].MoveCall.arguments[name === 'boom' ? 7 : 6].Result, previousIndex);
      }
    }
  }
});

test('broader plans still reject a seventh route, repeated pools, forged late-leg amounts and hidden intermediate visibility', () => {
  const seven = broadPlan(6); seven.legs.push(route('cetus'));
  assert.throws(() => validateSplitPlan(seven), /structure/);
  const duplicate = broadPlan(6); duplicate.legs[5] = structuredClone(duplicate.legs[2]);
  assert.throws(() => validateSplitPlan(plan(duplicate.legs, 500)), /overlap/);
  for (const change of [
    p => { p.legs[5].amountIn = String(BigInt(p.legs[5].amountIn) + 1n); },
    p => { p.legs[5].hops[1].minAmountOut = '1'; },
    p => { p.visibleAmountIn = String(BigInt(p.visibleAmountIn) + BigInt(p.legs[4].amountIn)); },
    p => { p.legs[4].hops[1].adapterData.daoFeeBps = 0; },
  ]) { const p = broadPlan(6); change(p); assert.throws(() => validateSplitPlan(p)); }
  const p = broadPlan(6, true);
  assert.throws(() => inspectSplitSimulation({ result: simulation(p, { input: BigInt(p.amountIn) - 1n }), owner: OWNER, plan: p }), /exactly/);
  assert.throws(() => inspectSplitSimulation({ result: simulation(p, { output: BigInt(p.minAmountOut) - 1n }), owner: OWNER, plan: p }), /minimum/);
});
