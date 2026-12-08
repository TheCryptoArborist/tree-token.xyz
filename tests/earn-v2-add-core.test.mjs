import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as core from '../dapp/earn-v2-add-core.js';
import { SUI_TYPE, TREE_TYPE, V2_PACKAGE, V2_POOL, V2_ROUTER, V2_FACTORY, CLOCK,
  V2_FARM, V2_REWARD_VAULT, V2_EMISSION_CONFIG, V2_LP_TYPE, V2_LP_COIN_TYPE, V2_STAKING_POSITION_TYPE,
  normalizeAddress, normalizeType } from '../dapp/earn-transactions-core.js';
const { Transaction } = await import(process.env.SUI_SDK_ROOT
  ? pathToFileURL(resolve(process.env.SUI_SDK_ROOT, 'dist/transactions/index.mjs')).href : '@mysten/sui/transactions');
const OWNER = `0x${'a'.repeat(64)}`, OTHER = `0x${'b'.repeat(64)}`;
const SUI_COIN = `0x${'1'.repeat(64)}`, TREE_COIN = `0x${'2'.repeat(64)}`, TREE_EXTRA = `0x${'3'.repeat(64)}`;
const LP_COIN = `0x${'4'.repeat(64)}`, UNRELATED_LP = `0x${'5'.repeat(64)}`, POSITION = `0x${'6'.repeat(64)}`, VAULT = `0x${'7'.repeat(64)}`;
const FARM_TABLE = `0x${'8'.repeat(64)}`, FARM_ENTRY = `0x${'9'.repeat(64)}`;
const DIGEST = '11111111111111111111111111111111', OTHER_DIGEST = '22222222222222222222222222222222';
const NOW = 1_800_000_000_000;
const shared = id => ({ $kind: 'Shared', Shared: { initialSharedVersion: '1' } });
const owned = owner => ({ $kind: 'AddressOwner', AddressOwner: owner });
const coin = (objectId, balance, type = TREE_TYPE, owner = OWNER) => ({ objectId, balance: String(balance), type: `0x2::coin::Coin<${type}>`, version: '42', digest: DIGEST, owner: owned(owner) });
const object = (objectId, type, json) => ({ objectId, type, json, version: '42', digest: DIGEST, owner: shared(objectId) });

function parameterBody(text) {
  if (/^T\d+$/.test(text)) return { $kind: 'typeParameter', index: Number(text.slice(1)) };
  if (text.startsWith('vector<')) return { $kind: 'vector', vector: parameterBody(text.slice(7, -1)) };
  if (!text.includes('::')) return { $kind: text };
  const start = text.indexOf('<'); let typeName = text, parameters = [];
  if (start >= 0) {
    typeName = text.slice(0, start); const inside = text.slice(start + 1, -1); let level = 0, from = 0;
    for (let i = 0; i < inside.length; i++) { if (inside[i] === '<') level++; if (inside[i] === '>') level--; if (inside[i] === ',' && level === 0) { parameters.push(parameterBody(inside.slice(from, i))); from = i + 1; } }
    parameters.push(parameterBody(inside.slice(from)));
  }
  return { $kind: 'datatype', datatype: { typeName, typeParameters: parameters } };
}
function fn(target) {
  const [moduleName, name] = target.split('::');
  return { packageId: V2_PACKAGE, moduleName, name, visibility: 'public', isEntry: true, typeParameters: [{}, {}], returns: [],
    parameters: core.V2_ADD_FUNCTION_SIGNATURES[target].map(text => ({ reference: text.startsWith('&mut ') ? 'mutable' : text.startsWith('&') ? 'immutable' : null,
      body: parameterBody(text.replace(/^&mut |^&/, '')) })) };
}

