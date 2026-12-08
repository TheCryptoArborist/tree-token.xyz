// Direct SUI + TREE V2 deposits. This module never signs or submits transactions.
import {
  SUI_TYPE, TREE_TYPE, V2_PACKAGE, V2_ROUTER, V2_FACTORY, V2_POOL, V2_FARM,
  V2_REWARD_VAULT, V2_EMISSION_CONFIG, CLOCK, V2_LP_TYPE, V2_LP_COIN_TYPE,
  V2_STAKING_POSITION_TYPE, VICTORY_TYPE, normalizeAddress, normalizeType,
} from './earn-transactions-core.js';

export const V2_ADD_SNAPSHOT_MS = 60_000;
export const V2_ADD_DEADLINE_SECONDS = 300;
export const V2_ADD_GAS_RESERVE_RAW = 100_000_000n;
export const V2_ADD_RECEIPT_INCLUDE = Object.freeze({ effects: true, balanceChanges: true, events: true, transaction: true, objectTypes: true });
const U64_MAX = (1n << 64n) - 1n;
const ABI_CACHE = new WeakMap();
const VERIFIED_SNAPSHOTS = new WeakSet();
const fail = message => { throw new Error(message); };
const raw = (value, label) => {
  if (!/^[0-9]+$/.test(String(value ?? ''))) fail(`${label} could not be verified.`);
  return BigInt(value);
};
const positive = (value, label) => { const amount = raw(value, label); if (amount <= 0n || amount > U64_MAX) fail(`${label} must be a positive amount within the coin limit.`); return amount; };
const address = value => { if (!/^0x[0-9a-f]{64}$/i.test(String(value || ''))) fail('A complete wallet or object address is required.'); return value.toLowerCase(); };
const sameAddress = (a, b) => Boolean(a && b) && normalizeAddress(a) === normalizeAddress(b);
const typeIs = (a, b) => normalizeType(a) === normalizeType(b);
const protocolType = value => normalizeType(String(value || '').replace(/(^|[<,])([a-f0-9]+)(?=::)/gi, (_, before, hex) => `${before}0x${hex}`));
const ownedBy = (value, owner) => value?.owner?.$kind === 'AddressOwner' && sameAddress(value.owner.AddressOwner, owner);
const coreResult = result => result?.$kind === 'Transaction' ? result.Transaction : result?.Transaction;
const coinType = type => `0x2::coin::Coin<${type}>`;
const ownedRef = coin => ({ objectId: coin.objectId, version: coin.version, digest: coin.digest });
const ceilDiv = (a, b) => (a + b - 1n) / b;
const min = (a, b) => a < b ? a : b;
const nowValue = now => typeof now === 'function' ? now() : now;
const digestIs = value => /^[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(String(value || ''));
const LP_NAME = V2_LP_TYPE.replace(/0x([a-f0-9]+)(?=::)/gi, (_, hex) => hex.padStart(64, '0'));

export function v2AddFailure(result, fallback = 'The V2 liquidity transaction could not be verified.') {
  const error = result?.FailedTransaction?.status?.error ?? coreResult(result)?.effects?.status?.error;
  return typeof error === 'string' ? error : error?.message || error?.description || fallback;
}

function signatureBody(body) {
  if (body?.$kind === 'datatype') {
    const value = body.datatype;
    return normalizeType(value.typeName) + (value.typeParameters.length ? `<${value.typeParameters.map(signatureBody).join(',')}>` : '');
  }
  if (body?.$kind === 'vector') return `vector<${signatureBody(body.vector)}>`;
  if (body?.$kind === 'typeParameter') return `T${body.index}`;
  return body?.$kind || 'unknown';
}
const signature = item => `${item.reference === 'mutable' ? '&mut ' : item.reference === 'immutable' ? '&' : ''}${signatureBody(item.body)}`;
const pkg = normalizeType(V2_PACKAGE);
const lpGeneric = `${pkg}::pair::lpcoin<T0,T1>`;
const stakePrefix = [`&mut ${pkg}::farm::farm`, `&mut ${pkg}::farm::rewardvault`];
const stakeSuffix = [`vector<0x2::coin::coin<${lpGeneric}>>`, 'u256', `&${pkg}::global_emission_controller::globalemissionconfig`, '&0x2::clock::clock', '&mut 0x2::tx_context::txcontext'];
export const V2_ADD_FUNCTION_SIGNATURES = Object.freeze({
  'router::add_liquidity': [`&${pkg}::router::router`, `&mut ${pkg}::factory::factory`, `&mut ${pkg}::pair::pair<T0,T1>`,
    '0x2::coin::coin<T0>', '0x2::coin::coin<T1>', 'u256', 'u256', 'u256', 'u256', '0x1::string::string', '0x1::string::string', 'u64', '&0x2::clock::clock', '&mut 0x2::tx_context::txcontext'],
  'farm::stake_lp': [...stakePrefix, ...stakeSuffix],
  'farm::add_to_position_lp': [...stakePrefix, `&mut ${pkg}::farm::stakingposition<${lpGeneric}>`, `&mut ${pkg}::farm::stakedtokenvault<${lpGeneric}>`, ...stakeSuffix],
});

export function validateV2AddFunction(fn, target) {
  const expected = V2_ADD_FUNCTION_SIGNATURES[target];
  if (!expected || !sameAddress(fn?.packageId, V2_PACKAGE) || `${fn?.moduleName}::${fn?.name}` !== target
    || fn.visibility !== 'public' || fn.isEntry !== true || fn.typeParameters?.length !== 2 || fn.returns?.length !== 0
    || JSON.stringify(fn.parameters?.map(signature)) !== JSON.stringify(expected)) fail(`The deployed ${target} interface is not the verified V2 liquidity interface.`);
  return fn;
}

export async function verifyV2AddInterfaces(client) {
  let promise = ABI_CACHE.get(client);
  if (!promise) {
    promise = Promise.all(Object.keys(V2_ADD_FUNCTION_SIGNATURES).map(async target => {
      const [moduleName, name] = target.split('::');
      const result = await client.core.getMoveFunction({ packageId: V2_PACKAGE, moduleName, name });
      return validateV2AddFunction(result.function, target);
    })).catch(error => { ABI_CACHE.delete(client); throw error; });
    ABI_CACHE.set(client, promise);
  }
  return promise;
}

function expectObject(object, id, type, { shared = false } = {}) {
  if (!object || !sameAddress(object.objectId, id) || !typeIs(object.type, type) || !object.json
    || (shared && object.owner?.$kind !== 'Shared')) fail('An expected SuiDEX V2 object could not be verified.');
  return object;
}

function verifyCoin(coin, owner, type) {
  address(coin?.objectId);
  if (!ownedBy(coin, owner) || !typeIs(coin.type, coinType(type)) || !/^[0-9]+$/.test(String(coin.version))
    || !digestIs(coin.digest) || raw(coin.balance, 'Coin balance') > U64_MAX) fail('A wallet coin could not be verified. Refresh the wallet before continuing.');
  return coin;
}

async function listWalletCoins(client, owner, type) {
  const coins = [], ids = new Set(), cursors = new Set(); let cursor = null;
  do {
    const page = await client.core.listCoins({ owner, coinType: type, cursor, limit: 50 });
    if (!Array.isArray(page.objects)) fail('Wallet coins could not be loaded.');
    for (const coin of page.objects) {
      verifyCoin(coin, owner, type);
      const id = address(coin.objectId);
      if (ids.has(id)) fail('The wallet returned a duplicate coin. Refresh before continuing.');
      ids.add(id); if (BigInt(coin.balance) > 0n) coins.push(Object.freeze({ ...coin }));
    }
    if (page.hasNextPage && (!page.cursor || cursors.has(page.cursor) || page.cursor === cursor)) fail('Wallet coin pagination did not complete.');
    cursor = page.hasNextPage ? page.cursor : null;
    if (cursor) cursors.add(cursor);
    if (cursors.size > 100 || ids.size > 5_000) fail('This wallet contains too many coin objects to load safely. Consolidate the token coins before adding liquidity.');
  } while (cursor);
  return Object.freeze(coins);
}

export async function loadV2AddSnapshot({ client, owner = null, now = Date.now }) {
  owner = owner ? address(owner) : null;
  await verifyV2AddInterfaces(client);
  const [response, sui, tree, suiBalance, treeBalance] = await Promise.all([
    client.core.getObjects({ objectIds: [V2_POOL, V2_ROUTER, V2_FACTORY, CLOCK], include: { json: true } }),
    owner ? listWalletCoins(client, owner, SUI_TYPE) : null,
    owner ? listWalletCoins(client, owner, TREE_TYPE) : null,
    owner ? client.core.getBalance({ owner, coinType: SUI_TYPE }) : null,
    owner ? client.core.getBalance({ owner, coinType: TREE_TYPE }) : null,
  ]);
  const objects = new Map((response.objects || []).map(object => [normalizeAddress(object.objectId), object]));
  const take = (id, type) => expectObject(objects.get(normalizeAddress(id)), id, type, { shared: true });
  const pool = take(V2_POOL, `${V2_PACKAGE}::pair::Pair<${SUI_TYPE},${TREE_TYPE}>`);
  take(V2_ROUTER, `${V2_PACKAGE}::router::Router`);
  const factory = take(V2_FACTORY, `${V2_PACKAGE}::factory::Factory`);
  const clock = take(CLOCK, '0x2::clock::Clock');
  if (!Array.isArray(factory.json.all_pairs) || !factory.json.all_pairs.some(id => sameAddress(id, V2_POOL))) fail('The SUI/TREE pool is not registered in the verified V2 factory.');
  if (typeof factory.json.is_paused !== 'boolean') fail('The V2 factory pause state could not be verified.');
  const reserves = Object.freeze({ suiRaw: positive(pool.json.reserve0, 'SUI reserve'), treeRaw: positive(pool.json.reserve1, 'TREE reserve'), supplyRaw: positive(pool.json.total_supply, 'LP supply') });
  if (reserves.supplyRaw !== raw(pool.json.lp_supply?.value, 'LP coin supply')) fail('The pool LP supply does not match its coin supply.');
  // A pending donation or inconsistent reserve read must be synchronized before quoting a deposit.
  if (reserves.suiRaw !== raw(pool.json.balance0, 'Pool SUI balance') || reserves.treeRaw !== raw(pool.json.balance1, 'Pool TREE balance')) fail('The pool balances and reserves differ. Refresh before adding liquidity.');
  const capturedAt = nowValue(now);
  let balances = null;
  if (owner) {
    const verifyBalance = (response, coins, type) => {
      const value = response?.balance;
      if (!value || !typeIs(value.coinType, type)) fail('The wallet token balance could not be verified.');
      const objects = coins.reduce((sum, coin) => sum + BigInt(coin.balance), 0n);
      const addressRaw = raw(value.addressBalance, 'Wallet address balance');
      if (raw(value.coinBalance, 'Wallet coin balance') !== objects || raw(value.balance, 'Wallet total balance') !== objects + addressRaw) fail('The wallet balance changed while loading. Refresh before continuing.');
      return { total: objects + addressRaw, objects, address: addressRaw };
    };
    const s = verifyBalance(suiBalance, sui, SUI_TYPE), t = verifyBalance(treeBalance, tree, TREE_TYPE);
    balances = Object.freeze({ suiRaw: s.total, treeRaw: t.total, suiCoinRaw: s.objects, treeCoinRaw: t.objects, suiAddressRaw: s.address, treeAddressRaw: t.address });
  }
  const snapshot = Object.freeze({ owner, capturedAt, expiresAt: capturedAt + V2_ADD_SNAPSHOT_MS,
    chainSeconds: raw(clock.json.timestamp_ms, 'Sui clock') / 1_000n, reserves,
    balances,
    coins: Object.freeze({ sui, tree }), depositBlocked: factory.json.is_paused ? 'The SuiDEX V2 factory is paused.' : '',
    evidence: Object.freeze({ poolId: V2_POOL, poolVersion: pool.version, factoryId: V2_FACTORY, factoryVersion: factory.version, clockVersion: clock.version }) });
  VERIFIED_SNAPSHOTS.add(snapshot);
  return snapshot;
}

export function assertFreshV2AddSnapshot(snapshot, owner = snapshot?.owner, now = Date.now()) {
  if (!snapshot || !VERIFIED_SNAPSHOTS.has(snapshot)) fail('Reload the verified SUI/TREE pool before adding liquidity.');
  if (owner ? !sameAddress(snapshot.owner, address(owner)) : snapshot.owner !== null) fail('The liquidity quote belongs to a different wallet.');
  const time = nowValue(now);
  if (!Number.isFinite(time) || !Number.isFinite(snapshot.capturedAt) || time < snapshot.capturedAt || time > snapshot.expiresAt) fail('The paired amounts expired. Refresh before approving.');
  if (snapshot.depositBlocked) fail(snapshot.depositBlocked);
}

export function quoteV2Add(snapshot, { token, amountRaw, slippageBps = 100 }, now = Date.now()) {
  assertFreshV2AddSnapshot(snapshot, snapshot.owner, now);
  if (!['SUI', 'TREE'].includes(token)) fail('Choose SUI or TREE to enter a paired amount.');
  const amount = positive(amountRaw, `${token} amount`);
  const bps = raw(slippageBps, 'Slippage');
  if (bps < 10n || bps > 500n) fail('Slippage must be between 0.1% and 5%.');
  const r = snapshot.reserves;
  const suiRaw = token === 'SUI' ? amount : ceilDiv(amount * r.suiRaw, r.treeRaw);
  const treeRaw = token === 'TREE' ? amount : ceilDiv(amount * r.treeRaw, r.suiRaw);
  positive(suiRaw, 'Paired SUI amount'); positive(treeRaw, 'Paired TREE amount');
  // Match the router's floor-rounded optimal-amount branch. The displayed inputs are caps;
  // any unneeded rounding change is returned by the router to the same wallet.
  const optimalTree = suiRaw * r.treeRaw / r.suiRaw;
  const usedSui = optimalTree <= treeRaw ? suiRaw : treeRaw * r.suiRaw / r.treeRaw;
  const usedTree = optimalTree <= treeRaw ? optimalTree : treeRaw;
  const minSuiRaw = usedSui * (10_000n - bps) / 10_000n;
  const minTreeRaw = usedTree * (10_000n - bps) / 10_000n;
  const expectedLpRaw = min(usedSui * r.supplyRaw / r.suiRaw, usedTree * r.supplyRaw / r.treeRaw);
  if (minSuiRaw <= 0n || minTreeRaw <= 0n || expectedLpRaw <= 0n) fail('This deposit is too small to protect both token amounts.');
  return Object.freeze({ owner: snapshot.owner, token, amountRaw: amount, suiRaw, treeRaw, minSuiRaw, minTreeRaw, expectedLpRaw,
    slippageBps: Number(bps), capturedAt: snapshot.capturedAt, expiresAt: snapshot.expiresAt,
    deadline: snapshot.chainSeconds + BigInt(Math.floor((nowValue(now) - snapshot.capturedAt) / 1000)) + BigInt(V2_ADD_DEADLINE_SECONDS) });
}

function verifiedQuote(quote, owner) {
  if (!quote || !sameAddress(quote.owner, owner) || !['SUI', 'TREE'].includes(quote.token)) fail('The deposit quote does not match this wallet.');
  for (const field of ['amountRaw', 'suiRaw', 'treeRaw', 'minSuiRaw', 'minTreeRaw', 'expectedLpRaw', 'deadline']) positive(quote[field], `Deposit ${field}`);
  if (raw(quote.minSuiRaw, 'Minimum SUI') > raw(quote.suiRaw, 'SUI input') || raw(quote.minTreeRaw, 'Minimum TREE') > raw(quote.treeRaw, 'TREE input')
    || BigInt(quote.amountRaw) !== BigInt(quote.token === 'SUI' ? quote.suiRaw : quote.treeRaw)) fail('The protected deposit amounts are invalid.');
  return quote;
}

function selectCoins(coins, amount) {
  const ordered = [...coins].sort((a, b) => BigInt(a.balance) > BigInt(b.balance) ? -1 : BigInt(a.balance) < BigInt(b.balance) ? 1 : a.objectId.localeCompare(b.objectId));
  const selected = []; let total = 0n;
  for (const coin of ordered) { selected.push(coin); total += BigInt(coin.balance); if (total >= amount) break; }
  if (total < amount || selected.length > 200) fail('The required token coins cannot be selected. Refresh or consolidate the wallet coins.');
  return selected;
}

function redeemAddressCoin(transaction, type, amount) {
  // SDK 2.23.1's FundsWithdrawal primitive binds withdrawal to Sender.
  return transaction.moveCall({ target: '0x2::coin::redeem_funds', typeArguments: [type],
    arguments: [transaction.withdrawal({ amount, type })] });
}

function fundingCoin(transaction, snapshot, owner, type, amount) {
  const isSui = typeIs(type, SUI_TYPE), addressRaw = snapshot.balances[isSui ? 'suiAddressRaw' : 'treeAddressRaw'];
  if (addressRaw >= amount) return { coin: redeemAddressCoin(transaction, type, amount), ids: [] };
  if (isSui) {
    const coinRaw = snapshot.balances.suiCoinRaw;
    const needed = amount + V2_ADD_GAS_RESERVE_RAW > coinRaw ? min(addressRaw, amount + V2_ADD_GAS_RESERVE_RAW - coinRaw) : 0n;
    if (needed > 0n) transaction.mergeCoins(transaction.gas, [redeemAddressCoin(transaction, type, needed)]);
    const [coin] = transaction.splitCoins(transaction.gas, [transaction.pure.u64(amount)]);
    return { coin, ids: [] };
  }
  const selected = selectCoins(snapshot.coins.tree, amount - addressRaw);
  for (const coin of selected) verifyCoin(coin, owner, TREE_TYPE);
  const primary = transaction.objectRef(ownedRef(selected[0]));
  const sources = selected.slice(1).map(coin => transaction.objectRef(ownedRef(coin)));
  const total = selected.reduce((sum, coin) => sum + BigInt(coin.balance), 0n);
  if (total < amount) sources.push(redeemAddressCoin(transaction, type, amount - total));
  if (sources.length) transaction.mergeCoins(primary, sources);
  const [coin] = transaction.splitCoins(primary, [transaction.pure.u64(amount)]);
  transaction.transferObjects([primary], transaction.pure.address(owner));
  return { coin, ids: selected.map(item => item.objectId) };
}

export async function buildV2AddTransaction({ Transaction, client, snapshot, quote, owner, now = Date.now() }) {
  owner = address(owner); assertFreshV2AddSnapshot(snapshot, owner, now); verifiedQuote(quote, owner);
  await verifyV2AddInterfaces(client);
  const recomputed = quoteV2Add(snapshot, { token: quote.token, amountRaw: quote.amountRaw, slippageBps: quote.slippageBps }, now);
  for (const field of ['suiRaw', 'treeRaw', 'minSuiRaw', 'minTreeRaw', 'expectedLpRaw', 'capturedAt', 'expiresAt']) {
    if (String(quote[field]) !== String(recomputed[field])) fail('The paired quote changed. Refresh before adding liquidity.');
  }
  if (BigInt(quote.deadline) < snapshot.chainSeconds || BigInt(quote.deadline) > recomputed.deadline) fail('The deposit deadline is invalid.');
  const suiRaw = BigInt(quote.suiRaw), treeRaw = BigInt(quote.treeRaw);
  if (!snapshot.balances || snapshot.balances.suiRaw < suiRaw + V2_ADD_GAS_RESERVE_RAW) fail('Keep at least 0.1 SUI available for network gas after this deposit.');
  if (snapshot.balances.treeRaw < treeRaw) fail('There is not enough available TREE for the paired deposit.');
  const transaction = new Transaction(); transaction.setSender(owner);
  const sui = fundingCoin(transaction, snapshot, owner, SUI_TYPE, suiRaw);
  const tree = fundingCoin(transaction, snapshot, owner, TREE_TYPE, treeRaw);
  transaction.moveCall({ target: `${V2_PACKAGE}::router::add_liquidity`, typeArguments: [SUI_TYPE, TREE_TYPE], arguments: [
    transaction.object(V2_ROUTER), transaction.object(V2_FACTORY), transaction.object(V2_POOL), sui.coin, tree.coin,
    transaction.pure.u256(suiRaw), transaction.pure.u256(treeRaw), transaction.pure.u256(quote.minSuiRaw), transaction.pure.u256(quote.minTreeRaw),
    transaction.pure.string(''), transaction.pure.string(''), transaction.pure.u64(quote.deadline), transaction.object(CLOCK),
  ] });
  const built = { transaction, operation: 'add', owner, quote, coinIds: tree.ids };
  assertV2AddTransaction(built);
  return built;
}

function bytesOf(data, argument, length) {
  const input = argument?.$kind === 'Input' || argument?.Input !== undefined ? data.inputs?.[argument.Input] : null;
  const encoded = input?.Pure?.bytes;
  if (typeof encoded !== 'string') fail('A protected transaction argument is not a fixed value.');
  let bytes; try { bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0)); } catch { fail('A transaction argument is not valid BCS.'); }
  if (length !== undefined && bytes.length !== length) fail('A protected transaction argument has the wrong size.');
  return bytes;
}
function integerOf(data, argument, length) { return [...bytesOf(data, argument, length)].reverse().reduce((value, byte) => value * 256n + BigInt(byte), 0n); }
function addressOf(data, argument) { return `0x${[...bytesOf(data, argument, 32)].map(byte => byte.toString(16).padStart(2, '0')).join('')}`; }
function objectOf(data, argument) {
  if (argument?.Input === undefined) fail('An expected object input is missing.');
  const input = data.inputs?.[argument.Input];
  return input?.UnresolvedObject?.objectId ?? input?.Object?.SharedObject?.objectId ?? input?.Object?.ImmOrOwnedObject?.objectId ?? input?.Object?.Receiving?.objectId ?? null;
}
function requireObject(data, argument, id) { if (!sameAddress(objectOf(data, argument), id)) fail('A protected V2 object changed.'); }
function sameArgument(a, b) { return a?.Input !== undefined && a.Input === b?.Input || a?.GasCoin === true && b?.GasCoin === true || a?.NestedResult && b?.NestedResult && a.NestedResult[0] === b.NestedResult[0] && a.NestedResult[1] === b.NestedResult[1]; }
function baseData(data, owner, allowedKinds) {
  if (!data || !sameAddress(data.sender, owner) || data.gasData?.owner && !sameAddress(data.gasData.owner, owner)) fail('The liquidity transaction sender changed.');
  if (!Array.isArray(data.commands) || data.commands.some(command => !allowedKinds.includes(command.$kind ?? Object.keys(command)[0]))) fail('The liquidity transaction contains an unexpected operation.');
}
function oneMoveCall(data, target, allowFunding = false) {
  const calls = data.commands.filter(command => command.MoveCall).map(command => command.MoveCall).filter(call => !(allowFunding && sameAddress(call.package, '0x2') && call.module === 'coin' && call.function === 'redeem_funds'));
  if (calls.length !== 1 || !sameAddress(calls[0].package, V2_PACKAGE) || `${calls[0].module}::${calls[0].function}` !== target
    || calls[0].typeArguments?.length !== 2 || !typeIs(calls[0].typeArguments[0], SUI_TYPE) || !typeIs(calls[0].typeArguments[1], TREE_TYPE)) fail('Only the verified V2 liquidity operation is allowed.');
  return calls[0];
}
const resultIndex = argument => argument?.Result ?? (argument?.NestedResult?.[1] === 0 ? argument.NestedResult[0] : null);

