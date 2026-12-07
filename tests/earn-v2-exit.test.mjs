import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import * as core from '../dapp/earn-preview/native/earn-v2-exit-core.js';
import { SUI_TYPE, TREE_TYPE, V2_PACKAGE, V2_LP_TYPE, V2_LP_COIN_TYPE, V2_STAKING_POSITION_TYPE, VICTORY_TYPE } from '../dapp/earn-transactions-core.js';
const { Transaction } = await import(process.env.SUI_SDK_ROOT
  ? pathToFileURL(resolve(process.env.SUI_SDK_ROOT, 'dist/transactions/index.mjs')).href : '@mysten/sui/transactions');
const OWNER = `0x${'a'.repeat(64)}`, OTHER = `0x${'b'.repeat(64)}`;
const POS = `0x${'1'.repeat(64)}`, VAULT = `0x${'2'.repeat(64)}`, COIN = `0x${'3'.repeat(64)}`, EXTRA = `0x${'4'.repeat(64)}`;
const DIGEST = '11111111111111111111111111111111';
const coin = (id, balance, owner = OWNER) => ({ objectId: id, version: '42', digest: DIGEST, type: V2_LP_COIN_TYPE, owner: { $kind: 'AddressOwner', AddressOwner: owner }, balance: String(balance) });
const snapshot = () => ({ owner: OWNER, capturedAt: Date.now(), withdrawalFeeBps: 200n, stakedLpRaw: 10001n, walletLpRaw: 10000n,
  reserves: { suiRaw: 1000000000n, treeRaw: 300000000000n, balanceSuiRaw: 1000000000n, balanceTreeRaw: 300000000000n, supplyRaw: 100000n },
  position: { objectId: POS, version: '42', digest: DIGEST, type: V2_STAKING_POSITION_TYPE, owner: { $kind: 'AddressOwner', AddressOwner: OWNER }, json: { owner: OWNER, vault_id: VAULT, amount: '10001' } },
  vault: { objectId: VAULT, json: { owner: OWNER } }, walletCoins: [coin(COIN, 7000), coin(EXTRA, 3000)], unstakeBlocked: '', removalBlocked: '' });

assert.equal(core.exitPercentBps('0.01'), 1n); assert.equal(core.exitPercentBps('99.99'), 9999n);
assert.equal(core.lpForPercent(9007199254740993123n, '10'), 900719925474099312n);
for (const value of ['', '0', '-1', '100.01', '1e2', '10.001', 'Infinity']) assert.throws(() => core.exitPercentBps(value));
assert.throws(() => core.lpForPercent(1n, '1'), /too small/);
assert.throws(() => core.lpForPercent(2n ** 64n, '100'), /limit/);
const staked = snapshot();
const q = core.quoteV2Exit(staked, { source: 'staked', percent: '100' });
assert.equal(q.feeLpRaw, 200n); assert.equal(q.receivedLpRaw, 9801n);
assert.equal(q.minSuiRaw, q.suiRaw * 99n / 100n); assert.equal(q.minTreeRaw, q.treeRaw * 99n / 100n);
assert.equal(core.quoteV2Exit({ ...staked, withdrawalFeeBps: 123n }, { source: 'staked' }).feeLpRaw, 123n);
assert.throws(() => core.quoteV2Exit({ ...staked, reserves: { ...staked.reserves, suiRaw: 1n } }, { source: 'staked' }), /displayed minimum/);
assert.throws(() => core.quoteV2Exit(staked, { source: 'wallet', action: 'unstake' }), /available.*action/);
assert.throws(() => core.quoteV2Exit(staked, { source: 'wallet', amountRaw: 10001n }), /no longer available/);
assert.throws(() => core.quoteV2Exit(staked, { source: 'wallet', slippageBps: 1000 }), /Slippage/);
assert.throws(() => core.assertFreshExitSnapshot(staked, OTHER), /different wallet/);
assert.throws(() => core.assertFreshExitSnapshot({ ...staked, capturedAt: Date.now() - 60001 }, OWNER), /expired/);
const unstake = core.buildV2UnstakeTransaction({ Transaction, snapshot: staked, quote: q, owner: OWNER });
const unData = unstake.transaction.getData();
assert.equal(unData.commands.length, 1); assert.equal(unData.commands[0].MoveCall.function, 'unstake_lp');
assert.deepEqual(unData.commands[0].MoveCall.typeArguments, [SUI_TYPE, TREE_TYPE]);
assert.equal(unData.gasData.budget, null);
assert.throws(() => core.buildV2UnstakeTransaction({ Transaction, snapshot: { ...staked, unstakeBlocked: 'Farm paused' }, quote: q, owner: OWNER }), /Farm paused/);
assert.throws(() => core.buildV2UnstakeTransaction({ Transaction, snapshot: { ...staked, position: { ...staked.position, owner: { $kind: 'AddressOwner', AddressOwner: OTHER } } }, quote: q, owner: OWNER }), /owned.*position/);
assert.throws(() => core.buildV2UnstakeTransaction({ Transaction, snapshot: staked, quote: { ...q, feeLpRaw: 0n }, owner: OWNER }), /fee.*changed/);

