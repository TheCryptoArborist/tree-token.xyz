import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createV2AddController, formatV2AddAmount, parseV2AddAmount, parseV2AddJournal,
} from '../dapp/earn-v2-add.js';

const OWNER = `0x${'1'.repeat(64)}`, OTHER = `0x${'2'.repeat(64)}`;
const MINTED_LP = `0x${'3'.repeat(64)}`, OLD_LP = `0x${'4'.repeat(64)}`;
const POSITION = `0x${'5'.repeat(64)}`, VAULT = `0x${'6'.repeat(64)}`;
const ADD_DIGEST = 'A'.repeat(44), STAKE_DIGEST = 'B'.repeat(44), FOREIGN_DIGEST = 'C'.repeat(44);
const KEY = `tree:v2:add-both:v1:${OWNER}`;

function memoryStorage() {
  const data = new Map();
  return { data, getItem: key => data.get(key) || null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const ceil = (n, d) => (n + d - 1n) / d;

// These mocks isolate the UI's intent, wallet and journal boundaries. Protocol
// math, transaction commands and on-chain evidence have separate core tests.
function harness(options = {}) {
  const env = {
    owner: options.owner === undefined ? OWNER : options.owner, clock: 1_800_000_000_000,
    visible: true, legacyBusy: false, formMatches: true, ratio: 2n,
    balanceSui: 2_100_000_000n, balanceTree: 4_000_000_000n,
    loadHook: null, buildHook: null, simulateHook: null, signHook: null, waitHook: null,
    existingPosition: true, connectHook: null, feeBps: 200, termsHook: null,
    ...options,
  };
  const storage = options.storage || memoryStorage();
  const calls = { reads: [], builds: [], simulations: [], signatures: [], waits: [], connections: 0, verified: [], changes: [], success: [], terms: [] };
  const results = options.results || new Map();
  function snapshot(owner) {
    return { owner, capturedAt: env.clock, expiresAt: env.clock + 60_000, chainSeconds: BigInt(Math.floor(env.clock / 1000)),
      reserves: { suiRaw: 1_000_000_000_000n, treeRaw: env.ratio * 1_000_000_000_000n, supplyRaw: 100_000_000_000n },
      balances: owner ? { suiRaw: env.balanceSui, treeRaw: env.balanceTree } : null, coins: { sui: null, tree: null }, depositBlocked: '' };
  }
  function quote(snap, { token, amountRaw, slippageBps = 100 }, now) {
    if (now > snap.expiresAt) throw new Error('The paired amounts expired.');
    const amount = BigInt(amountRaw), suiRaw = token === 'SUI' ? amount : ceil(amount, env.ratio);
    const treeRaw = token === 'TREE' ? amount : amount * env.ratio;
    const minSuiRaw = suiRaw * BigInt(10_000 - slippageBps) / 10_000n;
    const minTreeRaw = treeRaw * BigInt(10_000 - slippageBps) / 10_000n;
    if (minSuiRaw <= 0n || minTreeRaw <= 0n) throw new Error('Amount too small.');
    return { owner: snap.owner, token, amountRaw: amount, suiRaw, treeRaw, minSuiRaw, minTreeRaw,
      expectedLpRaw: suiRaw / 10n, slippageBps, capturedAt: snap.capturedAt, expiresAt: snap.expiresAt,
      deadline: snap.chainSeconds + 300n };
  }
  function verifyAdd(result, built, digest) {
    assert.equal(result.digest, digest, 'Receipt digest must match');
    assert.equal(result.intent.operation, 'add');
    assert.equal(result.intent.owner, built.owner, 'Receipt owner must match');
    for (const key of ['suiRaw', 'treeRaw', 'minSuiRaw', 'minTreeRaw', 'amountRaw', 'deadline']) {
      assert.equal(String(result.intent.quote[key]), String(built.quote[key]), `Receipt ${key} must match`);
    }
    calls.verified.push({ operation: 'add', built, digest });
    return { operation: 'add', owner: built.owner, digest, suiRaw: BigInt(built.quote.suiRaw), treeRaw: BigInt(built.quote.treeRaw),
      lpRaw: 100_000_000n, netGasRaw: 4_000_000n, lpCoinId: MINTED_LP, createdObjectIds: [MINTED_LP], quote: built.quote };
  }
  function verifyStake(result, built, digest) {
    assert.equal(result.digest, digest);
    assert.equal(result.intent.operation, 'stake');
    for (const key of ['owner', 'positionId', 'vaultId', 'depositDigest', 'capturedAt', 'depositFeeBps']) assert.equal(built[key], result.intent[key], `Stake ${key} must survive recovery`);
    for (const key of ['feeLpRaw', 'creditedLpRaw']) assert.equal(String(built[key]), String(result.intent[key]), `Stake ${key} must survive recovery`);
    assert.equal(String(built.amountRaw), String(result.intent.amountRaw));
    assert.deepEqual(built.lpCoinIds, [MINTED_LP]);
    assert.deepEqual(built.lpCoinIds, result.intent.lpCoinIds);
    calls.verified.push({ operation: 'stake', built, digest });
    return { operation: 'stake', owner: built.owner, digest, amountRaw: BigInt(built.amountRaw), netGasRaw: -500_000n, depositDigest: built.depositDigest,
      creditedLpRaw: BigInt(built.creditedLpRaw), feeLpRaw: BigInt(built.feeLpRaw), depositFeeBps: built.depositFeeBps, feeChanged: false };
  }
  function terms(amountRaw) {
    const feeLpRaw = BigInt(amountRaw) * BigInt(env.feeBps) / 10_000n;
    return { amountRaw, depositFeeBps: env.feeBps, feeLpRaw, creditedLpRaw: BigInt(amountRaw) - feeLpRaw, capturedAt: env.clock };
  }
  const deps = {
    getOwner: () => env.owner, now: () => env.clock, storage,
    isVisible: () => env.visible, legacyBusy: () => env.legacyBusy, formMatches: () => env.formMatches,
    executionEnabled: options.executionEnabled !== false,
    loadSnapshot: async owner => { calls.reads.push(owner); await env.loadHook?.(owner, calls.reads.length); return snapshot(owner); }, quote,
    buildAdd: async (snap, value, owner) => {
      await env.buildHook?.();
      if (snap.owner !== owner || value.owner !== owner) throw new Error('Owner changed.');
      if (snap.balances.suiRaw < value.suiRaw + 100_000_000n || snap.balances.treeRaw < value.treeRaw) throw new Error('Insufficient tokens with network fee reserve.');
      const intent = { operation: 'add', owner, quote: value };
      const built = { ...intent, transaction: { intent } }; calls.builds.push(built); return built;
    },
    simulateAdd: async built => { calls.simulations.push(built); await env.simulateHook?.(built); return { receipt: { netGasRaw: 4_000_000n } }; },
    assertAdd: built => assert.equal(built.operation, 'add'), verifyAdd,
    loadStakeTerms: async amountRaw => { calls.terms.push(amountRaw); await env.termsHook?.(); return terms(amountRaw); },
    buildStake: async (owner, receipt) => {
      assert.equal(receipt.owner, owner); assert.equal(receipt.lpCoinId, MINTED_LP);
      assert.ok(results.has(receipt.digest), 'Stake must refer to a finalized deposit');
      const intent = { operation: 'stake', owner, amountRaw: receipt.lpRaw, lpCoinIds: [receipt.lpCoinId],
        positionId: env.existingPosition ? POSITION : null, vaultId: env.existingPosition ? VAULT : null,
        depositDigest: receipt.digest, ...terms(receipt.lpRaw) };
      const built = { ...intent, transaction: { intent } }; calls.builds.push(built); return built;
    },
    simulateStake: async built => { calls.simulations.push(built); await env.simulateHook?.(built); return { receipt: { netGasRaw: -500_000n,
      ...terms(built.amountRaw), feeChanged: env.feeBps !== built.depositFeeBps } }; },
    assertStake: built => { assert.equal(built.operation, 'stake'); assert.deepEqual(built.lpCoinIds, [MINTED_LP]); }, verifyStake,
    sign: async transaction => {
      calls.signatures.push(transaction);
      if (env.signHook) return env.signHook(transaction);
      const digest = transaction.intent.operation === 'add' ? ADD_DIGEST : STAKE_DIGEST;
      results.set(digest, { digest, intent: transaction.intent }); return { digest };
    },
    getDepositTransaction: async digest => {
      const result = results.get(digest);
      if (!result) throw new Error('Deposit receipt unavailable.');
      return result;
    },
    wait: async digest => { calls.waits.push(digest); if (env.waitHook) await env.waitHook(digest); const value = results.get(digest); if (!value) throw new Error('Finality is not available yet.'); return value; },
    openWallet: async () => { calls.connections++; await env.connectHook?.(); },
    onChange: state => calls.changes.push(state), onSuccess: receipt => calls.success.push(receipt),
  };
  const controller = createV2AddController(deps);
  return { env, deps, calls, storage, results, controller,
    async ready() { await controller.refresh(); controller.setInput('SUI', '1'); },
    async deposit() { await this.ready(); await controller.execute('add'); },
    saved() { const raw = storage.getItem(KEY); return raw && JSON.parse(raw); },
  };
}

test('public paired quotes support both input directions without wallet data or signatures', async () => {
  const h = harness({ owner: null }); await h.controller.refresh();
  h.controller.setInput('SUI', '0.01');
  assert.equal(h.controller.getState().quote.treeRaw, 20_000_000n);
  assert.equal(h.controller.getState().snapshot.balances, null);
  h.controller.setInput('TREE', '100');
  assert.equal(h.controller.getState().quote.suiRaw, 50_000_000n);
  assert.equal(h.controller.getState().input, '100');
  h.controller.setMode('zap'); h.controller.setMode('both'); await h.controller.refresh();
  assert.equal(h.controller.getState().token, 'TREE');
  assert.equal(h.controller.getState().input, '100');
  assert.ok(h.calls.reads.every(owner => owner === null));
  assert.equal(h.calls.signatures.length, 0); assert.equal(h.calls.connections, 0);
});

test('connection and refresh never submit a pending deposit automatically', async () => {
  const h = harness({ owner: null }); await h.ready();
  h.env.connectHook = () => { h.env.owner = OWNER; };
  await h.controller.execute();
  assert.equal(h.calls.connections, 1); assert.equal(h.calls.signatures.length, 0);
  assert.equal(h.controller.getState().snapshot.owner, OWNER);
  await h.controller.refresh(); h.controller.walletChanged(); await h.controller.refresh();
  assert.equal(h.calls.signatures.length, 0);
});

test('one explicit Add liquidity action checks then signs exactly once; stake is separate', async () => {
  const h = harness(); await h.deposit();
  assert.equal(h.calls.simulations.length, 1); assert.equal(h.calls.signatures.length, 1);
  assert.equal(h.controller.getState().journal.phase, 'ready');
  assert.equal(h.controller.getState().input, '');
  assert.equal(h.controller.getState().quote, null);
  assert.equal(h.controller.getState().receipt.lpCoinId, MINTED_LP);
  assert.equal(h.controller.getState().stakeReceipt, null);
  assert.equal(h.calls.builds.filter(value => value.operation === 'stake').length, 0);
  await h.controller.execute(); await h.controller.refresh();
  assert.equal(h.calls.signatures.length, 1, 'A saved receipt must never repeat the deposit');
  await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 2);
  assert.deepEqual(h.calls.signatures[1].intent.lpCoinIds, [MINTED_LP]);
  assert.ok(!h.calls.signatures[1].intent.lpCoinIds.includes(OLD_LP));
  assert.equal(h.controller.getState().journal.phase, 'complete');
  assert.equal(h.saved().stake.vaultId, VAULT);
  assert.equal(h.saved().stake.positionId, POSITION);
  assert.equal(h.saved().stake.capturedAt, h.env.clock);
  assert.equal(h.saved().stake.depositFeeBps, 200);
  assert.equal(h.controller.getState().stakeReceipt.creditedLpRaw, 98_000_000n);
  assert.equal(h.controller.getState().stakeReceipt.feeLpRaw, 2_000_000n);
});

test('a completed stake keeps its receipt until a fresh entry and never pre-fills the next deposit', async () => {
  const h = harness();
  await h.deposit();
  await h.controller.execute('stake');
  const completed = h.saved();
  await h.controller.refresh();
  assert.equal(h.controller.getState().stakeReceipt.digest, completed.digest);
  assert.equal(h.controller.getState().statusKind, 'success');

  const resumed = harness({ storage: h.storage });
  await resumed.controller.refresh();
  assert.equal(resumed.controller.getState().input, '');
  assert.equal(resumed.controller.getState().quote, null);
  assert.match(resumed.controller.getState().status, /Enter either token amount/);
  assert.deepEqual(resumed.saved(), completed);
  assert.equal(resumed.calls.signatures.length, 0);
});

test('verified farm fee is available after deposit before an optional stake can request approval', async () => {
  const h = harness(); await h.deposit();
  assert.equal(h.calls.signatures.length, 1); assert.equal(h.calls.terms.length, 1);
  assert.equal(h.controller.getState().stakeTerms.depositFeeBps, 200);
  assert.equal(h.controller.getState().stakeTerms.creditedLpRaw, '98000000');
  assert.equal(h.controller.getState().stakeTerms.feeLpRaw, '2000000');
});

test('unavailable farm fee preserves deposit receipt and prevents stake signing', async () => {
  const h = harness(); h.env.termsHook = () => { throw new Error('Farm fee unavailable'); };
  await h.deposit();
  assert.equal(h.saved().phase, 'ready'); assert.equal(h.controller.getState().stakeTerms, null);
  await h.controller.execute('stake'); assert.equal(h.calls.signatures.length, 1);
  h.env.termsHook = null; await h.controller.refreshStakeTerms();
  assert.equal(h.calls.signatures.length, 1);
  await h.controller.execute('stake'); assert.equal(h.calls.signatures.length, 2);
});

test('changed farm fee updates the disclosure and requires another explicit stake action', async () => {
  const h = harness(); await h.deposit(); h.env.feeBps = 300;
  await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 1); assert.equal(h.controller.getState().stakeTerms.depositFeeBps, 300);
  assert.match(h.controller.getState().status, /farm deposit fee changed/);
  await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 2); assert.equal(h.controller.getState().stakeReceipt.creditedLpRaw, 97_000_000n);
});

