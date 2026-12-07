// Native V2 exits. No signing, submission, swaps or private keys in this module.
import {
  SUI_TYPE, TREE_TYPE, V2_PACKAGE, V2_ROUTER, V2_FACTORY, V2_POOL, V2_FARM,
  V2_REWARD_VAULT, V2_EMISSION_CONFIG, CLOCK, V2_LP_TYPE, V2_LP_COIN_TYPE,
  V2_STAKING_POSITION_TYPE, VICTORY_TYPE, normalizeAddress, normalizeType, getV2FarmPosition,
} from '../../earn-transactions-core.js';

export const EXIT_SNAPSHOT_MS = 60_000;
export const EXIT_DEADLINE_SECONDS = 300;
export const EXIT_JOURNAL_KEY = 'tree-v2-exit-v1';
const U64_MAX = (1n << 64n) - 1n;
const LP_NAME = V2_LP_TYPE.replace(/0x([a-f0-9]+)(?=::)/gi, (_, hex) => hex.padStart(64, '0'));
const ABI_CACHE = new WeakMap();
const fail = message => { throw new Error(message); };
const raw = (value, label) => {
  if (!/^[0-9]+$/.test(String(value ?? ''))) fail(`${label} could not be verified.`);
  return BigInt(value);
};
const address = value => {
  if (!/^0x[0-9a-f]{64}$/i.test(String(value || ''))) fail('A complete wallet or object address is required.');
  return value.toLowerCase();
};
const sameAddress = (a, b) => normalizeAddress(a) === normalizeAddress(b);
const protocolType = value => normalizeType(String(value || '').replace(/(^|[<,])([a-f0-9]+)(?=::)/gi, (_, prefix, hex) => `${prefix}0x${hex}`));
const ownerOf = object => object?.owner?.$kind === 'AddressOwner' ? object.owner.AddressOwner : null;
const typeIs = (actual, expected) => normalizeType(actual) === normalizeType(expected);
const expectObject = (object, id, type) => {
  if (!object || !sameAddress(object.objectId, id) || !typeIs(object.type, type) || !object.json) fail('An expected SuiDEX V2 object could not be verified.');
  return object;
};
const ownedRef = object => ({ objectId: object.objectId, version: object.version, digest: object.digest });
const coreResult = result => result?.$kind === 'Transaction' ? result.Transaction : result?.Transaction;

export function exitFailure(result, fallback = 'The V2 exit simulation failed.') {
  const error = result?.FailedTransaction?.status?.error ?? coreResult(result)?.effects?.status?.error;
  return typeof error === 'string' ? error : error?.message || error?.description || fallback;
}

export function exitPercentBps(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(text)) fail('Enter a percentage from 0.01 to 100.');
  const [whole, fraction = ''] = text.split('.');
  const bps = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (bps <= 0n || bps > 10_000n) fail('Enter a percentage from 0.01 to 100.');
  return bps;
}

export function lpForPercent(total, value) {
  const amount = raw(total, 'LP balance') * exitPercentBps(value) / 10_000n;
  if (amount <= 0n || amount > U64_MAX) fail('This selection is too small or exceeds the LP coin limit.');
  return amount;
}

function signatureBody(body) {
  if (body?.$kind === 'datatype') {
    const item = body.datatype;
    return normalizeType(item.typeName) + (item.typeParameters.length ? `<${item.typeParameters.map(signatureBody).join(',')}>` : '');
  }
  if (body?.$kind === 'vector') return `vector<${signatureBody(body.vector)}>`;
  if (body?.$kind === 'typeParameter') return `T${body.index}`;
  return body?.$kind || 'unknown';
}
const signature = item => `${item.reference === 'mutable' ? '&mut ' : item.reference === 'immutable' ? '&' : ''}${signatureBody(item.body)}`;
const pkg = normalizeType(V2_PACKAGE);
const lpGeneric = `${pkg}::pair::lpcoin<T0,T1>`;
export const EXIT_FUNCTION_SIGNATURES = Object.freeze({
  'farm::unstake_lp': [
    `&mut ${pkg}::farm::farm`, `&mut ${pkg}::farm::rewardvault`,
    `${pkg}::farm::stakingposition<${lpGeneric}>`, `&mut ${pkg}::farm::stakedtokenvault<${lpGeneric}>`,
    'u256', `&${pkg}::global_emission_controller::globalemissionconfig`, '&0x2::clock::clock', '&mut 0x2::tx_context::txcontext',
  ],
  'router::remove_liquidity': [
    `&${pkg}::router::router`, `&${pkg}::factory::factory`, `&mut ${pkg}::pair::pair<T0,T1>`,
    `vector<0x2::coin::coin<${lpGeneric}>>`, 'u256', 'u256', 'u256', 'u64', '&0x2::clock::clock', '&mut 0x2::tx_context::txcontext',
  ],
});