const walletQ = core.quoteV2Exit(staked, { source: 'wallet', percent: '25' });
const remove = core.buildV2RemoveLiquidityTransaction({ Transaction, snapshot: staked, quote: walletQ, owner: OWNER });
assert.deepEqual(remove.coinIds, [COIN]);
assert.deepEqual(remove.transaction.getData().commands.map(item => item.$kind), ['MakeMoveVec', 'MoveCall']);
assert.equal(remove.transaction.getData().commands[1].MoveCall.function, 'remove_liquidity');
assert.throws(() => core.buildV2RemoveLiquidityTransaction({ Transaction, snapshot: staked, quote: walletQ, owner: OWNER, allowedCoinIds: [POS] }), /unavailable/);
assert.throws(() => core.buildV2RemoveLiquidityTransaction({ Transaction, snapshot: staked, quote: { ...walletQ, minSuiRaw: 1n }, owner: OWNER }), /protected output/);
assert.throws(() => core.buildV2RemoveLiquidityTransaction({ Transaction, snapshot: staked, quote: { ...walletQ, deadline: 1n }, owner: OWNER }), /deadline/);
assert.throws(() => core.buildV2RemoveLiquidityTransaction({ Transaction, snapshot: { ...staked, walletCoins: [coin(COIN, 10000, OTHER)] }, quote: walletQ, owner: OWNER }), /not owned/);
const injected = Transaction.from(remove.transaction); injected.transferObjects([injected.object(POS)], OTHER);
assert.throws(() => core.assertV2ExitTransaction(injected, 'remove', OWNER), /unrelated action/);
assert.throws(() => core.assertV2ExitTransaction(remove.transaction, 'unstake', OWNER), /target.*changed/);

function unstakeResult(amount = 1000n, received = 980n) {
  return { $kind: 'Transaction', Transaction: { digest: DIGEST, effects: { status: { success: true }, gasUsed: { computationCost: '100', storageCost: '200', storageRebate: '50' },
    changedObjects: [{ objectId: COIN, idOperation: 'Created', outputOwner: { AddressOwner: OWNER } }] },
    events: [{ eventType: `${V2_PACKAGE}::farm::Unstaked`, json: { staker: OWNER, pool_type: V2_LP_TYPE, amount: String(amount) } }],
    balanceChanges: [{ address: OWNER, coinType: V2_LP_TYPE, amount: String(received) }, { address: OWNER, coinType: VICTORY_TYPE, amount: '123456' }, { address: OWNER, coinType: SUI_TYPE, amount: '-250' }] } };
}
const receiptBuilt = { operation: 'unstake', owner: OWNER, quote: { amountRaw: 1000n, receivedLpRaw: 980n } };
const receipt = core.verifyV2ExitReceipt(unstakeResult(), receiptBuilt, DIGEST);
assert.equal(receipt.feeLpRaw, 20n); assert.equal(receipt.victoryRaw, 123456n); assert.equal(receipt.feeChanged, false);
assert.equal(core.verifyV2ExitReceipt(unstakeResult(1000n, 970n), receiptBuilt).feeChanged, true);
assert.throws(() => core.verifyV2ExitReceipt(unstakeResult(999n), receiptBuilt), /LP amount/);
assert.throws(() => core.verifyV2ExitReceipt(unstakeResult(), receiptBuilt, '22222222222222222222222222222222'), /digest/);
const wrongOwner = unstakeResult(); wrongOwner.Transaction.events[0].json.staker = OTHER;
assert.throws(() => core.verifyV2ExitReceipt(wrongOwner, receiptBuilt), /different wallet/);
const removeResult = { $kind: 'Transaction', Transaction: { digest: DIGEST, effects: { status: { success: true }, gasUsed: { computationCost: '10', storageCost: '10', storageRebate: '50' }, changedObjects: [] },
  events: [{ eventType: `${V2_PACKAGE}::pair::LPBurn<${SUI_TYPE},${TREE_TYPE}>`, json: { sender: OWNER, liquidity: walletQ.amountRaw.toString(), amount0: walletQ.suiRaw.toString(), amount1: walletQ.treeRaw.toString() } }],
  balanceChanges: [{ address: OWNER, coinType: V2_LP_TYPE, amount: (-walletQ.amountRaw).toString() }, { address: OWNER, coinType: SUI_TYPE, amount: (walletQ.suiRaw + 30n).toString() }, { address: OWNER, coinType: TREE_TYPE, amount: walletQ.treeRaw.toString() }] } };
