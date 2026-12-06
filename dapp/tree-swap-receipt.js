/**
 * Read-only evidence for the four required direct TREE/SUI pools. A successful
 * transaction is supplied by the caller after its digest, bytes and finality
 * have been checked. This verifier never signs, submits or invents a receipt.
 */
import { SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS as POOLS } from './tree-split-transaction.js';

const V2_PACKAGE = '0xbfac5e1c6bf6ef29b12f7723857695fd2f4da9a11a7d88162c15e9124c243a4a';
const V3_PACKAGE = '0xb5f529c1dcda6580a61bf7ee9fbd524b50be62f11044d137c8202c8cbace9e56';
const CETUS_PACKAGE = '0x276cc3060ce52f746c711627dcc72fb859d75f0f31f6a0ed4cfe0ff32c7fdacd';
const TURBOS_PACKAGE = '0xa5a0c25c79e428eba04fb98b3fb2a34db45ab26d4c8faf0d7e39d66a63891e64';
const CETUS_EVENT = '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent';
const TURBOS_ORIGIN = '0x91bfbc386a41afcfd9b2533058d7e915a1d3829089cc268ff4333d54d6339ca1';
const TURBOS_FEE = `${TURBOS_ORIGIN}::fee10000bps::FEE10000BPS`;
const U64_MAX = (1n << 64n) - 1n;
const SPECS = Object.freeze([
  { venue: 'cetus', poolId: POOLS.cetus, kind: 'cetus-direct', package: CETUS_PACKAGE,
    module: 'pool', a: TREE_TYPE, b: SUI_TYPE, event: CETUS_EVENT, poolArgument: 1 },
  { venue: 'suidex', poolId: POOLS.v2, kind: 'suidex-v2-direct', package: V2_PACKAGE,
    module: 'router', a: SUI_TYPE, b: TREE_TYPE,
    event: `${V2_PACKAGE}::pair::Swap<${SUI_TYPE},${TREE_TYPE}>`, poolArgument: 2 },
  { venue: 'v3', poolId: POOLS.v3, kind: 'suidex-v3-direct', package: V3_PACKAGE,
    module: 'trade', a: SUI_TYPE, b: TREE_TYPE,
    event: `${V3_PACKAGE}::trade::SwapEvent`, poolArgument: 0 },
  { venue: 'turbos', poolId: POOLS.turbos, kind: 'turbos-direct', package: TURBOS_PACKAGE,
    module: 'swap_router', a: TREE_TYPE, b: SUI_TYPE,
    event: `${TURBOS_ORIGIN}::pool::SwapEvent`, poolArgument: 0 },
]);

function fail(message) { throw new Error(message); }
function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) fail('Invalid receipt address.');
  return `0x${value.slice(2).toLowerCase().padStart(64, '0')}`;
}
function type(value) {
  if (typeof value !== 'string' || value.length > 1000) fail('Missing receipt type.');
  return value.replace(/0x[0-9a-fA-F]{1,64}(?=::)/g, address);
}
function units(value, label, zero = false) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) fail(`Invalid ${label}.`);
  const result = BigInt(value);
  if (result > U64_MAX || (!zero && result === 0n)) fail(`Invalid ${label}.`);
  return result;
}
function exactKeys(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) fail(`Invalid ${label}.`);
}
function legsForPlan(plan) {
  const buy = type(plan?.tokenIn) === type(SUI_TYPE) && type(plan?.tokenOut) === type(TREE_TYPE);
  const sell = type(plan?.tokenIn) === type(TREE_TYPE) && type(plan?.tokenOut) === type(SUI_TYPE);
  if ((!buy && !sell) || !Array.isArray(plan?.legs) || plan.legs.length < 4 || plan.legs.length > 6) fail('Missing four-pool receipt plan.');
  return SPECS.map(spec => {
    const matches = plan.legs.filter(leg => leg.pairId === spec.poolId);
    const leg = matches[0];
    if (matches.length !== 1 || leg.type !== 'direct' || leg.venue !== spec.venue || leg.executionKind !== spec.kind
      || type(leg.tokenIn) !== type(plan.tokenIn) || type(leg.tokenOut) !== type(plan.tokenOut)
      || !Array.isArray(leg.poolIds) || leg.poolIds.length !== 1 || leg.poolIds[0] !== spec.poolId) {
      fail('The receipt plan lacks an exact required direct pool.');
    }
    units(leg.amountIn, 'reviewed pool input'); units(leg.minAmountOut, 'reviewed pool minimum');
    return { spec, leg, buy };
  });
}

