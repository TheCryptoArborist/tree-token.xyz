/**
 * Explicitly approved TREE swaps and the retained bounded wallet tests. This
 * controller never chooses a new route, retries a submission, or signs without
 * a separate approve(review) call.
 *
 * The SDK resolves gas during preparation or the preceding route comparison.
 * The wallet must sign those exact, owner-checked simulated bytes. A wallet that
 * changes gas or any other byte requires a fresh preparation, not a fallback.
 */
import { buildSplitTransaction, inspectSplitSimulation, validateSplitPlan,
  TREE_TYPE, SUI_TYPE, TREE_SPLIT_POOLS, TREE_SPLIT_MAX_ROUTES, TREE_REQUIRED_POOL_IDS } from './tree-split-transaction.js';
import { consumeTreeGasPreparation } from './tree-gas-routing.js';
import { verifyTreeSwapReceiptPools, validateTreeReceiptPoolVerification } from './tree-swap-receipt.js';

const ORIGIN = 'https://tree-token.xyz';
const MAINNET_GENESIS = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const CETUS_EVENT = '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent';
const INCLUDE = Object.freeze({ effects: true, balanceChanges: true, events: true, transaction: true, bcs: true });
const LOCK_NAME = 'tree-wallet-test-broadcast-v1';
const U64_MAX = (1n << 64n) - 1n;

export const TREE_SWAP_TEST_STORAGE_KEY = 'tree.wallet-test.attempt.v1';
const LEGACY_WALLET_TEST_POLICY = Object.freeze({ id: 'tree-visible-5-v1', minVisibleBps: 500,
  minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false });
export const TREE_WALLET_TEST_POLICY = Object.freeze({ ...LEGACY_WALLET_TEST_POLICY,
  id: 'tree-four-pool-visible-5-v1', minParallelLegs: 4, requiredPoolIds: TREE_REQUIRED_POOL_IDS });
export const TREE_WALLET_TEST_EXECUTION = Object.freeze({ id: 'tree-sell-10000-v1', chain: 'sui:mainnet',
  amountIn: '10000000000', requiredPool: TREE_SPLIT_POOLS.cetus, requiresWalletApproval: true });
export const TREE_WALLET_TEST_BUY_EXECUTION = Object.freeze({ id: 'tree-buy-1-sui-v1', chain: 'sui:mainnet',
  amountIn: '1000000000', requiredPool: TREE_SPLIT_POOLS.cetus, requiresWalletApproval: true });
// Match the quote service's integer safety bounds. Actual executable amounts
// still depend on live liquidity, impact, visibility, output loss and funding.
export const TREE_WALLET_SWAP_LIMITS = Object.freeze({ sui: '1000000000000000000', tree: '1000000000000000' });
const WALLET_SWAP_IDS = Object.freeze(['tree-buy-sui-v1', 'tree-sell-tree-v1']);

function fail(message) { throw new Error(message); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
}
function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) fail('Invalid wallet address.');
  const normalized = `0x${value.slice(2).toLowerCase().padStart(64, '0')}`;
  if (normalized === `0x${'0'.repeat(64)}`) fail('A nonzero wallet address is required.');
  return normalized;
}
function units(value, label = 'amount', zero = false) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value)) fail(`Invalid ${label}.`);
  const number = BigInt(value);
  if ((!zero && number === 0n) || number > U64_MAX) fail(`Invalid ${label}.`);
  return number;
}
function signedUnits(value, label) {
  if (typeof value !== 'string' || !/^-?(0|[1-9]\d*)$/.test(value)) fail(`Missing ${label}.`);
  return BigInt(value);
}
function exactObject(actual, expected, label) {
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)
    || Object.keys(actual).length !== Object.keys(expected).length
    || Object.entries(expected).some(([key, value]) => Array.isArray(value)
      ? !Array.isArray(actual[key]) || actual[key].length !== value.length || value.some((item, index) => actual[key][index] !== item)
      : actual[key] !== value)) fail(`Unexpected ${label}.`);
}
export function createTreeWalletSwapExecution({ tokenIn, tokenOut, amountIn } = {}) {
  const buy = tokenIn === SUI_TYPE && tokenOut === TREE_TYPE;
  const sell = tokenIn === TREE_TYPE && tokenOut === SUI_TYPE;
  if (!buy && !sell) fail('Wallet swaps support only the exact SUI and TREE coin types.');
  if (units(amountIn, 'swap input') > BigInt(buy ? TREE_WALLET_SWAP_LIMITS.sui : TREE_WALLET_SWAP_LIMITS.tree))
    fail('The swap input exceeds the supported safety bound.');
  return freeze({ id: buy ? WALLET_SWAP_IDS[0] : WALLET_SWAP_IDS[1], chain: 'sui:mainnet',
    tokenIn, tokenOut, amountIn, requiredPoolIds: [...TREE_REQUIRED_POOL_IDS], requiresWalletApproval: true });
}
function validDigest(value) {
  if (typeof value !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) fail('Invalid transaction digest.');
  return value;
}
function sameBytes(left, right) {
  return left instanceof Uint8Array && right instanceof Uint8Array && left.length === right.length
    && left.every((value, index) => value === right[index]);
}
async function sha256(bytes) {
  if (!globalThis.crypto?.subtle) fail('Secure transaction-byte verification is unavailable in this browser.');
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
}
function signedGas(core) {
  return signedUnits(core?.effects?.gasUsed?.computationCost, 'gas computation cost')
    + signedUnits(core?.effects?.gasUsed?.storageCost, 'gas storage cost')
    - signedUnits(core?.effects?.gasUsed?.storageRebate, 'gas storage rebate');
}

