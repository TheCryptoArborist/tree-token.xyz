import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Transaction } from '@mysten/sui/transactions';
import { bcs } from '@mysten/sui/bcs';
import { normalizeStructTag, normalizeSuiAddress } from '@mysten/sui/utils';
import { Casting, Pool, type PoolObject } from 'aftermath-ts-sdk';
import { SUI_TYPE, TREE_TYPE, validateSwapRequest, type SwapQuoteRequest } from './tree-swap-route.ts';
import { CETUS_CLMM_PACKAGE, CETUS_TREE_POOL_ID } from './cetus-tree-constants.ts';
import type { Coverage, PreviewRoute, QuoteContext, QuoteSet } from './tree-split-types.ts';

// These pools, type origins, fees and LP types were checked through mainnet gRPC.
// Quote math: Cetus's on-chain fetcher, SuiDex's library::get_amount_out formula,
// and a read-only simulation of the exact allowlisted Aftermath swap. The pinned
// Aftermath SDK is used only for spot prices: its protocol-fee constant is stale.
// No remote PTB or arbitrary package/function is accepted as an instruction.
export const BOOM_TYPE = '0x3766e534b5dc6cdb7defd998debf19f72565f4a7b8224e36b050f690b71a8819::boom::BOOM';
export const SHOCK_TYPE = '0x2fbed1da424da88f0bd56fab2d1a29a67c06bc1dc72c86428b40a1e5ce312941::shock::SHOCK';
export const CETUS_BOOM_POOL = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
export const SUIDEX_SHOCK_POOL = '0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158';
export const SUIDEX_V2_TYPE_ORIGIN = '0xbfac5e1c6bf6ef29b12f7723857695fd2f4da9a11a7d88162c15e9124c243a4a';
export const AFTERMATH_TYPE_ORIGIN = '0xefe170ec0be4d762196bedecd7a065816576198a6527c99282a2551aaa7da38c';
export const AFTERMATH_DAO_TYPE_ORIGIN = '0x6f60a091637054e23915b8745c0c0d47b1d49618ee3435b5f68eccf6a44fb53d';
export const AFTERMATH_BOOM_POOL = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
export const AFTERMATH_BOOM_UNDERLYING = '0x2eb0b762b9625ddb82b296542662c74d297cfc508e04523f69f3ebf73c372334';
export const AFTERMATH_SHOCK_POOL = '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53';
export const AFTERMATH_BOOM_LP = '0x46b50c5f465a07a429a38d45f37fa6f544e38a108004e7bb3227aa2975cf911d::af_lp::AF_LP';
export const AFTERMATH_SHOCK_LP = '0x3d78eae7fda5affb7139ddb6447b4384117f6d45572c31e45e216d9e81f7ce2c::af_lp::AF_LP';
export const AFTERMATH_SWAP_PACKAGE = '0xe52057ba34734150ec14b6be4c7710a2ddf46dae5a962333617cf5cba8f8b9cf';
export const AFTERMATH_DAO_SWAP_PACKAGE = '0x0fb6a41e8bfc63d729b059e05ebc3f5720646a4af381a8a104d2de25064ed8c6';
export const AFTERMATH_PROTOCOL_VAULT = '0xf194d9b1bcad972e45a7dd67dd49b3ee1e3357a00a50850c52cd51bb450e13b4';
export const AFTERMATH_PROTOCOL_VAULT_TYPE = '0x2d9316f1f1a95f6d7c85a4e690ef7c359e6649773ef2c37ad7d9857adb6bef06::vault::ProtocolFeeVault';
const AFTERMATH_SWAP_EVENT = '0xc4049b2d1cc0f6e017fda8260e4377cecd236bd7f56a54fee120816e72e2e0dd::events::SwapEventV2';
const AFTERMATH_DEPLOYMENT = Object.freeze({
  daoVersion: '0xb4bfb0f917f12ad2a772bea9b4f22431f6f5f9653162c3ae6fae5b99b21392b7',
  registry: '0xfcc774493db2c45c79f688f88d28023a3e7d98e4ee9f48bbf5c7990f651577ae',
  treasury: '0x28e499dff5e864a2eafe476269a4f5035f1c16f338da7be18b103499abf271ce',
  insurance: '0xf0c40d67b078000e18032334c3325c47b9ec9f3d9ae4128be820d54663d14e3b',
  referral: '0x35d35b0e5b177593d8c3a801462485572fc30861e6ce96a55af6dc4730709278',
});
// Current SDK 1.4.12 and official @cetuspackages MVR records agree on these
// deployments. Older v14 calls still exist but config version 15 retires them.
export const CETUS_SWAP_PACKAGE = '0x276cc3060ce52f746c711627dcc72fb859d75f0f31f6a0ed4cfe0ff32c7fdacd';
export const CETUS_QUOTE_PACKAGE = '0x664e941873ab88f2564ee7a4b1367d4bea554d0a6a6a7328142c02b5fc82fc78';
export const CETUS_GLOBAL_CONFIG = '0xdaa46292632c3c4d8f31f23ea0f9b36a28ff3677e9684980e4438403a67a3d8f';
const CETUS_SWAP_VERSION = 16n;