/** Validate cached evidence against its original reviewed plan, never a quote. */
export function validateTreeReceiptPoolVerification(verification, { plan, amountOut } = {}) {
  const routes = legsForPlan(plan);
  exactKeys(verification, ['schemaVersion', 'complete', 'pools'], 'pool verification');
  if (verification.schemaVersion !== 1 || verification.complete !== true
    || !Array.isArray(verification.pools) || verification.pools.length !== SPECS.length) fail('Incomplete required-pool verification.');
  let received = 0n;
  for (const [index, { spec, leg }] of routes.entries()) {
    const pool = verification.pools[index];
    exactKeys(pool, ['venue', 'poolId', 'eventCount', 'amountIn', 'amountOut'], 'pool receipt');
    if (pool.venue !== spec.venue || pool.poolId !== spec.poolId || pool.eventCount !== 1
      || pool.amountIn !== leg.amountIn || units(pool.amountOut, 'pool output') < units(leg.minAmountOut, 'pool minimum')) {
      fail('The required-pool receipt does not match its reviewed allocation.');
    }
    received += BigInt(pool.amountOut);
  }
  const total = units(amountOut, 'receipt output');
  if (received > total || (plan.legs.length === SPECS.length && received !== total)) fail('The pool outputs do not reconcile to the received amount.');
  return verification;
}

function poolCallAndWrite(core, spec, buy) {
  const inputs = core.transaction.inputs, commands = core.transaction.commands, writes = core.effects.changedObjects;
  const matches = inputs.map((input, index) => ({ input, index }))
    .filter(({ input }) => input.$kind === 'Object' && input.Object?.$kind === 'SharedObject'
      && address(input.Object.SharedObject?.objectId) === spec.poolId);
  if (matches.length !== 1 || matches[0].input.Object.SharedObject.mutable !== true) fail('The required pool was not a unique mutable transaction input.');
  const { index, input } = matches[0], shared = input.Object.SharedObject;
  units(shared.initialSharedVersion, 'shared pool version');
  const name = spec.venue === 'suidex' ? (buy ? 'swap_exact_tokens0_for_tokens1_composable' : 'swap_exact_tokens1_for_tokens0_composable')
    : spec.venue === 'turbos' ? (buy ? 'swap_b_a_with_return_' : 'swap_a_b_with_return_') : 'flash_swap';
  const types = [spec.a, spec.b, ...(spec.venue === 'turbos' ? [TURBOS_FEE] : [])].map(type);
  // Match the exact pool argument, including the typed V2 call: its Swap event
  // has no pool ID and must never be accepted by venue label alone.
  const calls = commands.filter(command => {
    const call = command.$kind === 'MoveCall' ? command.MoveCall : null;
    return call && address(call.package) === spec.package && call.module === spec.module
      && call.function === name && Array.isArray(call.typeArguments) && call.typeArguments.length === types.length
      && call.typeArguments.every((value, i) => type(value) === types[i])
      && call.arguments?.[spec.poolArgument]?.$kind === 'Input' && call.arguments[spec.poolArgument].Input === index;
  });
  if (calls.length !== 1) fail('The required pool lacks one exact typed swap call.');
  const changed = writes.filter(write => address(write.objectId) === spec.poolId);
  if (changed.length !== 1 || changed[0].inputState !== 'Exists' || changed[0].outputState !== 'ObjectWrite'
    || changed[0].inputOwner?.$kind !== 'Shared' || changed[0].outputOwner?.$kind !== 'Shared'
    || changed[0].inputOwner.Shared?.initialSharedVersion !== shared.initialSharedVersion
    || changed[0].outputOwner.Shared?.initialSharedVersion !== shared.initialSharedVersion
    || units(changed[0].outputVersion, 'written pool version') <= units(changed[0].inputVersion, 'input pool version')) {
    fail('The required pool lacks a matching finalized write.');
  }
}