/** Legacy policy is accepted only when recovering a persisted fixed-test submission. */
function validateWalletQuoteScope(quote, { owner, now = Date.now() } = {}, recoverLegacy = false) {
  const normal = quote?.schemaVersion === 4 && quote?.mode === 'wallet-swap';
  const test = quote?.schemaVersion === 3 && quote?.mode === 'wallet-test';
  const buy = quote?.tokenIn === SUI_TYPE && quote?.tokenOut === TREE_TYPE
    && (normal || quote?.amountIn === TREE_WALLET_TEST_BUY_EXECUTION.amountIn);
  const sell = quote?.tokenIn === TREE_TYPE && quote?.tokenOut === SUI_TYPE
    && (normal || quote?.amountIn === TREE_WALLET_TEST_EXECUTION.amountIn);
  if (!quote || (!normal && !test) || quote.status !== 'ok'
    || (!buy && !sell) || quote.decimalsIn !== (buy ? 9 : 6)
    || quote.decimalsOut !== (buy ? 6 : 9) || quote.slippageBps !== 100) {
    fail(normal ? 'This swap requires a fresh SUI/TREE quote with 1% slippage.'
      : 'This test requires a fresh quote for exactly 1 SUI to TREE or 10,000 TREE to SUI with 1% slippage.');
  }
  const legacy = recoverLegacy && test && sell && quote.policy?.id === LEGACY_WALLET_TEST_POLICY.id;
  const scope = normal ? 'wallet-swap' : 'wallet-test';
  exactObject(quote.policy, legacy ? LEGACY_WALLET_TEST_POLICY : TREE_WALLET_TEST_POLICY, `${scope} policy`);
  exactObject(quote.execution, normal ? createTreeWalletSwapExecution(quote)
    : buy ? TREE_WALLET_TEST_BUY_EXECUTION : TREE_WALLET_TEST_EXECUTION, `${scope} execution scope`);
  const plan = validateSplitPlan(quote.selectedPlan, { owner, now, requireAllTreePools: !legacy });
  if (plan.legs.length < 1 || plan.legs.length > TREE_SPLIT_MAX_ROUTES
    || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split')
    || plan.minVisibleBps !== 500 || plan.slippageBps !== 100
    || plan.tokenIn !== quote.tokenIn || plan.tokenOut !== quote.tokenOut || plan.amountIn !== quote.amountIn
    || plan.generatedAt !== quote.generatedAt || plan.expiresAt !== quote.expiresAt) fail('The reviewed route plan does not match its quote.');
  const cetus = plan.legs.filter(leg => leg.type === 'direct' && leg.venue === 'cetus'
    && leg.pairId === TREE_SPLIT_POOLS.cetus && leg.tokenIn === quote.tokenIn && leg.tokenOut === quote.tokenOut);
  if (cetus.length !== 1 || units(cetus[0].amountIn) * 10000n < units(plan.amountIn) * 500n
    || units(buy ? cetus[0].amountIn : cetus[0].amountOut) < 10000000n) fail('The swap requires at least 5% through the direct Cetus TREE/SUI pool and at least 0.01 SUI on that route.');
  const baseline = units(quote.baselineAmountOut, 'baseline output');
  if (units(plan.amountOut) * 10000n < baseline * 9950n) fail('The plan exceeds the 0.5% output-loss limit.');
  if (quote.search?.maxParallelLegs !== TREE_SPLIT_MAX_ROUTES || quote.search?.globalOptimumClaimed !== false
    || quote.selectedPlan.gasEstimate != null) fail('Unexpected routing or gas-ranking metadata.');
  return quote;
}