const CETUS_RESULT_TYPE = '0x996c4d9480708fb8b92aa7acf819fb0497b5ec8e65ba06601cae2fb6db3312c3::fetcher_script::CalculatedSwapResultEvent';
const FIXED_ONE = 1_000_000_000_000_000_000n;
const U64_MAX = (1n << 64n) - 1n;
const QUOTE_SENDER = normalizeSuiAddress('0x1');
const STATE_TTL_MS = 5_000;
const OBSERVATION_MAX_AGE_MS = 30_000;
const MAX_QUOTE_CACHE = 64;
const Q64 = 18_446_744_073_709_551_616;

type Json = Record<string, unknown>;
export type ExternalPoolObject = {
  objectId: string;
  type: string;
  json?: unknown;
  owner?: { $kind?: string; ObjectOwner?: string; Shared?: unknown };
};
type CetusSpec = { id: string; coinA: string; coinB: string; feeRate: number; tickSpacing: number };
export type CetusReadRequest = CetusSpec & { aToB: boolean; amountIn: string };
export type AftermathReadRequest = {
  pairId: string; underlyingPoolId: string; lpCoinType: string;
  coinInType: string; coinOutType: string; amountIn: string; isDao: boolean;
};
export type ExternalQuoteDependencies = {
  getObject: (objectId: string, context?: QuoteContext) => Promise<ExternalPoolObject>;
  simulateCetus: (request: CetusReadRequest, context?: QuoteContext) => Promise<unknown>;
  simulateAftermath: (request: AftermathReadRequest, context?: QuoteContext) => Promise<unknown>;
  now?: () => number;
};

const CETUS_TREE: CetusSpec = { id: CETUS_TREE_POOL_ID, coinA: TREE_TYPE, coinB: SUI_TYPE, feeRate: 2500, tickSpacing: 60 };
const CETUS_BOOM: CetusSpec = { id: CETUS_BOOM_POOL, coinA: BOOM_TYPE, coinB: SUI_TYPE, feeRate: 10000, tickSpacing: 200 };

function record(value: unknown): Json {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Missing on-chain quote data.');
  return value as Json;
}

function exactType(left: unknown, right: string): boolean {
  // Move identifiers are case-sensitive. Normalize addresses, never identifiers.
  try { return normalizeStructTag(String(left)) === normalizeStructTag(right); } catch { return false; }
}

function sameId(left: unknown, right: string): boolean {
  return typeof left === 'string' && /^0x[0-9a-fA-F]{1,64}$/.test(left) && normalizeSuiAddress(left) === normalizeSuiAddress(right);
}

function raw(value: unknown, label: string, zero = false): bigint {
  const text = String(value ?? '');
  if (!/^\d+$/.test(text)) throw new Error(`Invalid ${label}.`);
  const amount = BigInt(text);
  if (!zero && amount === 0n) throw new Error(`${label} is zero.`);
  return amount;
}

function coinAmount(value: unknown, label: string): bigint {
  const result = raw(value, label);
  if (result > U64_MAX) throw new Error(`${label} exceeds a Sui coin balance.`);
  return result;
}

function assertObject(object: ExternalPoolObject, id: string, type: string, shared = true): Json {
  if (!sameId(object.objectId, id) || !exactType(object.type, type)) throw new Error('Allowlisted pool identity or coin types changed.');
  if (shared && object.owner?.$kind !== 'Shared') throw new Error('The allowlisted pool is not shared.');
  const json = record(object.json);
  if (!sameId(json.id, id)) throw new Error('Pool fields identify a different object.');
  return json;
}

function minimum(amount: bigint, slippageBps: number): string {
  return (amount - amount * BigInt(slippageBps) / 10_000n).toString();
}

function impact(input: string, output: bigint, spotOutputPerInput: number): number {
  const ideal = Number(input) * spotOutputPerInput;
  if (!Number.isFinite(ideal) || ideal <= 0) throw new Error('A valid whole-route spot comparison is unavailable.');
  return Math.max(0, Math.min(100, (1 - Number(output) / ideal) * 100));
}

function route(fields: Omit<PreviewRoute, 'minAmountOut' | 'priceImpactTier' | 'gasEstimate'>, slippageBps: number): PreviewRoute {
  const amount = coinAmount(fields.amountOut, 'quoted output');
  return {
    ...fields,
    minAmountOut: minimum(amount, slippageBps),
    priceImpactTier: fields.priceImpactPercent > 5 ? 'high' : fields.priceImpactPercent > 1 ? 'medium' : 'low',
    // A view-call's gas is not swap gas. The complete assembled PTB is simulated
    // for gas before review; absent that result, do not claim a zero-cost path.
    gasEstimate: null,
  };
}