test('fee drift during unsigned simulation refreshes terms before any stake signature', async () => {
  const h = harness(); await h.deposit(); h.env.simulateHook = () => { h.env.feeBps = 300; };
  await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 1); assert.equal(h.controller.getState().stakeTerms.depositFeeBps, 300);
  assert.match(h.controller.getState().status, /fee changed during checking/);
  assert.equal(h.saved().phase, 'ready');
});

test('expired unsigned staking check never asks the wallet for approval', async () => {
  const h = harness(); await h.deposit(); h.env.simulateHook = () => { h.env.clock += 60_001; };
  await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 1); assert.equal(h.saved().phase, 'ready');
  assert.match(h.controller.getState().status, /stake check expired/);
});

test('new-position staking records paired null position and vault IDs', async () => {
  const h = harness({ existingPosition: false }); await h.deposit(); await h.controller.execute('stake');
  assert.equal(h.controller.getState().journal.phase, 'complete');
  assert.equal(h.saved().stake.positionId, null); assert.equal(h.saved().stake.vaultId, null);
});

test('a restored ready journal recovers its exact receipt on primary action without another signature', async () => {
  const h = harness(); await h.deposit();
  const resumed = harness({ storage: h.storage, results: h.results }); await resumed.controller.refresh();
  assert.equal(resumed.controller.getState().receipt, null);
  assert.equal(resumed.controller.getState().journal.phase, 'ready');
  await resumed.controller.execute('add');
  assert.equal(resumed.controller.getState().receipt.digest, ADD_DIGEST);
  assert.deepEqual(resumed.calls.waits, [ADD_DIGEST]); assert.equal(resumed.calls.signatures.length, 0);
});