function harness(options = {}) {
  const calls = { balances: 0, coinPages: 0, transactions: 0, owned: 0 };
  const sui = options.suiCoins ?? [coin(SUI_COIN, 1_000_000_000n, SUI_TYPE)];
  const tree = options.treeCoins ?? [coin(TREE_COIN, 800_000_000n), coin(TREE_EXTRA, 200_000_000n)];
  const addresses = { [normalizeType(SUI_TYPE)]: BigInt(options.suiAddress ?? 0), [normalizeType(TREE_TYPE)]: BigInt(options.treeAddress ?? 0) };
  const objects = [
    object(V2_POOL, `${V2_PACKAGE}::pair::Pair<${SUI_TYPE},${TREE_TYPE}>`, { reserve0: '1000000000000', reserve1: '37000000000000', balance0: '1000000000000', balance1: '37000000000000', total_supply: '1000000000', lp_supply: { value: '1000000000' } }),
    object(V2_ROUTER, `${V2_PACKAGE}::router::Router`, {}),
    object(V2_FACTORY, `${V2_PACKAGE}::factory::Factory`, { all_pairs: [V2_POOL], is_paused: false }),
    object(CLOCK, '0x2::clock::Clock', { timestamp_ms: String(NOW) }),
    object(V2_FARM, `${V2_PACKAGE}::farm::Farm`, { paused: false, pools: { id: FARM_TABLE } }),
    object(V2_REWARD_VAULT, `${V2_PACKAGE}::farm::RewardVault`, {}),
    object(V2_EMISSION_CONFIG, `${V2_PACKAGE}::global_emission_controller::GlobalEmissionConfig`, { paused: false }),
    { ...object(FARM_ENTRY, `0x2::dynamic_field::Field<0x1::type_name::TypeName,${V2_PACKAGE}::farm::Pool>`, {
      name: V2_LP_TYPE, value: { pool_type: V2_LP_TYPE, deposit_fee: String(options.depositFeeBps ?? 200), is_lp_token: true, active: true },
    }), owner: { $kind: 'ObjectOwner', ObjectOwner: FARM_TABLE } },
  ];
  options.objects?.(objects);
  const map = new Map(objects.map(item => [normalizeAddress(item.objectId), item]));
  const rpc = { core: {
    getMoveFunction: async ({ moduleName, name }) => ({ function: options.function?.(fn(`${moduleName}::${name}`)) ?? fn(`${moduleName}::${name}`) }),
    getObjects: async ({ objectIds }) => ({ objects: objectIds.map(id => structuredClone(map.get(normalizeAddress(id)))) }),
    listCoins: async ({ coinType, cursor }) => {
      calls.coinPages++; if (options.listCoins) return options.listCoins({ coinType, cursor, sui, tree });
      return { objects: structuredClone(normalizeType(coinType) === normalizeType(SUI_TYPE) ? sui : tree), hasNextPage: false, cursor: null };
    },
    getBalance: async ({ coinType }) => {
      calls.balances++; const coins = normalizeType(coinType) === normalizeType(SUI_TYPE) ? sui : tree;
      const coinBalance = coins.reduce((sum, item) => sum + BigInt(item.balance), 0n), addressBalance = addresses[normalizeType(coinType)];
      return { balance: { coinType, coinBalance: String(coinBalance), addressBalance: String(addressBalance), balance: String(coinBalance + addressBalance + BigInt(options.balanceMismatch ?? 0)) } };
    },
    listOwnedObjects: async () => { calls.owned++; return { objects: options.positions || [], hasNextPage: false, cursor: null }; },
    getObject: async ({ objectId }) => ({ object: structuredClone(options.extraObjects?.[objectId] ?? map.get(normalizeAddress(objectId))) }),
    getTransaction: async () => { calls.transactions++; return options.depositResult; },
    getDynamicField: async ({ parentId, name }) => {
      assert.equal(parentId, FARM_TABLE); assert.equal(name.type, '0x1::type_name::TypeName'); assert.ok(name.bcs instanceof Uint8Array);
      return { dynamicField: { fieldId: FARM_ENTRY, value: { type: `${V2_PACKAGE}::farm::Pool` } } };
    },
  } };
  return { client: rpc, calls, objects, map };
}

async function builtDeposit(options = {}, amount = 10_000_000n, token = 'SUI') {
  const h = harness(options), snapshot = await core.loadV2AddSnapshot({ client: h.client, owner: OWNER, now: () => NOW });
  const quote = core.quoteV2Add(snapshot, { token, amountRaw: amount }, NOW);
  const built = await core.buildV2AddTransaction({ Transaction, client: h.client, snapshot, quote, owner: OWNER, now: NOW });
  return { ...h, snapshot, quote, built };
}

