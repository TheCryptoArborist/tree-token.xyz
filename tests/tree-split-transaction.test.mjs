import test from 'node:test';
import assert from 'node:assert/strict';
import { Transaction } from '@mysten/sui/transactions';
import { buildSplitTransaction, inspectSplitSimulation, validateSplitPlan, SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS as P } from '../dapp/tree-split-transaction.js';

const OWNER = `0x${'123'.padStart(64, '0')}`;
const SHOCK = '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK';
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

test('exact, fresh 90/10 plan validates; type identifiers retain case', () => {
  const p = plan(); assert.equal(validateSplitPlan(p, { owner: OWNER }), p);
  const bad = structuredClone(p); bad.legs[0].coinAType = '0x2::sui::sui';
  assert.throws(() => validateSplitPlan(bad), /coin order/);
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