/** New reviews always require the current four-pool policy. */
export function validateWalletTestQuote(quote, options = {}) {
  if (quote?.schemaVersion !== 3 || quote?.mode !== 'wallet-test') fail('A bounded wallet-test quote is required.');
  return validateWalletQuoteScope(quote, options);
}
export function validateWalletSwapQuote(quote, options = {}) {
  if (quote?.schemaVersion !== 4 || quote?.mode !== 'wallet-swap') fail('A wallet-swap quote is required.');
  return validateWalletQuoteScope(quote, options);
}
function validateWalletQuote(quote, options = {}) {
  return quote?.schemaVersion === 4 && quote?.mode === 'wallet-swap'
    ? validateWalletSwapQuote(quote, options) : validateWalletTestQuote(quote, options);
}

function signFeature(wallet) {
  // The official 0.21.14 helper gives the modern feature precedence. If a
  // malformed modern feature exists, do not quietly switch to a different API.
  if (wallet?.features?.['sui:signTransaction']) {
    const feature = wallet.features['sui:signTransaction'];
    if (feature.version !== '2.0.0' || typeof feature.signTransaction !== 'function') fail('This wallet has an unsupported sign-only feature.');
    return { name: 'sui:signTransaction', version: feature.version, method: feature.signTransaction };
  }
  const feature = wallet?.features?.['sui:signTransactionBlock'];
  if (feature?.version !== '1.0.0' || typeof feature.signTransactionBlock !== 'function') {
    fail('This wallet does not support sign-only approval for the exact simulated transaction.');
  }
  return { name: 'sui:signTransactionBlock', version: feature.version, method: feature.signTransactionBlock };
}
function accountMetadata(account) {
  if (!account || !Array.isArray(account.chains) || !Array.isArray(account.features)
    || !(account.publicKey instanceof Uint8Array) || !account.publicKey.length) fail('The wallet did not expose its authorized account metadata.');
  return JSON.stringify({ address: address(account.address), chains: [...account.chains].sort(),
    features: [...account.features].sort(), publicKey: Array.from(account.publicKey) });
}
function contextSnapshot(context) {
  if (context?.origin !== ORIGIN) fail('Wallet swaps are available only on https://tree-token.xyz.');
  if (context.connected !== true || !context.wallet || !context.account) fail('Connect a wallet to prepare this swap.');
  const owner = address(context.owner);
  if (address(context.account.address) !== owner) fail('The selected wallet account changed.');
  if (context.chain !== 'sui:mainnet' || !context.wallet.chains?.includes('sui:mainnet')
    || !context.account.chains?.includes('sui:mainnet')) fail('The wallet and selected account must authorize Sui mainnet.');
  if (!Number.isSafeInteger(context.version) || context.version < 0) fail('Missing current wallet-session revision.');
  const feature = signFeature(context.wallet);
  if (!context.account.features?.includes(feature.name)) fail('The selected account does not authorize sign-only transactions.');
  const authorized = context.wallet.accounts?.filter(account => address(account.address) === owner);
  if (!Array.isArray(authorized) || authorized.length !== 1
    || accountMetadata(authorized[0]) !== accountMetadata(context.account)) fail('The account is no longer authorized by this wallet.');
  return { owner, wallet: context.wallet, account: context.account, version: context.version,
    feature, metadata: accountMetadata(context.account),
    walletMetadata: JSON.stringify({ version: context.wallet.version, chains: [...context.wallet.chains].sort() }) };
}
export function walletTestEligibility(context) {
  try { contextSnapshot(context); return { eligible: true }; }
  catch (error) { return { eligible: false, reason: error.message }; }
}

