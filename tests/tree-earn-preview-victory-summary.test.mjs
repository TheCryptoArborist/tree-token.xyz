import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { deriveVictorySummary, formatEarnAtomicAmount } from '../dapp/earn-preview/workspace.js';

const OWNER = `0x${'a'.repeat(64)}`;
const OTHER = `0x${'b'.repeat(64)}`;
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const native = read('dapp/earn-preview/native/victory-center.js');
const canonical = read('dapp/victory-center.js');
const record = (id, amountRaw = '1000001', lockPeriod = 90) => ({ id: String(id), amountRaw, lockPeriod });
const snapshot = (records = [], overrides = {}) => ({
  version: 1, chain: 'sui:mainnet', owner: OWNER, revision: 1,
  locks: { status: 'ready', records },
  rewards: { victory: { status: 'ready', amountRaw: '0' }, sui: { status: 'ready', amountRaw: '0' } },
  ...overrides,
});

function sourceFunction(source, name) {
  const match = new RegExp(`^(?:async )?function ${name}\\(`, 'm').exec(source);
  assert.ok(match, `${name} exists`);
  const next = source.slice(match.index + 1).search(/\n(?:async )?function /);
  return source.slice(match.index, next < 0 ? source.length : match.index + 1 + next);
}

test('principal sums raw unique lock amounts before formatting, including 58 and larger lists', () => {
  for (const count of [0, 1, 58, 103]) {
    const result = deriveVictorySummary(snapshot(Array.from({ length: count }, (_, i) => record(i + 1))), OWNER);
    assert.equal(result.locksStatus, 'ready');
    assert.equal(result.count, count);
    assert.equal(result.principalRaw, (BigInt(count) * 1_000_001n).toString());
  }
  const huge = deriveVictorySummary(snapshot([record(1, '18446744073709551615'), record(2, '18446744073709551615')]), OWNER);
  assert.equal(huge.principalRaw, '36893488147419103230');
  assert.equal(huge.principalDisplay, '36,893,488,147,419.10323');
  assert.equal(formatEarnAtomicAmount('1234567890123456789', 6), '1,234,567,890,123.456789');
});

test('invalid or duplicate lock identities cannot produce a principal or a verified count', () => {
  const invalidLists = [
    [record(1), record(1)], [record('01')], [record(-1)], [record('18446744073709551616')],
    [record(1, '0')], [record(1, '-1')], [record(1, '1.5')], [record(1, '18446744073709551616')],
    [record(1, '100', 30)], [record(1, 100)], null,
  ];
  for (const records of invalidLists) {
    const result = deriveVictorySummary(snapshot(records), OWNER);
    assert.equal(result.locksStatus, 'error');
    assert.equal(result.count, null); assert.equal(result.principalRaw, null);
    assert.equal(result.victory.status, 'error'); assert.equal(result.sui.status, 'error');
  }
});

test('disconnected, different-owner and malformed snapshots never expose another wallet totals', () => {
  const valid = snapshot([record(1)]);
  for (const owner of ['', null, OTHER, '0xabc']) {
    const result = deriveVictorySummary(valid, owner);
    assert.equal(result.count, null); assert.equal(result.principalRaw, null);
    assert.equal(result.sui.amountRaw, null);
  }
  for (const override of [{ version: 2 }, { chain: 'sui:testnet' }, { revision: -1 }, { revision: 0.5 }]) {
    assert.equal(deriveVictorySummary({ ...valid, ...override }, OWNER).locksStatus, 'error');
  }
  assert.equal(deriveVictorySummary(valid, OWNER.toUpperCase()).count, 1);
});

test('reward loading, verified zero, error and tiny positives are distinct independent states', () => {
  const valid = snapshot([record(1)]);
  const loading = deriveVictorySummary({ ...valid, rewards: {
    victory: { status: 'loading', amountRaw: '0' }, sui: { status: 'loading', amountRaw: '0' },
  } }, OWNER);
  assert.equal(loading.victory.status, 'loading'); assert.equal(loading.victory.amountRaw, null);
  assert.equal(loading.sui.display, '—');
  const zero = deriveVictorySummary(valid, OWNER);
  assert.equal(zero.sui.status, 'ready'); assert.equal(zero.sui.display, '0');
  const tiny = deriveVictorySummary({ ...valid, rewards: {
    victory: { status: 'ready', amountRaw: '1' }, sui: { status: 'ready', amountRaw: '1' },
  } }, OWNER);
  assert.equal(tiny.victory.display, '0.000001'); assert.equal(tiny.sui.display, '0.000000001');
  const independent = deriveVictorySummary({ ...valid, rewards: {
    victory: { status: 'ready', amountRaw: '5' }, sui: { status: 'error', amountRaw: '0' },
  } }, OWNER);
  assert.equal(independent.victory.status, 'ready'); assert.equal(independent.sui.status, 'error');
  assert.equal(independent.sui.amountRaw, null);
  for (const invalid of ['1e3', '-1', '', null, 5]) {
    assert.equal(deriveVictorySummary({ ...valid, rewards: { ...valid.rewards, sui: { status: 'ready', amountRaw: invalid } } }, OWNER).sui.status, 'error');
  }
});