export function validateExitFunction(fn, target) {
  const expected = EXIT_FUNCTION_SIGNATURES[target];
  if (!expected || !sameAddress(fn?.packageId, V2_PACKAGE) || `${fn?.moduleName}::${fn?.name}` !== target
    || fn.visibility !== 'public' || fn.isEntry !== true || fn.typeParameters?.length !== 2 || fn.returns?.length !== 0
    || JSON.stringify(fn.parameters?.map(signature)) !== JSON.stringify(expected)) fail(`The deployed ${target} interface is not the verified V2 exit interface.`);
  return fn;
}

export async function verifyV2ExitInterfaces(client) {
  let entry = ABI_CACHE.get(client);
  if (!entry) {
    entry = Promise.all(Object.keys(EXIT_FUNCTION_SIGNATURES).map(async target => {
      const [moduleName, name] = target.split('::');
      const result = await client.core.getMoveFunction({ packageId: V2_PACKAGE, moduleName, name });
      return validateExitFunction(result.function, target);
    })).catch(error => { ABI_CACHE.delete(client); throw error; });
    ABI_CACHE.set(client, entry);
  }
  return entry;
}

async function listWalletLp(client, owner) {
  const coins = []; const ids = new Set(); let cursor = null;
  do {
    const page = await client.core.listCoins({ owner, coinType: V2_LP_TYPE, limit: 50, cursor });
    for (const coin of page.objects || []) {
      if (!sameAddress(ownerOf(coin), owner) || !typeIs(coin.type, V2_LP_COIN_TYPE) || ids.has(coin.objectId)) fail('The wallet LP objects could not be verified.');
      ids.add(coin.objectId);
      if (raw(coin.balance, 'Wallet LP balance') > 0n) coins.push(coin);
    }
    if (page.hasNextPage && (!page.cursor || page.cursor === cursor)) fail('Wallet LP pagination did not complete.');
    cursor = page.hasNextPage ? page.cursor : null;
  } while (cursor);
  return coins;
}

async function dynamicJson(client, parentId, name, expectedType) {
  const { dynamicField } = await client.core.getDynamicField({ parentId: address(parentId), name });
  if (!typeIs(dynamicField?.value?.type, expectedType)) fail('The farm configuration type could not be verified.');
  const { object } = await client.core.getObject({ objectId: dynamicField.fieldId, include: { json: true } });
  if (!sameAddress(object?.owner?.ObjectOwner, parentId) || !object?.json?.value) fail('The farm configuration owner could not be verified.');
  return object;
}

