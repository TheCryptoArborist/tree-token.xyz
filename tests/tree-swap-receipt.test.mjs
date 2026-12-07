import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifyTreeSwapReceiptPools, validateTreeReceiptPoolVerification } from '../dapp/tree-swap-receipt.js';
import { SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS as POOLS } from '../dapp/tree-split-transaction.js';

const live = JSON.parse(readFileSync(new URL('../docs/tree-live-buy-mainnet-receipt-20261206.json', import.meta.url), 'utf8'));
const audit = JSON.parse(readFileSync(new URL('../docs/tree-live-buy-onchain-audit-20261206.json', import.meta.url), 'utf8'));
const OWNER = audit.owner, OTHER = `0x${'123'.padStart(64, '0')}`;
const copy = value => structuredClone(value);
const kinds = { cetus: 'cetus-direct', suidex: 'suidex-v2-direct', v3: 'suidex-v3-direct', turbos: 'turbos-direct' };
const venues = ['cetus', 'suidex', 'v3', 'turbos'];
function fixture() {
  const core = copy(live.transaction.Transaction);
  const legs = audit.allocation.map((entry, i) => ({ type: 'direct', venue: venues[i], executionKind: kinds[venues[i]],
    pairId: entry.pool, poolIds: [entry.pool], tokenIn: SUI_TYPE, tokenOut: TREE_TYPE,
    amountIn: entry.amountIn, amountOut: entry.amountOut, minAmountOut: entry.minAmountOut }));
  return { core, owner: OWNER, plan: { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, legs } };
}
function reverseFixture() {
  // A deterministic direction fixture, explicitly not a live sell. Current
  // checked unsigned sell simulations provide separate acceptance evidence.
  const value = fixture(), { core, plan } = value;
  Object.assign(plan, { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE });
  const inputs = ['500000000', '8500000000', '500000000', '500000000'];
  const outputs = ['13000000', '221000000', '13000000', '13000000'];
  for (const [i, leg] of plan.legs.entries()) Object.assign(leg, { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE,
    amountIn: inputs[i], amountOut: outputs[i], minAmountOut: String(BigInt(outputs[i]) * 99n / 100n) });
  Object.assign(core.events[0].json, { atob: true, amount_in: inputs[0], amount_out: outputs[0] });
  Object.assign(core.events[2].json, { amount0_in: '0', amount1_in: inputs[1], amount0_out: outputs[1], amount1_out: '0' });
  Object.assign(core.events[3].json, { x_for_y: false, amount_x: outputs[2], amount_y: inputs[2] });
  Object.assign(core.events[5].json, { a_to_b: true, amount_a: inputs[3], amount_b: outputs[3] });
  core.transaction.commands[15].MoveCall.function = 'swap_exact_tokens1_for_tokens0_composable';
  core.transaction.commands[29].MoveCall.function = 'swap_a_b_with_return_';
  core.balanceChanges = [{ address: OWNER, coinType: TREE_TYPE, amount: '-10000000000' },
    { address: OWNER, coinType: SUI_TYPE, amount: String(260000000n - BigInt(audit.gas.net)) }];
  return value;
}

test('the finalized user buy verifies exact inputs, typed calls, writes and four swap events', () => {
  const input = fixture(), before = copy(input);
  const result = verifyTreeSwapReceiptPools(input);
  assert.deepEqual(result, { schemaVersion: 1, complete: true,
    pools: audit.allocation.map((entry, i) => ({ venue: venues[i], poolId: entry.pool,
      eventCount: 1, amountIn: entry.amountIn, amountOut: entry.amountOut })) });
  assert.deepEqual(input, before, 'read-only verification must not mutate evidence');
});

test('reverse-direction evidence maps TREE input and gross SUI output correctly', () => {
  const result = verifyTreeSwapReceiptPools(reverseFixture());
  assert.equal(result.pools.reduce((sum, pool) => sum + BigInt(pool.amountIn), 0n), 10000000000n);
  assert.equal(result.pools.reduce((sum, pool) => sum + BigInt(pool.amountOut), 0n), 260000000n);
  assert.deepEqual(result.pools.map(pool => pool.amountOut), ['13000000', '221000000', '13000000', '13000000']);
});

