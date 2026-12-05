/** Exercise the automatic quote and exact unsigned PTB against live mainnet state. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { quoteAutomaticTreePlan } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { buildSplitTransaction, inspectSplitSimulation, validateSplitPlan, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing value for ${name}.`);
  return args[index + 1];
}
const sdkRoot = resolve(option('--sdk-root', fileURLToPath(new URL('../node_modules/@mysten/sui', import.meta.url))));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
const [{ SuiGrpcClient }, { Transaction }] = await Promise.all(['grpc', 'transactions'].map(name =>
  import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const outputPath = resolve(option('--out', 'docs/tree-auto-swap-validation-20261204.json'));
const endpoint = option('--endpoint', null);
if (endpoint) {
  const url = new URL(endpoint);
  assert.equal(url.protocol, 'https:');
  assert.equal(url.pathname, '/api/tree-swap-plan');
  assert.equal(url.search, ''); assert.equal(url.username, ''); assert.equal(url.password, '');
}
// Already-public project treasury fixture. No wallet account is connected and
// no private key, signature, or submission method is used by this script.
const owner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const cases = [
  { id: 'buy-1-sui', direction: 'buy', amountIn: '1000000000', kind: 'checked-simulation' },
  { id: 'buy-10-sui', direction: 'buy', amountIn: '10000000000', kind: 'checked-simulation' },
  { id: 'buy-25-sui', direction: 'buy', amountIn: '25000000000', kind: 'checked-simulation' },
  { id: 'sell-10000-tree', direction: 'sell', amountIn: '10000000000', kind: 'checked-simulation' },
  { id: 'sell-100000-tree', direction: 'sell', amountIn: '100000000000', kind: 'checked-simulation' },
  { id: 'sell-500000-tree', direction: 'sell', amountIn: '500000000000', kind: 'checked-simulation' },
  // These sizes exceed this fixture's observed balances. Check the quote and
  // transaction-plan invariants only; do not pretend to test owned execution.
  { id: 'buy-100-sui-quote', direction: 'buy', amountIn: '100000000000', kind: 'quote-only' },
  { id: 'sell-1000000-tree-quote', direction: 'sell', amountIn: '1000000000000', kind: 'quote-only' },
  { id: 'buy-below-absolute-minimum', direction: 'buy', amountIn: '1000000', kind: 'unavailable-boundary' },
  { id: 'sell-one-raw-tree-unit', direction: 'sell', amountIn: '1', kind: 'unavailable-boundary' },
];
const only = option('--only', null);
const chosen = only ? cases.filter(item => only.split(',').includes(item.id)) : cases;
assert(chosen.length && (!only || chosen.length === new Set(only.split(',')).size), 'Unknown or empty case selection.');
const policy = { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true };
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_AUTOMATIC_QUOTE_AND_OWNER_SIMULATION',
  collectedAt: new Date().toISOString(), network: 'mainnet', owner,
  ownerSource: 'Previously published project treasury used as a read-only fixture; no user wallet was connected.',
  sdk: { package: '@mysten/sui', version: sdkPackage.version, runtime: process.version },
  quoteSource: endpoint || 'quoteAutomaticTreePlan with the production read-only quote provider',
  policy, signed: false, submitted: false, checksEnabled: true,
  limitations: [
    'Results describe the observed state and this public-owner coin layout, not the user wallet.',
    'The browser SDK pin can be checked with an isolated --sdk-root without changing the application lockfile.',
    'The planner ranks sampled allocations before gas; this does not claim a global or gas-adjusted optimum.',
    'The two larger-order cases validate quotes and plan invariants only, not ownership or gas selection.',
    'No signature, transaction submission, wallet-warning classification, or third-party indexing is tested.',
  ],
  cases: [],
};

async function quote(request) {
  if (!endpoint) return quoteAutomaticTreePlan(request, quotePreviewRoutes);
  const query = new URLSearchParams({ mode: 'automatic', ...request, slippageBps: String(request.slippageBps) });
  const response = await fetch(`${endpoint}?${query}`, { method: 'GET', redirect: 'error',
    headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45_000) });
  assert.equal(response.status, 200, `Quote HTTP status ${response.status}`);
  return response.json();
}

for (const testCase of chosen) {
  const start = Date.now();
  const entry = { ...testCase, success: false, signed: false, submitted: false };
  try {
    const request = { tokenIn: testCase.direction === 'buy' ? SUI_TYPE : TREE_TYPE,
      tokenOut: testCase.direction === 'buy' ? TREE_TYPE : SUI_TYPE, amountIn: testCase.amountIn, slippageBps: 100 };
    const result = await quote(request);
    assert.equal(result.schemaVersion, 2); assert.equal(result.mode, 'automatic');
    assert.deepEqual(result.policy, policy);
    for (const [key, value] of Object.entries(request)) assert.equal(result[key], value, `Mismatched quote ${key}`);
    assert(['ok', 'unavailable'].includes(result.status));
    assert(!Object.hasOwn(result, 'policies'), 'An automatic quote must not expose selectable policies.');
    Object.assign(entry, { quoteMs: Date.now() - start, quote: result });
    if (testCase.kind === 'unavailable-boundary') {
      assert.equal(result.status, 'unavailable'); assert.equal(result.selectedPlan, null);
      assert.equal(typeof result.reason, 'string'); assert(result.reason.length);
      entry.success = true; entry.observed = 'No qualifying quote; no fallback plan or simulation.';
    } else if (result.status === 'unavailable') {
      assert.equal(testCase.kind, 'quote-only', result.reason || 'Expected an executable quote.');
      assert.equal(result.selectedPlan, null); assert(result.reason);
      entry.success = true; entry.observed = 'The larger-order quote was unavailable with a reason.';
    } else {
      const plan = result.selectedPlan;
      assert(plan); assert.equal(plan.minVisibleBps, 500);
      validateSplitPlan(plan, { owner });
      assert(BigInt(plan.amountOut) * 10000n >= BigInt(result.baselineAmountOut) * 9950n);
      if (testCase.kind === 'quote-only') {
        entry.success = true; entry.observed = 'Live quote and exact plan invariants validated; not simulated for this owner.';
      } else {
        const tx = await buildSplitTransaction({ Transaction, client, owner, plan });
        const transaction = await tx.build({ client });
        assert(Date.now() < Date.parse(plan.expiresAt), 'Quote expired before simulation.');
        const raw = await client.core.simulateTransaction({ transaction, checksEnabled: true,
          include: { transaction: true, effects: true, balanceChanges: true }, signal: AbortSignal.timeout(15_000) });
        const inspection = inspectSplitSimulation({ result: raw, owner, plan });
        const withinQuoteWindow = Date.now() < Date.parse(plan.expiresAt);
        assert(withinQuoteWindow, 'Quote expired before the simulation result.');
        assert.equal(inspection.amountOut, plan.amountOut, 'Simulation output changed from the displayed quote.');
        entry.simulation = { ...inspection, simulatedAt: new Date().toISOString(), withinQuoteWindow,
          checksEnabled: true, commandCount: tx.getData().commands.length,
          simulatedSender: raw.Transaction.transaction.sender,
          simulatedGasOwner: raw.Transaction.transaction.gasData.owner,
          gasUsed: raw.Transaction.effects.gasUsed,
          inputSource: 'Actual public-owner coins; SDK-selected gas; no synthetic input.',
          quoteDifferenceRaw: (BigInt(inspection.amountOut) - BigInt(plan.amountOut)).toString() };
        entry.success = true;
      }
    }
  } catch (error) {
    entry.error = String(error?.message ?? error);
  }
  entry.elapsedMs = Date.now() - start;
  report.cases.push(entry);
  console.log(`${entry.id}: ${entry.success ? 'PASS' : 'FAIL'}${entry.error ? ' — ' + entry.error : ''}`);
  report.updatedAt = new Date().toISOString();
  await writeFile(outputPath, JSON.stringify(report, null, 2) + '\n');
}
report.completedAt = new Date().toISOString();
report.success = report.cases.every(entry => entry.success);
report.checkedSimulations = report.cases.filter(entry => entry.simulation?.success).length;
await writeFile(outputPath, JSON.stringify(report, null, 2) + '\n');
console.log(`Saved ${outputPath}; ${report.checkedSimulations} checked simulations; no signed or submitted transactions.`);
if (!report.success) process.exitCode = 1;
