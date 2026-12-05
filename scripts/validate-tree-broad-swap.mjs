/** Current-mainnet validation only. No wallet, signature or submission path. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { quoteAutomaticTreePlan } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { buildSplitTransaction, inspectSplitSimulation, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing ${name}.`);
  return args[index + 1];
}
const sdkRoot = resolve(option('--sdk-root', 'node_modules/@mysten/sui'));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
assert.equal(sdkPackage.version, '2.23.1', 'Use an isolated SDK matching the unchanged browser pin.');
const [{ SuiGrpcClient }, { Transaction }] = await Promise.all(['grpc', 'transactions'].map(name =>
  import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const outputPath = resolve(option('--out', 'docs/tree-broad-swap-validation-20261204.json'));
const endpoint = option('--endpoint', null);
if (endpoint) {
  const url = new URL(endpoint);
  assert.equal(url.protocol, 'https:'); assert.equal(url.pathname, '/api/tree-swap-plan');
  assert.equal(url.search, ''); assert.equal(url.username, ''); assert.equal(url.password, '');
}
const owner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const forbiddenCalls = { execute: 0 };
const forbidden = () => { forbiddenCalls.execute++; throw new Error('Submission is forbidden in this read-only validation.'); };
client.core.executeTransaction = forbidden; client.executeTransaction = forbidden;
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_BROAD_AGGREGATION_VALIDATION',
  collectedAt: new Date().toISOString(), sdkVersion: sdkPackage.version, network: 'mainnet', owner,
  ownerSource: 'Already-public project treasury fixture; no user wallet is connected.',
  signed: false, submitted: false, walletConnected: false, checksEnabled: true,
  quoteSource: endpoint || 'Committed broad planner and native read-only quote providers',
  limitations: [
    'The composition scenarios deliberately exercise multiple adapters; they are not optimizer recommendations.',
    'All simulations use actual public-owner coins and enabled validity checks; no synthetic Balance inputs are used.',
    'No signature, submission, new finalized transaction, wallet warning or transaction-level chart indexing is tested.',
    'The optimizer exhausts a 5% sampled grid. It does not claim a continuous or gas-adjusted global optimum.',
    'These timestamped observations expire and are not a current quote for the user to approve.',
  ], results: [],
};

function request(direction, amountIn) {
  return { tokenIn: direction === 'buy' ? SUI_TYPE : TREE_TYPE,
    tokenOut: direction === 'buy' ? TREE_TYPE : SUI_TYPE, amountIn, slippageBps: 100 };
}
async function automatic(q) {
  if (!endpoint) return quoteAutomaticTreePlan(q, quotePreviewRoutes);
  const response = await fetch(`${endpoint}?${new URLSearchParams({ mode: 'automatic', ...q, slippageBps: String(q.slippageBps) })}`,
    { redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(35_000) });
  assert.equal(response.status, 200); return response.json();
}
async function composition(q, routeCount) {
  const started = Date.now(), amount = BigInt(q.amountIn);
  const allocations = routeCount === 3
    ? [['suidex-v3', 14n], ['cetus-tree', 3n], ['turbos', 3n]]
    : [['suidex-v2', 3n], ['suidex-v3', 3n], ['cetus-tree', 3n], ['turbos', 3n], ['aftermath-boom', 4n], ['aftermath-shock', 4n]];
  assert.equal(amount % 20n, 0n);
  const signal = AbortSignal.timeout(25_000);
  const sets = new Map(await Promise.all([...new Set(allocations.map(([, count]) => (amount * count / 20n).toString()))]
    .map(async amountIn => [amountIn, await quotePreviewRoutes({ ...q, amountIn }, { signal })])));
  const legs = allocations.map(([id, count]) => {
    const amountIn = (amount * count / 20n).toString();
    const set = sets.get(amountIn), found = set.routes.find(r => r.id === id);
    assert(found, `${id} unavailable at ${amountIn}: ${JSON.stringify(set.coverage.filter(c => c.id === id))}`);
    return found;
  }).sort((a, b) => a.id.localeCompare(b.id));
  const sum = field => legs.reduce((n, leg) => n + BigInt(leg[field]), 0n).toString();
  const visible = legs.filter(r => r.type === 'direct' && ['cetus', 'turbos'].includes(r.venue));
  return { id: legs.map(r => `${r.id}:${r.amountIn}`).join('+'), type: 'split', ...q, legs,
    amountOut: sum('amountOut'), minAmountOut: sum('minAmountOut'), minVisibleBps: 500,
    visibleAmountIn: visible.reduce((n, r) => n + BigInt(r.amountIn), 0n).toString(),
    outputLossBps: 0, gasEstimate: null, generatedAt: new Date(started).toISOString(),
    expiresAt: new Date(Math.min(started + 30_000, ...[...sets.values()].map(s => Date.parse(s.expiresAt ?? '')).filter(Number.isFinite))).toISOString() };
}
async function run({ name, kind, direction, amountIn, routeCount }) {
  const started = Date.now(), q = request(direction, amountIn);
  let quote = null, plan;
  if (kind === 'automatic') {
    quote = await automatic(q);
    assert.equal(quote.status, 'ok', quote.reason || 'No complete automatic quote.');
    assert.equal(quote.search.maxParallelLegs, 6); assert.equal(quote.search.globalOptimumClaimed, false);
    assert.equal(quote.search.complete, true, 'Every sampled amount must complete for this acceptance record.');
    assert.equal(quote.baselineKind, 'sampled-aggregate');
    plan = quote.selectedPlan;
  } else plan = await composition(q, routeCount);
  const quoteMs = Date.now() - started;
  const tx = await buildSplitTransaction({ Transaction, client, owner, plan });
  const bytes = await tx.build({ client });
  const raw = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true,
    include: { effects: true, balanceChanges: true, events: true, transaction: true } });
  const inspection = inspectSplitSimulation({ result: raw, owner, plan });
  assert.equal(inspection.success, true);
  assert(Date.now() < Date.parse(plan.expiresAt), 'Simulation exceeded the original quote window.');
  assert.equal(tx.getData().sender, owner); assert.equal(tx.getData().gasData.owner, owner);
  const ids = plan.legs.flatMap(r => r.poolIds);
  assert.equal(new Set(ids).size, ids.length);
  return { name, kind, direction, success: true, amountIn, quoteMs, totalMs: Date.now() - started,
    routeCount: plan.legs.length, quotedAmountOut: plan.amountOut, minAmountOut: plan.minAmountOut,
    ...inspection, quoteDifferenceRaw: (BigInt(inspection.amountOut) - BigInt(plan.amountOut)).toString(),
    commandCount: tx.getData().commands.length, transactionBytes: bytes.length,
    gasBudget: tx.getData().gasData.budget, gasUsed: raw.Transaction.effects.gasUsed,
    quoteGeneratedAt: plan.generatedAt, quoteExpiresAt: plan.expiresAt, simulatedAt: new Date().toISOString(),
    allocations: plan.legs.map(r => ({ id: r.id, amountIn: r.amountIn, amountOut: r.amountOut,
      minAmountOut: r.minAmountOut, poolIds: r.poolIds, type: r.type })),
    ...(quote ? { search: quote.search, baselineAmountOut: quote.baselineAmountOut,
      baselineKind: quote.baselineKind, coverage: quote.coverage, warnings: quote.warnings } : {}),
    ownerBalanceChanges: raw.Transaction.balanceChanges.filter(change => change.address.toLowerCase() === owner.toLowerCase()),
    signed: false, submitted: false, checksEnabled: true };
}

const scenarios = [
  { name: 'automatic-buy-10-sui', kind: 'automatic', direction: 'buy', amountIn: '10000000000' },
  { name: 'automatic-sell-10000-tree', kind: 'automatic', direction: 'sell', amountIn: '10000000000' },
  { name: 'automatic-sell-500000-tree', kind: 'automatic', direction: 'sell', amountIn: '500000000000' },
  ...[3, 6].flatMap(routeCount => ['buy', 'sell'].map(direction => ({
    name: `composition-${routeCount}-${direction}`, kind: 'composition', direction,
    amountIn: direction === 'buy' ? '1000000000' : '10000000000', routeCount,
  }))),
];
for (const scenario of scenarios) {
  try {
    const result = await run(scenario); report.results.push(result);
    console.log(JSON.stringify({ name: result.name, success: true, routeCount: result.routeCount,
      quoteMs: result.quoteMs, totalMs: result.totalMs, output: result.amountOut, gas: result.gasCost,
      allocations: result.allocations.map(r => `${r.id}:${r.amountIn}`) }));
  } catch (error) {
    const failure = { ...scenario, success: false, error: String(error?.message ?? error), signed: false, submitted: false };
    report.results.push(failure); console.log(JSON.stringify(failure));
  }
  report.success = report.results.every(result => result.success) && forbiddenCalls.execute === 0;
  report.forbiddenCalls = forbiddenCalls; report.completedAt = new Date().toISOString();
  await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
}
console.log(JSON.stringify({ success: report.success, outputPath, cases: report.results.length, signed: false, submitted: false }));
if (!report.success) process.exitCode = 1;