export async function loadV2ExitSnapshot({ client, bcs, Transaction, owner, now = Date.now }) {
  owner = address(owner);
  await verifyV2ExitInterfaces(client);
  const ids = [V2_POOL, V2_FARM, V2_ROUTER, V2_FACTORY, V2_REWARD_VAULT, V2_EMISSION_CONFIG, CLOCK];
  const [farmPosition, walletCoins, shared] = await Promise.all([
    getV2FarmPosition(client, owner), listWalletLp(client, owner), client.core.getObjects({ objectIds: ids, include: { json: true } }),
  ]);
  const objects = new Map(shared.objects.map(object => [normalizeAddress(object.objectId), object]));
  const take = (id, type) => expectObject(objects.get(normalizeAddress(id)), id, type);
  const pool = take(V2_POOL, `${V2_PACKAGE}::pair::Pair<${SUI_TYPE},${TREE_TYPE}>`);
  const farm = take(V2_FARM, `${V2_PACKAGE}::farm::Farm`);
  take(V2_ROUTER, `${V2_PACKAGE}::router::Router`);
  const factory = take(V2_FACTORY, `${V2_PACKAGE}::factory::Factory`);
  take(V2_REWARD_VAULT, `${V2_PACKAGE}::farm::RewardVault`);
  const emission = take(V2_EMISSION_CONFIG, `${V2_PACKAGE}::global_emission_controller::GlobalEmissionConfig`);
  const clock = take(CLOCK, '0x2::clock::Clock');
  const supply = raw(pool.json.total_supply, 'LP supply');
  if (!supply || supply !== raw(pool.json.lp_supply?.value, 'LP coin supply')) fail('The pool LP supply does not match its coin supply.');
  const reserves = { suiRaw: raw(pool.json.reserve0, 'SUI reserve'), treeRaw: raw(pool.json.reserve1, 'TREE reserve'),
    balanceSuiRaw: raw(pool.json.balance0, 'SUI pool balance'), balanceTreeRaw: raw(pool.json.balance1, 'TREE pool balance'), supplyRaw: supply };
  const farmPoolObject = await dynamicJson(client, farm.json.pools?.id,
    { type: '0x1::type_name::TypeName', bcs: bcs.string().serialize(LP_NAME).toBytes() }, `${V2_PACKAGE}::farm::Pool`);
  const farmPool = farmPoolObject.json.value;
  if (protocolType(farmPoolObject.json.name) !== normalizeType(V2_LP_TYPE) || protocolType(farmPool.pool_type) !== normalizeType(V2_LP_TYPE) || farmPool.is_lp_token !== true) fail('The farm entry is not the SUI/TREE LP pool.');
  const withdrawalFeeBps = raw(farmPool.withdrawal_fee, 'Farm withdrawal fee');
  if (withdrawalFeeBps >= 10_000n) fail('The farm withdrawal fee leaves no LP to withdraw.');
  let position = null, vault = null, stakerObject = null, unlockAtSeconds = null, canUnstakeNow = false;
  if (farmPosition) {
    const result = await client.core.getObjects({ objectIds: [farmPosition.positionId, farmPosition.vaultId], include: { json: true } });
    position = expectObject(result.objects[0], farmPosition.positionId, V2_STAKING_POSITION_TYPE);
    vault = expectObject(result.objects[1], farmPosition.vaultId, `${V2_PACKAGE}::farm::StakedTokenVault<${V2_LP_TYPE}>`);
    if (!sameAddress(ownerOf(position), owner) || !sameAddress(position.json.owner, owner) || !sameAddress(vault.json.owner, owner)
      || !sameAddress(position.json.vault_id, vault.objectId) || protocolType(position.json.pool_type) !== normalizeType(V2_LP_TYPE)
      || protocolType(vault.json.pool_type) !== normalizeType(V2_LP_TYPE)) fail('This V2 position and its vault do not belong to the connected wallet.');
    const staked = raw(position.json.amount, 'Staked LP');
    if (staked !== farmPosition.stakedLpRaw || staked !== raw(vault.json.amount, 'Vault LP') || staked !== raw(vault.json.balance, 'Vault balance')) fail('The farm position changed while it was loading. Refresh and try again.');
    stakerObject = await dynamicJson(client, farmPool.stakers?.id,
      { type: 'address', bcs: bcs.Address.serialize(owner).toBytes() }, `${V2_PACKAGE}::farm::Staker`);
    if (!sameAddress(stakerObject.json.name, owner) || raw(stakerObject.json.value.amount, 'Farm staker amount') !== staked) fail('The farm staker record does not match this position.');
    // Read the deployed eligibility functions; do not infer eligibility from a UI timer.
    const view = new Transaction(); view.setSender(owner);
    view.moveCall({ target: `${V2_PACKAGE}::farm::get_min_unstake_time`, typeArguments: [V2_LP_TYPE],
      arguments: [view.object(V2_FARM), view.pure.address(owner)] });
    view.moveCall({ target: `${V2_PACKAGE}::farm::can_unstake_now`, typeArguments: [V2_LP_TYPE],
      arguments: [view.object(V2_FARM), view.pure.address(owner), view.object(CLOCK)] });
    const eligibility = await client.core.simulateTransaction({ transaction: view, include: { effects: true, commandResults: true } });
    if (coreResult(eligibility)?.effects?.status?.success !== true) fail(exitFailure(eligibility, 'The farm eligibility check failed.'));
    const results = eligibility.commandResults;
    if (results?.length !== 2 || results.some(item => item.returnValues?.length !== 1)) fail('The farm eligibility response could not be verified.');
    unlockAtSeconds = BigInt(bcs.u64().parse(results[0].returnValues[0].bcs));
    canUnstakeNow = bcs.bool().parse(results[1].returnValues[0].bcs);
  }
  const chainSeconds = raw(clock.json.timestamp_ms, 'Sui clock') / 1_000n;
  const blocked = farm.json.paused === true ? 'The V2 farm is paused.' : farmPool.active !== true ? 'The V2 farm pool is inactive.'
    : emission.json.paused === true ? 'The farm emission configuration is paused.'
      : raw(emission.json.emission_start_timestamp, 'Emission start') === 0n ? 'Farm emissions are not initialized.'
        : position && !canUnstakeNow ? `LP can be unstaked after ${new Date(Number(unlockAtSeconds) * 1000).toLocaleString()}.` : '';
  return Object.freeze({ owner, capturedAt: now(), chainSeconds, reserves: Object.freeze(reserves), withdrawalFeeBps,
    walletCoins, walletLpRaw: walletCoins.reduce((sum, coin) => sum + BigInt(coin.balance), 0n),
    stakedLpRaw: position ? BigInt(position.json.amount) : 0n, position, vault, unlockAtSeconds, canUnstakeNow,
    unstakeBlocked: blocked, removalBlocked: factory.json.paused === true ? 'The SuiDEX factory is paused.' : '',
    evidence: { poolVersion: pool.version, farmVersion: farm.version, farmPoolId: farmPoolObject.objectId,
      farmPoolVersion: farmPoolObject.version, positionVersion: position?.version || null, stakerVersion: stakerObject?.version || null } });
}