function depositResult(built, { suiRaw = built.quote.suiRaw, treeRaw = built.quote.treeRaw, lpRaw = built.quote.expectedLpRaw, gas = 250n } = {}) {
  const funding = core.assertV2AddTransaction(built);
  return { $kind: 'Transaction', Transaction: { digest: DIGEST,
    transaction: built.transaction.getData(),
    effects: { status: { success: true }, gasUsed: { computationCost: '100', storageCost: '200', storageRebate: String(300n - gas) },
      changedObjects: [
        { objectId: V2_POOL, outputState: 'ObjectWrite', idOperation: 'None' },
        { objectId: LP_COIN, outputState: 'ObjectWrite', idOperation: 'Created', outputOwner: owned(OWNER) },
        ...funding.map(objectId => ({ objectId, inputOwner: owned(OWNER), outputState: 'ObjectWrite' })),
      ] },
    objectTypes: { [LP_COIN]: V2_LP_COIN_TYPE, ...Object.fromEntries(funding.map(id => [id, `0x2::coin::Coin<${TREE_TYPE}>`])) },
    events: [{ sender: OWNER, eventType: `${V2_PACKAGE}::pair::LPMint<${SUI_TYPE},${TREE_TYPE}>`, json: {
      sender: OWNER, token0_type: SUI_TYPE, token1_type: TREE_TYPE, amount0: String(suiRaw), amount1: String(treeRaw), liquidity: String(lpRaw), lp_coin_id: LP_COIN,
    } }],
    balanceChanges: [
      { address: OWNER, coinType: SUI_TYPE, amount: String(-BigInt(suiRaw) - gas) },
      { address: OWNER, coinType: TREE_TYPE, amount: String(-BigInt(treeRaw)) },
      { address: OWNER, coinType: V2_LP_TYPE, amount: String(lpRaw) },
    ],
  } };
}

// Public ratio quotes never request wallet data and all arithmetic stays integer-exact.
const publicHarness = harness();
const publicSnapshot = await core.loadV2AddSnapshot({ client: publicHarness.client, now: () => NOW });
assert.equal(publicSnapshot.balances, null); assert.equal(publicSnapshot.owner, null);
assert.deepEqual(publicHarness.calls, { balances: 0, coinPages: 0, transactions: 0, owned: 0 });
const publicQuote = core.quoteV2Add(publicSnapshot, { token: 'SUI', amountRaw: 10_000_001n }, NOW);
assert.equal(publicQuote.treeRaw, 370_000_037n);
const precise = core.quoteV2Add(publicSnapshot, { token: 'TREE', amountRaw: 9_007_199_254_740_993n }, NOW);
assert.equal(precise.suiRaw, (9_007_199_254_740_993n + 36n) / 37n);
for (const amountRaw of [0n, -1n, '1e6', '0.1', 'Infinity', 1n << 64n]) assert.throws(() => core.quoteV2Add(publicSnapshot, { token: 'SUI', amountRaw }, NOW));
assert.throws(() => core.quoteV2Add(publicSnapshot, { token: 'TREE', amountRaw: 1n }, NOW), /too small/);
assert.throws(() => core.quoteV2Add(publicSnapshot, { token: 'BTC', amountRaw: 100n }, NOW), /SUI or TREE/);
assert.throws(() => core.quoteV2Add(publicSnapshot, { token: 'SUI', amountRaw: 100n, slippageBps: 999 }, NOW), /Slippage/);
assert.throws(() => core.assertFreshV2AddSnapshot(publicSnapshot, OWNER, NOW), /different wallet/);
assert.throws(() => core.assertFreshV2AddSnapshot(publicSnapshot, null, NOW + 60_001), /expired/);
assert.throws(() => core.assertFreshV2AddSnapshot({ ...publicSnapshot }, null, NOW), /verified/);

