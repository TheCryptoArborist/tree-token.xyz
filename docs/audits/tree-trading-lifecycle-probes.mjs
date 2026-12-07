import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import * as earnCore from '../../dapp/earn-transactions-core.js';
import * as limitCore from '../../dapp/limit-orders-core.js';
import * as v3Core from '../../dapp/v3-transaction-core.js';

// Audit reproduction only: every network, wallet and timer boundary is inert or mocked.
// A passing report means the documented defects were reproduced, not that the app is healthy.
const root = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const releasePath = 'production/tree-compact-swap-release-20261206.json';
const releaseBytes = fs.readFileSync(`${root}/${releasePath}`);
const release = JSON.parse(releaseBytes);
const expectedSource = '76e2bbc1879a71cb950092606c99f3d335b91394';
assert.equal(release.sourceCommit, expectedSource, 'This point-in-time audit must use the recorded application source.');
assert.equal(release.candidateId, '6b1631a2c93863bc27049226');
const reviewedFiles = [
  'dapp/v3-transactions.js', 'dapp/earn-transactions.js', 'dapp/earn-transactions-core.js',
  'dapp/v3-workspace.js', 'dapp/v3-transaction-core.js', 'dapp/limit-orders.js',
  'dapp/limit-orders-core.js', 'dapp/earn-v3-zap.js',
  'scripts/wallet.js', 'dapp/interaction-bootstrap.js', 'dapp/swap-preview/app.js',
  'production/normal-swap-static/index.html',
];
const publishedSourceBinding = reviewedFiles.map(path => {
  const bytes = fs.readFileSync(`${root}/${path}`);
  const publishedPath = path === 'production/normal-swap-static/index.html' ? '/dapp/index.html' : `/${path}`;
  const sha1 = createHash('sha1').update(bytes).digest('hex');
  assert.equal(sha1, release.files[publishedPath], `${path} no longer matches the published audit baseline`);
  return { path, publishedPath, sha1, sha256: createHash('sha256').update(bytes).digest('hex'), matchesPublishedInventory: true };
});
const A = `0x${'1'.repeat(64)}`, B = `0x${'2'.repeat(64)}`;
const sources = {}, observations = [];
function defer() { let resolve; const promise = new Promise(r => { resolve = r; }); return { resolve, promise }; }
function element() { return { value: '', hidden: false, textContent: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, addEventListener() {} }; }
function load(path, extras = {}) {
  const source = fs.readFileSync(`${root}/${path}`, 'utf8');
  sources[path] = createHash('sha256').update(source).digest('hex');
  let executable = source.replace(/^import[\s\S]*?from\s+['"][^'"]+['"];\s*/gm, '').replace(/^export\s*\{[^}]*\};?\s*$/gm, '');
  if (path === 'dapp/limit-orders.js') executable = executable.replace(/\ninitialize\(\);\s*$/, '');
  const nodes = new Map();
  const context = vm.createContext({
    ...earnCore, ...limitCore, ...v3Core,
    URLSearchParams, console, TextEncoder, Uint8Array,
    location: { hostname: 'tree-token.xyz' },
    document: { readyState: 'loading', addEventListener() {}, getElementById(id) { if (!nodes.has(id)) nodes.set(id, element()); return nodes.get(id); }, querySelectorAll() { return []; } },
    window: { playerAddress: A, addEventListener() {} },
    SuiGrpcClient: class {},
    setTimeout() { throw new Error('Unexpected timer in isolated probe'); },
    fetch() { throw new Error('Unexpected network in isolated probe'); },
    ...extras,
  });
  vm.runInContext(executable, context, { filename: path });
  return { context, run: expression => vm.runInContext(expression, context) };
}