function verifyRedemption(data, argument, type, cap, used, withdrawals, exact = false) {
  const index = resultIndex(argument), call = index !== null ? data.commands[index]?.MoveCall : null;
  if (!call || !sameAddress(call.package, '0x2') || call.module !== 'coin' || call.function !== 'redeem_funds'
    || call.typeArguments?.length !== 1 || !typeIs(call.typeArguments[0], type) || call.arguments?.length !== 1) fail('Address-balance funding must use the exact token redemption.');
  const input = call.arguments[0]?.Input;
  const withdrawal = data.inputs?.[input]?.FundsWithdrawal;
  const amount = positive(withdrawal?.reservation?.MaxAmountU64, 'Address-balance withdrawal');
  if (withdrawal?.withdrawFrom?.Sender !== true || withdrawal?.withdrawFrom?.$kind !== 'Sender'
    || withdrawal?.typeArg?.$kind !== 'Balance' || !typeIs(withdrawal.typeArg.Balance, type)
    || amount > cap || exact && amount !== cap || withdrawals.has(input) || used.has(index)) fail('The address-balance withdrawal changed its owner, type or amount.');
  used.add(index); withdrawals.add(input);
}

function verifyFunding(data, argument, type, amount, owner, used, withdrawals) {
  const index = resultIndex(argument), command = index !== null ? data.commands[index] : null;
  if (command?.MoveCall) { verifyRedemption(data, argument, type, amount, used, withdrawals, true); return []; }
  const split = command?.SplitCoins, isGas = typeIs(type, SUI_TYPE);
  if (!split || argument?.NestedResult?.[1] !== 0 || split.amounts?.length !== 1 || integerOf(data, split.amounts[0], 8) !== amount
    || (isGas ? split.coin?.GasCoin !== true : split.coin?.Input === undefined) || used.has(index)) fail('The deposit coin amount changed.');
  used.add(index);
  const coinIds = isGas ? [] : [objectOf(data, split.coin)];
  const merges = data.commands.map((item, index) => ({ value: item.MergeCoins, index })).filter(item => item.value && sameArgument(item.value.destination, split.coin));
  if (merges.length > 1) fail('The deposit has unexpected funding merges.');
  if (merges.length) {
    const merge = merges[0]; if (merge.index >= index || !merge.value.sources?.length) fail('The funding merge order changed.');
    used.add(merge.index);
    for (const source of merge.value.sources) {
      if (!isGas && source?.Input !== undefined) coinIds.push(objectOf(data, source));
      else verifyRedemption(data, source, type, amount, used, withdrawals);
    }
  }
  if (!isGas) {
    const transfers = data.commands.map((item, index) => ({ value: item.TransferObjects, index })).filter(item => item.value?.objects?.length === 1 && sameArgument(item.value.objects[0], split.coin));
    if (transfers.length !== 1 || transfers[0].index <= index || !sameAddress(addressOf(data, transfers[0].value.address), owner)) fail('Only the original TREE change may be returned to the connected wallet.');
    used.add(transfers[0].index);
  }
  return coinIds;
}