export function assertFreshExitSnapshot(snapshot, owner, now = Date.now()) {
  if (!snapshot || !sameAddress(snapshot.owner, address(owner))) fail('The exit belongs to a different wallet.');
  if (!Number.isFinite(snapshot.capturedAt) || now < snapshot.capturedAt || now - snapshot.capturedAt > EXIT_SNAPSHOT_MS) fail('The exit amounts expired. Refresh before approving.');
}

export function quoteV2Exit(snapshot, { source, action = 'withdraw', percent = '100', amountRaw, slippageBps = 100 }, now = Date.now()) {
  assertFreshExitSnapshot(snapshot, snapshot.owner, now);
  if (!['staked', 'wallet'].includes(source) || !['withdraw', 'unstake'].includes(action) || source === 'wallet' && action === 'unstake') fail('Choose an available V2 exit action.');
  const available = source === 'staked' ? snapshot.stakedLpRaw : snapshot.walletLpRaw;
  const amount = amountRaw === undefined ? lpForPercent(available, percent) : raw(amountRaw, 'LP amount');
  if (amount <= 0n || amount > available || amount > U64_MAX) fail('The selected LP amount is no longer available.');
  const feeLpRaw = source === 'staked' ? amount * snapshot.withdrawalFeeBps / 10_000n : 0n;
  const receivedLpRaw = amount - feeLpRaw;
  if (receivedLpRaw <= 0n) fail('The withdrawal fee leaves no LP.');
  const bps = BigInt(slippageBps);
  if (bps < 10n || bps > 500n) fail('Slippage must be between 0.1% and 5%.');
  const r = snapshot.reserves;
  const suiRaw = receivedLpRaw * r.balanceSuiRaw / r.supplyRaw;
  const treeRaw = receivedLpRaw * r.balanceTreeRaw / r.supplyRaw;
  // Protect the displayed outputs. Stale reserves must never weaken that protection.
  const minSuiRaw = suiRaw * (10_000n - bps) / 10_000n;
  const minTreeRaw = treeRaw * (10_000n - bps) / 10_000n;
  if (action === 'withdraw' && (receivedLpRaw * r.suiRaw / r.supplyRaw < minSuiRaw
    || receivedLpRaw * r.treeRaw / r.supplyRaw < minTreeRaw)) fail('The pool reserves cannot satisfy the displayed minimum outputs. Refresh before withdrawing.');
  if (action === 'withdraw' && (minSuiRaw <= 0n || minTreeRaw <= 0n)) fail('This LP amount is too small to protect both token outputs.');
  return Object.freeze({ owner: snapshot.owner, source, action, amountRaw: amount, feeLpRaw, receivedLpRaw,
    withdrawalFeeBps: source === 'staked' ? snapshot.withdrawalFeeBps : 0n, suiRaw, treeRaw, minSuiRaw, minTreeRaw,
    slippageBps: Number(bps), capturedAt: snapshot.capturedAt, deadline: BigInt(Math.floor(now / 1000)) + BigInt(EXIT_DEADLINE_SECONDS) });
}

