/**
 * Isolated TREE routing preview. This module builds and inspects transactions;
 * it never signs, submits, chooses a gas payment, or changes the production swap.
 * SDK constructors are injected so the browser keeps its existing pinned SDK.
 */
export const SUI_TYPE = '0x2::sui::SUI';
export const TREE_TYPE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
// Four direct TREE/SUI pools and two complete Aftermath partner-token paths.
// Every selected route must still use only distinct, locally allowlisted pools.
export const TREE_SPLIT_MAX_ROUTES = 6;
const BOOM = '0x3766e534b5dc6cdb7defd998debf19f72565f4a7b8224e36b050f690b71a8819::boom::BOOM';
const SHOCK = '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK';
const CLOCK = '0x6';
const U64_MAX = (1n << 64n) - 1n;
const FIXED_ONE = 1_000_000_000_000_000_000n;
const MIN_VISIBLE_SUI = 10_000_000n;
const MAX_AGE_MS = 30_000;
const CLMM_MIN = 4_295_048_016n;
const CLMM_MAX = 79_226_673_515_401_279_992_447_579_055n;

const V2 = Object.freeze({
  package: '0xbfac5e1c6bf6ef29b12f7723857695fd2f4da9a11a7d88162c15e9124c243a4a',
  router: '0x9cdbbd092634efdc0e7033dc1c49d9ea5fc9bc5969ba708f55e05b6fcac12177',
  factory: '0x81c286135713b4bf2e78c548f5643766b5913dcd27a8e76469f146ab811e922d',
});
const V3 = Object.freeze({
  package: '0xb5f529c1dcda6580a61bf7ee9fbd524b50be62f11044d137c8202c8cbace9e56',
  config: '0x0999bbc9c063580eca62e888b8f0d8e6e9159cd9db1b8a8c88e448a2b5dd4d4d',
});
const TURBOS = Object.freeze({
  package: '0xa5a0c25c79e428eba04fb98b3fb2a34db45ab26d4c8faf0d7e39d66a63891e64',
  version: '0xf1cf0e81048df168ebeb1b8030fad24b3e0b53ae827c25053fff0779c1445b6f',
  feeType: '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1::fee10000bps::FEE10000BPS',
});
const CETUS = Object.freeze({
  // CLMM v16: the previous v14 package now aborts the live version check.
  package: '0x276cc3060ce52f746c711627dcc72fb859d75f0f31f6a0ed4cfe0ff32c7fdacd',
  config: '0xdaa46292632c3c4d8f31f23ea0f9b36a28ff3677e9684980e4438403a67a3d8f',
});
const AFTERMATH = Object.freeze({
  package: '0xe52057ba34734150ec14b6be4c7710a2ddf46dae5a962333617cf5cba8f8b9cf',
  daoPackage: '0x0fb6a41e8bfc63d729b059e05ebc3f5720646a4af381a8a104d2de25064ed8c6',
  daoVersion: '0xb4bfb0f917f12ad2a772bea9b4f22431f6f5f9653162c3ae6fae5b99b21392b7',
  registry: '0xfcc774493db2c45c79f688f88d28023a3e7d98e4ee9f48bbf5c7990f651577ae',
  protocolVault: '0xf194d9b1bcad972e45a7dd67dd49b3ee1e3357a00a50850c52cd51bb450e13b4',
  treasury: '0x28e499dff5e864a2eafe476269a4f5035f1c16f338da7be18b103499abf271ce',
  insurance: '0xf0c40d67b078000e18032334c3325c47b9ec9f3d9ae4128be820d54663d14e3b',
  referral: '0x35d35b0e5b177593d8c3a801462485572fc30861e6ce96a55af6dc4730709278',
});