// Executes only the actual adapter with a mock function; no wallet exists.
{
  let calls = 0;
  const app = load('dapp/v3-transactions.js', { window: { addEventListener() {}, async signAndExecuteTransactionBlock() { calls += 1; throw new Error('Transport disconnected after submission'); } } });
  let error;
  try { await app.run('signAndExecute({})'); } catch (e) { error = e.message; }
  observations.push({ id: 'v3-sign-retries-after-ambiguous-error', mockSigningCalls: calls, finalError: error });
  observations.push({ id: 'v3-union-digest', parsedDigest: app.run("digestFrom({$kind:'Transaction',Transaction:{digest:'observed-digest'}})") });
}
{
  let calls = 0;
  const app = load('dapp/v3-transactions.js', { window: { addEventListener() {}, treeWallet: { async signAndExecuteTransaction() { calls += 1; throw new Error('User rejected'); } } } });
  let error;
  try { await app.run('signAndExecute({})'); } catch (e) { error = e.message; }
  observations.push({ id: 'v3-object-adapter-retries-rejection', mockSigningCalls: calls, finalError: error });
}

// Resolve old request last with the same amount but a less-protective old slippage setting.
{
  const pending = [];
  const app = load('dapp/earn-transactions.js', { fetch(url) { const wait = defer(); pending.push({ url, wait }); return wait.promise; } });
  app.run("render=()=>{};setStatus=()=>{};state.amount='2';state.slippageBps=100");
  const old = app.run('requestQuote()');
  app.run('state.slippageBps=50;state.quote=null');
  const current = app.run('requestQuote()');
  const reply = minimum => ({ ok: true, async json() { return { status: 'ok', routes: [{ executionKind: 'suidex-v2-direct', pairId: earnCore.V2_POOL, tokenIn: earnCore.SUI_TYPE, tokenOut: earnCore.TREE_TYPE, amountIn: '1000000000', amountOut: '100000000', minAmountOut: minimum }] }; } });
  pending[1].wait.resolve(reply('99500000')); await current;
  pending[0].wait.resolve(reply('99000000')); await old;
  observations.push({ id: 'earn-v2-stale-slippage-writeback', requestSlippages: pending.map(p => new URL(p.url, 'https://tree-token.xyz').searchParams.get('slippageBps')), activeSlippageBps: app.run('state.slippageBps'), retainedMinimum: app.run('state.quote.minAmountOut'), expectedMinimumForActiveSlippage: '99500000', quoteStillAcceptedByCoreIdentityValidator: app.run("Boolean(validateV2Quote(state.quote,{tokenIn:SUI_TYPE,tokenOut:TREE_TYPE,amountIn:1000000000n}))") });
}

// Actual V3 owner-loader invokes its renderer for stale owner A after owner B.
{
  const pending = [], rendered = [];
  const app = load('dapp/v3-workspace.js', { fetch(url) { const wait = defer(); pending.push({ url, wait }); return wait.promise; }, rendered });
  app.context.A = A; app.context.B = B;
  app.run('renderPositions=payload=>rendered.push(payload.owner);state.owner=A');
  const old = app.run('loadPositions(A,true)');
  app.run('state.owner=B');
  const current = app.run('loadPositions(B,true)');
  pending[1].wait.resolve({ ok: true, async json() { return { status: 'ok', owner: B, positions: [] }; } }); await current;
  pending[0].wait.resolve({ ok: true, async json() { return { status: 'ok', owner: A, positions: [] }; } }); await old;
  observations.push({ id: 'v3-positions-stale-owner-writeback', currentOwner: app.run('state.owner'), positionsLoadedFor: app.run('state.positionsLoadedFor'), renderOrder: rendered });
}

// Actual Limit balance loader is owner-bound only before the await.
{
  const pending = [];
  const app = load('dapp/limit-orders.js', { window: { playerAddress: A, initSuiClient() { return { core: { getBalance(input) { const wait=defer(); pending.push({ ...input,wait }); return wait.promise; } } }; } } });
  app.run('renderForm=()=>{}');
  const old = app.run('loadBalances(true)');
  await Promise.resolve();
  app.context.window.playerAddress = B;
  const current = app.run('loadBalances(true)');
  await Promise.resolve();
  pending.filter(p => p.owner === B).forEach(p => p.wait.resolve({ balance: { balance: '22' } })); await current;
  pending.filter(p => p.owner === A).forEach(p => p.wait.resolve({ balance: { balance: '11' } })); await old;
  observations.push({ id:'limit-balance-stale-owner-writeback', currentOwner:app.run('currentWallet()'), balanceOwner:app.run('state.balanceOwner'), displayedSuiRaw:app.run('String(state.balances.sui)') });
}