export function assertV2ExitTransaction(transaction, operation, owner) {
  const data = transaction.getData();
  if (!sameAddress(data.sender, owner)) fail('The V2 transaction sender changed.');
  const expected = operation === 'unstake' ? 'farm::unstake_lp' : operation === 'remove' ? 'router::remove_liquidity' : '';
  const calls = data.commands.filter(command => command.$kind === 'MoveCall');
  if (!expected || calls.length !== 1) fail('Unexpected commands in the V2 exit.');
  const call = calls[0].MoveCall;
  if (!sameAddress(call.package, V2_PACKAGE) || `${call.module}::${call.function}` !== expected
    || call.typeArguments.length !== 2 || !typeIs(call.typeArguments[0], SUI_TYPE) || !typeIs(call.typeArguments[1], TREE_TYPE)) fail('The V2 exit target or token pair changed.');
  const allowed = operation === 'unstake' ? ['MoveCall'] : ['MakeMoveVec', 'MoveCall'];
  if (data.commands.some(command => !allowed.includes(command.$kind)) || data.commands.length !== (operation === 'unstake' ? 1 : 2)) fail('The V2 exit contains an unrelated action.');
  return transaction;
}

export function buildV2UnstakeTransaction({ Transaction, snapshot, quote, owner, now = Date.now() }) {
  assertFreshExitSnapshot(snapshot, owner, now);
  if (snapshot.unstakeBlocked) fail(snapshot.unstakeBlocked);
  if (!snapshot.position || quote.source !== 'staked') fail('No staked V2 position is available.');
  if (!sameAddress(ownerOf(snapshot.position), owner) || !sameAddress(snapshot.position.json?.owner, owner)
    || !typeIs(snapshot.position.type, V2_STAKING_POSITION_TYPE) || !sameAddress(snapshot.vault?.json?.owner, owner)
    || !sameAddress(snapshot.position.json?.vault_id, snapshot.vault?.objectId)
    || raw(snapshot.position.json?.amount, 'Owned position amount') !== snapshot.stakedLpRaw) fail('The owned V2 farm position changed. Refresh before unstaking.');
  const checked = quoteV2Exit(snapshot, { source: 'staked', action: quote.action, amountRaw: quote.amountRaw, slippageBps: quote.slippageBps }, now);
  if (checked.feeLpRaw !== quote.feeLpRaw || !sameAddress(quote.owner, owner)) fail('The farm withdrawal fee or wallet changed.');
  const transaction = new Transaction(); transaction.setSender(owner);
  transaction.moveCall({ target: `${V2_PACKAGE}::farm::unstake_lp`, typeArguments: [SUI_TYPE, TREE_TYPE], arguments: [
    transaction.object(V2_FARM), transaction.object(V2_REWARD_VAULT), transaction.objectRef(ownedRef(snapshot.position)),
    transaction.object(snapshot.vault.objectId), transaction.pure.u256(quote.amountRaw), transaction.object(V2_EMISSION_CONFIG), transaction.object(CLOCK),
  ] });
  assertV2ExitTransaction(transaction, 'unstake', owner);
  return { transaction, operation: 'unstake', owner, quote, positionId: snapshot.position.objectId };
}

