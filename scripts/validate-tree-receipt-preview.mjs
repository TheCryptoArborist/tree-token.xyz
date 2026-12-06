/** Read-only acceptance: recheck the user's already-finalized buy and exercise
 * the updated receipt verifier on one fresh, fully checked unsigned sell.
 * No wallet is connected. Every signing, submission and broadcast-lock entry
 * point exposed to the controller throws. No transaction is submitted.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { inspectSplitSimulation, validateSplitPlan, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';
import { verifyTreeSwapReceiptPools } from '../dapp/tree-swap-receipt.js';
import { createTreeSwapTestController, TREE_SWAP_TEST_STORAGE_KEY,
  TREE_WALLET_TEST_EXECUTION, TREE_WALLET_TEST_BUY_EXECUTION, TREE_WALLET_TEST_POLICY } from '../dapp/tree-swap-test.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `Missing ${name}.`);
  return args[index + 1];
}
const sdkRoot = resolve(option('--sdk-root', resolve(root, 'node_modules/@mysten/sui')));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
assert.equal(sdkPackage.version, '2.23.1', 'Use the existing browser SDK pin in an isolated directory.');
const [{ SuiGrpcClient }, { Transaction }, { fromBase64, toBase64 }] = await Promise.all(
  ['grpc', 'transactions', 'utils'].map(name => import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const outputPath = resolve(option('--out', resolve(root, 'docs/tree-receipt-preview-validation-20261206.json')));
const endpoint = new URL(option('--endpoint', 'https://tree-token.xyz/api/tree-swap-plan'));
assert.equal(endpoint.protocol, 'https:'); assert.equal(endpoint.pathname, '/api/tree-swap-plan');
assert.equal(endpoint.search, ''); assert.equal(endpoint.username, ''); assert.equal(endpoint.password, '');
const sha256 = value => createHash('sha256').update(value).digest('hex');
const INCLUDE = Object.freeze({ effects: true, balanceChanges: true, events: true, transaction: true, bcs: true });
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const forbiddenCalls = { sign: 0, execute: 0, locks: 0 };
function forbidden(kind) {
  return () => { forbiddenCalls[kind] += 1; throw new Error(`${kind} is forbidden in read-only receipt acceptance.`); };
}
const sign = forbidden('sign'), execute = forbidden('execute');
client.core.executeTransaction = execute; client.executeTransaction = execute;
client.transactionExecutionService.executeTransaction = execute;
const locks = { request: forbidden('locks') };
function memoryStorage(initial = null) {
  const values = new Map(initial ? [[TREE_SWAP_TEST_STORAGE_KEY, JSON.stringify(initial)]] : []);
  return { values, getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}
const digest = 'MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM';
const owner = '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
const fixtureOwner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_FOUR_POOL_RECEIPT_ACCEPTANCE',
  sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  controllerSHA256: sha256(await readFile(resolve(root, 'dapp/tree-swap-test.js'))),
  verifierSHA256: sha256(await readFile(resolve(root, 'dapp/tree-swap-receipt.js'))),
  validatorSHA256: sha256(await readFile(fileURLToPath(import.meta.url))),
  collectedAt: new Date().toISOString(), network: 'mainnet',
  sdk: { package: '@mysten/sui', version: sdkPackage.version, runtime: process.version },
  agentSigned: false, agentSubmitted: false, walletConnected: false,
  limitations: [
    'The buy is an existing user-approved finalized transaction. This validator performs only read-only retrieval and reconciliation.',
    'The old-format cache is a test fixture reconstructed from independently recorded matching allocations and actual transaction bytes; it is not read from the user browser.',
    'The sell uses actual funded coins of the established public project fixture owner, with checks enabled. It remains unsigned and unsubmitted.',
    'The sell acceptance exercises the current automatic selected plan and controller. It does not change or repeat the unchanged gas-ranking implementation.',
    'Third-party chart indexing is not queried or asserted by this receipt validator.',
  ],
};
let stage = 'finalized-buy-read';
try {
  const [chain, result, ledger, reference] = await Promise.all([
    client.core.getChainIdentifier({ signal: AbortSignal.timeout(15000) }),
    client.core.getTransaction({ digest, include: INCLUDE, signal: AbortSignal.timeout(25000) }),
    client.ledgerService.getTransaction({ digest, readMask: { paths: ['digest', 'checkpoint', 'timestamp', 'effects.status'] } },
      { abort: AbortSignal.timeout(25000) }),
    readFile(resolve(root, 'docs/tree-buy-wallet-test-validation-ci-20261206.json'), 'utf8').then(JSON.parse),
  ]);
  assert.equal(chain.chainIdentifier, '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S');
  assert.equal(result.$kind, 'Transaction');
  const core = result.Transaction, finalized = ledger.response.transaction;
  assert.equal(core.digest, digest); assert.equal(finalized.digest, digest);
  assert.equal(finalized.effects.status.success, true); assert(BigInt(finalized.checkpoint) > 0n);
  assert.equal(core.transaction.sender, owner); assert.equal(core.transaction.gasData.owner, owner);
  assert(core.bcs instanceof Uint8Array && core.bcs.length > 0);
  assert.equal(await Transaction.from(core.bcs).getDigest(), digest);
  const timestamp = new Date(Number(BigInt(finalized.timestamp.seconds) * 1000n)
    + Math.floor((finalized.timestamp.nanos ?? 0) / 1000000)).toISOString();
  const plan = reference.review.plan;
  validateSplitPlan(plan, { owner, now: Date.parse(plan.generatedAt), requireAllTreePools: true });
  const inspection = inspectSplitSimulation({ result, owner, plan });
  const verification = verifyTreeSwapReceiptPools({ core, owner, plan });
  assert.equal(verification.complete, true); assert.equal(verification.pools.length, 4);
  assert.equal(inspection.amountOut, '37250936303'); assert.equal(inspection.gasCost, '5376807');
  assert.equal(verification.pools.reduce((n, pool) => n + BigInt(pool.amountIn), 0n), 1000000000n);
  assert.equal(verification.pools.reduce((n, pool) => n + BigInt(pool.amountOut), 0n), 37250936303n);
  report.finalizedBuy = { digest, success: true, poolCount: 4, owner, checkpoint: String(finalized.checkpoint),
    timestamp, bytesSHA256: sha256(core.bcs), digestDerivedFromBytes: true, ...inspection, poolVerification: verification,
    referencePlanSource: 'docs/tree-buy-wallet-test-validation-ci-20261206.json', referencePlan: plan };

  stage = 'old-confirmed-cache-reconciliation';
  const cetus = verification.pools.find(pool => pool.venue === 'cetus');
  const oldReceipt = { status: 'confirmed', digest, owner, amountIn: plan.amountIn, amountOut: inspection.amountOut,
    minAmountOut: plan.minAmountOut, gasCost: inspection.gasCost, checkpoint: String(finalized.checkpoint), timestamp,
    cetus: { poolId: cetus.poolId, eventCount: 1, amountIn: cetus.amountIn, amountOut: cetus.amountOut } };
  const oldRecord = { schemaVersion: 1, kind: TREE_WALLET_TEST_BUY_EXECUTION.id, origin: 'https://tree-token.xyz',
    chain: 'sui:mainnet', owner, digest, bytesSHA256: sha256(core.bcs), plan,
    baselineAmountOut: reference.quote.baselineAmountOut, policy: TREE_WALLET_TEST_POLICY,
    execution: TREE_WALLET_TEST_BUY_EXECUTION, createdAt: timestamp, submittedAt: timestamp,
    status: 'confirmed', receipt: oldReceipt };
  const oldStorage = memoryStorage(oldRecord);
  const recovery = createTreeSwapTestController({ client, Transaction, fromBase64, toBase64, signTransaction: sign,
    getContext: () => ({ connected: false, origin: 'https://tree-token.xyz' }), storage: oldStorage, locks });
  assert.equal(recovery.getState().receipt.poolVerification, undefined);
  const recovered = await recovery.reconcile(digest);
  assert.equal(recovered.error, null); assert.equal(recovered.phase, 'confirmed');
  assert.deepEqual(recovered.receipt.poolVerification, verification);
  assert.equal(recovery.getPending().digest, digest);
  assert.equal(recovery.getPending().bytesSHA256, oldRecord.bytesSHA256);
  assert.deepEqual(recovery.getPending().plan, plan);
  report.confirmedCacheUpgrade = { success: true, priorPoolVerificationMissing: true, remainsConfirmed: true,
    sameDigest: true, sameTransactionBytes: true, samePlan: true, walletConnected: false,
    poolCount: recovered.receipt.poolVerification.pools.length };

  stage = 'unsigned-sell-quote';
  const request = { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', slippageBps: 100 };
  const query = new URLSearchParams({ mode: 'automatic', ...request, slippageBps: String(request.slippageBps) });
  const response = await fetch(`${endpoint}?${query}`, { method: 'GET', redirect: 'error', headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(45000) });
  assert.equal(response.status, 200);
  const automatic = await response.json();
  assert.equal(automatic.status, 'ok', automatic.reason || 'No qualifying four-pool sell quote.');
  assert.equal(automatic.search.complete, true);
  for (const [key, value] of Object.entries(request)) assert.equal(automatic[key], value);
  const quote = { ...automatic, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...automatic.policy, previewOnly: false }, execution: TREE_WALLET_TEST_EXECUTION };
  const account = { address: fixtureOwner, publicKey: new Uint8Array(32), chains: ['sui:mainnet'], features: ['sui:signTransaction'] };
  const wallet = { name: 'Read-only simulation fixture', version: '1.0.0', chains: ['sui:mainnet'], accounts: [account],
    features: { 'sui:signTransaction': { version: '2.0.0', signTransaction: sign } } };
  const sellStorage = memoryStorage();
  const sell = createTreeSwapTestController({ client, Transaction, fromBase64, toBase64, signTransaction: sign, storage: sellStorage, locks,
    getContext: () => ({ connected: true, owner: fixtureOwner, account, wallet, chain: 'sui:mainnet', origin: 'https://tree-token.xyz', version: 1 }) });
  const simulate = client.core.simulateTransaction.bind(client.core);
  let checked = null;
  client.core.simulateTransaction = async input => {
    const simulation = await simulate(input);
    if (input.checksEnabled === true) checked = { input, result: simulation, at: new Date().toISOString() };
    return simulation;
  };
  stage = 'unsigned-sell-preparation';
  const review = await sell.prepare(quote);
  assert(checked?.input.transaction instanceof Uint8Array); assert.equal(checked.result.$kind, 'Transaction');
  const simulatedCore = checked.result.Transaction;
  assert.deepEqual(simulatedCore.bcs, checked.input.transaction);
  assert.equal(await Transaction.from(checked.input.transaction).getDigest(), review.digest);
  assert.equal(simulatedCore.effects.transactionDigest, review.digest);
  const sellInspection = inspectSplitSimulation({ result: checked.result, owner: fixtureOwner, plan: review.plan });
  const sellVerification = verifyTreeSwapReceiptPools({ core: simulatedCore, owner: fixtureOwner, plan: review.plan });
  assert.equal(sellVerification.complete, true); assert.equal(sellVerification.pools.length, 4);
  assert.equal(sellStorage.values.size, 0); assert.equal(sell.getPending(), null);
  assert(Date.now() < Date.parse(review.expiresAt));
  report.unsignedSell = { success: true, checksEnabled: true, poolCount: 4, owner: fixtureOwner,
    inputSource: 'Actual public project fixture coins; SDK-selected gas; no synthetic input.',
    contextSource: 'Declared account/wallet metadata test double, never a connected wallet.',
    simulatedAt: checked.at, simulatedDigest: review.digest, quoteEndpoint: String(endpoint),
    ...sellInspection, gasBudget: review.gasBudget, poolVerification: sellVerification, plan: review.plan,
    checkedSimulationCount: 1, bytesSHA256: sha256(checked.input.transaction), exactBytesVerified: true,
    persistedAttempt: false, signed: false, submitted: false };
  assert.deepEqual(forbiddenCalls, { sign: 0, execute: 0, locks: 0 });
  report.success = true;
} catch (error) {
  report.success = false; report.failedStage = stage; report.error = String(error?.message ?? error); process.exitCode = 1;
}
report.forbiddenCalls = forbiddenCalls; report.completedAt = new Date().toISOString();
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
console.log(JSON.stringify({ success: report.success, failedStage: report.failedStage, error: report.error, outputPath,
  finalizedBuy: report.finalizedBuy?.digest, upgradedCache: report.confirmedCacheUpgrade?.success,
  unsignedSellPoolCount: report.unsignedSell?.poolCount, forbiddenCalls, agentSigned: false, agentSubmitted: false }));