test('a restored deposit shows verified fee terms and stakes its exact LP with one explicit action', async () => {
  const h = harness(); await h.deposit();
  const resumed = harness({ storage: h.storage, results: h.results });
  await resumed.controller.refresh();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(resumed.controller.getState().stakeTerms);
  assert.equal(resumed.calls.signatures.length, 0);
  await Promise.all([resumed.controller.execute('stake'), resumed.controller.execute('stake')]);
  assert.equal(resumed.calls.signatures.length, 1);
  assert.deepEqual(resumed.saved().stake.lpCoinIds, [MINTED_LP]);
  assert.equal(resumed.saved().phase, 'complete');
});

test('a returning holder can start a blank deposit after a confirmed add without recovering or signing', async () => {
  const h = harness(); await h.deposit();
  const resumed = harness({ storage: h.storage }); await resumed.controller.refresh();
  assert.equal(resumed.controller.getState().journal.phase, 'ready');
  assert.equal(resumed.controller.getState().receipt, null);
  assert.equal(resumed.controller.newDeposit(), true);
  const state = resumed.controller.getState();
  assert.equal(resumed.saved(), null); assert.equal(state.input, ''); assert.equal(state.quote, null);
  resumed.controller.setInput('SUI', '10'); assert.equal(resumed.controller.getState().input, '10');
  resumed.controller.setInput('TREE', '10'); assert.equal(resumed.controller.getState().token, 'TREE');
  assert.equal(resumed.calls.signatures.length, 0); assert.equal(resumed.calls.waits.length, 0);
});