// Deployment addresses and type origins are fixed locally, never supplied as
// arbitrary Move targets by a quote service. Coin identifiers are case-sensitive.
export const TREE_SPLIT_POOLS = Object.freeze({
  v2: '0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc',
  v3: '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf',
  turbos: '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee',
  cetus: '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355',
  cetusBoom: '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043',
  v2Shock: '0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158',
  aftermathBoom: '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1',
  aftermathShock: '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53',
});
const P = TREE_SPLIT_POOLS;
export const TREE_REQUIRED_POOL_IDS = Object.freeze([P.v2, P.v3, P.cetus, P.turbos]);
const SPECS = new Map([
  [P.v2, { ids: ['suidex-v2'], venue: 'suidex', kind: 'suidex-v2-direct', a: SUI_TYPE, b: TREE_TYPE }],
  [P.v3, { ids: ['suidex-v3'], venue: 'v3', kind: 'suidex-v3-direct', a: SUI_TYPE, b: TREE_TYPE }],
  [P.turbos, { ids: ['turbos'], venue: 'turbos', kind: 'turbos-direct', a: TREE_TYPE, b: SUI_TYPE, visible: true }],
  [P.cetus, { ids: ['cetus', 'cetus-tree', `cetus:${P.cetus}`], venue: 'cetus', kind: 'cetus-direct', a: TREE_TYPE, b: SUI_TYPE, visible: true }],
  [P.cetusBoom, { ids: [`cetus:${P.cetusBoom}`], venue: 'cetus', kind: 'cetus-direct', a: BOOM, b: SUI_TYPE }],
  [P.v2Shock, { ids: [`suidex:${P.v2Shock}`], venue: 'suidex', kind: 'suidex-v2-direct', a: SUI_TYPE, b: SHOCK }],
  [P.aftermathBoom, { ids: [`aftermath:${P.aftermathBoom}`], venue: 'aftermath', kind: 'aftermath-dao-direct', a: BOOM, b: TREE_TYPE,
    lp: '0x46b50c5f465a07a429a38d45f37fa6f544e38a108004e7bb3227aa2975cf911d::af_lp::AF_LP',
    underlying: '0x2eb0b762b9625ddb82b296542662c74d297cfc508e04523f69f3ebf73c372334', dao: true }],
  [P.aftermathShock, { ids: [`aftermath:${P.aftermathShock}`], venue: 'aftermath', kind: 'aftermath-direct', a: SHOCK, b: TREE_TYPE,
    lp: '0x3d78eae7fda5affb7139ddb6447b4384117f6d45572c31e45e216d9e81f7ce2c::af_lp::AF_LP', underlying: P.aftermathShock }],
]);