export function parseCetusExactInputResult(result: unknown, request: CetusReadRequest): { amountOut: bigint; feeAmount: bigint } {
  const envelope = record(result);
  if (envelope.$kind !== 'Transaction') throw new Error('Cetus quote simulation failed.');
  const transaction = record(envelope.Transaction);
  if (record(transaction.status).success !== true) throw new Error('Cetus quote simulation did not succeed.');
  const matches = (Array.isArray(transaction.events) ? transaction.events : []).map(record).filter((event) =>
    sameId(event.packageId, CETUS_QUOTE_PACKAGE) && event.module === 'fetcher_script' && exactType(event.eventType, CETUS_RESULT_TYPE));
  if (matches.length !== 1) throw new Error('Cetus returned an unexpected number or identity of quote events.');
  const data = record(record(matches[0].json).data);
  if (data.is_exceed !== false || raw(data.fee_rate, 'Cetus fee rate') !== BigInt(request.feeRate)) throw new Error('Cetus pool fee changed or this amount exceeds its liquidity.');
  const amountIn = raw(data.amount_in, 'Cetus net input', true);
  const feeAmount = raw(data.fee_amount, 'Cetus input fee', true);
  // amount_in is net of the input fee. Never decode the first u64 as output.
  if (amountIn + feeAmount !== BigInt(request.amountIn)) throw new Error('Cetus did not quote the entire requested input.');
  const amountOut = coinAmount(data.amount_out, 'Cetus output');
  raw(data.after_sqrt_price, 'Cetus end price');
  return { amountOut, feeAmount };
}

export function validateAftermathPool(poolObject: ExternalPoolObject, wrapper?: ExternalPoolObject): PoolObject {
  const isBoom = Boolean(wrapper);
  const poolId = isBoom ? AFTERMATH_BOOM_UNDERLYING : AFTERMATH_SHOCK_POOL;
  const lpType = isBoom ? AFTERMATH_BOOM_LP : AFTERMATH_SHOCK_LP;
  const partner = isBoom ? BOOM_TYPE : SHOCK_TYPE;
  const json = assertObject(poolObject, poolId, `${AFTERMATH_TYPE_ORIGIN}::pool::Pool<${lpType}>`, !isBoom);
  if (isBoom && poolObject.owner?.$kind !== 'ObjectOwner') throw new Error('The DAO pool underlying object has unexpected ownership.');
  const typeNames = Array.isArray(json.type_names) ? json.type_names.map((type) => `0x${String(type).replace(/^0x/, '')}`) : [];
  if (typeNames.length !== 2 || !exactType(typeNames[0], partner) || !exactType(typeNames[1], TREE_TYPE)) throw new Error('Aftermath returned different pool assets.');
  const vectors = ['weights', 'normalized_balances', 'decimal_scalars', 'fees_swap_in', 'fees_swap_out', 'fees_deposit', 'fees_withdraw'];
  if (vectors.some((key) => !Array.isArray(json[key]) || (json[key] as unknown[]).length !== 2)) throw new Error('Aftermath pool vectors are incomplete.');
  const decimals = typeof json.coin_decimals === 'string'
    ? [...Buffer.from(json.coin_decimals, 'base64')]
    : Array.isArray(json.coin_decimals) ? json.coin_decimals : [];
  if (decimals.length !== 2 || decimals.some((value) => value !== 6)) throw new Error('Aftermath partner/TREE decimals changed.');
  if (raw(json.flatness, 'Aftermath flatness', true) !== 0n) throw new Error('Aftermath pool curve changed.');
  const expectedWeights = isBoom ? [500_000_000_000_000_000n, 500_000_000_000_000_000n] : [498_000_000_000_000_000n, 502_000_000_000_000_000n];
  for (let index = 0; index < 2; index += 1) {
    if (raw((json.weights as unknown[])[index], 'Aftermath weight') !== expectedWeights[index]) throw new Error('Aftermath pool weights changed.');
    if (raw((json.decimal_scalars as unknown[])[index], 'Aftermath decimal scalar') !== FIXED_ONE) throw new Error('Aftermath pool decimal scale changed.');
    if (raw((json.fees_swap_in as unknown[])[index], 'Aftermath input fee', true) !== 100_000_000_000_000n
      || raw((json.fees_swap_out as unknown[])[index], 'Aftermath output fee', true) !== 0n) throw new Error('Aftermath pool trading fee changed.');
    const balance = raw((json.normalized_balances as unknown[])[index], 'Aftermath reserve') / FIXED_ONE;
    coinAmount(balance.toString(), 'Aftermath reserve');
  }
  const pool = Casting.pools.poolObjectFromSuiObject(poolObject as Parameters<typeof Casting.pools.poolObjectFromSuiObject>[0]);
  if (wrapper) {
    const dao = assertObject(wrapper, AFTERMATH_BOOM_POOL, `${AFTERMATH_DAO_TYPE_ORIGIN}::pool::DaoFeePool<${lpType}>`);
    if (!sameId(dao.pool_id, AFTERMATH_BOOM_UNDERLYING) || raw(dao.fee_bps, 'Aftermath DAO fee', true) !== 200n) throw new Error('Aftermath DAO wrapper pool or 2% fee changed.');
    if (typeof dao.fee_recipient !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(dao.fee_recipient)) throw new Error('Invalid Aftermath DAO fee recipient.');
    pool.daoFeePoolObject = { objectId: AFTERMATH_BOOM_POOL, objectType: wrapper.type, feeBps: 200n, feeRecipient: dao.fee_recipient };
  }
  return pool;
}

