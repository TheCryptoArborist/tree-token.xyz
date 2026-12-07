/** Current-mainnet validation of directional TREE routing. No signing or submission. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
const outputPath = resolve(option('--out', 'docs/tree-buy-split-validation-20261205.json'));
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
const sellPolicy = Object.freeze({ id: 'tree-visible-5-v1', minVisibleBps: 500,
  minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true });
const buyPolicy = Object.freeze({ ...sellPolicy, id: 'tree-buy-split-visible-5-v1', minParallelLegs: 2 });
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_BUY_SPLIT_VALIDATION', collectedAt: new Date().toISOString(),
  sdkVersion: sdkPackage.version, network: 'mainnet', owner,
  ownerSource: 'Already-public project treasury fixture; no user wallet is connected.',
  signed: false, submitted: false, walletConnected: false, checksEnabled: true,
  quoteSource: endpoint || 'Committed directional planner and native read-only quote providers',
  limitations: [
    'Buys require two through six qualifying parallel route families; sells retain one through six. This does not force every supported pool to participate.',
    'The output-loss baseline includes unconstrained single-route allocations. Only buy splits meeting the unchanged visibility and output limits may enter gas comparison.',
    'Best measured result among at most eight eligible candidates on a 5% allocation grid; no continuous or global net optimum is claimed.',
    'Costs depend on this public owner and its actual funding, current storage rebates and pool state; these are not estimates for a connected user wallet.',
    'The winning bytes are independently resimulated with checks enabled. This script does not connect a wallet, sign, submit, recover a real receipt or verify transaction-level chart indexing.',
    'Observations expire with their original source quotes and cannot authorize a later swap.',
  ], results: [],
};
async function automatic(request) {
  if (!endpoint) return quoteAutomaticTreePlan(request, quotePreviewRoutes);
  const response = await fetch(`${endpoint}?${new URLSearchParams({ mode: 'automatic', ...request,
    slippageBps: String(request.slippageBps) })}`, { redirect: 'error', headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(35_000) });
  assert.equal(response.status, 200); return response.json();
}
const scenarios = [
  { name: 'automatic-buy-1-sui', direction: 'buy', amountIn: '1000000000' },
  { name: 'automatic-buy-10-sui', direction: 'buy', amountIn: '10000000000' },
  { name: 'automatic-sell-10000-tree', direction: 'sell', amountIn: '10000000000' },
];
for (const scenario of scenarios) {
  const started = Date.now();
  try {
    const buy = scenario.direction === 'buy', requiredMinParallelLegs = buy ? 2 : 1;
    const request = { tokenIn: buy ? SUI_TYPE : TREE_TYPE, tokenOut: buy ? TREE_TYPE : SUI_TYPE,
      amountIn: scenario.amountIn, slippageBps: 100 };
    const quote = await automatic(request), quoteMs = Date.now() - started;
    assert.equal(quote.status, 'ok', quote.reason); assert.equal(quote.search.complete, true);
    for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, `Quote changed requested ${key}.`);
    assert.equal(quote.decimalsIn, buy ? 9 : 6); assert.equal(quote.decimalsOut, buy ? 6 : 9);
    assert.deepEqual(quote.policy, buy ? buyPolicy : sellPolicy);
    for (const plan of [quote.selectedPlan, ...quote.gasCandidates]) {
      assert(plan.legs.length >= requiredMinParallelLegs && plan.legs.length <= 6);
      assert.equal(plan.type, plan.legs.length === 1 ? 'direct' : 'split');
      assert.equal(new Set(plan.legs.map(leg => leg.id)).size, plan.legs.length);
    }
    const comparison = await compareTreeGasPlans({ Transaction, client, owner, quote });
    assert.equal(comparison.summary.complete, true, 'All shortlisted transactions must pass checked owner comparison.');
    assert.equal(comparison.summary.candidateCount, quote.gasCandidates.length);
    assert(comparison.plan.legs.length >= requiredMinParallelLegs && comparison.plan.legs.length <= 6);
    assert(comparison.candidates.every(candidate => candidate.routeCount >= requiredMinParallelLegs && candidate.status === 'measured'));
    const comparisonMs = Date.now() - started - quoteMs;
    const winningQuote = { ...quote, selectedPlan: comparison.plan };
    const bytes = consumeTreeGasPreparation(comparison, { quote: winningQuote, owner });
    assert.throws(() => consumeTreeGasPreparation(comparison, { quote: winningQuote, owner }), /unknown or was already used/i);
    const transaction = Transaction.from(bytes), data = transaction.getData(), digest = await transaction.getDigest();
    assert.equal(data.sender, owner); assert.equal(data.gasData.owner, owner); assert(data.gasData.payment.length > 0);
    const fresh = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true, doGasSelection: false,
      include: { effects: true, balanceChanges: true, events: true, transaction: true, bcs: true }, signal: AbortSignal.timeout(15000) });
    const inspection = inspectSplitSimulation({ result: fresh, owner, plan: comparison.plan });
    assert.equal(inspection.success, true); assert(Date.now() < Date.parse(quote.expiresAt));
    assert.deepEqual(fresh.Transaction.bcs, bytes);
    assert.equal(fresh.Transaction.effects.transactionDigest, digest);
    if (fresh.Transaction.digest != null) assert.equal(fresh.Transaction.digest, digest);
    assert.equal(inspection.amountOut, comparison.inspection.amountOut);
    assert.equal(inspection.gasCost, comparison.inspection.gasCost);
    const result = { ...scenario, success: true, request, quote, policy: quote.policy, requiredMinParallelLegs,
      quoteMs, comparisonMs, totalMs: Date.now() - started,
      quoteGeneratedAt: quote.generatedAt, quoteExpiresAt: quote.expiresAt, measuredAt: new Date().toISOString(),
      sourceGrossPlan: { id: quote.selectedPlan.id, routeCount: quote.selectedPlan.legs.length, amountOut: quote.selectedPlan.amountOut },
      summary: comparison.summary, candidates: comparison.candidates, warnings: comparison.warnings,
      gasSearch: quote.gasSearch, search: quote.search, baselineAmountOut: quote.baselineAmountOut,
      routeCount: comparison.plan.legs.length, amountOut: inspection.amountOut, gasCost: inspection.gasCost,
      minAmountOut: comparison.plan.minAmountOut, inspection, transactionBytes: bytes.length, commandCount: data.commands.length,
      gasBudget: data.gasData.budget, gasPrice: data.gasData.price, gasCoinCount: data.gasData.payment.length,
      exactWinningBytesResimulated: true, comparisonHandleConsumedOnce: true,
      transactionSHA256: createHash('sha256').update(bytes).digest('hex'), transactionDigest: digest,
      winnerSimulation: { success: true, checksEnabled: true, bytesMatch: true, digestMatch: true,
        amountOut: inspection.amountOut, gasCost: inspection.gasCost },
      gasUsed: fresh.Transaction.effects.gasUsed,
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
  report.checkedSimulationCount = report.results.reduce((sum, result) => sum + (result.success ? result.summary.measuredCount + 1 : 0), 0);
  report.forbiddenCalls = forbiddenCalls; report.completedAt = new Date().toISOString();
  await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
}
console.log(JSON.stringify({ success: report.success, outputPath, cases: report.results.length,
  checkedSimulationCount: report.checkedSimulationCount, signed: false, submitted: false }));
if (!report.success) process.exitCode = 1;