assert.equal(core.verifyV2ExitReceipt(removeResult, remove).netGasRaw, -30n, 'Storage rebates may make net gas negative.');
const wrongOutputs = structuredClone(removeResult); wrongOutputs.Transaction.balanceChanges[2].amount = '0';
assert.throws(() => core.verifyV2ExitReceipt(wrongOutputs, remove), /token outputs/);

const journal = () => ({ version: 1, owner: OWNER, action: 'withdraw', operation: 'unstake', phase: 'ready', digest: DIGEST,
  amountRaw: '1000', receivedLpRaw: '980', minSuiRaw: '1', minTreeRaw: '1', createdObjectIds: [COIN] });
assert.equal(core.parseExitJournal(JSON.stringify(journal()), OTHER), null);
assert.equal(core.journalBuilt(core.parseExitJournal(JSON.stringify(journal()), OWNER)).quote.amountRaw, 1000n);
assert.throws(() => core.parseExitJournal(JSON.stringify({ ...journal(), amountRaw: '-1' }), OWNER), /amount/);
assert.throws(() => core.parseExitJournal(JSON.stringify({ ...journal(), digest: null }), OWNER), /stage/);
let activeOwner = OWNER; const guard = core.createExitOwnerGuard(() => activeOwner); const token = guard.capture();
activeOwner = OTHER; assert.throws(() => guard.assert(token), /wallet changed/);
activeOwner = OWNER; assert.throws(() => guard.capture(), /reload/);

// Execute controller state transitions with a mocked wallet/RPC boundary. No network is used.
const controllerText = await readFile(new URL('../dapp/earn-preview/native/earn-v2-exit.js', import.meta.url), 'utf8');
const stub = () => ({ textContent: '', className: '', value: '', disabled: false, hidden: false, append() {}, replaceChildren() {}, setAttribute() {}, querySelector() { return { disabled: false }; } });
function controllerHarness(options = {}) {
  let walletCalls = 0, simulationCalls = 0, waited = 0; const storage = new Map();
  const fresh = options.snapshot || snapshot();
  const rpc = { core: { waitForTransaction: async () => { waited++; return options.result || unstakeResult(); } } };
  const context = { ...core, Transaction, bcs: {}, SuiGrpcClient: class { constructor() { return rpc; } }, location: { hostname: 'tree-token.xyz' },
    window: { playerAddress: OWNER, signAndExecuteTransactionBlock: async () => { walletCalls++; if (options.signError) throw options.signError; return options.signResult || { digest: DIGEST }; } },
    document: { readyState: 'loading', addEventListener() {}, createElement: stub, getElementById() { return null; } },
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    loadV2ExitSnapshot: async () => fresh,
    simulateV2Exit: async () => { simulationCalls++; return { receipt: { feeChanged: false, netGasRaw: 250n } }; },
  };
  vm.createContext(context);
  vm.runInContext(controllerText.replace(/^import[\s\S]*?;\n/gm, '') + '\nglobalThis.testController = { state, el, execute, refresh, render, reconcile, saveJournal, acknowledgeCancelledRequest, finishAfterUnstaking, guard };', context);
  const c = context.testController;
  for (const key of ['panel', 'action', 'source', 'percent', 'slippage', 'available', 'lp', 'fee', 'netLp', 'sui', 'tree', 'min', 'gas', 'steps', 'submit', 'refresh', 'status', 'receipt', 'recovery', 'digest', 'recover', 'cancelUnknown', 'finishUnstake', 'newAction']) c.el[key] = stub();
  c.el.percentButtons = []; c.el.action.value = 'withdraw'; c.el.source.value = 'staked'; c.el.percent.value = '25'; c.el.slippage.value = '100';
  c.state.snapshot = fresh;
  c.state.quote = core.quoteV2Exit(fresh, { source: 'staked', percent: '25' });
  return { c, context, storage, counts: () => ({ walletCalls, simulationCalls, waited }) };
}