test('typing directly after a restored confirmation prepares a fresh add and retains the old receipt on cancellation', async () => {
  const h = harness(); await h.deposit();
  const old = h.saved();
  const resumed = harness({ storage: h.storage, results: h.results });
  await resumed.controller.refresh();
  resumed.controller.setInput('SUI', '1');
  assert.equal(resumed.controller.getState().quote.suiRaw, 1_000_000_000n);
  assert.deepEqual(resumed.saved(), old);
  resumed.env.signHook = () => { throw Object.assign(new Error('User rejected request'), { code: 4001 }); };
  await resumed.controller.execute('add');
  assert.equal(resumed.calls.signatures.length, 1);
  assert.equal(resumed.calls.waits.length, 0);
  assert.deepEqual(resumed.saved(), old);
  resumed.controller.setInput('SUI', '');
  await resumed.controller.execute('add');
  assert.deepEqual(resumed.calls.waits, [old.digest]);
  assert.equal(resumed.calls.signatures.length, 1);
});

test('reopening Add liquidity after confirmation starts with empty amounts and retains the stake receipt', async () => {
  const h = harness();
  await h.deposit();
  const saved = h.saved();
  h.controller.reopenDeposit();
  const state = h.controller.getState();
  assert.equal(state.input, '');
  assert.equal(state.quote, null);
  assert.equal(state.receipt, null);
  assert.deepEqual(h.saved(), saved);
  h.controller.setInput('SUI', '1');
  assert.equal(h.controller.getState().input, '1');
  assert.equal(h.calls.signatures.length, 1);
});