export function parseAftermathExactInputResult(result: unknown, request: AftermathReadRequest): bigint {
  const envelope = record(result);
  if (envelope.$kind !== 'Transaction') throw new Error('Aftermath quote simulation failed.');
  const transaction = record(envelope.Transaction);
  if (record(transaction.status).success !== true) throw new Error('Aftermath quote simulation did not succeed.');
  const matches = (Array.isArray(transaction.events) ? transaction.events : []).map(record).filter((event) =>
    sameId(event.packageId, request.isDao ? AFTERMATH_DAO_SWAP_PACKAGE : AFTERMATH_SWAP_PACKAGE)
    && event.module === 'swap' && exactType(event.eventType, AFTERMATH_SWAP_EVENT));
  if (matches.length !== 1) throw new Error('Aftermath returned an unexpected number or identity of swap events.');
  const data = record(matches[0].json);
  const single = (value: unknown) => {
    if (!Array.isArray(value) || value.length !== 1) throw new Error('Aftermath returned an unexpected multi-asset swap.');
    return value[0];
  };
  if (!sameId(data.pool_id, request.underlyingPoolId) || !sameId(data.issuer, QUOTE_SENDER) || data.referrer !== null
    || !exactType(`0x${String(single(data.types_in)).replace(/^0x/, '')}`, request.coinInType)
    || !exactType(`0x${String(single(data.types_out)).replace(/^0x/, '')}`, request.coinOutType)) throw new Error('Aftermath swap event does not match the requested pool or assets.');
  const netInput = coinAmount(single(data.amounts_in), 'Aftermath net input');
  if (netInput > coinAmount(request.amountIn, 'Aftermath input')) throw new Error('Aftermath net input exceeds the requested amount.');
  const amountOut = coinAmount(single(data.amounts_out), 'Aftermath output');
  const changes = (Array.isArray(transaction.balanceChanges) ? transaction.balanceChanges : []).map(record).filter((change) =>
    sameId(change.address, QUOTE_SENDER) && exactType(change.coinType, request.coinOutType));
  if (changes.length !== 1 || coinAmount(changes[0].amount, 'Aftermath output balance') !== amountOut) throw new Error('Aftermath event output does not match the simulated output coin.');
  return amountOut;
}

function protocolFeeFromVault(object: ExternalPoolObject): bigint {
  const json = assertObject(object, AFTERMATH_PROTOCOL_VAULT, AFTERMATH_PROTOCOL_VAULT_TYPE);
  const percentages = record(json.fee_percentages);
  const total = raw(percentages.total_protocol_fee, 'Aftermath protocol fee', true);
  if (total >= FIXED_ONE) throw new Error('Aftermath protocol fee is invalid.');
  return total;
}

function bounded<T>(operation: Promise<T>, message: string, signal?: AbortSignal): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  let onAbort: (() => void) | undefined;
  const abort = new Promise<never>((_, reject) => {
    if (!signal) return;
    onAbort = () => reject(signal.reason ?? new Error('External quote collection was aborted.'));
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  });
  return Promise.race([operation, abort, new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), 12_000);
  })]).finally(() => {
    clearTimeout(timer!);
    if (onAbort) signal!.removeEventListener('abort', onAbort);
  });
}

/** One shared capacity limit; queued work keeps its own request cancellation. */
export function createExternalSimulationQueue() {
  let active = 0;
  const queue: Array<{ start: () => void; cancel: () => void; signal?: AbortSignal }> = [];
  return async function simulate<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    if (active >= 3) {
      if (queue.length >= 24) throw new Error('External quote capacity is busy; retry shortly.');
      await new Promise<void>((resolve, reject) => {
        const entry = { signal, start: () => {
          signal?.removeEventListener('abort', entry.cancel); resolve();
        }, cancel: () => {
          const index = queue.indexOf(entry);
          if (index >= 0) queue.splice(index, 1);
          signal?.removeEventListener('abort', entry.cancel);
          reject(signal?.reason ?? new Error('External quote collection was aborted.'));
        } };
        queue.push(entry); signal?.addEventListener('abort', entry.cancel, { once: true });
      });
    } else active += 1;
    try {
      signal?.throwIfAborted();
      return await bounded(operation(), 'External quote simulation timed out.', signal);
    }
    finally {
      const next = queue.shift();
      if (next) next.start();
      else active -= 1;
    }
  };
}