// A cancelled first-step wallet request is discarded, never reported as a submission.
const cancelled = controllerHarness({ signError: Object.assign(new Error('User rejected'), { code: 4001 }) });
await cancelled.c.execute(); assert.equal(cancelled.c.state.journal, null); assert.equal(cancelled.counts().walletCalls, 1);
assert.match(cancelled.c.el.status.textContent, /cancelled/);

// No digest means unknown outcome. Subsequent clicks reconcile only and cannot repeat unstake.
const unknown = controllerHarness({ signResult: {} }); await unknown.c.execute();
assert.equal(unknown.c.state.journal.phase, 'unknown'); await unknown.c.execute();
assert.equal(unknown.counts().walletCalls, 1); assert.equal(unknown.counts().simulationCalls, 1);

// Step two re-verifies the real receipt, uses its created LP only and preserves cancellation recovery.
const ready = controllerHarness({ signError: Object.assign(new Error('User rejected'), { code: 4001 }) });
ready.c.saveJournal(journal()); ready.c.el.source.value = 'wallet';
ready.c.state.quote = core.quoteV2Exit(ready.c.state.snapshot, { source: 'wallet', amountRaw: '980' });
await ready.c.execute(); assert.equal(ready.c.state.journal.phase, 'ready'); assert.equal(ready.c.state.journal.digest, DIGEST);
assert.equal(ready.counts().walletCalls, 1); assert.equal(ready.counts().waited, 1);

const interruptedRemove = controllerHarness({ signResult: {} });
interruptedRemove.c.saveJournal(journal()); interruptedRemove.c.el.source.value = 'wallet';
interruptedRemove.c.state.quote = core.quoteV2Exit(interruptedRemove.c.state.snapshot, { source: 'wallet', amountRaw: '980' });
await interruptedRemove.c.execute(); assert.equal(interruptedRemove.c.state.journal.phase, 'unknown');
assert.equal(interruptedRemove.c.state.journal.previousReady.digest, DIGEST);
interruptedRemove.c.acknowledgeCancelledRequest(); assert.equal(interruptedRemove.c.state.journal.phase, 'ready');
assert.equal(interruptedRemove.c.state.journal.operation, 'unstake');
assert.equal(interruptedRemove.counts().walletCalls, 1, 'Acknowledging a cancelled removal must recover the confirmed unstake without repeating it.');

// Changes to the displayed minimum require another user action before any wallet request.
const moved = controllerHarness(); moved.c.saveJournal(journal()); moved.c.el.source.value = 'wallet';
moved.c.state.quote = { ...core.quoteV2Exit(moved.c.state.snapshot, { source: 'wallet', amountRaw: '980' }), minSuiRaw: 999n };
await moved.c.execute(); assert.equal(moved.counts().walletCalls, 0); assert.equal(moved.counts().simulationCalls, 0);
assert.match(moved.c.el.status.textContent, /amounts changed/);

// A reload restores the pending unstake, verifies it, and recovers actual received LP.
const recovered = controllerHarness(); recovered.c.saveJournal({ ...journal(), phase: 'pending', receivedLpRaw: '999' });
await recovered.c.refresh(); assert.equal(recovered.c.state.journal.phase, 'ready');
assert.equal(recovered.c.state.quote.amountRaw, 980n); assert.equal(recovered.counts().walletCalls, 0);
recovered.c.finishAfterUnstaking();
assert.equal(recovered.c.state.journal.phase, 'complete'); assert.equal(recovered.c.state.journal.action, 'unstake');
assert.equal(recovered.counts().walletCalls, 0); assert.equal(recovered.c.el.newAction.hidden, false);

const failed = controllerHarness({ result: { $kind: 'Transaction', Transaction: { effects: { status: { success: false, error: { message: 'Move abort' } } } } } });
failed.c.saveJournal({ ...journal(), phase: 'pending' }); await failed.c.execute();
assert.equal(failed.c.state.journal.failed, true); assert.equal(failed.c.el.submit.textContent, 'Transaction failed');
assert.doesNotMatch(failed.c.el.status.textContent, /complete|confirmed/);

const switched = controllerHarness(); switched.context.window.playerAddress = OTHER;
await switched.c.execute(); assert.equal(switched.counts().walletCalls, 0); assert.equal(switched.counts().simulationCalls, 0);
assert.match(switched.c.el.status.textContent, /wallet changed|reload/i);
console.log('V2 exits: PASS (integer amounts, fees, ownership, minima, receipt proof, owner changes, cancellation, recovery and no duplicate wallet requests).');