const invalid = [
  ['failed effects', v => v.core.effects.status.success = false],
  ['foreign transaction sender', v => v.core.transaction.sender = OTHER],
  ['foreign gas owner', v => v.core.transaction.gasData.owner = OTHER],
  ['missing transaction calls', v => delete v.core.transaction.commands],
  ['missing changed objects', v => delete v.core.effects.changedObjects],
  ['missing events', v => delete v.core.events],
  ['missing balance changes', v => delete v.core.balanceChanges],
  ['omitted required plan leg', v => v.plan.legs.pop()],
  ['duplicated required plan leg', v => v.plan.legs[3] = copy(v.plan.legs[0])],
  ['intermediate route substitution', v => v.plan.legs[0].type = 'multi-hop'],
  ['mislabeled required venue', v => v.plan.legs[0].venue = 'turbos'],
  ['wrong execution adapter', v => v.plan.legs[1].executionKind = 'cetus-direct'],
  ['wrong reviewed direction', v => v.plan.legs[2].tokenIn = TREE_TYPE],
  ['omitted mutable pool input', v => v.core.transaction.inputs[23].Object.SharedObject.objectId = OTHER],
  ['duplicated mutable pool input', v => v.core.transaction.inputs.push(copy(v.core.transaction.inputs[23]))],
  ['read-only pool input', v => v.core.transaction.inputs[14].Object.SharedObject.mutable = false],
  ['wrong V2 pool argument', v => v.core.transaction.commands[15].MoveCall.arguments[2].Input = 13],
  ['wrong V2 token types', v => v.core.transaction.commands[15].MoveCall.typeArguments.reverse()],
  ['foreign V2 call package', v => v.core.transaction.commands[15].MoveCall.package = OTHER],
  ['wrong V2 swap direction', v => v.core.transaction.commands[15].MoveCall.function = 'swap_exact_tokens1_for_tokens0_composable'],
  ['duplicated V2 swap call', v => v.core.transaction.commands.push(copy(v.core.transaction.commands[15]))],
  ['wrong Turbos fee type', v => v.core.transaction.commands[29].MoveCall.typeArguments[2] = SUI_TYPE],
  ['omitted pool write', v => v.core.effects.changedObjects = v.core.effects.changedObjects.filter(o => o.objectId !== POOLS.v2)],
  ['duplicated pool write', v => v.core.effects.changedObjects.push(copy(v.core.effects.changedObjects.find(o => o.objectId === POOLS.v3)))],
  ['deleted pool', v => v.core.effects.changedObjects.find(o => o.objectId === POOLS.turbos).outputState = 'NotExist'],
  ['foreign shared version', v => v.core.effects.changedObjects.find(o => o.objectId === POOLS.cetus).inputOwner.Shared.initialSharedVersion = '1'],
  ['unadvanced pool version', v => { const o = v.core.effects.changedObjects.find(o => o.objectId === POOLS.v3); o.outputVersion = o.inputVersion; }],
  ['missing Turbos swap event', v => v.core.events.splice(5, 1)],
  ['duplicate Turbos swap event', v => v.core.events.push(copy(v.core.events[5]))],
  ['duplicate V2 swap event', v => v.core.events.push(copy(v.core.events[2]))],
  ['foreign Turbos pool', v => v.core.events[5].json.pool = POOLS.cetus],
  ['wrong V2 event type', v => v.core.events[2].eventType = v.core.events[2].eventType.replace('::tree::TREE', '::tree::OTHER')],
  ['foreign event type origin', v => v.core.events[0].eventType = `${OTHER}::pool::SwapEvent`],
  ['foreign event sender', v => v.core.events[3].sender = OTHER],
  ['foreign event runtime package', v => v.core.events[0].packageId = OTHER],
  ['wrong event module', v => v.core.events[2].module = 'pool'],
  ['wrong Cetus direction', v => v.core.events[0].json.atob = true],
  ['wrong V2 zero-side amount', v => v.core.events[2].json.amount1_in = '1'],
  ['foreign V2 inner sender', v => v.core.events[2].json.sender = OTHER],
  ['wrong V3 direction', v => v.core.events[3].json.x_for_y = false],
  ['foreign V3 inner sender', v => v.core.events[3].json.sender = OTHER],
  ['wrong Turbos direction', v => v.core.events[5].json.a_to_b = true],
  ['wrong Turbos exact-input mode', v => v.core.events[5].json.is_exact_in = false],
  ['foreign Turbos recipient', v => v.core.events[5].json.recipient = OTHER],
  ['wrong Cetus input amount', v => v.core.events[0].json.amount_in = '49000000'],
  ['zero V2 output', v => v.core.events[2].json.amount1_out = '0'],
  ['V3 output below minimum', v => v.core.events[3].json.amount_y = '1'],
  ['noncanonical Turbos input', v => v.core.events[5].json.amount_b = '050000000'],
  ['missing output balance', v => v.core.balanceChanges = v.core.balanceChanges.filter(c => c.coinType !== TREE_TYPE)],
  ['unexplained extra output', v => v.core.balanceChanges.find(c => c.coinType === TREE_TYPE).amount = '37250936304'],
];
for (const [name, mutate] of invalid) test(`four-pool verification rejects ${name}`, () => {
  const value = fixture(); mutate(value); assert.throws(() => verifyTreeSwapReceiptPools(value));
});

test('partner-pool events cannot substitute for a required direct pool', () => {
  const value = fixture();
  const partnerCetus = copy(value.core.events[0]); partnerCetus.json.pool = POOLS.cetusBoom;
  const partnerV2 = copy(value.core.events[2]); partnerV2.eventType = partnerV2.eventType.replace(TREE_TYPE,
    '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK');
  value.core.events.push(partnerCetus, partnerV2);
  assert.equal(verifyTreeSwapReceiptPools(value).pools.length, 4);
  value.core.events.splice(0, 1);
  assert.throws(() => verifyTreeSwapReceiptPools(value));
});

test('cached verification rejects partial, duplicate, reordered or unbound pool claims', () => {
  const { plan } = fixture(), original = verifyTreeSwapReceiptPools(fixture());
  for (const mutate of [
    v => v.complete = false, v => v.schemaVersion = 2, v => v.pools.pop(),
    v => v.pools[3] = copy(v.pools[0]), v => v.pools.reverse(),
    v => v.pools[0].eventCount = 2, v => v.pools[0].amountIn = '1',
    v => v.pools[0].amountOut = '1', v => v.pools[0].poolId = POOLS.cetusBoom,
    v => v.pools[0].venue = 'turbos', v => v.fake = true, v => v.pools[0].fake = true,
  ]) {
    const value = copy(original); mutate(value);
    assert.throws(() => validateTreeReceiptPoolVerification(value, { plan, amountOut: audit.amountOut }));
  }
  assert.throws(() => validateTreeReceiptPoolVerification(null, { plan, amountOut: audit.amountOut }));
  assert.throws(() => validateTreeReceiptPoolVerification(original, { plan, amountOut: '37250936304' }));
});