function assertDepositData(data, built) {
  const owner = address(built.owner), quote = verifiedQuote(built.quote, owner);
  baseData(data, owner, ['SplitCoins', 'MergeCoins', 'TransferObjects', 'MoveCall']);
  const call = oneMoveCall(data, 'router::add_liquidity', true), args = call.arguments;
  if (args?.length !== 13) fail('The liquidity call has unexpected arguments.');
  requireObject(data, args[0], V2_ROUTER); requireObject(data, args[1], V2_FACTORY); requireObject(data, args[2], V2_POOL); requireObject(data, args[12], CLOCK);
  for (const [index, field] of [[5, 'suiRaw'], [6, 'treeRaw'], [7, 'minSuiRaw'], [8, 'minTreeRaw']]) if (integerOf(data, args[index], 32) !== BigInt(quote[field])) fail('The deposit caps or minimums changed.');
  if (integerOf(data, args[11], 8) !== BigInt(quote.deadline) || bytesOf(data, args[9], 1)[0] !== 0 || bytesOf(data, args[10], 1)[0] !== 0) fail('The protected deposit deadline or metadata changed.');
  const used = new Set([data.commands.findIndex(command => command.MoveCall === call)]), withdrawals = new Set();
  verifyFunding(data, args[3], SUI_TYPE, BigInt(quote.suiRaw), owner, used, withdrawals);
  const coinIds = verifyFunding(data, args[4], TREE_TYPE, BigInt(quote.treeRaw), owner, used, withdrawals);
  if (used.size !== data.commands.length) fail('The deposit contains an unrelated funding or transfer operation.');
  const withdrawalTypes = new Set();
  for (const index of withdrawals) {
    const type = normalizeType(data.inputs[index].FundsWithdrawal.typeArg.Balance);
    if (withdrawalTypes.has(type)) fail('Only one exact address-balance withdrawal per token is allowed.');
    withdrawalTypes.add(type);
  }
  if (coinIds.some(id => !id) || new Set(coinIds.map(normalizeAddress)).size !== coinIds.length) fail('The TREE coin funding is invalid.');
  const allowedIds = new Set([V2_ROUTER, V2_FACTORY, V2_POOL, CLOCK, ...coinIds].map(normalizeAddress));
  for (let index = 0; index < data.inputs.length; index++) {
    if (data.inputs[index].Pure) continue;
    if (data.inputs[index].FundsWithdrawal) { if (!withdrawals.has(index)) fail('The deposit contains an unrelated address withdrawal.'); continue; }
    const id = objectOf(data, { Input: index });
    if (!id || !allowedIds.has(normalizeAddress(id))) fail('The deposit contains an unexpected object input.');
  }
  return coinIds;
}

