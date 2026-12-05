/** Read-only validation of the bounded canonical test's actual preparation path.
 * No browser wallet is connected. All signing, submission and lock callbacks
 * throw; the only controller action exercised is prepare().
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { quoteTreeWalletTestPlan } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { SUI_TYPE, TREE_TYPE, inspectSplitSimulation } from '../dapp/tree-split-transaction.js';
import { createTreeSwapTestController, TREE_WALLET_TEST_EXECUTION,
  TREE_WALLET_TEST_POLICY } from '../dapp/tree-swap-test.js';

const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index === -1) return fallback;
  if (!args[index + 1] || args[index + 1].startsWith('--')) throw new Error(`Missing value for ${name}.`);
  return args[index + 1];
}
const sdkRoot = resolve(option('--sdk-root', fileURLToPath(new URL('../node_modules/@mysten/sui', import.meta.url))));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
assert.equal(sdkPackage.version, '2.23.1', 'Pass an isolated --sdk-root matching the browser pin; do not change the application lockfile.');
const [{ SuiGrpcClient }, { Transaction }, { fromBase64, toBase64 }] = await Promise.all(
  ['grpc', 'transactions', 'utils'].map(name => import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const outputPath = resolve(option('--out', 'docs/tree-wallet-test-validation-20261204.json'));
const endpoint = option('--endpoint', null);
if (endpoint) {
  const url = new URL(endpoint);
  assert.equal(url.protocol, 'https:'); assert.equal(url.pathname, '/api/tree-swap-plan');
  assert.equal(url.search, ''); assert.equal(url.username, ''); assert.equal(url.password, '');
}
const owner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const report = {
  schemaVersion: 1, classification: 'READ_ONLY_BOUNDED_TEST_PREPARATION',
  collectedAt: new Date().toISOString(), network: 'mainnet', owner,
  ownerSource: 'Already-public project treasury fixture; not the user wallet.',
  contextSource: 'Declared wallet/account test double; no browser wallet is connected.',
  sdk: { package: '@mysten/sui', version: sdkPackage.version, runtime: process.version },
  quoteSource: endpoint || 'quoteTreeWalletTestPlan with the production read-only quote provider',
  policy: TREE_WALLET_TEST_POLICY, execution: TREE_WALLET_TEST_EXECUTION,
  walletConnected: false, signed: false, submitted: false, checksEnabled: true,
  limitations: [
    'The observed mainnet state and public-owner coin layout do not validate the user wallet.',
    'The test double is used only to exercise the real preparation controller; approve() is never called.',
    'No wallet feature, signature UI, real submission, finalized new receipt or transaction-level indexing is tested.',
    'Pair API presence and aggregate activity are not evidence that a specific digest was indexed.',
    'Gas depends on this owner and state; the automatic planner ranks sampled routes before gas.',
    'Quotes expire and must be refreshed; these recorded amounts are not a quote for the user to sign.',
  ],
};

const forbiddenCalls = { sign: 0, execute: 0, locks: 0 };
const forbiddenSign = () => { forbiddenCalls.sign += 1; throw new Error('Signing is forbidden in this read-only validation.'); };
client.core.executeTransaction = () => { forbiddenCalls.execute += 1; throw new Error('Submission is forbidden in this read-only validation.'); };
const account = { address: owner, publicKey: new Uint8Array(32), chains: ['sui:mainnet'], features: ['sui:signTransaction'] };
const wallet = { name: 'Read-only validation test double', version: '1.0.0', chains: ['sui:mainnet'], accounts: [account],
  features: { 'sui:signTransaction': { version: '2.0.0', signTransaction: forbiddenSign } } };
const context = { connected: true, owner, account, wallet, chain: 'sui:mainnet', origin: 'https://tree-token.xyz', version: 1 };
const values = new Map();
const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
const locks = { request: () => { forbiddenCalls.locks += 1; throw new Error('Broadcast lock use is forbidden in this read-only validation.'); } };
let checkedSimulation = null;
const simulate = client.core.simulateTransaction.bind(client.core);
client.core.simulateTransaction = async input => {
  const result = await simulate(input);
  if (input.checksEnabled === true) checkedSimulation = { input, result, observedAt: new Date().toISOString() };
  return result;
};
const controller = createTreeSwapTestController({ client, Transaction, fromBase64, toBase64,
  signTransaction: forbiddenSign, getContext: () => context, storage, locks });

try {
  // Collect external pair presence before the expiring quote. These reads do not
  // prove transaction inclusion and do not affect routing or preparation.
  report.pairLookups = await Promise.all([
    { venue: 'cetus', pool: TREE_WALLET_TEST_EXECUTION.requiredPool },
    { venue: 'turbos', pool: '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee' },
  ].map(async item => {
    const url = `https://api.dexscreener.com/latest/dex/pairs/sui/${item.pool}`;
    try {
      const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12_000) });
      assert.equal(response.status, 200);
      const result = await response.json();
      const pairs = Array.isArray(result.pairs) ? result.pairs : [];
      const exact = pairs.filter(pair => pair.chainId === 'sui' && pair.pairAddress?.toLowerCase() === item.pool.toLowerCase());
      return { ...item, url, checkedAt: new Date().toISOString(), httpStatus: response.status,
        exactPairFound: exact.length > 0, pairs: exact.map(pair => ({ chainId: pair.chainId, dexId: pair.dexId,
          pairAddress: pair.pairAddress, url: pair.url, baseToken: pair.baseToken, quoteToken: pair.quoteToken })),
        transactionIndexingVerified: false };
    } catch (error) { return { ...item, url, checkedAt: new Date().toISOString(), error: String(error?.message ?? error), transactionIndexingVerified: false }; }
  }));
  const request = { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', slippageBps: 100 };
  const started = Date.now();
  let quote;
  if (endpoint) {
    const query = new URLSearchParams({ mode: 'wallet-test', ...request, slippageBps: String(request.slippageBps) });
    const response = await fetch(`${endpoint}?${query}`, { method: 'GET', redirect: 'error',
      headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45_000) });
    assert.equal(response.status, 200, `Quote HTTP status ${response.status}`);
    quote = await response.json();
  } else quote = await quoteTreeWalletTestPlan(request, quotePreviewRoutes);
  report.quoteMs = Date.now() - started; report.quote = quote;
  assert.equal(quote.status, 'ok', quote.reason || 'No eligible wallet-test quote.');
  const review = await controller.prepare(quote);
  assert(checkedSimulation, 'The preparation must perform a checked simulation.');
  const bytes = checkedSimulation.input.transaction;
  assert(bytes instanceof Uint8Array, 'The checked simulation must use fully built transaction bytes.');
  const tx = Transaction.from(bytes);
  const roundTrip = await tx.build({ client });
  assert.deepEqual(roundTrip, bytes, 'Rehydrating the reviewed transaction changed its bytes.');
  assert.equal(await tx.getDigest(), review.digest);
  assert.equal(tx.getData().sender, owner); assert.equal(tx.getData().gasData.owner, owner);
  assert.equal(tx.getData().gasData.budget, review.gasBudget);
  const inspection = inspectSplitSimulation({ result: checkedSimulation.result, owner, plan: quote.selectedPlan });
  assert.equal(inspection.amountOut, quote.selectedPlan.amountOut, 'Checked output differs from the quote.');
  assert.equal(review.expectedAmountOut, inspection.amountOut);
  assert.equal(review.gasEstimate, inspection.gasCost);
  assert(Date.now() < Date.parse(review.expiresAt), 'Preparation validation exceeded its quote window.');
  const events = checkedSimulation.result.Transaction.events;
  assert(Array.isArray(events));
  const direct = events.filter(event => event.json?.pool === TREE_WALLET_TEST_EXECUTION.requiredPool);
  assert.equal(direct.length, 1);
  const leg = quote.selectedPlan.legs.find(item => item.venue === 'cetus' && item.poolIds?.includes(TREE_WALLET_TEST_EXECUTION.requiredPool));
  assert(leg); assert.equal(direct[0].json.amount_in, leg.amountIn);
  assert.equal(direct[0].json.amount_out, leg.amountOut);
  assert.equal(direct[0].json.atob, true); assert.equal(direct[0].sender, owner);
  assert.equal(direct[0].eventType, '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent');
  report.review = review;
  report.simulation = { ...inspection, observedAt: checkedSimulation.observedAt, checksEnabled: true,
    inputSource: 'Actual public-owner coins; SDK-selected gas; no synthetic input.',
    commandCount: tx.getData().commands.length, gasBudget: review.gasBudget,
    gasUsed: checkedSimulation.result.Transaction.effects.gasUsed,
    simulatedSender: checkedSimulation.result.Transaction.transaction.sender,
    simulatedGasOwner: checkedSimulation.result.Transaction.transaction.gasData.owner,
    directCetusEvent: { eventType: direct[0].eventType, packageId: direct[0].packageId,
      sender: direct[0].sender, module: direct[0].module, json: direct[0].json },
    quoteDifferenceRaw: (BigInt(inspection.amountOut) - BigInt(quote.selectedPlan.amountOut)).toString() };
  report.bytes = { length: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    reviewedDigest: review.digest, fullByteRoundTripEqual: true, signed: false, submitted: false };
  assert.deepEqual(forbiddenCalls, { sign: 0, execute: 0, locks: 0 });
  assert.equal(controller.getPending(), null); assert.equal(values.size, 0, 'Unsigned preparation must not persist a broadcast attempt.');
  report.forbiddenCalls = forbiddenCalls; report.success = true;
} catch (error) {
  report.success = false; report.error = String(error?.message ?? error); report.forbiddenCalls = forbiddenCalls;
  process.exitCode = 1;
}
report.completedAt = new Date().toISOString();
await writeFile(outputPath, JSON.stringify(report, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2) + '\n');
console.log(JSON.stringify({ success: report.success, error: report.error, outputPath,
  amountOut: report.simulation?.amountOut, gasCost: report.simulation?.gasCost,
  directCetusInput: report.simulation?.directCetusEvent?.json?.amount_in,
  sdkVersion: sdkPackage.version, ...forbiddenCalls, signed: false, submitted: false }));