function eventAmounts(event, spec, buy, owner) {
  if (address(event.sender) !== owner || address(event.packageId) !== spec.package || event.module !== spec.module) fail('The required-pool event has a foreign sender or package.');
  const data = event.json;
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('The required-pool event has no decoded data.');
  let amountIn, amountOut;
  if (spec.venue === 'cetus') {
    if (data.atob !== !buy || address(data.pool) !== spec.poolId) fail('The Cetus event direction or pool is incorrect.');
    amountIn = data.amount_in; amountOut = data.amount_out;
  } else if (spec.venue === 'suidex') {
    if (address(data.sender) !== owner
      || units(buy ? data.amount1_in : data.amount0_in, 'V2 opposite input', true) !== 0n
      || units(buy ? data.amount0_out : data.amount1_out, 'V2 opposite output', true) !== 0n) fail('The V2 event sender or direction is incorrect.');
    amountIn = buy ? data.amount0_in : data.amount1_in;
    amountOut = buy ? data.amount1_out : data.amount0_out;
  } else if (spec.venue === 'v3') {
    if (data.x_for_y !== buy || address(data.pool_id) !== spec.poolId || address(data.sender) !== owner) fail('The V3 event sender, direction or pool is incorrect.');
    amountIn = buy ? data.amount_x : data.amount_y;
    amountOut = buy ? data.amount_y : data.amount_x;
  } else {
    if (data.a_to_b !== !buy || data.is_exact_in !== true || address(data.pool) !== spec.poolId
      || address(data.recipient) !== owner) fail('The Turbos event recipient, direction or pool is incorrect.');
    amountIn = buy ? data.amount_b : data.amount_a;
    amountOut = buy ? data.amount_a : data.amount_b;
  }
  units(amountIn, 'executed pool input'); units(amountOut, 'executed pool output');
  return { amountIn, amountOut };
}

/** No partial result: every required pool must have independent positive proof. */
export function verifyTreeSwapReceiptPools({ core, owner, plan } = {}) {
  owner = address(owner);
  if (core?.status?.success !== true || core?.effects?.status?.success !== true
    || address(core?.transaction?.sender) !== owner || address(core?.transaction?.gasData?.owner) !== owner
    || !Array.isArray(core.transaction.inputs) || !Array.isArray(core.transaction.commands)
    || !Array.isArray(core.effects.changedObjects) || !Array.isArray(core.events)
    || !Array.isArray(core.balanceChanges)) fail('The required-pool transaction evidence is incomplete.');
  const pools = legsForPlan(plan).map(({ spec, leg, buy }) => {
    poolCallAndWrite(core, spec, buy);
    const events = core.events.filter(event => type(event.eventType) === type(spec.event)
      && (spec.venue === 'suidex' || (event.json?.pool ?? event.json?.pool_id) === spec.poolId));
    if (events.length !== 1) fail('The transaction must contain exactly one swap event for each required pool.');
    const amounts = eventAmounts(events[0], spec, buy, owner);
    if (amounts.amountIn !== leg.amountIn || BigInt(amounts.amountOut) < BigInt(leg.minAmountOut)) fail('The executed pool amounts do not match the reviewed allocation.');
    return { venue: spec.venue, poolId: spec.poolId, eventCount: 1, ...amounts };
  });
  let amountOut = 0n;
  for (const change of core.balanceChanges) {
    if (address(change.address) !== owner || type(change.coinType) !== type(plan.tokenOut)) continue;
    if (typeof change.amount !== 'string' || !/^-?(0|[1-9]\d*)$/.test(change.amount)) fail('The receipt output balance is invalid.');
    amountOut += BigInt(change.amount);
  }
  // Sell output balance includes gas. The receipt output is the swap's gross
  // SUI output, matching inspectSplitSimulation and the per-pool event amounts.
  if (type(plan.tokenOut) === type(SUI_TYPE)) {
    const gas = core.effects.gasUsed;
    amountOut += units(gas?.computationCost, 'computation gas', true)
      + units(gas?.storageCost, 'storage gas', true) - units(gas?.storageRebate, 'storage rebate', true);
  }
  return validateTreeReceiptPoolVerification({ schemaVersion: 1, complete: true, pools },
    { plan, amountOut: amountOut.toString() });
}