export function assertV2AddTransaction(built) {
  if (built?.operation !== 'add' || !built.transaction?.getData) fail('A direct V2 deposit transaction is required.');
  return assertDepositData(built.transaction.getData(), built);
}

function balanceDelta(tx, owner, type) { return (tx.balanceChanges || []).filter(item => sameAddress(item.address, owner) && typeIs(item.coinType, type)).reduce((sum, item) => sum + BigInt(item.amount), 0n); }
function netGas(tx) { const gas = tx.effects?.gasUsed; return raw(gas?.computationCost, 'Computation gas') + raw(gas?.storageCost, 'Storage gas') - raw(gas?.storageRebate, 'Storage rebate'); }
function successfulResult(result, expectedDigest, simulation = false) {
  const tx = coreResult(result);
  if (!tx || tx.effects?.status?.success !== true) fail(v2AddFailure(result));
  if ((!simulation && !digestIs(tx.digest)) || expectedDigest && tx.digest !== expectedDigest) fail('The finalized transaction digest did not match.');
  if (!Array.isArray(tx.events) || !Array.isArray(tx.balanceChanges) || !tx.transaction || !tx.objectTypes) fail('The complete liquidity receipt is required for verification.');
  return tx;
}
function onlyOwnerChanges(tx, owner, allowedTypes) {
  for (const item of tx.balanceChanges) if (sameAddress(item.address, owner) && BigInt(item.amount) !== 0n && !allowedTypes.some(type => typeIs(item.coinType, type))) fail('The transaction changed an unexpected wallet token.');
}