// Actual active/past request writer uses state.tab after its asynchronous read.
{
  const waits = { active: defer(), past: defer() }, rendered = [];
  const app = load('dapp/limit-orders.js', { waits, rendered });
  app.run("Object.assign(el,{activeTab:document.getElementById('active'),pastTab:document.getElementById('past')});api=action=>waits[action].promise;accountProof=async()=>({walletAddress:currentWallet()});setStatus=()=>{};renderOrders=()=>rendered.push({tab:state.tab,ids:state.orders.map(o=>o.id)})");
  const old = app.run("refreshOrders('past')");
  const current = app.run("refreshOrders('active')");
  await Promise.resolve();
  waits.active.resolve({orders:[{id:'active-order'}]}); await current;
  waits.past.resolve({orders:[{id:'past-order'}]}); await old;
  observations.push({ id:'limit-active-past-writeback', finalTab:app.run('state.tab'), finalIds:app.run('state.orders.map(o=>o.id)'), renderOrder:rendered });
}

// Explicit expectations make the reproduction fail if behavior or fixture assumptions drift.
const observation = id => observations.find(item => item.id === id);
assert.equal(observation('v3-sign-retries-after-ambiguous-error').mockSigningCalls, 2);
assert.equal(observation('v3-object-adapter-retries-rejection').mockSigningCalls, 2);
assert.equal(observation('v3-union-digest').parsedDigest, null);
const staleQuote = observation('earn-v2-stale-slippage-writeback');
assert.deepEqual(staleQuote.requestSlippages, ['100', '50']);
assert.equal(staleQuote.activeSlippageBps, 50);
assert.equal(staleQuote.retainedMinimum, '99000000');
assert.equal(staleQuote.quoteStillAcceptedByCoreIdentityValidator, true);
const stalePosition = observation('v3-positions-stale-owner-writeback');
assert.equal(stalePosition.currentOwner, B);
assert.equal(stalePosition.positionsLoadedFor, A);
assert.deepEqual(stalePosition.renderOrder, [B, A]);
const staleBalance = observation('limit-balance-stale-owner-writeback');
assert.equal(staleBalance.currentOwner, B);
assert.equal(staleBalance.balanceOwner, A);
assert.equal(staleBalance.displayedSuiRaw, '11');
const staleTab = observation('limit-active-past-writeback');
assert.equal(staleTab.finalTab, 'active');
assert.deepEqual(Array.from(staleTab.finalIds), ['past-order']);

const report = {
  kind: 'isolated-source-function-probes',
  result: 'documented-behavior-reproduced',
  testedOn: 'isolated-mocked-wallet-and-network',
  applicationSource: expectedSource,
  observedAt: new Date().toISOString(),
  actualWalletConnected: false,
  actualSignatureRequested: false,
  actualTransactionSubmitted: false,
  actualNetworkRequests: 0,
  releaseRecord: { path: releasePath, sha256: createHash('sha256').update(releaseBytes).digest('hex'), candidateId: release.candidateId, canonicalUrl: release.canonicalUrl },
  probeScriptSha256: createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
  publishedSourceBinding,
  executedSourceSha256: sources,
  observations,
};
const reportPath = fileURLToPath(new URL('./tree-trading-lifecycle-probes.json', import.meta.url));
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ result: report.result, observations: observations.length, sourceFilesBoundToPublishedInventory: publishedSourceBinding.length, actualNetworkRequests: 0, reportPath }, null, 2));
