/** Actual-owner, current-mainnet gas validation. No signing or submission. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { quoteAutomaticTreePlan } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { compareTreeGasPlans, consumeTreeGasPreparation } from '../dapp/tree-gas-routing.js';
import { inspectSplitSimulation, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';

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
const outputPath = resolve(option('--out', 'docs/tree-gas-swap-validation-20261205.json'));
const endpoint = option('--endpoint', null);
if (endpoint) {
  const url = new URL(endpoint);
  assert.equal(url.protocol, 'https:'); assert.equal(url.pathname, '/api/tree-swap-plan');
  assert.equal(url.search, ''); assert.equal(url.username, ''); assert.equal(url.password, '');
}
const owner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const forbiddenCalls = { execute: 0, sign: 0 };
const forbidden = () => { forbiddenCalls.execute++; throw new Error('Submission is forbidden in this read-only validation.'); };
client.core.executeTransaction = forbidden; client.executeTransaction = forbidden;
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_GAS_ROUTING_VALIDATION', collectedAt: new Date().toISOString(),
  sdkVersion: sdkPackage.version, network: 'mainnet', owner,
  ownerSource: 'Already-public project treasury fixture; no user wallet is connected.',
  signed: false, submitted: false, walletConnected: false, checksEnabled: true,
  quoteSource: endpoint || 'Committed broad planner and native read-only quote providers',
  limitations: [
    'Best measured result among at most eight gross-eligible candidates from a 5% allocation grid; no global net optimum is claimed.',
    'Costs depend on this public owner and its actual coin objects, current storage rebates and pool state; they are not a user wallet estimate.',
    'Every measured candidate uses the same explicit gas payment references and gas price, with cached TREE input coin pages. SDK compatibility reservations retain their replay bounds; empty gas payment is not supported.',
    'No wallet connection, signature, submitted swap, finalized transaction or transaction-level chart indexing is tested.',
    'Observations expire with their original source quotes and cannot authorize a later swap.',
  ], results: [],
};
async function automatic(q) {
  if (!endpoint) return quoteAutomaticTreePlan(q, quotePreviewRoutes);
  const response = await fetch(`${endpoint}?${new URLSearchParams({ mode: 'automatic', ...q, slippageBps: String(q.slippageBps) })}`,
    { redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(35_000) });
  assert.equal(response.status, 200); return response.json();
}
const scenarios = [
  { name: 'automatic-buy-10-sui', direction: 'buy', amountIn: '10000000000' },
  { name: 'automatic-sell-10000-tree', direction: 'sell', amountIn: '10000000000' },
  { name: 'automatic-sell-500000-tree', direction: 'sell', amountIn: '500000000000' },
];
for (const scenario of scenarios) {
  const started = Date.now();
  try {
    const buy = scenario.direction === 'buy';
    const request = { tokenIn: buy ? SUI_TYPE : TREE_TYPE, tokenOut: buy ? TREE_TYPE : SUI_TYPE,
      amountIn: scenario.amountIn, slippageBps: 100 };
    const quote = await automatic(request), quoteMs = Date.now() - started;
    assert.equal(quote.status, 'ok', quote.reason); assert.equal(quote.search.complete, true);
    assert.equal(quote.policy.gasIncludedInRanking, false);
    const comparison = await compareTreeGasPlans({ Transaction, client, owner, quote });
    assert.equal(comparison.summary.complete, true, 'Acceptance requires all shortlisted plans to pass actual-owner comparison.');
    assert.equal(comparison.summary.candidateCount, quote.gasCandidates.length);
    const comparisonMs = Date.now() - started - quoteMs;
    const bytes = consumeTreeGasPreparation(comparison, { quote: { ...quote, selectedPlan: comparison.plan }, owner });
    const data = Transaction.from(bytes).getData();
    assert.equal(data.sender, owner); assert.equal(data.gasData.owner, owner);
    assert(data.gasData.payment.length > 0);
    // The exact winning bytes pass a separate fresh checked simulation, as the
    // wallet-test controller requires before displaying its approval review.
    const fresh = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true, doGasSelection: false,
      include: { effects: true, balanceChanges: true, events: true, transaction: true, bcs: true }, signal: AbortSignal.timeout(15000) });
    const inspection = inspectSplitSimulation({ result: fresh, owner, plan: comparison.plan });
    assert.equal(inspection.success, true); assert(Date.now() < Date.parse(quote.expiresAt));
    if (fresh.Transaction.bcs) assert.deepEqual(fresh.Transaction.bcs, bytes);
    const result = { ...scenario, success: true, quoteMs, comparisonMs, totalMs: Date.now() - started,
      quoteGeneratedAt: quote.generatedAt, quoteExpiresAt: quote.expiresAt, measuredAt: new Date().toISOString(),
      sourceGrossPlan: { id: quote.selectedPlan.id, routeCount: quote.selectedPlan.legs.length, amountOut: quote.selectedPlan.amountOut },
      summary: comparison.summary, candidates: comparison.candidates, warnings: comparison.warnings,
      gasSearch: quote.gasSearch, search: quote.search, baselineAmountOut: quote.baselineAmountOut,
      routeCount: comparison.plan.legs.length, amountOut: inspection.amountOut, gasCost: inspection.gasCost,
      minAmountOut: comparison.plan.minAmountOut, inspection, transactionBytes: bytes.length, commandCount: data.commands.length,
      gasBudget: data.gasData.budget, gasPrice: data.gasData.price, gasCoinCount: data.gasData.payment.length,
      exactWinningBytesResimulated: true, gasUsed: fresh.Transaction.effects.gasUsed,
      allocations: comparison.plan.legs.map(leg => ({ id: leg.id, amountIn: leg.amountIn, amountOut: leg.amountOut,
        minAmountOut: leg.minAmountOut, poolIds: leg.poolIds, type: leg.type })),
      signed: false, submitted: false, checksEnabled: true };
    report.results.push(result);
    console.log(JSON.stringify({ name: result.name, success: true, quotedRoutes: result.sourceGrossPlan.routeCount,
      selectedRoutes: result.routeCount, compared: result.summary.measuredCount, changed: result.summary.changed,
      quoteMs, comparisonMs, gasCost: result.gasCost, amountOut: result.amountOut }));
  } catch (error) {
    const failure = { ...scenario, success: false, error: String(error?.message ?? error), totalMs: Date.now() - started,
      signed: false, submitted: false, checksEnabled: true };
    report.results.push(failure); console.log(JSON.stringify(failure));
  }
  report.success = report.results.every(result => result.success) && forbiddenCalls.execute === 0 && forbiddenCalls.sign === 0;
  report.forbiddenCalls = forbiddenCalls; report.completedAt = new Date().toISOString();
  await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
}
console.log(JSON.stringify({ success: report.success, outputPath, cases: report.results.length, signed: false, submitted: false }));
if (!report.success) process.exitCode = 1;