test('starting a new deposit cannot discard an unresolved wallet request', async () => {
  const h = harness(); await h.ready(); h.env.signHook = () => ({});
  await h.controller.execute(); const saved = h.saved();
  assert.equal(saved.phase, 'unknown');
  h.controller.reopenDeposit(); assert.deepEqual(h.saved(), saved);
  h.controller.newDeposit(); assert.deepEqual(h.saved(), saved);
  assert.equal(h.calls.signatures.length, 1);
});

test('existing-position stake finality recovers after reload with vault, amount and exact new LP', async () => {
  const h = harness(); await h.deposit();
  h.env.waitHook = () => { throw new Error('RPC timeout after wallet execution'); };
  await h.controller.execute('stake');
  assert.equal(h.saved().phase, 'pending'); assert.equal(h.saved().stake.vaultId, VAULT);
  const resumed = harness({ storage: h.storage, results: h.results }); await resumed.controller.refresh();
  await resumed.controller.execute('add');
  assert.equal(resumed.controller.getState().journal.phase, 'complete');
  assert.equal(resumed.controller.getState().stakeReceipt.digest, STAKE_DIGEST);
  assert.equal(resumed.calls.verified[0].built.vaultId, VAULT);
  assert.equal(resumed.calls.verified[0].built.depositFeeBps, 200);
  assert.equal(resumed.calls.verified[0].built.creditedLpRaw, '98000000');
  assert.deepEqual(resumed.calls.verified[0].built.lpCoinIds, [MINTED_LP]);
  assert.equal(resumed.calls.signatures.length, 0);
});