export function verifyV2AddReceipt(result, built, expectedDigest, { simulation = false } = {}) {
  if (built?.operation !== 'add') fail('The receipt is not for a direct V2 deposit.');
  const owner = address(built.owner), tx = successfulResult(result, expectedDigest, simulation), quote = verifiedQuote(built.quote, owner);
  const fundingIds = assertDepositData(tx.transaction, built);
  const changes = tx.effects.changedObjects || [];
  for (const id of fundingIds) {
    const change = changes.find(item => sameAddress(item.objectId, id));
    const type = Object.entries(tx.objectTypes).find(([objectId]) => sameAddress(objectId, id))?.[1];
    if (!sameAddress(change?.inputOwner?.AddressOwner, owner) || !typeIs(type, coinType(TREE_TYPE))) fail('The deposit TREE funding ownership could not be verified.');
  }
  if (!changes.some(item => sameAddress(item.objectId, V2_POOL) && item.outputState === 'ObjectWrite')) fail('The fixed SUI/TREE pool was not updated.');
  const events = tx.events.filter(event => typeIs(event.eventType ?? event.type, `${V2_PACKAGE}::pair::LPMint<${SUI_TYPE},${TREE_TYPE}>`));
  if (events.length !== 1) fail('The exact SUI/TREE LP mint event could not be verified.');
  const event = events[0].json;
  if (!event || !sameAddress(event.sender, owner) || !sameAddress(events[0].sender, owner)
    || protocolType(event.token0_type) !== normalizeType(SUI_TYPE) || protocolType(event.token1_type) !== normalizeType(TREE_TYPE)) fail('The LP mint belongs to a different wallet or token pair.');
  const suiRaw = positive(event.amount0, 'Deposited SUI'), treeRaw = positive(event.amount1, 'Deposited TREE');
  const lpRaw = positive(event.liquidity, 'Minted LP'), lpCoinId = address(event.lp_coin_id), netGasRaw = netGas(tx);
  const minted = changes.find(item => sameAddress(item.objectId, lpCoinId));
  const mintedType = Object.entries(tx.objectTypes).find(([id]) => sameAddress(id, lpCoinId))?.[1];
  if (!minted || minted.idOperation !== 'Created' || minted.outputState !== 'ObjectWrite' || !sameAddress(minted.outputOwner?.AddressOwner, owner)
    || !typeIs(mintedType, V2_LP_COIN_TYPE)) fail('The newly minted LP coin could not be verified.');
  if (suiRaw < BigInt(quote.minSuiRaw) || suiRaw > BigInt(quote.suiRaw) || treeRaw < BigInt(quote.minTreeRaw) || treeRaw > BigInt(quote.treeRaw)
    || balanceDelta(tx, owner, TREE_TYPE) !== -treeRaw || balanceDelta(tx, owner, SUI_TYPE) + netGasRaw !== -suiRaw
    || balanceDelta(tx, owner, V2_LP_TYPE) !== lpRaw) fail('The finalized liquidity amounts do not match the protected deposit.');
  onlyOwnerChanges(tx, owner, [SUI_TYPE, TREE_TYPE, V2_LP_TYPE]);
  return Object.freeze({ operation: 'add', owner, digest: simulation ? null : tx.digest, simulated: simulation, suiRaw, treeRaw, lpRaw, lpCoinId, netGasRaw,
    createdObjectIds: Object.freeze([lpCoinId]), quote: Object.freeze({ ...quote }) });
}