function defaultDependencies(): ExternalQuoteDependencies {
  const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
  const simulate = createExternalSimulationQueue();
  const rpcSignal = (context?: QuoteContext) => context?.signal
    ? AbortSignal.any([context.signal, AbortSignal.timeout(11_500)]) : AbortSignal.timeout(11_500);
  return {
    getObject: async (objectId, context) => {
      context?.signal?.throwIfAborted();
      const { object } = await bounded(client.getObject({ objectId, include: { json: true }, signal: rpcSignal(context) }), 'Pool read timed out.', context?.signal);
      return object;
    },
    simulateCetus: (request, context) => simulate(async () => {
        const tx = new Transaction();
        tx.setSender(QUOTE_SENDER);
        tx.moveCall({
          target: `${CETUS_QUOTE_PACKAGE}::fetcher_script::calculate_swap_result`,
          typeArguments: [request.coinA, request.coinB],
          arguments: [tx.object(request.id), tx.pure.bool(request.aToB), tx.pure.bool(true), tx.pure.u64(request.amountIn)],
        });
        return client.simulateTransaction({
          transaction: tx, checksEnabled: false, doGasSelection: false, include: { events: true }, signal: rpcSignal(context),
        });
    }, context?.signal),
    simulateAftermath: (request, context) => simulate(async () => {
      const tx = new Transaction();
      tx.setSender(QUOTE_SENDER);
      // Simulation-only synthetic Balance: no account/coin lookup or submission.
      // The real allowlisted swap consumes the entire exact input and prices the
      // current protocol, DAO and pool fees in their contract-defined order.
      const input = tx.moveCall({ target: '0x2::coin::from_balance', typeArguments: [request.coinInType],
        arguments: [tx.pure(bcs.u64().serialize(request.amountIn))] });
      const prefix = [tx.object(request.pairId)];
      if (request.isDao) prefix.push(tx.object(AFTERMATH_DEPLOYMENT.daoVersion));
      const output = tx.moveCall({
        target: `${request.isDao ? AFTERMATH_DAO_SWAP_PACKAGE : AFTERMATH_SWAP_PACKAGE}::swap::swap_exact_in`,
        typeArguments: [request.lpCoinType, request.coinInType, request.coinOutType],
        arguments: [...prefix, ...[AFTERMATH_DEPLOYMENT.registry, AFTERMATH_PROTOCOL_VAULT, AFTERMATH_DEPLOYMENT.treasury,
          AFTERMATH_DEPLOYMENT.insurance, AFTERMATH_DEPLOYMENT.referral].map((id) => tx.object(id)), input, tx.pure.u64(1), tx.pure.u64(FIXED_ONE)],
      });
      tx.transferObjects([output], QUOTE_SENDER);
      return client.simulateTransaction({ transaction: tx, checksEnabled: false, doGasSelection: false,
        include: { events: true, balanceChanges: true }, signal: rpcSignal(context) });
    }, context?.signal),
  };
}

type Observation = { earliest: number };
type CachedObservation<T> = { observedAt: number; expiresAt: number; promise: Promise<T> };