// ABI, fixed pool, pause state, supply, and coin ownership are fail-closed.
for (const mutate of [
  items => { items[0].objectId = OTHER; },
  items => { items[0].type = `${V2_PACKAGE}::pair::Pair<${TREE_TYPE},${SUI_TYPE}>`; },
  items => { items[0].json.lp_supply.value = '1'; },
  items => { items[0].json.balance0 = '1'; },
  items => { items[2].json.all_pairs = []; },
  items => { delete items[2].json.is_paused; },
]) { const h = harness({ objects: mutate }); await assert.rejects(core.loadV2AddSnapshot({ client: h.client, now: () => NOW })); }
const paused = harness({ objects: items => { items[2].json.is_paused = true; } });
const pausedSnapshot = await core.loadV2AddSnapshot({ client: paused.client, now: () => NOW });
assert.throws(() => core.quoteV2Add(pausedSnapshot, { token: 'SUI', amountRaw: 10_000_000n }, NOW), /paused/);
const wrongAbi = harness({ function: fn => ({ ...fn, returns: [{}] }) });
await assert.rejects(core.loadV2AddSnapshot({ client: wrongAbi.client }), /interface/);
await assert.rejects(builtDeposit({ treeCoins: [coin(TREE_COIN, 800_000_000n, TREE_TYPE, OTHER)] }), /wallet coin/);
await assert.rejects(builtDeposit({ balanceMismatch: 1 }), /balance changed/);
await assert.rejects(builtDeposit({ listCoins: ({ sui, tree, coinType }) => ({ objects: normalizeType(coinType) === normalizeType(SUI_TYPE) ? sui : [tree[0], tree[0]], hasNextPage: false }) }), /duplicate/);
await assert.rejects(builtDeposit({ listCoins: () => ({ objects: [], hasNextPage: true, cursor: null }) }), /pagination/);
await assert.rejects(builtDeposit({ listCoins: () => ({ objects: [], hasNextPage: true, cursor: 'repeated' }) }), /pagination/);
const paged = await builtDeposit({ listCoins: ({ sui, tree, coinType, cursor }) => normalizeType(coinType) === normalizeType(SUI_TYPE)
  ? { objects: sui, hasNextPage: false } : cursor ? { objects: [tree[1]], hasNextPage: false } : { objects: [tree[0]], hasNextPage: true, cursor: 'second' } });
assert.equal(paged.calls.coinPages, 3);

// Coin-object, address-only, and mixed funding all construct one direct deposit; no swap.
const objectCase = await builtDeposit();
const addressCase = await builtDeposit({ suiCoins: [], treeCoins: [], suiAddress: 1_000_000_000n, treeAddress: 1_000_000_000n });
const mixedCase = await builtDeposit({ suiCoins: [coin(SUI_COIN, 105_000_000n, SUI_TYPE)], suiAddress: 6_000_000n,
  treeCoins: [coin(TREE_COIN, 250_000_000n)], treeAddress: 150_000_000n });
for (const sample of [objectCase, addressCase, mixedCase]) {
  const data = sample.built.transaction.getData();
  assert.equal(data.gasData.payment, null); assert.equal(data.gasData.budget, null);
  assert.equal(data.commands.filter(c => c.MoveCall?.module === 'router').length, 1);
  assert.ok(data.commands.every(c => !c.MoveCall || ['add_liquidity', 'redeem_funds'].includes(c.MoveCall.function)));
  const receipt = core.verifyV2AddReceipt(depositResult(sample.built), sample.built, DIGEST);
  assert.equal(receipt.lpCoinId, LP_COIN); assert.deepEqual(receipt.createdObjectIds, [LP_COIN]);
  assert.equal(receipt.suiRaw, sample.quote.suiRaw); assert.equal(receipt.treeRaw, sample.quote.treeRaw);
}
assert.equal(addressCase.built.transaction.getData().commands.filter(c => c.MoveCall?.function === 'redeem_funds').length, 2);
assert.equal(mixedCase.built.transaction.getData().commands.filter(c => c.MergeCoins).length, 2);
await assert.rejects(builtDeposit({ suiCoins: [], suiAddress: 109_999_999n }), /0.1 SUI/);
await assert.rejects(builtDeposit({ treeCoins: [], treeAddress: 1n }), /not enough/);
await assert.rejects(core.buildV2AddTransaction({ Transaction, client: objectCase.client, snapshot: objectCase.snapshot, quote: objectCase.quote, owner: OTHER, now: NOW }), /different wallet/);
await assert.rejects(core.buildV2AddTransaction({ Transaction, client: objectCase.client, snapshot: objectCase.snapshot, quote: { ...objectCase.quote, minTreeRaw: 1n }, owner: OWNER, now: NOW }), /quote changed/);
await assert.rejects(core.buildV2AddTransaction({ Transaction, client: objectCase.client, snapshot: objectCase.snapshot, quote: { ...objectCase.quote, deadline: 1n }, owner: OWNER, now: NOW }), /deadline/);