async function simulateBuilt({ client, Transaction, built, assertion, verify }) {
  assertion(built);
  // Resolve actual gas on a clone and simulate the complete bytes with validation enabled.
  // The wallet's original Transaction keeps its own gas selection and never adopts a simulation gas object.
  const copy = Transaction.from(built.transaction);
  const bytes = await copy.build({ client });
  const result = await client.core.simulateTransaction({ transaction: bytes, include: V2_ADD_RECEIPT_INCLUDE });
  const receipt = verify(result, built, undefined, { simulation: true });
  assertion(built);
  return { result, receipt, bytes };
}
export async function simulateV2Add(args) { return simulateBuilt({ ...args, assertion: assertV2AddTransaction, verify: verifyV2AddReceipt }); }

async function loadStakePosition(client, owner) {
  const positions = [], ids = new Set(), cursors = new Set(); let cursor = null;
  do {
    const page = await client.core.listOwnedObjects({ owner, type: V2_STAKING_POSITION_TYPE, include: { json: true }, limit: 50, cursor });
    for (const object of page.objects || []) {
      if (!ownedBy(object, owner) || !typeIs(object.type, V2_STAKING_POSITION_TYPE) || ids.has(object.objectId)) fail('The existing LP farm position could not be verified.');
      ids.add(object.objectId); positions.push(object);
    }
    if (page.hasNextPage && (!page.cursor || cursors.has(page.cursor) || page.cursor === cursor)) fail('Farm position pagination did not complete.');
    cursor = page.hasNextPage ? page.cursor : null; if (cursor) cursors.add(cursor);
    if (positions.length > 1 || cursors.size > 100) fail('Multiple SUI/TREE farm positions were found. Manage them before staking this LP.');
  } while (cursor);
  if (!positions.length) return null;
  const position = positions[0], vaultId = address(position.json?.vault_id);
  const { object: vault } = await client.core.getObject({ objectId: vaultId, include: { json: true } });
  expectObject(vault, vaultId, `${V2_PACKAGE}::farm::StakedTokenVault<${V2_LP_TYPE}>`, { shared: true });
  if (!sameAddress(position.json?.owner, owner) || !sameAddress(vault.json.owner, owner)
    || protocolType(position.json.pool_type) !== normalizeType(V2_LP_TYPE) || protocolType(vault.json.pool_type) !== normalizeType(V2_LP_TYPE)
    || raw(position.json.amount, 'Farm LP') !== raw(vault.json.amount, 'Vault LP') || raw(vault.json.amount, 'Vault LP') !== raw(vault.json.balance, 'Vault balance')) fail('The LP position and vault do not belong to this wallet or no longer agree.');
  return { position, vault };
}