function createExternalQuoteSession(dependencies: ExternalQuoteDependencies, context: QuoteContext = {}) {
  const now = dependencies.now || Date.now;
  const states = new Map<string, CachedObservation<ExternalPoolObject>>();
  const simulations = new Map<string, CachedObservation<unknown>>();
  function observe(observation: Observation, observedAt: number) { observation.earliest = Math.min(observation.earliest, observedAt); }
  function getObject(id: string, observation: Observation): Promise<ExternalPoolObject> {
    context.signal?.throwIfAborted();
    const cached = states.get(id);
    if (cached && cached.expiresAt > now()) { observe(observation, cached.observedAt); return cached.promise; }
    const observedAt = now(); observe(observation, observedAt);
    const promise = dependencies.getObject(id, context).catch((error) => {
      if (states.get(id)?.promise === promise) states.delete(id); throw error;
    });
    states.set(id, { observedAt, expiresAt: observedAt + STATE_TTL_MS, promise });
    return promise;
  }
  function simulateCetus(request: CetusReadRequest, observation: Observation): Promise<unknown> {
    context.signal?.throwIfAborted();
    const key = `cetus:${request.id}:${request.aToB}:${request.amountIn}`;
    const cached = simulations.get(key);
    if (cached && cached.expiresAt > now()) { observe(observation, cached.observedAt); return cached.promise; }
    if (simulations.size >= MAX_QUOTE_CACHE) simulations.delete(simulations.keys().next().value!);
    const observedAt = now(); observe(observation, observedAt);
    const promise = dependencies.simulateCetus(request, context).catch((error) => {
      if (simulations.get(key)?.promise === promise) simulations.delete(key); throw error;
    });
    simulations.set(key, { observedAt, expiresAt: observedAt + STATE_TTL_MS, promise });
    return promise;
  }
  function simulateAftermath(request: AftermathReadRequest, observation: Observation): Promise<unknown> {
    context.signal?.throwIfAborted();
    const key = `aftermath:${request.pairId}:${request.coinInType}:${request.amountIn}`;
    const cached = simulations.get(key);
    if (cached && cached.expiresAt > now()) { observe(observation, cached.observedAt); return cached.promise; }
    if (simulations.size >= MAX_QUOTE_CACHE) simulations.delete(simulations.keys().next().value!);
    const observedAt = now(); observe(observation, observedAt);
    const promise = dependencies.simulateAftermath(request, context).catch((error) => {
      if (simulations.get(key)?.promise === promise) simulations.delete(key); throw error;
    });
    simulations.set(key, { observedAt, expiresAt: observedAt + STATE_TTL_MS, promise });
    return promise;
  }
  async function cetus(spec: CetusSpec, tokenIn: string, tokenOut: string, amountIn: string, slippageBps: number, observation: Observation): Promise<PreviewRoute> {
    const [object, configObject] = await Promise.all([getObject(spec.id, observation), getObject(CETUS_GLOBAL_CONFIG, observation)]);
    const config = assertObject(configObject, CETUS_GLOBAL_CONFIG, `${CETUS_CLMM_PACKAGE}::config::GlobalConfig`);
    if (raw(config.package_version, 'Cetus active package version') > CETUS_SWAP_VERSION) throw new Error('The reviewed Cetus swap deployment is retired or the protocol is paused.');
    const json = assertObject(object, spec.id, `${CETUS_CLMM_PACKAGE}::pool::Pool<${spec.coinA},${spec.coinB}>`);
    if (json.is_pause !== false || Number(json.tick_spacing) !== spec.tickSpacing || raw(json.fee_rate, 'Cetus fee') !== BigInt(spec.feeRate)) throw new Error('Cetus pool is paused or its fee tier changed.');
    raw(json.liquidity, 'Cetus active liquidity');
    const sqrt = raw(json.current_sqrt_price, 'Cetus spot price');
    const aToB = exactType(tokenIn, spec.coinA);
    if (!exactType(tokenIn, aToB ? spec.coinA : spec.coinB) || !exactType(tokenOut, aToB ? spec.coinB : spec.coinA)) throw new Error('Wrong Cetus route direction.');
    const read = { ...spec, aToB, amountIn };
    const { amountOut, feeAmount } = parseCetusExactInputResult(await simulateCetus(read, observation), read);
    const rawBPerA = (Number(sqrt) / Q64) ** 2;
    const spotOutputPerInput = aToB ? rawBPerA : 1 / rawBPerA;
    return route({
      id: `cetus:${spec.id}`, type: 'direct', venue: 'cetus', venueLabel: 'Cetus', executionKind: 'cetus-direct',
      pairId: spec.id, poolIds: [spec.id], tokenIn, tokenOut, amountIn, amountOut: amountOut.toString(),
      priceImpactPercent: impact(amountIn, amountOut, spotOutputPerInput), feePercent: spec.feeRate / 10_000,
      coinAType: spec.coinA, coinBType: spec.coinB, aToB,
      adapterData: { spotOutputPerInput, feeAmount: feeAmount.toString(), feeRate: spec.feeRate, tickSpacing: spec.tickSpacing, poolVersion: String((object as unknown as Json).version || '') },
    }, slippageBps);
  }
  async function shockBridge(tokenIn: string, tokenOut: string, amountIn: string, slippageBps: number, observation: Observation): Promise<PreviewRoute> {
    const object = await getObject(SUIDEX_SHOCK_POOL, observation);
    const json = assertObject(object, SUIDEX_SHOCK_POOL, `${SUIDEX_V2_TYPE_ORIGIN}::pair::Pair<${SUI_TYPE},${SHOCK_TYPE}>`);
    const aToB = exactType(tokenIn, SUI_TYPE);
    if (!exactType(tokenIn, aToB ? SUI_TYPE : SHOCK_TYPE) || !exactType(tokenOut, aToB ? SHOCK_TYPE : SUI_TYPE)) throw new Error('Wrong SuiDex SHOCK bridge direction.');
    const reserve0 = raw(json.reserve0, 'SuiDex SUI reserve');
    const reserve1 = raw(json.reserve1, 'SuiDex SHOCK reserve');
    if (reserve0 !== raw(json.balance0, 'SuiDex SUI balance') || reserve1 !== raw(json.balance1, 'SuiDex SHOCK balance')) throw new Error('SuiDex reserves need synchronization.');
    const input = coinAmount(amountIn, 'SuiDex input');
    if (input < 1000n) throw new Error('SuiDex input is below its minimum trade size.');
    const [reserveIn, reserveOut] = aToB ? [reserve0, reserve1] : [reserve1, reserve0];
    const inputAfterFee = input * 9970n;
    const amountOut = inputAfterFee * reserveOut / (reserveIn * 10_000n + inputAfterFee);
    if (amountOut === 0n || reserveOut - amountOut < 1000n) throw new Error('SuiDex SHOCK bridge has insufficient liquidity.');
    const spotOutputPerInput = Number(reserveOut) / Number(reserveIn);
    return route({
      id: `suidex:${SUIDEX_SHOCK_POOL}`, type: 'direct', venue: 'suidex', venueLabel: 'SuiDex V2', executionKind: 'suidex-v2-direct',
      pairId: SUIDEX_SHOCK_POOL, poolIds: [SUIDEX_SHOCK_POOL], tokenIn, tokenOut, amountIn, amountOut: amountOut.toString(),
      priceImpactPercent: impact(amountIn, amountOut, spotOutputPerInput), feePercent: 0.3,
      coinAType: SUI_TYPE, coinBType: SHOCK_TYPE, aToB, adapterData: { spotOutputPerInput },
    }, slippageBps);
  }
  async function aftermath(partner: typeof BOOM_TYPE | typeof SHOCK_TYPE, tokenIn: string, tokenOut: string, amountIn: string, slippageBps: number, observation: Observation): Promise<PreviewRoute> {
    const isBoom = partner === BOOM_TYPE;
    const pairId = isBoom ? AFTERMATH_BOOM_POOL : AFTERMATH_SHOCK_POOL;
    const [object, wrapper, vault] = await Promise.all([
      getObject(isBoom ? AFTERMATH_BOOM_UNDERLYING : AFTERMATH_SHOCK_POOL, observation),
      isBoom ? getObject(AFTERMATH_BOOM_POOL, observation) : Promise.resolve(undefined),
      getObject(AFTERMATH_PROTOCOL_VAULT, observation),
    ]);
    const snapshot = validateAftermathPool(object, wrapper);
    const pool = new Pool(snapshot);
    const inType = Object.keys(snapshot.coins).find((type) => exactType(type, tokenIn));
    const outType = Object.keys(snapshot.coins).find((type) => exactType(type, tokenOut));
    if (!inType || !outType || inType === outType) throw new Error('Wrong Aftermath route direction.');
    const protocolFee = protocolFeeFromVault(vault);
    const read = { pairId, underlyingPoolId: snapshot.objectId, lpCoinType: snapshot.lpCoinType,
      coinInType: inType, coinOutType: outType, amountIn, isDao: isBoom };
    const amountOut = parseAftermathExactInputResult(await simulateAftermath(read, observation), read);
    const spotOutputPerInput = 1 / pool.getSpotPrice({ coinInType: inType, coinOutType: outType, withFees: false });
    const feeIn = snapshot.coins[inType].tradeFeeIn;
    const feeOut = snapshot.coins[outType].tradeFeeOut;
    const daoFeeBps = isBoom ? 200 : 0;
    const feePercent = (1 - (1 - Number(feeIn) / Number(FIXED_ONE)) * (1 - Number(feeOut) / Number(FIXED_ONE)) * (1 - daoFeeBps / 10_000) * (1 - Number(protocolFee) / Number(FIXED_ONE))) * 100;
    return route({
      id: `aftermath:${pairId}`, type: 'direct', venue: 'aftermath', venueLabel: 'Aftermath', executionKind: isBoom ? 'aftermath-dao-direct' : 'aftermath-direct',
      pairId, poolIds: [pairId], tokenIn, tokenOut, amountIn, amountOut: amountOut.toString(),
      priceImpactPercent: impact(amountIn, amountOut, spotOutputPerInput), feePercent,
      coinAType: partner, coinBType: TREE_TYPE,
      adapterData: {
        spotOutputPerInput, lpCoinType: snapshot.lpCoinType, underlyingPoolId: snapshot.objectId,
        ...(isBoom ? { daoFeePoolId: AFTERMATH_BOOM_POOL, daoFeeBps } : {}),
        poolFeeIn: feeIn.toString(), poolFeeOut: feeOut.toString(), protocolFeePercent: Number(protocolFee) / Number(FIXED_ONE) * 100,
        quoteSource: 'native-allowlisted-swap-simulation',
      },
    }, slippageBps);
  }
  async function partnerRoute(partner: typeof BOOM_TYPE | typeof SHOCK_TYPE, request: SwapQuoteRequest, observation: Observation): Promise<PreviewRoute> {
    const buying = exactType(request.tokenIn, SUI_TYPE);
    const bridge = partner === BOOM_TYPE
      ? (input: string, output: string, amount: string) => cetus(CETUS_BOOM, input, output, amount, request.slippageBps, observation)
      : (input: string, output: string, amount: string) => shockBridge(input, output, amount, request.slippageBps, observation);
    const first = buying
      ? await bridge(SUI_TYPE, partner, request.amountIn)
      : await aftermath(partner, TREE_TYPE, partner, request.amountIn, request.slippageBps, observation);
    const second = buying
      ? await aftermath(partner, partner, TREE_TYPE, first.amountOut, request.slippageBps, observation)
      : await bridge(partner, SUI_TYPE, first.amountOut);
    const amountOut = coinAmount(second.amountOut, 'whole route output');
    const spotOutputPerInput = Number(first.adapterData?.spotOutputPerInput) * Number(second.adapterData?.spotOutputPerInput);
    const feePercent = (1 - (1 - first.feePercent / 100) * (1 - second.feePercent / 100)) * 100;
    const isBoom = partner === BOOM_TYPE;
    return route({
      id: isBoom ? 'aftermath-boom' : 'aftermath-shock', type: 'multi-hop', venue: 'aftermath',
      venueLabel: isBoom ? 'Cetus + Aftermath via BOOM' : 'SuiDex V2 + Aftermath via SHOCK', executionKind: 'tree-multi-hop',
      pairId: isBoom ? AFTERMATH_BOOM_POOL : AFTERMATH_SHOCK_POOL, poolIds: [first.pairId, second.pairId],
      tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn, amountOut: amountOut.toString(),
      priceImpactPercent: impact(request.amountIn, amountOut, spotOutputPerInput), feePercent,
      coinAType: null, coinBType: null, hops: [first, second], adapterData: { partnerType: partner, spotOutputPerInput },
    }, request.slippageBps);
  }
  return async (requestInput: SwapQuoteRequest): Promise<QuoteSet> => {
    context.signal?.throwIfAborted();
    // Reject a module/struct case mismatch before the legacy validator normalizes it.
    if (!((exactType(requestInput.tokenIn, SUI_TYPE) && exactType(requestInput.tokenOut, TREE_TYPE))
      || (exactType(requestInput.tokenIn, TREE_TYPE) && exactType(requestInput.tokenOut, SUI_TYPE)))) throw new Error('Only the exact SUI/TREE coin types are supported.');
    const request = validateSwapRequest(requestInput);
    coinAmount(request.amountIn, 'swap input');
    // Timestamps are taken before the read/queue wait, conservatively retaining
    // the original age of reused observations rather than rejuvenating a cache.
    const observation = { earliest: now() };
    const candidates = [
      { id: 'cetus-tree', venue: 'cetus', label: 'Cetus TREE/SUI', poolIds: [CETUS_TREE_POOL_ID], quote: () => cetus(CETUS_TREE, request.tokenIn, request.tokenOut, request.amountIn, request.slippageBps, observation) },
      { id: 'aftermath-boom', venue: 'aftermath', label: 'Aftermath via BOOM', poolIds: [CETUS_BOOM_POOL, AFTERMATH_BOOM_POOL], quote: () => partnerRoute(BOOM_TYPE, request, observation) },
      { id: 'aftermath-shock', venue: 'aftermath', label: 'Aftermath via SHOCK', poolIds: [SUIDEX_SHOCK_POOL, AFTERMATH_SHOCK_POOL], quote: () => partnerRoute(SHOCK_TYPE, request, observation) },
    ];
    const results = await Promise.allSettled(candidates.map((candidate) => candidate.quote()));
    context.signal?.throwIfAborted();
    const routes: PreviewRoute[] = [];
    const coverage: Coverage[] = [];
    results.forEach((result, index) => {
      const { quote: _, ...candidate } = candidates[index];
      if (result.status === 'fulfilled') {
        routes.push({ ...result.value, id: candidate.id });
        coverage.push({ ...candidate, status: 'available' });
      } else {
        coverage.push({ ...candidate, status: 'unavailable', reason: String(result.reason instanceof Error ? result.reason.message : 'Quote unavailable').slice(0, 220) });
      }
    });
    return { routes, coverage, expiresAt: new Date(observation.earliest + OBSERVATION_MAX_AGE_MS).toISOString() };
  };
}

export function createExternalTreeQuoteProvider(dependencies: ExternalQuoteDependencies) {
  const shared = createExternalQuoteSession(dependencies);
  const sessions = new WeakMap<AbortSignal, ReturnType<typeof createExternalQuoteSession>>();
  return async (request: SwapQuoteRequest, context: QuoteContext = {}): Promise<QuoteSet> => {
    const signal = context.signal;
    signal?.throwIfAborted();
    if (!signal) return shared(request);
    let session = sessions.get(signal);
    if (!session) {
      session = createExternalQuoteSession(dependencies, { signal });
      sessions.set(signal, session);
      signal.addEventListener('abort', () => sessions.delete(signal), { once: true });
    }
    // Related grid rows share their request's cache. Independent requests never
    // inherit a cancellable promise owned by another caller's AbortSignal.
    return session(request);
  };
}

let provider: ReturnType<typeof createExternalTreeQuoteProvider> | undefined;
export async function quoteExternalTreeRoutes(request: SwapQuoteRequest, context?: QuoteContext): Promise<QuoteSet> {
  provider ||= createExternalTreeQuoteProvider(defaultDependencies());
  return provider(request, context);
}