// A persisted intent is sufficient for receipt recovery; simulation outputs cannot become live receipts.
const goodResult = depositResult(objectCase.built);
const persisted = { operation: 'add', owner: OWNER, quote: JSON.parse(JSON.stringify(objectCase.quote, (_, value) => typeof value === 'bigint' ? String(value) : value)) };
assert.equal(core.verifyV2AddReceipt(goodResult, persisted, DIGEST).lpRaw, objectCase.quote.expectedLpRaw);
const noDigest = structuredClone(goodResult); delete noDigest.Transaction.digest;
assert.throws(() => core.verifyV2AddReceipt(noDigest, persisted), /digest/);
const simulation = core.verifyV2AddReceipt(noDigest, persisted, undefined, { simulation: true });
assert.equal(simulation.digest, null); assert.equal(simulation.simulated, true);
await assert.rejects(core.buildV2AddedLpStake({ Transaction, client: objectCase.client, owner: OWNER, receipt: simulation }), /finalized/);
assert.equal(core.verifyV2AddReceipt(depositResult(objectCase.built, { gas: -25n }), objectCase.built).netGasRaw, -25n);
assert.throws(() => core.verifyV2AddReceipt(goodResult, persisted, OTHER_DIGEST), /digest/);
for (const mutate of [
  result => { result.Transaction.transaction.sender = OTHER; },
  result => { result.Transaction.events[0].json.sender = OTHER; },
  result => { result.Transaction.events[0].json.token1_type = SUI_TYPE; },
  result => { result.Transaction.events[0].json.lp_coin_id = UNRELATED_LP; },
  result => { result.Transaction.effects.changedObjects[1].idOperation = 'None'; },
  result => { result.Transaction.effects.changedObjects[1].outputOwner = owned(OTHER); },
  result => { result.Transaction.objectTypes[LP_COIN] = `0x2::coin::Coin<${TREE_TYPE}>`; },
  result => { result.Transaction.events[0].json.liquidity = '0'; },
  result => { result.Transaction.events[0].json.amount0 = String(objectCase.quote.suiRaw + 1n); },
  result => { result.Transaction.events[0].json.amount1 = String(objectCase.quote.minTreeRaw - 1n); },
  result => { result.Transaction.balanceChanges[1].amount = '-1'; },
  result => { result.Transaction.effects.changedObjects[2].inputOwner = owned(OTHER); },
  result => { result.Transaction.effects.changedObjects = result.Transaction.effects.changedObjects.filter(item => item.objectId !== V2_POOL); },
  result => { result.Transaction.events.push(structuredClone(result.Transaction.events[0])); },
  result => { delete result.Transaction.transaction; },
  result => { result.Transaction.balanceChanges.push({ address: OWNER, coinType: '0x2::bad::BAD', amount: '-1' }); },
]) { const changed = structuredClone(goodResult); mutate(changed); assert.throws(() => core.verifyV2AddReceipt(changed, persisted)); }

// Strict command checks reject swapped targets, lowered minima, foreign receivers and address withdrawals.
function changedTransaction(sample, mutate) {
  const data = structuredClone(sample.built.transaction.getData()); mutate(data);
  return { ...sample.built, transaction: { getData: () => data } };
}
assert.throws(() => core.assertV2AddTransaction(changedTransaction(objectCase, data => { data.commands.find(c => c.MoveCall?.module === 'router').MoveCall.function = 'swap_exact_input'; })), /verified V2/);
assert.throws(() => core.assertV2AddTransaction(changedTransaction(objectCase, data => { const call = data.commands.find(c => c.MoveCall?.module === 'router').MoveCall; data.inputs[call.arguments[2].Input].UnresolvedObject.objectId = OTHER; })), /object changed/);
assert.throws(() => core.assertV2AddTransaction(changedTransaction(objectCase, data => { const call = data.commands.find(c => c.MoveCall?.module === 'router').MoveCall; data.inputs[call.arguments[7].Input].Pure.bytes = btoa(String.fromCharCode(...new Uint8Array(32))); })), /minimums changed/);
for (const mutate of [
  withdrawal => { withdrawal.withdrawFrom = { $kind: 'Sponsor', Sponsor: true }; },
  withdrawal => { withdrawal.typeArg.Balance = '0x2::bad::BAD'; },
  withdrawal => { withdrawal.reservation.MaxAmountU64 = '99999999999'; },
]) assert.throws(() => core.assertV2AddTransaction(changedTransaction(addressCase, data => mutate(data.inputs.find(i => i.FundsWithdrawal).FundsWithdrawal))));
const injected = Transaction.from(objectCase.built.transaction); injected.transferObjects([injected.object(UNRELATED_LP)], OTHER);
assert.throws(() => core.assertV2AddTransaction({ ...objectCase.built, transaction: injected }), /unrelated/);
const extraWithdrawal = Transaction.from(addressCase.built.transaction); extraWithdrawal.withdrawal({ amount: 1n, type: TREE_TYPE });
assert.throws(() => core.assertV2AddTransaction({ ...addressCase.built, transaction: extraWithdrawal }), /unrelated address withdrawal/);