export async function loadV2AddStakeTerms({ client, Transaction, amountRaw, now = Date.now }) {
  const amount = positive(amountRaw, 'LP stake amount');
  const { object: farm } = await client.core.getObject({ objectId: V2_FARM, include: { json: true } });
  expectObject(farm, V2_FARM, `${V2_PACKAGE}::farm::Farm`, { shared: true });
  if (farm.json.paused === true) fail('The V2 farm is paused. Your LP remains in your wallet.');
  const parentId = address(farm.json.pools?.id);
  // TypeName contains a BCS string. Reuse the installed SDK's pure-string encoder.
  const nameTransaction = new Transaction(), nameArgument = nameTransaction.pure.string(LP_NAME);
  const { dynamicField } = await client.core.getDynamicField({ parentId,
    name: { type: '0x1::type_name::TypeName', bcs: bytesOf(nameTransaction.getData(), nameArgument) } });
  if (!typeIs(dynamicField?.value?.type, `${V2_PACKAGE}::farm::Pool`)) fail('The LP farm configuration type could not be verified.');
  const { object: entry } = await client.core.getObject({ objectId: address(dynamicField.fieldId), include: { json: true } });
  if (!sameAddress(entry?.objectId, dynamicField.fieldId) || !sameAddress(entry?.owner?.ObjectOwner, parentId) || protocolType(entry?.json?.name) !== normalizeType(V2_LP_TYPE)) fail('The LP farm configuration owner or pool changed.');
  const pool = entry.json.value;
  if (protocolType(pool?.pool_type) !== normalizeType(V2_LP_TYPE) || pool.is_lp_token !== true || pool.active !== true) fail('The SUI/TREE LP farm is not available for new stakes.');
  const depositFeeBps = raw(pool.deposit_fee, 'Farm deposit fee');
  if (depositFeeBps >= 10_000n) fail('The farm deposit fee leaves no LP to stake.');
  const feeLpRaw = amount * depositFeeBps / 10_000n, creditedLpRaw = amount - feeLpRaw;
  if (creditedLpRaw <= 0n) fail('The farm deposit fee leaves no LP to stake.');
  return Object.freeze({ amountRaw: amount, depositFeeBps, feeLpRaw, creditedLpRaw, capturedAt: nowValue(now),
    evidence: Object.freeze({ farmId: V2_FARM, farmVersion: farm.version, farmPoolId: entry.objectId, farmPoolVersion: entry.version }) });
}

export async function buildV2AddedLpStake({ Transaction, client, owner, receipt, now = Date.now }) {
  owner = address(owner);
  if (!receipt || !sameAddress(receipt.owner, owner) || !digestIs(receipt.digest) || !receipt.quote) fail('A finalized deposit receipt for this wallet is required before staking.');
  await verifyV2AddInterfaces(client);
  const original = await client.core.getTransaction({ digest: receipt.digest, include: V2_ADD_RECEIPT_INCLUDE });
  const checked = verifyV2AddReceipt(original, { operation: 'add', owner, quote: receipt.quote }, receipt.digest);
  if (checked.lpCoinId !== receipt.lpCoinId || checked.lpRaw !== BigInt(receipt.lpRaw)) fail('The newly minted LP receipt changed.');
  const [lpResult, position, shared, terms] = await Promise.all([
    client.core.getObject({ objectId: checked.lpCoinId, include: { json: true } }),
    loadStakePosition(client, owner),
    client.core.getObjects({ objectIds: [V2_FARM, V2_REWARD_VAULT, V2_EMISSION_CONFIG, CLOCK], include: { json: true } }),
    loadV2AddStakeTerms({ client, Transaction, amountRaw: checked.lpRaw, now }),
  ]);
  const lp = lpResult.object;
  expectObject(lp, checked.lpCoinId, V2_LP_COIN_TYPE);
  if (!ownedBy(lp, owner) || raw(lp.json.balance, 'New LP balance') !== checked.lpRaw) fail('The exact LP minted by this deposit is no longer available. Refresh your position; existing wallet LP will not be substituted.');
  const objects = new Map((shared.objects || []).map(object => [normalizeAddress(object.objectId), object]));
  const farm = expectObject(objects.get(normalizeAddress(V2_FARM)), V2_FARM, `${V2_PACKAGE}::farm::Farm`, { shared: true });
  expectObject(objects.get(normalizeAddress(V2_REWARD_VAULT)), V2_REWARD_VAULT, `${V2_PACKAGE}::farm::RewardVault`, { shared: true });
  const emission = expectObject(objects.get(normalizeAddress(V2_EMISSION_CONFIG)), V2_EMISSION_CONFIG, `${V2_PACKAGE}::global_emission_controller::GlobalEmissionConfig`, { shared: true });
  expectObject(objects.get(normalizeAddress(CLOCK)), CLOCK, '0x2::clock::Clock', { shared: true });
  if (farm.json.paused === true || emission.json.paused === true) fail('The V2 farm is paused. Your LP remains in your wallet.');
  const transaction = new Transaction(); transaction.setSender(owner);
  const vector = transaction.makeMoveVec({ type: V2_LP_COIN_TYPE, elements: [transaction.objectRef(ownedRef(lp))] });
  const prefix = [transaction.object(V2_FARM), transaction.object(V2_REWARD_VAULT)];
  if (position) prefix.push(transaction.objectRef(ownedRef(position.position)), transaction.object(position.vault.objectId));
  transaction.moveCall({ target: `${V2_PACKAGE}::farm::${position ? 'add_to_position_lp' : 'stake_lp'}`, typeArguments: [SUI_TYPE, TREE_TYPE], arguments: [
    ...prefix, vector, transaction.pure.u256(checked.lpRaw), transaction.object(V2_EMISSION_CONFIG), transaction.object(CLOCK),
  ] });
  const built = { transaction, operation: 'stake', owner, amountRaw: checked.lpRaw, lpCoinIds: [checked.lpCoinId],
    positionId: position?.position.objectId || null, vaultId: position?.vault.objectId || null, depositDigest: checked.digest, capturedAt: nowValue(now),
    depositFeeBps: terms.depositFeeBps, feeLpRaw: terms.feeLpRaw, creditedLpRaw: terms.creditedLpRaw, farmPoolEvidence: terms.evidence };
  assertV2AddedLpStakeTransaction(built);
  return built;
}