function fail(message) { throw new Error(message); }
function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) fail('Invalid Sui address.');
  return `0x${value.slice(2).toLowerCase().padStart(64, '0')}`;
}
function type(value) {
  if (typeof value !== 'string') fail('Missing coin type.');
  const parts = value.split('::');
  if (parts.length !== 3 || parts.slice(1).some(p => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(p))) fail('Invalid coin type.');
  return `${address(parts[0])}::${parts[1]}::${parts[2]}`;
}
function sameType(left, right) { return type(left) === type(right); }
function units(value, label = 'amount', zero = false) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) fail(`Invalid ${label}; use an integer base-unit string.`);
  const number = BigInt(value);
  if (number > U64_MAX || (!zero && number === 0n)) fail(`${label} is outside the supported coin range.`);
  return number;
}
function paired(input, output, a, b) {
  return (sameType(input, a) && sameType(output, b)) || (sameType(input, b) && sameType(output, a));
}
function monetaryFields(route, slippageBps) {
  const input = units(route.amountIn, 'route input');
  const output = units(route.amountOut, 'route output');
  const minimum = units(route.minAmountOut, 'route minimum');
  if (minimum > output || minimum * 10_000n < output * 9500n) fail('Route minimum output is invalid or exceeds the 5% tolerance limit.');
  if (slippageBps != null && minimum !== output - output * BigInt(slippageBps) / 10_000n) fail('Route minimum does not match the reviewed slippage tolerance.');
  if (!Number.isFinite(route.priceImpactPercent) || route.priceImpactPercent < 0 || route.priceImpactPercent > 5) fail('Route exceeds the 5% price-impact limit.');
  return { input, output, minimum };
}
function directSpec(route, slippageBps) {
  if (route.type !== 'direct' || route.hops != null) fail('Invalid direct route.');
  const spec = SPECS.get(route.pairId);
  if (!spec || !spec.ids.includes(route.id) || route.venue !== spec.venue || route.executionKind !== spec.kind) fail('Unrecognized route, venue, or execution adapter.');
  if (!Array.isArray(route.poolIds) || route.poolIds.length !== 1 || route.poolIds[0] !== route.pairId) fail('Direct route pool list does not match its pool.');
  if (!paired(route.tokenIn, route.tokenOut, spec.a, spec.b)) fail('Route assets do not match the allowlisted pool.');
  // The existing V2 service historically omits coin metadata. Its fixed pool
  // supplies it. If metadata is present it must match; all other adapters need it.
  if (spec.venue !== 'suidex' || route.coinAType != null || route.coinBType != null) {
    if (!sameType(route.coinAType, spec.a) || !sameType(route.coinBType, spec.b)) fail('Route coin order does not match the allowlisted pool.');
  }
  const aToB = sameType(route.tokenIn, spec.a);
  if (route.aToB != null && route.aToB !== aToB) fail('Route direction does not match its input asset.');
  if (['cetus', 'turbos'].includes(spec.venue) && typeof route.aToB !== 'boolean') fail('Missing route direction.');
  if (spec.venue === 'turbos' && type(route.feeType) !== type(TURBOS.feeType)) fail('Unexpected Turbos fee type.');
  if (spec.venue === 'aftermath') {
    const data = route.adapterData;
    if (!data || type(data.lpCoinType) !== type(spec.lp) || data.underlyingPoolId !== spec.underlying) fail('Invalid Aftermath pool metadata.');
    if (spec.dao ? data.daoFeePoolId !== route.pairId || data.daoFeeBps !== 200 : data.daoFeePoolId != null || data.daoFeeBps != null) fail('Invalid Aftermath DAO wrapper metadata.');
  }
  monetaryFields(route, slippageBps);
  return spec;
}
function validateLeg(leg, slippageBps) {
  monetaryFields(leg, slippageBps);
  if (leg.type === 'direct') return directSpec(leg, slippageBps);
  if (leg.type !== 'multi-hop' || leg.venue !== 'aftermath' || leg.executionKind !== 'tree-multi-hop' || !Array.isArray(leg.hops) || leg.hops.length !== 2) fail('Unsupported multi-hop route.');
  const boom = leg.id === 'aftermath-boom';
  if (!boom && leg.id !== 'aftermath-shock') fail('Unknown Aftermath path.');
  const partner = boom ? BOOM : SHOCK;
  const expected = [boom ? P.cetusBoom : P.v2Shock, boom ? P.aftermathBoom : P.aftermathShock];
  if (sameType(leg.tokenIn, TREE_TYPE)) expected.reverse();
  if (leg.pairId !== (boom ? P.aftermathBoom : P.aftermathShock)
    || leg.poolIds?.length !== 2 || expected.some((id, index) => leg.poolIds[index] !== id || leg.hops[index].pairId !== id)) fail('Multi-hop pool order is invalid.');
  leg.hops.forEach(hop => directSpec(hop, slippageBps));
  const [first, last] = leg.hops;
  if (!sameType(first.tokenIn, leg.tokenIn) || !sameType(last.tokenOut, leg.tokenOut)
    || !sameType(first.tokenOut, partner) || !sameType(last.tokenIn, partner)) fail('Multi-hop assets are disconnected.');
  if (first.amountIn !== leg.amountIn || first.amountOut !== last.amountIn || last.amountOut !== leg.amountOut) fail('Multi-hop quoted amounts are disconnected.');
  return { visible: false };
}

/** Require the four direct TREE/SUI pools, not venue labels or bridge hops. */
export function validateTreePoolParticipation(plan) {
  if (!plan || !Array.isArray(plan.legs) || !paired(plan.tokenIn, plan.tokenOut, SUI_TYPE, TREE_TYPE))
    fail('Every TREE swap requires direct Cetus, Turbos, SuiDEX V2 and SuiDEX V3 pool allocations.');
  for (const poolId of TREE_REQUIRED_POOL_IDS) {
    const matches = plan.legs.filter(leg => leg?.type === 'direct' && leg.pairId === poolId);
    if (matches.length !== 1)
      fail('Every TREE swap requires direct Cetus, Turbos, SuiDEX V2 and SuiDEX V3 pool allocations.');
    const leg = matches[0];
    directSpec(leg, plan.slippageBps);
    if (!sameType(leg.tokenIn, plan.tokenIn) || !sameType(leg.tokenOut, plan.tokenOut))
      fail('Required pool assets do not match the TREE swap.');
    units(leg.amountIn, 'required pool input');
  }
  return plan;
}