test('known wallet rejection clears deposit intent but never auto-retries', async () => {
  const h = harness(); await h.ready();
  h.env.signHook = () => { throw Object.assign(new Error('User rejected the request'), { code: 4001 }); };
  await h.controller.execute();
  assert.equal(h.controller.getState().journal, null); assert.equal(h.saved(), null);
  await h.controller.refresh(); assert.equal(h.calls.signatures.length, 1);
});

test('stake cancellation preserves confirmed LP and can resume only by another explicit stake action', async () => {
  const h = harness(); await h.deposit();
  h.env.signHook = () => { throw new Error('Transaction cancelled by the user.'); };
  await h.controller.execute('stake');
  assert.equal(h.saved().phase, 'ready'); assert.equal(h.saved().operation, 'add');
  assert.equal(h.controller.getState().receipt.lpCoinId, MINTED_LP);
  assert.equal(h.calls.signatures.length, 2);
  await h.controller.refresh(); assert.equal(h.calls.signatures.length, 2);
  h.env.signHook = null; await h.controller.execute('stake');
  assert.equal(h.calls.signatures.length, 3); assert.equal(h.saved().phase, 'complete');
});

for (const message of ['RPC request rejected: upstream unavailable', 'Network request cancelled during relay', 'Wallet disconnected before returning a digest']) {
  test(`ambiguous wallet result stays recoverable and blocks replay: ${message}`, async () => {
    const h = harness(); await h.ready(); h.env.signHook = () => { throw new Error(message); };
    await h.controller.execute();
    assert.equal(h.saved().phase, 'unknown');
    assert.equal(h.saved().digest, null);
    await h.controller.execute(); await h.controller.refresh();
    assert.equal(h.calls.signatures.length, 1);
    assert.equal(h.controller.setMode('zap'), false);
  });
}

test('missing wallet digest is unknown; only exact pasted transaction can recover it', async () => {
  const h = harness(); await h.ready();
  h.env.signHook = transaction => {
    h.results.set(ADD_DIGEST, { digest: ADD_DIGEST, intent: transaction.intent });
    h.results.set(FOREIGN_DIGEST, { digest: FOREIGN_DIGEST, intent: { ...transaction.intent, owner: OTHER } });
    return {};
  };
  await h.controller.execute(); assert.equal(h.saved().phase, 'unknown');
  await h.controller.recover(FOREIGN_DIGEST);
  assert.equal(h.saved().phase, 'unknown'); assert.equal(h.saved().digest, null);
  await h.controller.recover(ADD_DIGEST);
  assert.equal(h.saved().phase, 'ready'); assert.equal(h.saved().digest, ADD_DIGEST);
  assert.equal(h.calls.signatures.length, 1);
});

test('journal is durable before the wallet opens; reload converts interrupted wallet phase into unknown', async () => {
  const h = harness(); await h.ready(); let recorded;
  h.env.signHook = () => { recorded = h.storage.getItem(KEY); return {}; };
  await h.controller.execute(); assert.equal(JSON.parse(recorded).phase, 'wallet');
  const storage = memoryStorage(); storage.setItem(KEY, recorded);
  const resumed = harness({ storage }); await resumed.controller.refresh();
  assert.equal(resumed.saved().phase, 'unknown');
  await resumed.controller.execute(); assert.equal(resumed.calls.signatures.length, 0);
});