// The SDK and gRPC format generic separators and address padding differently.
function canonicalStakeType(type) {
  return typeof type === 'string'
    ? type.replace(/0x[0-9a-fA-F]+(?=::)/g, normalizeAddress).replace(/,\s*/g, ',')
    : null;
}

function assertStakeData(data, built) {
  const owner = address(built.owner), amount = positive(built.amountRaw, 'New LP stake');
  const rate = raw(built.depositFeeBps, 'Farm deposit fee');
  if (rate >= 10_000n || raw(built.feeLpRaw, 'Quoted LP fee') !== amount * rate / 10_000n || raw(built.creditedLpRaw, 'Quoted farm LP') !== amount - BigInt(built.feeLpRaw)) fail('The quoted LP farm fee changed.');
  if (!Array.isArray(built.lpCoinIds) || built.lpCoinIds.length !== 1 || !digestIs(built.depositDigest)) fail('Only this deposit’s single minted LP coin can be staked.');
  address(built.lpCoinIds[0]);
  baseData(data, owner, ['MakeMoveVec', 'MoveCall']);
  const call = oneMoveCall(data, built.positionId ? 'farm::add_to_position_lp' : 'farm::stake_lp'), args = call.arguments;
  const offset = built.positionId ? 2 : 0;
  if (data.commands.length !== 2 || args?.length !== 6 + offset) fail('The new LP stake contains unexpected operations.');
  requireObject(data, args[0], V2_FARM); requireObject(data, args[1], V2_REWARD_VAULT);
  if (built.positionId) { requireObject(data, args[2], address(built.positionId)); requireObject(data, args[3], address(built.vaultId)); }
  if (integerOf(data, args[3 + offset], 32) !== amount) fail('The stake amount is not this deposit’s minted LP.');
  requireObject(data, args[4 + offset], V2_EMISSION_CONFIG); requireObject(data, args[5 + offset], CLOCK);
  const vectorArg = args[2 + offset];
  const vectorIndex = vectorArg?.Result ?? (vectorArg?.NestedResult?.[1] === 0 ? vectorArg.NestedResult[0] : null);
  const vector = data.commands[vectorIndex]?.MakeMoveVec;
  if (!vector || canonicalStakeType(vector.type) !== canonicalStakeType(V2_LP_COIN_TYPE) || vector.elements?.length !== 1) fail('The stake LP vector changed.');
  requireObject(data, vector.elements[0], built.lpCoinIds[0]);
  const allowed = new Set([V2_FARM, V2_REWARD_VAULT, V2_EMISSION_CONFIG, CLOCK, ...built.lpCoinIds, built.positionId, built.vaultId].filter(Boolean).map(normalizeAddress));
  for (let index = 0; index < data.inputs.length; index++) if (!data.inputs[index].Pure && !allowed.has(normalizeAddress(objectOf(data, { Input: index })))) fail('The stake contains an unrelated wallet object.');
}
export function assertV2AddedLpStakeTransaction(built) {
  if (built?.operation !== 'stake' || !built.transaction?.getData) fail('A stake of this deposit’s LP is required.');
  assertStakeData(built.transaction.getData(), built);
}

export function verifyV2AddedLpStakeReceipt(result, built, expectedDigest, { simulation = false } = {}) {
  if (built?.operation !== 'stake') fail('The receipt is not for staking new LP.');
  const tx = successfulResult(result, expectedDigest, simulation), owner = address(built.owner);
  assertStakeData(tx.transaction, built);
  const amountRaw = positive(built.amountRaw, 'New LP stake');
  const events = tx.events.filter(event => typeIs(event.eventType ?? event.type, `${V2_PACKAGE}::farm::Staked`));
  if (events.length !== 1 || !sameAddress(events[0].json?.staker, owner) || protocolType(events[0].json.pool_type) !== normalizeType(V2_LP_TYPE)
    || balanceDelta(tx, owner, V2_LP_TYPE) !== -amountRaw) fail('The farm did not confirm the exact newly minted LP stake.');
  const creditedLpRaw = positive(events[0].json.amount, 'Credited farm LP');
  if (creditedLpRaw > amountRaw) fail('The farm credited more LP than this deposit supplied.');
  const feeLpRaw = amountRaw - creditedLpRaw;
  const fees = tx.events.filter(event => typeIs(event.eventType ?? event.type, `${V2_PACKAGE}::farm::FeesCollected`)
    && protocolType(event.json?.pool_type) === normalizeType(V2_LP_TYPE) && event.json?.fee_type === 'deposit');
  if (feeLpRaw > 0n ? fees.length !== 1 || raw(fees[0].json.amount, 'Collected LP fee') !== feeLpRaw : fees.length !== 0) fail('The farm fee does not reconcile with the submitted and credited LP.');
  for (const id of built.lpCoinIds) {
    const change = (tx.effects.changedObjects || []).find(item => sameAddress(item.objectId, id));
    if (!sameAddress(change?.inputOwner?.AddressOwner, owner) || change.idOperation !== 'Deleted') fail('The stake did not consume this deposit’s minted LP coin.');
  }
  const netGasRaw = netGas(tx);
  if (balanceDelta(tx, owner, SUI_TYPE) + netGasRaw !== 0n) fail('The stake changed more SUI than its network gas.');
  onlyOwnerChanges(tx, owner, [SUI_TYPE, V2_LP_TYPE, VICTORY_TYPE]);
  return Object.freeze({ operation: 'stake', owner, digest: simulation ? null : tx.digest, simulated: simulation, depositDigest: built.depositDigest, amountRaw, netGasRaw,
    creditedLpRaw, feeLpRaw, depositFeeBps: BigInt(built.depositFeeBps), feeChanged: feeLpRaw !== BigInt(built.feeLpRaw),
    victoryRaw: balanceDelta(tx, owner, VICTORY_TYPE), lpCoinIds: Object.freeze([...built.lpCoinIds]) });
}
export async function simulateV2AddedLpStake(args) { return simulateBuilt({ ...args, assertion: assertV2AddedLpStakeTransaction, verify: verifyV2AddedLpStakeReceipt }); }