/** Throws before building if the quote is stale, inconsistent, or unrecognized. */
export function validateSplitPlan(plan, { owner, now = Date.now(), requireAllTreePools = false } = {}) {
  if (!plan || typeof plan !== 'object') fail('Missing split plan.');
  if (owner != null && address(owner) === address('0x0')) fail('A nonzero wallet owner is required.');
  if (!paired(plan.tokenIn, plan.tokenOut, SUI_TYPE, TREE_TYPE)) fail('Only SUI/TREE plans are supported.');
  if (!Array.isArray(plan.legs) || plan.legs.length < 1 || plan.legs.length > TREE_SPLIT_MAX_ROUTES
    || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split')) fail('Invalid split plan structure.');
  const generated = Date.parse(plan.generatedAt), expires = Date.parse(plan.expiresAt);
  if (!Number.isFinite(now) || !Number.isFinite(generated) || !Number.isFinite(expires)
    || generated > now + 5000 || expires <= now || expires <= generated || expires - generated > MAX_AGE_MS || now - generated > MAX_AGE_MS) fail('The split quote expired or has invalid timestamps. Refresh it.');
  if (![0, 500, 1000].includes(plan.minVisibleBps)) fail('Unsupported preview visibility policy.');
  if (!Number.isInteger(plan.slippageBps) || plan.slippageBps < 10 || plan.slippageBps > 500) fail('Invalid reviewed slippage tolerance.');
  let input = 0n, output = 0n, minimum = 0n, visible = 0n, visibleSui = 0n;
  const pools = new Set();
  for (const leg of plan.legs) {
    if (!sameType(leg.tokenIn, plan.tokenIn) || !sameType(leg.tokenOut, plan.tokenOut)) fail('Leg assets do not match the plan.');
    const spec = validateLeg(leg, plan.slippageBps);
    for (const id of leg.poolIds) { if (pools.has(id)) fail('Split routes must not overlap a pool.'); pools.add(id); }
    input += units(leg.amountIn); output += units(leg.amountOut); minimum += units(leg.minAmountOut);
    if (leg.type === 'direct' && spec.visible) {
      visible += units(leg.amountIn);
      visibleSui += units(sameType(plan.tokenIn, SUI_TYPE) ? leg.amountIn : leg.amountOut);
    }
  }
  if (units(plan.amountIn) !== input || units(plan.amountOut) !== output || units(plan.minAmountOut) !== minimum) fail('Plan totals do not equal the exact sum of its legs.');
  if (typeof plan.id !== 'string' || plan.id !== plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+')) fail('Plan identity does not match its legs.');
  if (units(plan.visibleAmountIn, 'visible amount', true) !== visible) fail('Visible input must count only direct TREE/SUI Cetus or Turbos legs.');
  if (visible * 10_000n < input * BigInt(plan.minVisibleBps)
    || (plan.minVisibleBps > 0 && visibleSui < MIN_VISIBLE_SUI)) fail('The plan does not meet its visible-pool share and 0.01 SUI minimum.');
  if (requireAllTreePools) validateTreePoolParticipation(plan);
  return plan;
}

async function ownedInput({ tx, client, owner, coinType, amount }) {
  if (sameType(coinType, SUI_TYPE)) return tx.splitCoins(tx.gas, [tx.pure.u64(amount)])[0];
  if (!client?.core?.listCoins) fail('A coin-reading client is required.');
  const coins = []; let cursor;
  do {
    const page = await client.core.listCoins({ owner, coinType: TREE_TYPE, cursor, limit: 50 });
    if (!Array.isArray(page.objects)) fail('Invalid wallet coin response.');
    coins.push(...page.objects);
    if (coins.length > 1000) fail('Too many TREE coin objects. Consolidate coins before using this preview.');
    cursor = page.hasNextPage ? page.cursor : undefined;
  } while (cursor);
  const selected = []; let total = 0n;
  coins.sort((a, b) => BigInt(a.balance) > BigInt(b.balance) ? -1 : 1);
  const ids = new Set();
  for (const coin of coins) {
    const balance = units(coin.balance, 'wallet coin balance', true);
    if (!balance) continue;
    const id = address(coin.objectId);
    if (ids.has(id)) fail('Duplicate wallet coin object.');
    ids.add(id); selected.push(id); total += balance;
    if (total >= amount) break;
  }
  if (total < amount) fail('Not enough TREE in coin objects for this preview. TREE held in address balances is not supported here.');
  if (selected.length > 500) fail('Too many TREE coin objects are required.');
  const primary = tx.object(selected[0]);
  for (let i = 1; i < selected.length; i += 200) tx.mergeCoins(primary, selected.slice(i, i + 200).map(id => tx.object(id)));
  const input = tx.splitCoins(primary, [tx.pure.u64(amount)])[0];
  tx.transferObjects([primary], owner);
  return input;
}
function value(tx, coin, coinType) {
  return tx.moveCall({ target: '0x2::coin::value', typeArguments: [coinType], arguments: [coin] });
}
function minimumCheck(tx, coin, minimum) {
  const protectedPiece = tx.splitCoins(coin, [tx.pure.u64(minimum)])[0];
  tx.mergeCoins(coin, [protectedPiece]);
}
function appendV2(tx, route, coin, minimum, spec) {
  return tx.moveCall({
    target: `${V2.package}::router::${sameType(route.tokenIn, spec.a) ? 'swap_exact_tokens0_for_tokens1_composable' : 'swap_exact_tokens1_for_tokens0_composable'}`,
    typeArguments: [spec.a, spec.b], arguments: [tx.object(V2.router), tx.object(V2.factory), tx.object(route.pairId), coin, tx.pure.u256(minimum), tx.object(CLOCK)],
  });
}
function appendV3(tx, route, coin, spec) {
  const aToB = sameType(route.tokenIn, spec.a);
  const amount = value(tx, coin, route.tokenIn);
  const inputBalance = tx.moveCall({ target: '0x2::coin::into_balance', typeArguments: [route.tokenIn], arguments: [coin] });
  const [a, b, receipt] = tx.moveCall({ target: `${V3.package}::trade::flash_swap`, typeArguments: [spec.a, spec.b],
    arguments: [tx.object(route.pairId), tx.pure.bool(aToB), tx.pure.bool(true), amount, tx.pure.u128(aToB ? CLMM_MIN + 1n : CLMM_MAX - 1n), tx.object(CLOCK), tx.object(V3.config)] });
  const zero = tx.moveCall({ target: '0x2::balance::zero', typeArguments: [route.tokenOut], arguments: [] });
  tx.moveCall({ target: `${V3.package}::trade::repay_flash_swap`, typeArguments: [spec.a, spec.b],
    arguments: [tx.object(route.pairId), receipt, aToB ? inputBalance : zero, aToB ? zero : inputBalance, tx.object(V3.config)] });
  tx.moveCall({ target: '0x2::balance::destroy_zero', typeArguments: [route.tokenIn], arguments: [aToB ? a : b] });
  return tx.moveCall({ target: '0x2::coin::from_balance', typeArguments: [route.tokenOut], arguments: [aToB ? b : a] });
}
function appendCetus(tx, route, coin, spec, owner) {
  const aToB = sameType(route.tokenIn, spec.a);
  const amount = value(tx, coin, route.tokenIn);
  const [a, b, receipt] = tx.moveCall({ target: `${CETUS.package}::pool::flash_swap`, typeArguments: [spec.a, spec.b],
    arguments: [tx.object(CETUS.config), tx.object(route.pairId), tx.pure.bool(aToB), tx.pure.bool(true), amount, tx.pure.u128(aToB ? CLMM_MIN + 1n : CLMM_MAX - 1n), tx.object(CLOCK)] });
  const pay = tx.moveCall({ target: `${CETUS.package}::pool::swap_pay_amount`, typeArguments: [spec.a, spec.b], arguments: [receipt] });
  const repaymentCoin = tx.splitCoins(coin, [pay])[0];
  const repayment = tx.moveCall({ target: '0x2::coin::into_balance', typeArguments: [route.tokenIn], arguments: [repaymentCoin] });
  const zero = tx.moveCall({ target: '0x2::balance::zero', typeArguments: [route.tokenOut], arguments: [] });
  tx.moveCall({ target: `${CETUS.package}::pool::repay_flash_swap`, typeArguments: [spec.a, spec.b],
    arguments: [tx.object(CETUS.config), tx.object(route.pairId), aToB ? repayment : zero, aToB ? zero : repayment, receipt] });
  tx.moveCall({ target: '0x2::balance::destroy_zero', typeArguments: [route.tokenIn], arguments: [aToB ? a : b] });
  // Exact-input visibility is an execution invariant: a partial fill cannot
  // silently satisfy a smaller effective visible-pool share.
  tx.moveCall({ target: '0x2::coin::destroy_zero', typeArguments: [route.tokenIn], arguments: [coin] });
  return tx.moveCall({ target: '0x2::coin::from_balance', typeArguments: [route.tokenOut], arguments: [aToB ? b : a] });
}
function appendAftermath(tx, route, coin, minimum, spec) {
  const prefix = [tx.object(route.pairId)];
  if (spec.dao) prefix.push(tx.object(AFTERMATH.daoVersion));
  return tx.moveCall({ target: `${spec.dao ? AFTERMATH.daoPackage : AFTERMATH.package}::swap::swap_exact_in`,
    typeArguments: [spec.lp, route.tokenIn, route.tokenOut],
    arguments: [...prefix, ...[AFTERMATH.registry, AFTERMATH.protocolVault, AFTERMATH.treasury, AFTERMATH.insurance, AFTERMATH.referral].map(id => tx.object(id)), coin, tx.pure.u64(minimum), tx.pure.u64(FIXED_ONE)] });
}
function appendTurbos(tx, route, coin, minimum, spec, owner, deadline) {
  const aToB = sameType(route.tokenIn, spec.a);
  const amount = value(tx, coin, route.tokenIn);
  const [output, remainder] = tx.moveCall({ target: `${TURBOS.package}::swap_router::${aToB ? 'swap_a_b_with_return_' : 'swap_b_a_with_return_'}`,
    typeArguments: [spec.a, spec.b, TURBOS.feeType], arguments: [tx.object(route.pairId), tx.makeMoveVec({ elements: [coin] }), amount,
      tx.pure.u64(minimum), tx.pure.u128(aToB ? CLMM_MIN : CLMM_MAX), tx.pure.bool(true), tx.pure.address(owner), tx.pure.u64(deadline), tx.object(CLOCK), tx.object(TURBOS.version)] });
  // The composable router returns (output, unspent input). Reject partial fills
  // rather than letting an input refund reduce the promised visible-pool share.
  tx.moveCall({ target: '0x2::coin::destroy_zero', typeArguments: [route.tokenIn], arguments: [remainder] });
  return output;
}
function appendDirect(tx, route, coin, minimum, owner, deadline) {
  const spec = SPECS.get(route.pairId);
  if (spec.venue === 'suidex') return appendV2(tx, route, coin, minimum, spec);
  if (spec.venue === 'v3') return appendV3(tx, route, coin, spec);
  if (spec.venue === 'cetus') return appendCetus(tx, route, coin, spec, owner);
  if (spec.venue === 'aftermath') return appendAftermath(tx, route, coin, minimum, spec);
  if (spec.venue === 'turbos') return appendTurbos(tx, route, coin, minimum, spec, owner, deadline);
  fail('Unrecognized transaction adapter.');
}

/** coinProvider is a trusted integration dependency, never read from a quote. */
export async function buildSplitTransaction({ Transaction, client, owner, plan, coinProvider = ownedInput, requireAllTreePools = false }) {
  owner = address(owner);
  validateSplitPlan(plan, { owner, requireAllTreePools });
  if (typeof Transaction !== 'function' || typeof coinProvider !== 'function') fail('Missing transaction dependencies.');
  // Snapshot before the first await. A UI edit cannot alter the reviewed plan.
  const snapshot = JSON.parse(JSON.stringify(plan));
  const tx = new Transaction(); tx.setSender(owner);
  const input = await coinProvider({ tx, client, owner, coinType: snapshot.tokenIn, amount: BigInt(snapshot.amountIn) });
  const pieces = tx.splitCoins(input, snapshot.legs.map(leg => tx.pure.u64(BigInt(leg.amountIn))));
  // Exactly the total was pre-split. Destroying the zero remainder also guards
  // a trusted provider accidentally handing in an oversized input coin.
  tx.moveCall({ target: '0x2::coin::destroy_zero', typeArguments: [snapshot.tokenIn], arguments: [input] });
  const outputs = [];
  snapshot.legs.forEach((leg, index) => {
    let coin = pieces[index];
    const path = leg.type === 'multi-hop' ? leg.hops : [leg];
    path.forEach((hop, hopIndex) => {
      // Consume the actual intermediate coin. Never substitute the old quoted
      // amount as a split amount; the final leg minimum protects total output.
      const minimum = hopIndex === path.length - 1 ? BigInt(leg.minAmountOut) : 1n;
      coin = appendDirect(tx, hop, coin, minimum, owner, BigInt(Date.parse(snapshot.expiresAt)));
    });
    if (coin) { minimumCheck(tx, coin, BigInt(leg.minAmountOut)); outputs.push(coin); }
  });
  if (outputs.length) {
    if (outputs.length > 1) tx.mergeCoins(outputs[0], outputs.slice(1));
    tx.transferObjects([outputs[0]], owner);
  }
  validateSplitPlan(snapshot, { owner, requireAllTreePools });
  return tx;
}

function integer(value, label) {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value)) fail(`Missing ${label} in simulation.`);
  return BigInt(value);
}
/**
 * Output is derived from owner balance changes and gas, not untyped command
 * return values. syntheticInput is exclusively for the read-only CLI fixture;
 * it disables the owned input-debit expectation and reports that limitation.
 */