test('finality timeout retries only the recorded digest, never wallet submission', async () => {
  const h = harness(); await h.ready();
  h.env.waitHook = () => { throw new Error('Finality temporarily unavailable'); };
  await h.controller.execute();
  assert.equal(h.saved().phase, 'pending'); assert.equal(h.saved().digest, ADD_DIGEST);
  await h.controller.execute(); assert.equal(h.calls.signatures.length, 1);
  h.env.waitHook = null; await h.controller.execute();
  assert.equal(h.saved().phase, 'ready'); assert.equal(h.calls.signatures.length, 1);
});

test('an explicit acknowledgement can clear an unsubmitted rejected request', async () => {
  const h = harness(); await h.ready(); h.env.signHook = () => ({});
  await h.controller.execute(); assert.equal(h.saved().phase, 'unknown');
  h.controller.acknowledgeRejection(); assert.equal(h.saved(), null);
  assert.equal(h.calls.signatures.length, 1);
});

test('failure to persist the recovery journal prevents any wallet request', async () => {
  const storage = memoryStorage(); storage.setItem = () => { throw new Error('Storage quota unavailable'); };
  const h = harness({ storage }); await h.ready(); await h.controller.execute();
  assert.equal(h.calls.signatures.length, 0);
  assert.match(h.controller.getState().status, /Storage quota unavailable/);
});

test('malformed or foreign local recovery record blocks new deposits', async () => {
  const h = harness(); await h.deposit(); const record = h.saved(); record.owner = OTHER;
  const storage = memoryStorage(); storage.setItem(KEY, JSON.stringify(record));
  const next = harness({ storage }); await next.ready(); await next.controller.execute();
  assert.equal(next.controller.getState().storageBlocked, true);
  assert.equal(next.calls.signatures.length, 0);
});

test('stake journal rejects missing vault or unrelated minted LP replacement', async () => {
  const h = harness(); await h.deposit(); await h.controller.execute('stake');
  const record = h.saved(); delete record.stake.vaultId;
  assert.throws(() => parseV2AddJournal(record, OWNER), /saved LP stake/);
  record.stake.vaultId = null;
  assert.throws(() => parseV2AddJournal(record, OWNER), /saved LP stake/);
  record.stake.vaultId = VAULT; record.stake.lpCoinIds = [MINTED_LP, OLD_LP];
  assert.throws(() => parseV2AddJournal(record, OWNER), /saved LP stake/);
});

for (const [label, change] of [
  ['input', h => h.controller.setInput('SUI', '0.5')],
  ['slippage', h => h.controller.setSlippage(200)],
  ['deposit mode', h => h.controller.setMode('zap')],
  ['wallet without event', h => { h.env.owner = OTHER; }],
  ['wallet disconnect', h => { h.env.owner = null; }],
  ['hidden management panel', h => { h.env.visible = false; h.controller.cancelPreparation(); }],
  ['silent form/minimum edit', h => { h.env.formMatches = false; }],
  ['legacy Zap becoming busy', h => { h.env.legacyBusy = true; }],
  ['quote expiry', h => { h.env.clock += 60_001; }],
]) {
  test(`changing ${label} during unsigned checks cancels before wallet approval`, async () => {
    const h = harness(); await h.ready(); const entered = deferred(), gate = deferred();
    h.env.simulateHook = async () => { entered.resolve(); await gate.promise; };
    const action = h.controller.execute(); await entered.promise;
    change(h); gate.resolve(); await action;
    assert.equal(h.calls.signatures.length, 0);
    assert.equal(h.saved(), null);
    assert.equal(h.controller.getState().busy, false);
  });
}

test('unreported visible form edits are checked before the first state render', async () => {
  const h = harness(); await h.ready();
  h.env.formMatches = false; await h.controller.execute();
  assert.equal(h.calls.simulations.length, 0); assert.equal(h.calls.signatures.length, 0);
});