export function buildV2RemoveLiquidityTransaction({ Transaction, snapshot, quote, owner, allowedCoinIds, now = Date.now() }) {
  assertFreshExitSnapshot(snapshot, owner, now);
  if (snapshot.removalBlocked) fail(snapshot.removalBlocked);
  if (quote.source !== 'wallet' || quote.action !== 'withdraw' || !sameAddress(quote.owner, owner)) fail('Only verified wallet LP can be removed.');
  if (quote.deadline <= BigInt(Math.floor(now / 1000)) || quote.deadline > BigInt(Math.floor(now / 1000) + EXIT_DEADLINE_SECONDS)) fail('The liquidity-removal deadline is invalid.');
  const checked = quoteV2Exit(snapshot, { source: 'wallet', amountRaw: quote.amountRaw, slippageBps: quote.slippageBps }, now);
  if (checked.minSuiRaw !== quote.minSuiRaw || checked.minTreeRaw !== quote.minTreeRaw) fail('The protected output amounts changed.');
  const allowed = allowedCoinIds ? new Set(allowedCoinIds.map(address)) : null;
  const candidates = snapshot.walletCoins.filter(coin => !allowed || allowed.has(coin.objectId.toLowerCase()))
    .sort((a, b) => BigInt(a.balance) === BigInt(b.balance) ? a.objectId.localeCompare(b.objectId) : BigInt(a.balance) > BigInt(b.balance) ? -1 : 1);
  let total = 0n; const selected = [];
  for (const coin of candidates) {
    if (!sameAddress(ownerOf(coin), owner) || !typeIs(coin.type, V2_LP_COIN_TYPE)) fail('A selected LP coin is not owned by this wallet.');
    selected.push(coin); total += raw(coin.balance, 'Selected LP balance'); if (total >= quote.amountRaw) break;
  }
  if (total < quote.amountRaw || selected.length > 200) fail('The selected wallet LP is unavailable. Refresh your wallet LP before continuing.');
  const transaction = new Transaction(); transaction.setSender(owner);
  const vector = transaction.makeMoveVec({ type: V2_LP_COIN_TYPE, elements: selected.map(coin => transaction.objectRef(ownedRef(coin))) });
  transaction.moveCall({ target: `${V2_PACKAGE}::router::remove_liquidity`, typeArguments: [SUI_TYPE, TREE_TYPE], arguments: [
    transaction.object(V2_ROUTER), transaction.object(V2_FACTORY), transaction.object(V2_POOL), vector,
    transaction.pure.u256(quote.amountRaw), transaction.pure.u256(quote.minSuiRaw), transaction.pure.u256(quote.minTreeRaw),
    transaction.pure.u64(quote.deadline), transaction.object(CLOCK),
  ] });
  assertV2ExitTransaction(transaction, 'remove', owner);
  return { transaction, operation: 'remove', owner, quote, coinIds: selected.map(coin => coin.objectId) };
}

function balanceDelta(result, owner, coinType) {
  return (result.balanceChanges || []).reduce((sum, item) => {
    const itemOwner = item.address ?? item.owner?.AddressOwner ?? item.owner?.address;
    return sameAddress(itemOwner, owner) && typeIs(item.coinType, coinType) ? sum + BigInt(item.amount) : sum;
  }, 0n);
}

export function verifyV2ExitReceipt(result, built, expectedDigest) {
  const tx = coreResult(result);
  if (!tx || tx.effects?.status?.success !== true) fail(exitFailure(result, 'The exit did not finalize successfully.'));
  const digest = tx.digest || tx.effects.transactionDigest;
  if (expectedDigest && digest !== expectedDigest) fail('The finalized transaction digest did not match.');
  const gas = tx.effects.gasUsed;
  const netGasRaw = raw(gas?.computationCost, 'Computation gas') + raw(gas?.storageCost, 'Storage gas') - raw(gas?.storageRebate, 'Storage rebate');
  const owner = built.owner;
  const events = tx.events || [];
  const eventType = built.operation === 'unstake' ? `${V2_PACKAGE}::farm::Unstaked` : `${V2_PACKAGE}::pair::LPBurn<${SUI_TYPE},${TREE_TYPE}>`;
  const matches = events.filter(event => typeIs(event.eventType ?? event.type, eventType));
  if (matches.length !== 1) fail('The exact V2 exit event could not be verified.');
  const event = matches[0].json;
  if (!event || !sameAddress(event.staker ?? event.sender, owner)) fail('The V2 exit event belongs to a different wallet.');
  const amount = raw(event.amount ?? event.liquidity, 'Exit event amount');
  if (amount !== built.quote.amountRaw) fail('The finalized LP amount does not match the selected amount.');
  const createdObjectIds = (tx.effects.changedObjects || []).filter(item => item.idOperation === 'Created' && sameAddress(item.outputOwner?.AddressOwner, owner)).map(item => item.objectId);
  if (built.operation === 'unstake') {
    if (protocolType(event.pool_type) !== normalizeType(V2_LP_TYPE)) fail('The unstake event is for another farm pool.');
    const receivedLpRaw = balanceDelta(tx, owner, V2_LP_TYPE);
    if (receivedLpRaw <= 0n || receivedLpRaw > amount) fail('The unstaked LP receipt could not be verified.');
    return { digest, operation: 'unstake', amountRaw: amount, receivedLpRaw, feeLpRaw: amount - receivedLpRaw,
      feeChanged: receivedLpRaw !== built.quote.receivedLpRaw, victoryRaw: balanceDelta(tx, owner, VICTORY_TYPE), netGasRaw, createdObjectIds };
  }
  const suiRaw = raw(event.amount0, 'Removed SUI'), treeRaw = raw(event.amount1, 'Removed TREE');
  if (suiRaw < built.quote.minSuiRaw || treeRaw < built.quote.minTreeRaw || balanceDelta(tx, owner, V2_LP_TYPE) !== -amount
    || balanceDelta(tx, owner, TREE_TYPE) !== treeRaw || balanceDelta(tx, owner, SUI_TYPE) + netGasRaw !== suiRaw) fail('The finalized token outputs do not match the protected removal.');
  return { digest, operation: 'remove', amountRaw: amount, suiRaw, treeRaw, netGasRaw, createdObjectIds };
}