test('read-only native snapshot is immutable and withholds loading or old-owner values', () => {
  const state = { locks: [{ id: 1n, amountRaw: 123n, lockPeriod: 90 }], claimableVictoryRaw: 456n, claimableSuiRaw: 1n };
  const readState = { owner: OWNER, revision: 2, locks: 'ready', victory: 'loading', sui: 'ready' };
  const window = { playerAddress: OWNER };
  const get = runInNewContext(`${sourceFunction(native, 'victoryReadSnapshot')}\nvictoryReadSnapshot`, { state, readState, window });
  const current = get();
  assert.equal(current.locks.records[0].amountRaw, '123');
  assert.equal(current.rewards.victory.amountRaw, null);
  assert.equal(current.rewards.sui.amountRaw, '1');
  assert.ok(Object.isFrozen(current)); assert.ok(Object.isFrozen(current.locks.records));
  assert.ok(Object.isFrozen(current.locks.records[0]));
  window.playerAddress = OTHER;
  const obsolete = get();
  assert.equal(obsolete.owner, OTHER); assert.equal(obsolete.locks.status, 'loading');
  assert.equal(obsolete.locks.records, null); assert.equal(obsolete.rewards.sui.amountRaw, null);
  window.playerAddress = '';
  assert.equal(get().locks.status, 'disconnected');
});

function readHarness({ records = [record(1)], suiMode = 'ready', publicFailure = false } = {}) {
  const snapshots = [], statuses = [], calls = [];
  const state = { loading: false, locks: [], victoryByLock: new Map(), suiClaims: [], claimableVictoryRaw: null, claimableSuiRaw: null };
  const readState = { owner: '', revision: 0, locks: 'loading', victory: 'loading', sui: 'loading' };
  const window = { playerAddress: OWNER };
  const context = {
    state, readState, window, Transaction: {}, bcs: {},
    V2_PACKAGE: 'package', VICTORY_EMISSION_CONFIG: 'emissions', VICTORY_LOCKER: 'locker',
    VICTORY_LOCKED_VAULT: 'locked-vault', VICTORY_REWARD_VAULT: 'victory-vault', VICTORY_SUI_REWARD_VAULT: 'sui-vault',
    VICTORY_TYPE: 'victory', SUI_TYPE: 'sui',
    client: { core: { getObject: async () => { if (publicFailure) throw new Error('read failed'); return { json: {} }; } } },
    buildVictoryEmissionPreviewTransaction: () => ({ kind: 'emission', moveCall() {}, object() {} }),
    buildVictoryRewardsClaimTransaction: () => ({ kind: 'victory' }),
    buildSuiClaimPreviewTransaction: () => ({ kind: 'sui' }),
    simulateNoGas: async (transaction) => { calls.push(transaction.kind); if (transaction.kind === 'sui' && suiMode === 'rejected') throw new Error('read unavailable'); return {}; },
    balance: async () => 0n, objectJson: (result) => result.json,
    parseVictoryLockerSnapshot: () => ({ currentEpoch: 1n }), decodeLockSchedule: () => ({}),
    decodeVictoryEmissionRate: () => 1n, calculateVictoryAprs: () => ({}),
    getVictoryLocks: async () => records.map((lock) => ({ ...lock, id: BigInt(lock.id), amountRaw: BigInt(lock.amountRaw) })),
    extractVictoryClaimed: () => 7n, extractVictoryClaimEvents: () => new Map(),
    decodeSuiClaimPreview: () => { if (suiMode === 'malformed') throw new Error('invalid weekly response'); return [{ totalRaw: suiMode === 'zero' ? 0n : 1n }]; },
    setStatus: (message, kind) => statuses.push({ message, kind }), queueMicrotask,
  };
  context.render = () => snapshots.push(JSON.parse(JSON.stringify(context.getSnapshot())));
  const loaded = runInNewContext(`${sourceFunction(native, 'victoryReadSnapshot')}\n${sourceFunction(native, 'load')}\n({ load, getSnapshot: victoryReadSnapshot })`, context);
  context.getSnapshot = loaded.getSnapshot;
  return { ...loaded, snapshots, statuses, calls, state, readState };
}

test('actual native read loader exposes loading before previews, exact tiny success and verified empty', async () => {
  const h = readHarness(); await h.load();
  assert.equal(h.snapshots[0].locks.status, 'loading'); assert.equal(h.snapshots[0].rewards.sui.amountRaw, null);
  const beforeRewards = h.snapshots.find((value) => value.locks.status === 'ready' && value.rewards.sui.status === 'loading');
  assert.ok(beforeRewards); assert.equal(beforeRewards.rewards.sui.amountRaw, null);
  assert.equal(h.getSnapshot().rewards.sui.amountRaw, '1'); assert.equal(h.readState.sui, 'ready');
  assert.deepEqual(h.calls, ['emission', 'victory', 'sui']);
  const empty = readHarness({ records: [] }); await empty.load();
  assert.equal(empty.getSnapshot().locks.records.length, 0);
  assert.equal(empty.getSnapshot().rewards.sui.status, 'ready'); assert.equal(empty.getSnapshot().rewards.sui.amountRaw, '0');
  assert.deepEqual(empty.calls, ['emission']);
});