test('a changed pool ratio updates the visible pair and requires a fresh explicit click', async () => {
  const h = harness(); await h.ready(); h.env.ratio = 3n;
  await h.controller.execute(); assert.equal(h.calls.signatures.length, 0);
  assert.equal(h.controller.getState().quote.treeRaw, 3_000_000_000n);
  assert.match(h.controller.getState().status, /proportions changed/);
  await h.controller.execute(); assert.equal(h.calls.signatures.length, 1);
});

test('concurrent clicks share no automatic retry and produce only one wallet request', async () => {
  const h = harness(); await h.ready(); const entered = deferred(), gate = deferred();
  h.env.simulateHook = async () => { entered.resolve(); await gate.promise; };
  const first = h.controller.execute(); await entered.promise;
  await h.controller.execute(); await h.controller.execute('stake');
  gate.resolve(); await first;
  assert.equal(h.calls.signatures.length, 1);
});

test('legacy Zap execution blocks switching and direct deposits; ordinary quote loading does not', async () => {
  const h = harness(); await h.ready();
  h.env.legacyBusy = true;
  assert.equal(h.controller.setMode('zap'), false); await h.controller.execute();
  assert.equal(h.calls.signatures.length, 0);
  h.env.legacyBusy = false;
  assert.equal(h.controller.setMode('zap'), true);
  assert.equal(h.controller.setMode('both'), true);
  assert.equal(h.controller.getState().mode, 'both');
});

test('MAX respects both balances and preserves the network fee reserve', async () => {
  const h = harness(); await h.ready();
  h.controller.setMax('SUI');
  assert.equal(h.controller.getState().quote.suiRaw, 2_000_000_000n);
  assert.equal(h.controller.getState().quote.treeRaw, 4_000_000_000n);
  h.env.balanceTree = 100_000_000n; await h.controller.refresh(); h.controller.setMax('SUI');
  assert.equal(h.controller.getState().quote.treeRaw, 100_000_000n);
  assert.equal(h.controller.getState().quote.suiRaw, 50_000_000n);
  h.env.balanceSui = 100_000_000n; await h.controller.refresh(); h.controller.setMax('TREE');
  assert.match(h.controller.getState().status, /0.1 SUI/);
  assert.equal(h.calls.signatures.length, 0);
});

test('account switch after signing retains original owner journal without verifying another wallet', async () => {
  const h = harness(); await h.ready();
  h.env.signHook = transaction => { h.env.owner = OTHER; return { digest: ADD_DIGEST }; };
  await h.controller.execute();
  assert.equal(h.saved().owner, OWNER); assert.equal(h.saved().phase, 'pending');
  assert.equal(h.controller.getState().invalidOwner, true);
  assert.equal(h.calls.verified.length, 0); assert.equal(h.calls.waits.length, 0);
  await h.controller.execute(); assert.equal(h.calls.signatures.length, 1);
});

test('unsupported preview origin never calls the wallet signer', async () => {
  const h = harness({ executionEnabled: false }); await h.ready(); await h.controller.execute();
  assert.equal(h.calls.signatures.length, 0); assert.match(h.controller.getState().status, /tree-token.xyz/);
});

test('exact token units and negative gas rebates format without floating point', () => {
  assert.equal(formatV2AddAmount(37_222_563127n, 6), '37,222.563127');
  assert.equal(formatV2AddAmount(-500_000n, 9), '-0.0005');
  assert.equal(formatV2AddAmount(-5n, 9), '-0.000000005');
  assert.equal(formatV2AddAmount(0n, 9), '0');
  assert.equal(formatV2AddAmount(18_446_744_073_709_551_615n, 9, false), '18446744073.709551615');
  assert.equal(parseV2AddAmount('18446744073.709551615', 9), 18_446_744_073_709_551_615n);
  for (const value of ['0', '-1', '1e3', '0.0000000001', 'NaN', '1,000', '18446744073.709551616']) assert.throws(() => parseV2AddAmount(value, 9));
});