function pendingQuote(record) {
  const buy = record.plan?.tokenIn === SUI_TYPE;
  const normal = WALLET_SWAP_IDS.includes(record.kind);
  return { schemaVersion: normal ? 4 : 3, mode: normal ? 'wallet-swap' : 'wallet-test', status: 'ok', tokenIn: record.plan?.tokenIn, tokenOut: record.plan?.tokenOut,
    amountIn: record.plan?.amountIn, decimalsIn: buy ? 9 : 6, decimalsOut: buy ? 6 : 9, slippageBps: 100,
    generatedAt: record.plan?.generatedAt, expiresAt: record.plan?.expiresAt, selectedPlan: record.plan,
    baselineAmountOut: record.baselineAmountOut, policy: record.policy, execution: record.execution,
    search: { maxParallelLegs: TREE_SPLIT_MAX_ROUTES, globalOptimumClaimed: false } };
}
function validateRecord(record) {
  const keys = ['schemaVersion', 'kind', 'origin', 'chain', 'owner', 'digest', 'bytesSHA256', 'plan',
    'baselineAmountOut', 'policy', 'execution', 'createdAt', 'submittedAt', 'status', 'receipt'];
  if (!record || typeof record !== 'object' || Array.isArray(record)
    || Object.keys(record).some(key => !keys.includes(key)) || record.schemaVersion !== 1
    || ![TREE_WALLET_TEST_EXECUTION.id, TREE_WALLET_TEST_BUY_EXECUTION.id, ...WALLET_SWAP_IDS].includes(record.kind)
    || record.execution?.id !== record.kind || record.origin !== ORIGIN || record.chain !== 'sui:mainnet'
    || !['pending', 'confirmed', 'failed'].includes(record.status)
    || typeof record.bytesSHA256 !== 'string' || !/^[a-f0-9]{64}$/.test(record.bytesSHA256)
    || !Number.isFinite(Date.parse(record.createdAt)) || !Number.isFinite(Date.parse(record.submittedAt))) {
    fail('The saved swap attempt is invalid. Keep its digest and resolve it before preparing another swap.');
  }
  address(record.owner); validDigest(record.digest);
  validateWalletQuoteScope(pendingQuote(record), { owner: record.owner, now: Date.parse(record.plan?.generatedAt) }, true);
  if (record.status === 'pending' && record.receipt != null) fail('An unresolved attempt cannot contain a final receipt.');
  if (record.status !== 'pending') {
    const receipt = record.receipt;
    if (!receipt || receipt.status !== record.status || receipt.digest !== record.digest
      || receipt.owner !== record.owner || receipt.amountIn !== record.plan.amountIn
      || receipt.minAmountOut !== record.plan.minAmountOut
      || !/^[1-9]\d*$/.test(receipt.checkpoint) || !Number.isFinite(Date.parse(receipt.timestamp))) fail('The saved receipt does not match its swap attempt.');
    signedUnits(receipt.gasCost, 'receipt gas');
    if (record.status === 'confirmed') {
      if (units(receipt.amountOut) < units(record.plan.minAmountOut) || receipt.cetus?.poolId !== TREE_SPLIT_POOLS.cetus
        || receipt.cetus?.eventCount !== 1) fail('The saved receipt lacks the required direct Cetus execution.');
      const cetus = record.plan.legs.find(leg => leg.pairId === TREE_SPLIT_POOLS.cetus);
      if (receipt.cetus.amountIn !== cetus.amountIn || units(receipt.cetus.amountOut) < units(cetus.minAmountOut)) fail('The saved Cetus receipt amounts do not match the reviewed route.');
      // Already-confirmed receipts from the earlier UI remain recoverable.
      // Absence means unverified-by-this-version, never all-four success.
      if (WALLET_SWAP_IDS.includes(record.kind) && !Object.hasOwn(receipt, 'poolVerification'))
        fail('The saved swap receipt lacks verification of all four required pools.');
      if (Object.hasOwn(receipt, 'poolVerification')) {
        if (record.policy.id !== TREE_WALLET_TEST_POLICY.id) fail('A historical route cannot claim the current four-pool verification.');
        validateTreeReceiptPoolVerification(receipt.poolVerification, { plan: record.plan, amountOut: receipt.amountOut });
        const verifiedCetus = receipt.poolVerification.pools.find(pool => pool.poolId === TREE_SPLIT_POOLS.cetus);
        if (verifiedCetus.amountIn !== receipt.cetus.amountIn || verifiedCetus.amountOut !== receipt.cetus.amountOut) fail('The saved Cetus and four-pool receipts disagree.');
      }
    } else if (receipt.amountOut !== null || receipt.cetus !== null || Object.hasOwn(receipt, 'poolVerification')) fail('A failed attempt cannot claim swap output.');
  }
  return record;
}