// Optional staking re-reads the finalized deposit and uses ONLY its original minted LP object.
const addReceipt = core.verifyV2AddReceipt(goodResult, objectCase.built, DIGEST);
const mintedObject = { ...coin(LP_COIN, addReceipt.lpRaw, V2_LP_TYPE), json: { balance: String(addReceipt.lpRaw) } };
const stakeHarness = harness({ depositResult: goodResult, extraObjects: { [LP_COIN]: mintedObject, [UNRELATED_LP]: { ...coin(UNRELATED_LP, 999999999n, V2_LP_TYPE), json: { balance: '999999999' } } } });
const stake = await core.buildV2AddedLpStake({ Transaction, client: stakeHarness.client, owner: OWNER, receipt: addReceipt, now: () => NOW });
assert.equal(stakeHarness.calls.transactions, 1); assert.equal(stakeHarness.calls.coinPages, 0);
assert.deepEqual(stake.lpCoinIds, [LP_COIN]); assert.equal(stake.amountRaw, addReceipt.lpRaw);
assert.equal(stake.transaction.getData().commands.at(-1).MoveCall.function, 'stake_lp');
assert.equal(stake.depositFeeBps, 200n); assert.equal(stake.feeLpRaw, stake.amountRaw * 200n / 10000n);
assert.equal(stake.creditedLpRaw + stake.feeLpRaw, stake.amountRaw);
const existingPosition = { ...object(POSITION, V2_STAKING_POSITION_TYPE, { owner: OWNER, vault_id: VAULT, pool_type: V2_LP_TYPE, amount: '1000' }), owner: owned(OWNER) };
const existingVault = object(VAULT, `${V2_PACKAGE}::farm::StakedTokenVault<${V2_LP_TYPE}>`, { owner: OWNER, pool_type: V2_LP_TYPE, amount: '1000', balance: '1000' });
const withPosition = harness({ depositResult: goodResult, positions: [existingPosition], extraObjects: { [LP_COIN]: mintedObject, [VAULT]: existingVault } });
const addedStake = await core.buildV2AddedLpStake({ Transaction, client: withPosition.client, owner: OWNER, receipt: addReceipt });
assert.equal(addedStake.transaction.getData().commands.at(-1).MoveCall.function, 'add_to_position_lp');
assert.equal(addedStake.positionId, POSITION); assert.equal(addedStake.vaultId, VAULT);
for (const mutated of [{ ...mintedObject, owner: owned(OTHER) }, { ...mintedObject, json: { balance: String(addReceipt.lpRaw + 1n) } }, { ...mintedObject, objectId: UNRELATED_LP }]) {
  const h = harness({ depositResult: goodResult, extraObjects: { [LP_COIN]: mutated } });
  await assert.rejects(core.buildV2AddedLpStake({ Transaction, client: h.client, owner: OWNER, receipt: addReceipt }));
}
const badPosition = harness({ depositResult: goodResult, positions: [{ ...existingPosition, owner: owned(OTHER) }], extraObjects: { [LP_COIN]: mintedObject } });
await assert.rejects(core.buildV2AddedLpStake({ Transaction, client: badPosition.client, owner: OWNER, receipt: addReceipt }), /position/);
const substitute = { ...stake, lpCoinIds: [UNRELATED_LP] };
assert.throws(() => core.assertV2AddedLpStakeTransaction(substitute), /object changed/);
const stakeResult = { $kind: 'Transaction', Transaction: { digest: OTHER_DIGEST, transaction: stake.transaction.getData(), objectTypes: { [LP_COIN]: V2_LP_COIN_TYPE },
  effects: { status: { success: true }, gasUsed: { computationCost: '10', storageCost: '20', storageRebate: '0' }, changedObjects: [{ objectId: LP_COIN, inputOwner: owned(OWNER), idOperation: 'Deleted' }] },
  events: [
    { eventType: `${V2_PACKAGE}::farm::Staked`, json: { staker: OWNER, amount: String(stake.creditedLpRaw), pool_type: V2_LP_TYPE } },
    { eventType: `${V2_PACKAGE}::farm::FeesCollected`, json: { amount: String(stake.feeLpRaw), pool_type: V2_LP_TYPE, fee_type: 'deposit' } },
  ],
  balanceChanges: [{ address: OWNER, coinType: V2_LP_TYPE, amount: String(-stake.amountRaw) }, { address: OWNER, coinType: SUI_TYPE, amount: '-30' }],
} };
assert.equal(core.verifyV2AddedLpStakeReceipt(stakeResult, stake, OTHER_DIGEST).amountRaw, addReceipt.lpRaw);
assert.equal(core.verifyV2AddedLpStakeReceipt(stakeResult, stake).creditedLpRaw, stake.creditedLpRaw);
// A gRPC receipt pretty-prints the inner pair and pads the framework address.
const rpcStake = structuredClone(stakeResult);
const rpcVector = rpcStake.Transaction.transaction.commands[0].MakeMoveVec;
rpcVector.type = V2_LP_COIN_TYPE.replaceAll('0x2::', '0x' + '2'.padStart(64, '0') + '::').replace(',', ', ');
assert.equal(core.verifyV2AddedLpStakeReceipt(rpcStake, stake, OTHER_DIGEST).creditedLpRaw, stake.creditedLpRaw);
for (const wrongType of [V2_LP_COIN_TYPE.replace('::TREE', '::Tree'), V2_LP_COIN_TYPE.replace(TREE_TYPE, SUI_TYPE), null]) {
  rpcVector.type = wrongType;
  assert.throws(() => core.verifyV2AddedLpStakeReceipt(rpcStake, stake), /LP vector changed/);
}
const changedFee = structuredClone(stakeResult), actualFee = stake.amountRaw * 300n / 10000n;
changedFee.Transaction.events[0].json.amount = String(stake.amountRaw - actualFee);
changedFee.Transaction.events[1].json.amount = String(actualFee);
const changedReceipt = core.verifyV2AddedLpStakeReceipt(changedFee, stake);
assert.equal(changedReceipt.feeChanged, true); assert.equal(changedReceipt.feeLpRaw, actualFee);
assert.equal(changedReceipt.creditedLpRaw + changedReceipt.feeLpRaw, stake.amountRaw);
const missingFee = structuredClone(stakeResult); missingFee.Transaction.events.pop();
assert.throws(() => core.verifyV2AddedLpStakeReceipt(missingFee, stake), /fee does not reconcile/);
const wrongFee = structuredClone(stakeResult); wrongFee.Transaction.events[1].json.amount = '1';
assert.throws(() => core.verifyV2AddedLpStakeReceipt(wrongFee, stake), /fee does not reconcile/);
const noFeeTerms = await core.loadV2AddStakeTerms({ client: harness({ depositFeeBps: 0 }).client, Transaction, amountRaw: 10000n });
assert.equal(noFeeTerms.feeLpRaw, 0n); assert.equal(noFeeTerms.creditedLpRaw, 10000n);
await assert.rejects(core.loadV2AddStakeTerms({ client: harness({ depositFeeBps: 10000 }).client, Transaction, amountRaw: 10000n }), /leaves no LP/);
const wrongStake = structuredClone(stakeResult); wrongStake.Transaction.effects.changedObjects[0].objectId = UNRELATED_LP;
assert.throws(() => core.verifyV2AddedLpStakeReceipt(wrongStake, stake), /minted LP coin/);

// Simulation builds a different Transaction instance. No code calls a signer or submit method.
let cloned = false, builtClone = false, simulatedBytes = false;
const original = objectCase.built.transaction;
const simulationClient = { core: { simulateTransaction: async ({ transaction, include }) => { simulatedBytes = transaction instanceof Uint8Array; assert.deepEqual(include, core.V2_ADD_RECEIPT_INCLUDE); return goodResult; } } };
const FakeTransaction = { from(value) { assert.equal(value, original); cloned = true; return { async build() { builtClone = true; return new Uint8Array([1, 2, 3]); } }; } };
const simulated = await core.simulateV2Add({ client: simulationClient, Transaction: FakeTransaction, built: objectCase.built });
assert.ok(cloned && builtClone && simulatedBytes); assert.equal(simulated.receipt.digest, null);
assert.deepEqual(original.getData().gasData, { budget: null, price: null, owner: null, payment: null });
console.log('V2 add core regressions passed: integer ratios, verified interfaces/pool, all balance forms, ownership/pagination, reserve/minima, strict deposit receipt, minted-LP-only stake, isolated simulation.');