test('rejected and malformed weekly reads produce unavailable, never a fabricated zero', async () => {
  for (const suiMode of ['rejected', 'malformed']) {
    const h = readHarness({ suiMode }); await h.load();
    assert.equal(h.readState.locks, 'ready'); assert.equal(h.readState.victory, 'ready');
    assert.equal(h.readState.sui, 'error'); assert.equal(h.state.claimableSuiRaw, null);
    assert.equal(h.getSnapshot().rewards.sui.amountRaw, null);
  }
  const unavailable = readHarness({ publicFailure: true }); await unavailable.load();
  assert.equal(unavailable.readState.locks, 'error'); assert.equal(unavailable.readState.sui, 'error');
  const duplicate = readHarness({ records: [record(1), record(1)] }); await duplicate.load();
  assert.equal(duplicate.readState.locks, 'error'); assert.equal(duplicate.getSnapshot().locks.records, null);
  assert.deepEqual(duplicate.calls, ['emission']);
});

test('all native financial builders, approval paths, reconciliation and financial listeners remain identical', () => {
  const protectedFunctions = [
    'rawAmount', 'decodeLockSchedule', 'lockExpiryForDays', 'lockReviewDetails', 'reinvestRawAmount', 'reinvestAmounts',
    'selectedV3Position', 'selectedV3Ticks', 'balance', 'simulateNoGas', 'simulateTwice', 'simulateOnce',
    'submitAndFinalize', 'connectIfNeeded', 'executeLock', 'unlockVictoryLock', 'claimVictoryRewards', 'claimWeeklySui',
    'loadVictoryV3Context', 'openVictoryV3Compound', 'requestReinvestQuote', 'scheduleReinvestQuote',
    'showVictoryV3ReinvestReceipt', 'executeVictoryV3Reinvest', 'executeVictoryReinvest',
  ];
  for (const name of protectedFunctions) assert.equal(sourceFunction(native, name), sourceFunction(canonical, name), name);
  const normalizeInit = (source) => sourceFunction(source, 'init')
    .replace('  window.TREE_VICTORY_READ_STATE = victoryReadSnapshot;\n', '')
    .replace("  window.TREE_VICTORY_WORKSPACE_READY = true;\n  document.dispatchEvent(new CustomEvent('tree:victory-workspace-ready'));\n", '')
    .replace("const panelId = v3 ? 'v3' : 'v2'", "const panelId = v3 ? 'v3' : 'earn'")
    .replace(`    requestAnimationFrame(() => {
      const tab = v3 ? document.querySelector('[data-v3-tab="positions"]') : document.getElementById('earnPositionsTab');
      if (tab?.getAttribute('aria-selected') !== 'true') tab?.click();
    });`, `    requestAnimationFrame(() => (v3 ? document.querySelector('[data-v3-tab="positions"]') : document.getElementById('earnPositionsTab'))?.click());`);
  assert.equal(normalizeInit(native), normalizeInit(canonical));
  const imports = (source) => source.match(/import[\s\S]*?from ['"][^'"]+['"];?/g);
  assert.deepEqual(imports(native.replaceAll("from '../../", "from './")), imports(canonical));
});

test('actual native reward shortcut chooses V2 specifically and does not repeat an already selected view', () => {
  const callbacks = new Map(), routes = [], clicks = [];
  let selected = true;
  const v2 = { getAttribute: () => String(selected), click: () => clicks.push('v2') };
  const v3 = { getAttribute: () => String(selected), click: () => clicks.push('v3') };
  const begin = native.indexOf("  document.querySelectorAll('[data-victory-source]')");
  const end = native.indexOf('\n  window.TREE_OPEN_V3_COMPOUND', begin);
  assert.ok(begin > 0 && end > begin);
  runInNewContext(native.slice(begin, end), {
    document: {
      querySelectorAll: () => ['v2', 'v3'].map((kind) => ({ dataset: { victorySource: kind }, addEventListener: (_type, fn) => callbacks.set(kind, fn) })),
      getElementById: (id) => { assert.equal(id, 'earnPositionsTab'); return v2; },
      querySelector: (selector) => { assert.equal(selector, '[data-v3-tab="positions"]'); return v3; },
    },
    history: { pushState() {} }, window: { TREE_PANEL_ROUTER: { showPanel: (id) => routes.push(id) } },
    requestAnimationFrame: (fn) => fn(),
  });
  callbacks.get('v2')(); callbacks.get('v3')();
  assert.deepEqual(routes, ['v2', 'v3']); assert.deepEqual(clicks, []);
  selected = false; callbacks.get('v2')(); assert.deepEqual(clicks, ['v2']);
});
