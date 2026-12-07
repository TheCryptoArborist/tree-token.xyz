/** Read-only normal-swap acceptance using the real planner, gas shortlist,
 * controller preparation and four-pool receipt verifier. Never approves a swap.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { quoteTreeWalletSwapPlan } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { inspectSplitSimulation, validateSplitPlan } from '../dapp/tree-split-transaction.js';
import { compareTreeGasPlans, consumeTreeGasPreparation } from '../dapp/tree-gas-routing.js';
import { verifyTreeSwapReceiptPools } from '../dapp/tree-swap-receipt.js';
import { createTreeSwapTestController, TREE_SWAP_TEST_STORAGE_KEY, TREE_WALLET_TEST_BUY_EXECUTION,
  TREE_WALLET_TEST_POLICY } from '../dapp/tree-swap-test.js';
import { SUI, TREE, FIXTURE_OWNER, HISTORICAL_BUY_DIGEST, ACCEPTANCE_REQUESTS, EVIDENCE_SOURCE_PATHS,
  validateNormalSwapResponse, validateNormalSwapSample, validateNormalSwapEvidence } from './tree-normal-swap-evidence.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name); if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `Missing ${name}.`); return args[index + 1];
}
const sdkRoot = resolve(option('--sdk-root', resolve(root, 'node_modules/@mysten/sui')));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
assert.equal(sdkPackage.version, '2.23.1', 'Use the existing browser SDK pin in an isolated directory.');
const [{ SuiGrpcClient }, { Transaction }, { fromBase64, toBase64 }] = await Promise.all(
  ['grpc', 'transactions', 'utils'].map(name => import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const outputPath = resolve(option('--out', resolve(root, '.netlify/tree-normal-swap/acceptance.json')));
const endpoint = option('--endpoint', null);
if (endpoint) {
  const url = new URL(endpoint); assert.equal(url.protocol, 'https:'); assert.equal(url.pathname, '/api/tree-swap-plan');
  assert.equal(url.search, ''); assert.equal(url.username, ''); assert.equal(url.password, '');
}
const sha = value => createHash('sha256').update(value).digest('hex');
const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const sourceFiles = Object.fromEntries(await Promise.all(EVIDENCE_SOURCE_PATHS.map(async p => [p, sha(await readFile(resolve(root, p)))])));
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const INCLUDE = { effects: true, balanceChanges: true, events: true, transaction: true, bcs: true };
const forbiddenCalls = { sign: 0, execute: 0, locks: 0 };
const forbidden = kind => () => { forbiddenCalls[kind] += 1; throw new Error(`${kind} is forbidden in read-only acceptance.`); };
const sign = forbidden('sign'), execute = forbidden('execute'), locks = { request: forbidden('locks') };
client.core.executeTransaction = execute; client.executeTransaction = execute;
client.transactionExecutionService.executeTransaction = execute;
function storage(initial = null) {
  const values = new Map(initial ? [[TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(initial)]] : []);
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}
const report = { schemaVersion: 1, classification: 'READ_ONLY_NORMAL_SWAP_ACCEPTANCE', sourceCommit, sourceFiles,
  collectedAt: new Date().toISOString(), network: 'mainnet', owner: FIXTURE_OWNER,
  ownerSource: 'Established public project fixture; no user wallet is connected.',
  sdk: { package: '@mysten/sui', version: sdkPackage.version, runtime: process.version },
  quoteSource: endpoint || 'Committed quoteTreeWalletSwapPlan with the actual read-only provider',
  walletConnected: false, signed: false, submitted: false, samples: [], forbiddenCalls,
  limitations: ['Checked simulations use genuine public-owner coins and current mainnet state; they do not validate a future user wallet.',
    'The declared account/wallet fixture exercises only prepare. No approve, signature UI, broadcast or new finalized transaction is tested.',
    'Optional larger samples may be explicitly unavailable or underfunded; such observations are never reported as successful preparations.',
    'Gas ranking compares a bounded route shortlist. Original quote expiry is retained; no global optimum or chart-indexing claim is made.'] };
let stage = 'chain';
let simulationPhase = null, comparisonSimulations = [], checkedSimulation = null;
const simulate = client.core.simulateTransaction.bind(client.core);
client.core.simulateTransaction = async input => {
  const result = await simulate(input);
  if (input.checksEnabled === true && simulationPhase) {
    const observed = { input, result, observedAt: new Date().toISOString() };
    if (simulationPhase === 'comparison') comparisonSimulations.push(observed); else checkedSimulation = observed;
  }
  return result;
};
async function funding() {
  const balances = await Promise.all([SUI, TREE].map(coinType => client.core.getBalance({ owner: FIXTURE_OWNER,
    coinType, signal: AbortSignal.timeout(15000) })));
  for (const item of balances) assert(/^(0|[1-9]\d*)$/.test(item.balance.coinBalance), 'Actual owned-coin balance unavailable.');
  return { owner: FIXTURE_OWNER, checkedAt: new Date().toISOString(),
    suiCoinBalance: balances[0].balance.coinBalance, treeCoinBalance: balances[1].balance.coinBalance };
}
async function quote(request) {
  if (!endpoint) return quoteTreeWalletSwapPlan(request, quotePreviewRoutes);
  const query = new URLSearchParams({ mode: 'wallet-swap', ...request, slippageBps: String(request.slippageBps) });
  const response = await fetch(`${endpoint}?${query}`, { method: 'GET', redirect: 'error',
    headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45000) });
  assert.equal(response.status, 200, `Quote HTTP ${response.status}`); return response.json();
}
async function checkSample(spec) {
  const request = { tokenIn: spec.tokenIn, tokenOut: spec.tokenOut, amountIn: spec.amountIn, slippageBps: 100 };
  const sample = { id: spec.id, required: spec.required, request, funding: await funding(), signed: false, submitted: false };
  report.samples.push(sample);
  const inputBalance = spec.tokenIn === SUI ? sample.funding.suiCoinBalance : sample.funding.treeCoinBalance;
  if (BigInt(inputBalance) < BigInt(spec.amountIn)) {
    Object.assign(sample, { status: 'insufficient-funding', requiredInput: spec.amountIn,
      reason: 'The public fixture has insufficient owned input coins; this amount was not prepared.' });
    validateNormalSwapSample(sample, spec); return;
  }
  const sourceQuote = await quote(request), observedAt = Date.now();
  validateNormalSwapResponse(sourceQuote, request, observedAt);
  if (sourceQuote.status === 'unavailable') {
    Object.assign(sample, { status: 'unavailable', quote: sourceQuote, observedAt: new Date(observedAt).toISOString(), reason: sourceQuote.reason });
    validateNormalSwapSample(sample, spec); return;
  }
  sample.sourceQuote = sourceQuote; assert.equal(sourceQuote.search.complete, true, 'Acceptance requires a complete quote search.');
  const automatic = { ...sourceQuote, schemaVersion: 2, mode: 'automatic', policy: { ...sourceQuote.policy, previewOnly: true } };
  delete automatic.execution;
  comparisonSimulations = []; checkedSimulation = null; simulationPhase = 'comparison';
  const comparison = await compareTreeGasPlans({ Transaction, client, owner: FIXTURE_OWNER, quote: automatic });
  assert.equal(comparison.summary.complete, true, 'Every shortlisted candidate must pass full checked simulation.');
  assert.equal(comparison.summary.measuredCount, sourceQuote.gasCandidates.length);
  sample.gasComparison = { summary: comparison.summary, candidates: comparison.candidates, warnings: comparison.warnings };
  const selectedQuote = { ...sourceQuote, selectedPlan: comparison.plan };
  sample.quote = selectedQuote;
  const account = { address: FIXTURE_OWNER, publicKey: new Uint8Array(32), chains: ['sui:mainnet'], features: ['sui:signTransaction'] };
  const wallet = { name: 'Unsigned acceptance fixture', version: '1.0.0', chains: ['sui:mainnet'], accounts: [account],
    features: { 'sui:signTransaction': { version: '2.0.0', signTransaction: sign } } };
  const context = { connected: true, owner: FIXTURE_OWNER, account, wallet, chain: 'sui:mainnet', origin: 'https://tree-token.xyz', version: 1 };
  const memory = storage(), controller = createTreeSwapTestController({ client, Transaction, fromBase64, toBase64,
    signTransaction: sign, getContext: () => context, storage: memory, locks });
  simulationPhase = 'review';
  const review = await controller.prepare(selectedQuote, { gasComparison: comparison });
  assert(checkedSimulation && checkedSimulation.input.transaction instanceof Uint8Array, 'Missing actual preparation checked bytes.');
  const bytes = checkedSimulation.input.transaction, core = checkedSimulation.result.Transaction;
  const winning = comparisonSimulations.find(item => item.result?.Transaction?.effects?.transactionDigest === review.digest);
  assert(winning, 'The controller prepared a transaction absent from the measured shortlist.');
  assert.deepEqual(bytes, winning.input.transaction); assert.deepEqual(core.bcs, bytes);
  assert.equal(core.effects.transactionDigest, review.digest); assert.deepEqual(review.plan, comparison.plan);
  assert.throws(() => consumeTreeGasPreparation(comparison, { quote: selectedQuote, owner: FIXTURE_OWNER }), /unknown or was already used/i);
  const tx = Transaction.from(bytes); assert.deepEqual(await tx.build({ client }), bytes); assert.equal(await tx.getDigest(), review.digest);
  assert.equal(tx.getData().sender, FIXTURE_OWNER); assert.equal(tx.getData().gasData.owner, FIXTURE_OWNER);
  assert.equal(tx.getData().gasData.budget, review.gasBudget);
  const inspection = inspectSplitSimulation({ result: checkedSimulation.result, owner: FIXTURE_OWNER, plan: review.plan });
  const verification = verifyTreeSwapReceiptPools({ core, owner: FIXTURE_OWNER, plan: review.plan });
  assert.equal(verification.complete, true); assert.equal(verification.pools.length, 4);
  assert.equal(controller.getPending(), null); assert.equal(memory.values.size, 0);
  const completed = Date.now();
  Object.assign(sample, { status: 'passed', measuredAt: new Date(completed).toISOString(), completedAt: new Date(completed).toISOString(),
    remainingQuoteMs: Date.parse(review.expiresAt) - completed, checkedSimulationCount: comparisonSimulations.length + 1,
    handoff: { exactWinningBytes: true, comparisonBytesSHA256: sha(winning.input.transaction), reviewBytesSHA256: sha(bytes),
      handleConsumedOnce: true, sourceQuoteExpiryPreserved: review.expiresAt === sourceQuote.expiresAt }, review,
    bytes: { length: bytes.length, sha256: sha(bytes), reviewedDigest: review.digest, fullByteRoundTripEqual: true, signed: false, submitted: false },
    simulation: { ...inspection, checksEnabled: true, observedAt: checkedSimulation.observedAt,
      simulatedSender: core.transaction.sender, simulatedGasOwner: core.transaction.gasData.owner,
      gasBudget: review.gasBudget, requiredSuiFundingMist: ((spec.tokenIn === SUI ? BigInt(spec.amountIn) : 0n) + BigInt(review.gasBudget)).toString(),
      gasUsed: core.effects.gasUsed, poolVerification: verification }, persistedAttempt: false });
  validateNormalSwapSample(sample, spec); simulationPhase = null;
  console.log(JSON.stringify({ sample: spec.id, status: sample.status, routes: review.plan.legs.length,
    output: inspection.amountOut, gas: inspection.gasCost, poolCount: 4, signed: false, submitted: false }));
}
async function checkExistingReceipt() {
  const owner = '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
  const [result, ledger, reference] = await Promise.all([
    client.core.getTransaction({ digest: HISTORICAL_BUY_DIGEST, include: INCLUDE, signal: AbortSignal.timeout(25000) }),
    client.ledgerService.getTransaction({ digest: HISTORICAL_BUY_DIGEST,
      readMask: { paths: ['digest', 'checkpoint', 'timestamp', 'effects.status'] } }, { abort: AbortSignal.timeout(25000) }),
    readFile(resolve(root, 'docs/tree-buy-wallet-test-validation-ci-20261206.json'), 'utf8').then(JSON.parse),
  ]);
  assert.equal(result.$kind, 'Transaction'); const core = result.Transaction, finalized = ledger.response.transaction;
  assert.equal(core.digest, HISTORICAL_BUY_DIGEST); assert.equal(finalized.effects.status.success, true);
  assert(BigInt(finalized.checkpoint) > 0n); assert.equal(await Transaction.from(core.bcs).getDigest(), HISTORICAL_BUY_DIGEST);
  const plan = reference.review.plan;
  validateSplitPlan(plan, { owner, now: Date.parse(plan.generatedAt), requireAllTreePools: true });
  const inspection = inspectSplitSimulation({ result, owner, plan });
  const verification = verifyTreeSwapReceiptPools({ core, owner, plan });
  const cetus = verification.pools.find(pool => pool.venue === 'cetus');
  const timestamp = new Date(Number(BigInt(finalized.timestamp.seconds) * 1000n) + Math.floor((finalized.timestamp.nanos ?? 0) / 1000000)).toISOString();
  const receipt = { status: 'confirmed', digest: HISTORICAL_BUY_DIGEST, owner, amountIn: plan.amountIn,
    amountOut: inspection.amountOut, minAmountOut: plan.minAmountOut, gasCost: inspection.gasCost,
    checkpoint: String(finalized.checkpoint), timestamp, cetus: { poolId: cetus.poolId, eventCount: 1,
      amountIn: cetus.amountIn, amountOut: cetus.amountOut } };
  const record = { schemaVersion: 1, kind: TREE_WALLET_TEST_BUY_EXECUTION.id, origin: 'https://tree-token.xyz',
    chain: 'sui:mainnet', owner, digest: HISTORICAL_BUY_DIGEST, bytesSHA256: sha(core.bcs), plan,
    baselineAmountOut: reference.quote.baselineAmountOut, policy: TREE_WALLET_TEST_POLICY, execution: TREE_WALLET_TEST_BUY_EXECUTION,
    createdAt: timestamp, submittedAt: timestamp, status: 'confirmed', receipt };
  const controller = createTreeSwapTestController({ client, Transaction, fromBase64, toBase64, signTransaction: sign,
    getContext: () => ({ connected: false, origin: 'https://tree-token.xyz' }), storage: storage(record), locks });
  const recovered = await controller.reconcile(HISTORICAL_BUY_DIGEST);
  assert.equal(recovered.error, null); assert.equal(recovered.phase, 'confirmed');
  assert.deepEqual(recovered.receipt.poolVerification, verification); assert.deepEqual(controller.getPending().plan, plan);
  assert.equal(controller.getPending().bytesSHA256, record.bytesSHA256); assert.equal(controller.getPending().digest, HISTORICAL_BUY_DIGEST);
  report.finalizedBuy = { digest: HISTORICAL_BUY_DIGEST, success: true, poolCount: 4,
    sameDigest: true, samePlan: true, sameTransactionBytes: true, walletConnected: false,
    checkpoint: String(finalized.checkpoint), poolVerification: verification, bytesSHA256: record.bytesSHA256 };
}
try {
  const chain = await client.core.getChainIdentifier({ signal: AbortSignal.timeout(15000) });
  assert.equal(chain.chainIdentifier, '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S');
  let lastStartedAt = 0;
  for (const spec of ACCEPTANCE_REQUESTS) {
    stage = spec.id;
    const remaining = 20000 - (Date.now() - lastStartedAt);
    if (remaining > 0) await new Promise(resolve => setTimeout(resolve, remaining));
    lastStartedAt = Date.now(); await checkSample(spec);
  }
  stage = 'existing-receipt'; await checkExistingReceipt();
  assert.deepEqual(forbiddenCalls, { sign: 0, execute: 0, locks: 0 });
  const finalSources = Object.fromEntries(await Promise.all(EVIDENCE_SOURCE_PATHS.map(async p => [p, sha(await readFile(resolve(root, p)))])));
  assert.deepEqual(finalSources, sourceFiles, 'Acceptance source changed during collection.');
  report.completedAt = new Date().toISOString(); report.success = true;
  validateNormalSwapEvidence(report, { sourceCommit, sourceFiles }, { fresh: true });
} catch (error) {
  report.success = false; report.stage = stage; report.error = String(error?.message ?? error);
  report.completedAt = new Date().toISOString(); process.exitCode = 1;
}
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
console.log(JSON.stringify({ success: report.success, stage: report.stage, error: report.error, outputPath,
  samples: report.samples.map(sample => ({ id: sample.id, status: sample.status })), forbiddenCalls, signed: false, submitted: false }));