export function inspectSplitSimulation({ result, owner, plan, syntheticInput = false }) {
  owner = address(owner);
  validateSplitPlan(plan, { owner, now: Date.parse(plan.generatedAt) });
  const core = result?.$kind === 'Transaction' ? result.Transaction : null;
  if (core?.status?.success !== true || core?.effects?.status?.success !== true) {
    const error = result?.FailedTransaction?.status?.error ?? core?.status?.error ?? core?.effects?.status?.error;
    fail(`Split simulation failed${error ? `: ${typeof error === 'string' ? error : JSON.stringify(error)}` : '.'}`);
  }
  if (!Array.isArray(core.balanceChanges)) fail('Simulation did not include owner balance changes.');
  const gas = core.effects.gasUsed;
  const gasCost = integer(gas?.computationCost, 'gas computation cost') + integer(gas?.storageCost, 'gas storage cost') - integer(gas?.storageRebate, 'gas storage rebate');
  const gasOwner = core.effects.gasObject?.inputOwner;
  const transaction = core.transaction;
  if (transaction && (address(transaction.sender) !== owner || address(transaction.gasData?.owner) !== owner)) fail('Simulation sender or gas owner does not match the reviewed wallet.');
  // Address-balance gas can omit an input gas object. The returned transaction
  // supplies the authoritative sender/gas owner in that case; never infer it.
  if (gasOwner != null) {
    if (gasOwner.$kind !== 'AddressOwner' || address(gasOwner.AddressOwner) !== owner) fail('Simulation gas owner does not match the reviewed wallet.');
  } else if (!transaction) fail('Simulation did not identify its sender and gas owner. Include transaction data.');
  const totals = new Map();
  for (const change of core.balanceChanges) {
    if (address(change.address) !== owner) continue;
    const key = type(change.coinType);
    totals.set(key, (totals.get(key) ?? 0n) + integer(change.amount, 'balance change'));
  }
  const suiChange = totals.get(type(SUI_TYPE)) ?? 0n;
  const inputIsSui = sameType(plan.tokenIn, SUI_TYPE);
  const expectedDebit = syntheticInput ? 0n : BigInt(plan.amountIn);
  const inputDebit = inputIsSui ? -suiChange - gasCost : -(totals.get(type(TREE_TYPE)) ?? 0n);
  const output = inputIsSui ? totals.get(type(TREE_TYPE)) ?? 0n : suiChange + gasCost;
  if (inputDebit !== expectedDebit) fail('Simulation did not consume exactly the reviewed input amount.');
  if (output < BigInt(plan.minAmountOut)) fail('Simulation output is below the protected minimum.');
  for (const [coinType, amount] of totals) {
    if (coinType !== type(SUI_TYPE) && coinType !== type(TREE_TYPE) && amount < 0n) fail('Simulation debits an unrelated wallet asset.');
  }
  return { success: true, amountIn: plan.amountIn, amountOut: output.toString(), minAmountOut: plan.minAmountOut,
    netSuiChange: suiChange.toString(), gasCost: gasCost.toString(),
    warnings: syntheticInput ? ['Synthetic input with checks disabled: validates composed pool calls and output accounting, not wallet balances, gas selection, or signed execution.'] : [] };
}