export async function simulateV2Exit({ client, Transaction, built }) {
  assertV2ExitTransaction(built.transaction, built.operation, built.owner);
  // Simulate a copy. The original Transaction retains wallet-managed gas selection.
  const copy = Transaction.from(built.transaction);
  const result = await client.core.simulateTransaction({ transaction: copy,
    include: { effects: true, balanceChanges: true, events: true } });
  return { result, receipt: verifyV2ExitReceipt(result, built) };
}

export function parseExitJournal(text, owner) {
  if (!text) return null;
  let value; try { value = JSON.parse(text); } catch { fail('The saved V2 exit cannot be read.'); }
  if (value.version !== 1 || !sameAddress(address(value.owner), address(owner))) return null;
  if (!['unstake', 'withdraw'].includes(value.action) || !['unstake', 'remove'].includes(value.operation)
    || !['wallet', 'pending', 'ready', 'complete', 'unknown'].includes(value.phase)) fail('The saved V2 exit is invalid.');
  for (const key of ['amountRaw', 'receivedLpRaw', 'minSuiRaw', 'minTreeRaw']) raw(value[key], 'Saved exit amount');
  if (BigInt(value.amountRaw) <= 0n || BigInt(value.amountRaw) > U64_MAX) fail('The saved LP amount is invalid.');
  if (value.digest !== null && !/^[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(value.digest || '')) fail('The saved transaction digest is invalid.');
  if (value.phase === 'ready' && (value.operation !== 'unstake' || value.action !== 'withdraw' || !value.digest)
    || ['pending', 'complete'].includes(value.phase) && !value.digest
    || ['wallet', 'unknown'].includes(value.phase) && value.digest) fail('The saved exit stage is invalid.');
  return value;
}

export function journalBuilt(journal) {
  return { operation: journal.operation, owner: journal.owner, quote: {
    amountRaw: BigInt(journal.amountRaw), receivedLpRaw: BigInt(journal.receivedLpRaw),
    minSuiRaw: BigInt(journal.minSuiRaw), minTreeRaw: BigInt(journal.minTreeRaw),
  } };
}

export function createExitOwnerGuard(getOwner) {
  let boundOwner = getOwner() || null; let epoch = 0; let invalid = false;
  return {
    observe() { const current = getOwner() || null; if (boundOwner && !sameAddress(current, boundOwner)) { invalid = true; epoch++; } else if (!boundOwner && current) boundOwner = current; return !invalid; },
    capture() { if (!this.observe() || !boundOwner) fail('Reconnect the wallet and reload this page before continuing.'); return { owner: boundOwner, epoch }; },
    assert(token) { if (!this.observe() || token.epoch !== epoch || !sameAddress(token.owner, getOwner())) fail('The connected wallet changed. No further wallet request was made.'); },
    get invalid() { return invalid; },
  };
}