/** Reads only public metadata. It never loads, connects, or prompts a wallet. */
export function readPending(storage) {
  if (!storage || typeof storage.getItem !== 'function') fail('Persistent attempt storage is unavailable.');
  let raw;
  try { raw = storage.getItem(TREE_SWAP_TEST_STORAGE_KEY); }
  catch { fail('Cannot read the saved swap attempt. Resolve storage access before preparing a swap.'); }
  if (raw == null) return null;
  if (typeof raw !== 'string' || raw.length > 200000) fail('The saved swap attempt is invalid.');
  let record;
  try { record = JSON.parse(raw); } catch { fail('The saved swap attempt is unreadable. Do not resubmit it.'); }
  return freeze(validateRecord(record));
}
function revision(record) { return record ? `${record.digest}:${record.status}:${record.submittedAt}` : null; }
function cetusEvent(core, owner, plan) {
  if (!Array.isArray(core?.events)) fail('The transaction did not include its swap events.');
  const events = core.events.filter(event => event.eventType === CETUS_EVENT && event.json?.pool === TREE_SPLIT_POOLS.cetus);
  const leg = plan.legs.find(route => route.type === 'direct' && route.pairId === TREE_SPLIT_POOLS.cetus);
  if (events.length !== 1 || !leg) fail('The transaction must include exactly one direct Cetus TREE/SUI swap event.');
  const event = events[0], data = event.json;
  if (address(event.sender) !== address(owner) || data.atob !== (plan.tokenIn === TREE_TYPE) || data.amount_in !== leg.amountIn
    || units(data.amount_out, 'Cetus output') < units(leg.minAmountOut)) fail('The direct Cetus swap event does not match the reviewed owner, direction, or amounts.');
  return { poolId: TREE_SPLIT_POOLS.cetus, eventCount: 1, amountIn: data.amount_in, amountOut: data.amount_out };
}
function transactionOwner(core, owner) {
  if (!core?.transaction || address(core.transaction.sender) !== owner
    || address(core.transaction.gasData?.owner) !== owner) fail('The receipt sender or gas owner does not match the saved swap.');
  const gasOwner = core.effects?.gasObject?.inputOwner;
  if (gasOwner != null && (gasOwner.$kind !== 'AddressOwner' || address(gasOwner.AddressOwner) !== owner)) fail('The receipt gas object belongs to a different owner.');
}
function finalityMetadata(value, digest, success) {
  const transaction = value?.response?.transaction;
  if (!transaction || transaction.digest !== digest || transaction.effects?.status?.success !== success
    || transaction.checkpoint == null || BigInt(transaction.checkpoint) <= 0n
    || transaction.timestamp?.seconds == null || !Number.isInteger(transaction.timestamp.nanos ?? 0)
    || (transaction.timestamp.nanos ?? 0) < 0 || (transaction.timestamp.nanos ?? 0) >= 1000000000) {
    fail('The saved transaction does not yet have a matching finalized checkpoint receipt.');
  }
  const milliseconds = Number(BigInt(transaction.timestamp.seconds) * 1000n) + Math.floor((transaction.timestamp.nanos ?? 0) / 1000000);
  if (!Number.isSafeInteger(milliseconds) || milliseconds <= 0) fail('Invalid finalized transaction timestamp.');
  return { checkpoint: String(transaction.checkpoint), timestamp: new Date(milliseconds).toISOString() };
}

export function createTreeSwapTestController({ client, Transaction, signTransaction, fromBase64, toBase64,
  getContext, storage, onChange = () => {}, now = Date.now, locks = globalThis.navigator?.locks } = {}) {
  if (typeof getContext !== 'function') fail('The current wallet context is required.');
  let pending = readPending(storage), prepared = null, epoch = 0, reconciling = false, approvalInFlight = false;
  let state = { phase: pending?.status ?? 'idle', review: null, pending, receipt: pending?.receipt ?? null, error: null };
  const getState = () => freeze({ ...state });
  function update(changes) { state = { ...state, ...changes }; try { onChange(getState()); } catch { /* UI callbacks cannot control submission. */ } }
  function getPending() {
    const stored = readPending(storage);
    if (revision(stored) !== revision(pending)) {
      // Another tab may have submitted since this controller was initialized.
      // Publish the saved digest so the user can reconcile it without reloading.
      epoch++; prepared = null; pending = stored;
      update({ phase: stored?.status ?? 'idle', review: null, pending: stored,
        receipt: stored?.receipt ?? null, error: null });
    } else { pending = stored; }
    return pending;
  }
  function requireOrigin() { if (getContext()?.origin !== ORIGIN) fail('Wallet swaps are available only on https://tree-token.xyz.'); }
  function assertContext(snapshot, expectedEpoch) {
    if (epoch !== expectedEpoch) fail('The reviewed swap changed. Prepare it again before approval.');
    const current = contextSnapshot(getContext());
    if (current.owner !== snapshot.owner || current.wallet !== snapshot.wallet || current.account !== snapshot.account
      || current.version !== snapshot.version || current.metadata !== snapshot.metadata || current.walletMetadata !== snapshot.walletMetadata
      || current.feature.name !== snapshot.feature.name || current.feature.version !== snapshot.feature.version
      || current.feature.method !== snapshot.feature.method) fail('The wallet, account, network, or reviewed request changed. Prepare the swap again.');
  }
  function checkSaved(expectedRevision) {
    const record = getPending();
    if (record?.status === 'pending') fail('A submitted swap is unresolved. Check its saved digest; do not submit another swap.');
    if (revision(record) !== expectedRevision) fail('Another swap attempt changed in this browser. Review its receipt before preparing a new swap.');
  }
  function save(record) {
    validateRecord(record);
    const encoded = JSON.stringify(record);
    try {
      storage.setItem(TREE_SWAP_TEST_STORAGE_KEY, encoded);
      if (storage.getItem(TREE_SWAP_TEST_STORAGE_KEY) !== encoded) fail('Attempt storage verification failed.');
    } catch { fail('Cannot safely save the swap digest. No new submission is permitted.'); }
    pending = readPending(storage);
    update({ pending, receipt: pending.receipt ?? null });
  }
  async function mainnet() {
    if (typeof client?.core?.getChainIdentifier !== 'function') fail('The client cannot verify Sui mainnet.');
    const result = await client.core.getChainIdentifier({ signal: AbortSignal.timeout(15000) });
    if (result?.chainIdentifier !== MAINNET_GENESIS) fail('The transaction client is not connected to Sui mainnet.');
  }
  function invalidate() {
    epoch++; prepared = null;
    update({ review: null, phase: state.pending?.status === 'pending' ? 'pending' : state.pending?.status ?? 'idle', error: null });
  }

  async function prepare(quote, { gasComparison } = {}) {
    requireOrigin();
    if (['preparing', 'signing', 'submitting'].includes(state.phase) || reconciling || approvalInFlight) fail('Wait for the current swap operation to finish.');
    const snapshot = contextSnapshot(getContext());
    if (typeof Transaction !== 'function' || typeof Transaction.from !== 'function'
      || typeof signTransaction !== 'function' || typeof fromBase64 !== 'function' || typeof toBase64 !== 'function') fail('The pinned transaction and sign-only runtime is not available.');
    const savedRevision = revision(getPending()); checkSaved(savedRevision);
    const reviewedQuote = clone(validateWalletQuote(quote, { owner: snapshot.owner, now: now() }));
    const myEpoch = ++epoch; prepared = null;
    update({ phase: 'preparing', review: null, error: null });
    try {
      await mainnet(); assertContext(snapshot, myEpoch);
      let built;
      if (gasComparison !== undefined) {
        // The comparison owns these exact checked bytes. A stale, copied or
        // unknown handle must fail; rebuilding would change the gas comparison.
        built = consumeTreeGasPreparation(gasComparison, { quote: reviewedQuote, owner: snapshot.owner, now: now() });
      } else {
        const tx = await buildSplitTransaction({ Transaction, client, owner: snapshot.owner, plan: reviewedQuote.selectedPlan, requireAllTreePools: true });
        assertContext(snapshot, myEpoch); validateWalletQuote(reviewedQuote, { owner: snapshot.owner, now: now() });
        built = await tx.build({ client });
      }
      if (!(built instanceof Uint8Array) || !built.length) fail('The transaction did not produce reviewed bytes.');
      const bytes = new Uint8Array(built), signingTransaction = Transaction.from(bytes), data = signingTransaction.getData();
      if (address(data.sender) !== snapshot.owner || address(data.gasData?.owner) !== snapshot.owner) fail('The prepared sender or gas owner changed.');
      const gasBudget = units(data.gasData.budget, 'gas budget').toString();
      const digest = validDigest(await signingTransaction.getDigest());
      const bytesSHA256 = await sha256(bytes);
      assertContext(snapshot, myEpoch); validateWalletQuote(reviewedQuote, { owner: snapshot.owner, now: now() });
      const result = await client.core.simulateTransaction({ transaction: new Uint8Array(bytes), checksEnabled: true,
        include: INCLUDE, signal: AbortSignal.timeout(15000) });
      const core = result?.$kind === 'Transaction' ? result.Transaction : null;
      if (core?.digest != null && core.digest !== digest) fail('Simulation returned a different transaction digest.');
      if (core?.bcs != null && !sameBytes(core.bcs, bytes)) fail('Simulation changed the prepared transaction bytes.');
      const inspection = inspectSplitSimulation({ result, owner: snapshot.owner, plan: reviewedQuote.selectedPlan });
      verifyTreeSwapReceiptPools({ core, owner: snapshot.owner, plan: reviewedQuote.selectedPlan });
      assertContext(snapshot, myEpoch); checkSaved(savedRevision);
      validateWalletQuote(reviewedQuote, { owner: snapshot.owner, now: now() });
      const review = freeze({ id: `${digest}:${myEpoch}`, owner: snapshot.owner, chain: 'sui:mainnet',
        amountIn: reviewedQuote.amountIn, expectedAmountOut: inspection.amountOut, minAmountOut: reviewedQuote.selectedPlan.minAmountOut,
        expiresAt: reviewedQuote.expiresAt, digest, gasBudget, gasEstimate: inspection.gasCost,
        plan: reviewedQuote.selectedPlan, policy: reviewedQuote.policy, execution: reviewedQuote.execution });
      prepared = { review, quote: reviewedQuote, bytes, bytesSHA256, signingTransaction, snapshot, myEpoch, savedRevision, consumed: false };
      update({ phase: 'prepared', review, error: null });
      return review;
    } catch (error) {
      if (epoch === myEpoch) { prepared = null; update({ phase: 'idle', review: null, error: error.message }); }
      throw error;
    }
  }

  async function reconcile(digest) {
    requireOrigin();
    const record = getPending();
    if (!record) fail('There is no saved swap digest to check.');
    if (digest != null && digest !== record.digest) fail('Only the saved swap digest can be reconciled.');
    if (reconciling || state.phase === 'signing') fail('A swap check is already in progress.');
    reconciling = true;
    update({ phase: record.status, pending: record, error: null, review: null });
    try {
      await mainnet(); requireOrigin();
      const result = await client.core.waitForTransaction({ digest: record.digest, include: INCLUDE,
        timeout: 12000, signal: AbortSignal.timeout(15000) });
      const core = result?.$kind === 'Transaction' ? result.Transaction
        : result?.$kind === 'FailedTransaction' ? result.FailedTransaction : null;
      if (!core || core.digest !== record.digest || (core.effects?.transactionDigest != null && core.effects.transactionDigest !== record.digest)) fail('The receipt digest does not match the saved swap.');
      const success = result.$kind === 'Transaction';
      if (core.status?.success !== success || core.effects?.status?.success !== success) fail('The transaction effects are incomplete or inconsistent.');
      transactionOwner(core, address(record.owner));
      if (!(core.bcs instanceof Uint8Array) || !core.bcs.length || await sha256(core.bcs) !== record.bytesSHA256) fail('The finalized transaction bytes are missing or do not match the saved simulation.');
      // The core API intentionally omits checkpoint/timestamp. Read the typed
      // gRPC ledger metadata for this same digest before claiming finality.
      const finalized = await client.ledgerService.getTransaction({ digest: record.digest,
        readMask: { paths: ['digest', 'checkpoint', 'timestamp', 'effects.status'] } }, { abort: AbortSignal.timeout(15000) });
      const finality = finalityMetadata(finalized, record.digest, success);
      let receipt;
      if (success) {
        const inspected = inspectSplitSimulation({ result, owner: record.owner, plan: record.plan });
        receipt = { status: 'confirmed', digest: record.digest, owner: record.owner, amountIn: record.plan.amountIn,
          amountOut: inspected.amountOut, minAmountOut: record.plan.minAmountOut, gasCost: inspected.gasCost,
          ...finality, cetus: cetusEvent(core, record.owner, record.plan) };
        if (record.policy.id === TREE_WALLET_TEST_POLICY.id) {
          receipt.poolVerification = verifyTreeSwapReceiptPools({ core, owner: record.owner, plan: record.plan });
        }
      } else {
        const gasCost = signedGas(core);
        if (!Array.isArray(core.balanceChanges)) fail('The failed receipt did not include owner balances.');
        let suiChange = 0n;
        for (const change of core.balanceChanges) {
          if (address(change.address) !== address(record.owner)) continue;
          if (change.coinType === SUI_TYPE || change.coinType === `0x${'2'.padStart(64, '0')}::sui::SUI`) suiChange += signedUnits(change.amount, 'failed receipt balance');
          else if (signedUnits(change.amount, 'failed receipt balance') !== 0n) fail('A failed receipt unexpectedly moved another owner asset.');
        }
        if (suiChange !== -gasCost) fail('The failed receipt does not reconcile its gas charge.');
        receipt = { status: 'failed', digest: record.digest, owner: record.owner, amountIn: record.plan.amountIn,
          amountOut: null, minAmountOut: record.plan.minAmountOut, gasCost: gasCost.toString(), ...finality, cetus: null };
      }
      requireOrigin();
      const current = getPending();
      if (revision(current) !== revision(record)) fail('The saved swap changed while its receipt was being checked.');
      save({ ...record, status: receipt.status, receipt });
      prepared = null; update({ phase: receipt.status, review: null, receipt: pending.receipt, error: null });
      return getState();
    } catch {
      // A missing/partial/mismatched receipt is uncertainty, never permission to
      // broadcast again. Do not expose arbitrary RPC payloads in UI or storage.
      update({ phase: record.status, review: null, pending: getPending(),
        error: record.status === 'confirmed'
          ? 'The confirmed receipt could not be refreshed. Its saved result is retained; check the pool activity again.'
          : 'The saved digest is not yet fully verified. Check it again; no additional swap was submitted.' });
      return getState();
    } finally { reconciling = false; }
  }

  async function approve(review) {
    const attempt = prepared;
    if (!attempt || attempt.review !== review || attempt.consumed || state.phase !== 'prepared' || approvalInFlight) fail('Prepare and review a fresh swap before approving it.');
    assertContext(attempt.snapshot, attempt.myEpoch); checkSaved(attempt.savedRevision);
    validateWalletQuote(attempt.quote, { owner: attempt.snapshot.owner, now: now() });
    if (typeof locks?.request !== 'function') fail('This browser cannot safely coordinate a real swap across tabs. Use a browser with Web Locks support.');
    attempt.consumed = true; approvalInFlight = true;
    update({ phase: 'signing', error: null });
    let signed;
    try {
      // No import, RPC, build, or other await occurs before this wallet request.
      signed = await signTransaction(attempt.snapshot.wallet, { transaction: attempt.signingTransaction,
        account: attempt.snapshot.account, chain: 'sui:mainnet' });
    } catch {
      prepared = null; approvalInFlight = false;
      if (epoch === attempt.myEpoch) update({ phase: 'idle', review: null, error: 'Wallet approval was declined or not completed. No swap was submitted.' });
      throw new Error('Wallet approval was declined or not completed. No swap was submitted.');
    }
    try {
      assertContext(attempt.snapshot, attempt.myEpoch);
      validateWalletQuote(attempt.quote, { owner: attempt.snapshot.owner, now: now() });
      if (typeof signed?.bytes !== 'string' || !sameBytes(fromBase64(signed.bytes), attempt.bytes)) fail('The wallet changed the simulated transaction bytes. Nothing was submitted; prepare a new review.');
      if (typeof signed.signature !== 'string' || signed.signature.length > 16000
        || !fromBase64(signed.signature).length || toBase64(fromBase64(signed.signature)) !== signed.signature) fail('The wallet did not return a valid transaction signature.');
      return await locks.request(LOCK_NAME, { mode: 'exclusive' }, async () => {
        assertContext(attempt.snapshot, attempt.myEpoch); checkSaved(attempt.savedRevision);
        validateWalletQuote(attempt.quote, { owner: attempt.snapshot.owner, now: now() });
        if (prepared !== attempt) fail('The reviewed swap was invalidated before submission.');
        const timestamp = new Date(now()).toISOString();
        const record = { schemaVersion: 1, kind: review.execution.id, origin: ORIGIN, chain: 'sui:mainnet',
          owner: attempt.snapshot.owner, digest: review.digest, bytesSHA256: attempt.bytesSHA256,
          plan: clone(review.plan), baselineAmountOut: attempt.quote.baselineAmountOut,
          policy: clone(review.policy), execution: clone(review.execution), createdAt: timestamp, submittedAt: timestamp, status: 'pending' };
        save(record); prepared = null;
        update({ phase: 'submitting', review: null, error: null });
        try {
          // This is the only broadcasting call. The saved digest is already
          // durable; a timeout, rejection, or reload must use reconcile only.
          await client.core.executeTransaction({ transaction: new Uint8Array(attempt.bytes), signatures: [signed.signature],
            include: INCLUDE, signal: AbortSignal.timeout(15000) });
        } catch {
          update({ phase: 'pending', review: null,
            error: 'Submission confirmation is unknown. Check the saved digest; do not submit another swap.' });
          return getState();
        } finally { signed = null; }
        update({ phase: 'pending', review: null });
        return reconcile(review.digest);
      });
    } catch (error) {
      signed = null; prepared = null;
      if (epoch === attempt.myEpoch) update({ phase: pending?.status === 'pending' ? 'pending' : 'idle', review: null, error: error.message });
      throw error;
    } finally { approvalInFlight = false; }
  }

  return Object.freeze({ prepare, approve, reconcile, getPending, invalidate, getState });
}
