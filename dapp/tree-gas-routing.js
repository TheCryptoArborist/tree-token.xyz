/**
 * Wallet-specific comparison of complete, checked TREE transactions. Quotes
 * stay gross quotes; this module never signs or submits a transaction.
 */
import { buildSplitTransaction, inspectSplitSimulation, validateSplitPlan, validateTreePoolParticipation,
  SUI_TYPE, TREE_TYPE, TREE_SPLIT_MAX_ROUTES, TREE_REQUIRED_POOL_IDS } from './tree-split-transaction.js';

const MAINNET_GENESIS = '4btiuiMPvEENsttpZC7CZ53DruC3MAgfznDbASZ7DR6S';
const MAX_CANDIDATES = 8;
const MAX_COMPARE_MS = 12_000;
const EXPIRY_MARGIN_MS = 1500;
const INCLUDE = Object.freeze({ effects: true, balanceChanges: true, events: true, transaction: true, bcs: true });
const POLICY = Object.freeze({ id: 'tree-four-pool-visible-5-v1', minVisibleBps: 500,
  minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true,
  minParallelLegs: 4, requiredPoolIds: TREE_REQUIRED_POOL_IDS });
const prepared = new WeakMap();
function fail(message) { throw new Error(message); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(freeze); Object.freeze(value);
  }
  return value;
}
function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function address(value) {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{1,64}$/.test(value)) fail('Invalid wallet owner for gas comparison.');
  const normalized = `0x${value.slice(2).toLowerCase().padStart(64, '0')}`;
  if (/^0x0+$/.test(normalized)) fail('A connected wallet owner is required for gas comparison.');
  return normalized;
}
function unsigned(value, label, positive = false) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)$/.test(value) || (positive && BigInt(value) === 0n)) fail(`Missing or invalid ${label}.`);
  return BigInt(value);
}
function sameBytes(a, b) { return a instanceof Uint8Array && b instanceof Uint8Array && a.length === b.length && a.every((n, i) => n === b[i]); }
function canonicalPolicy(policy) { return { ...policy, previewOnly: true }; }
function quoteBinding(quote) {
  const fields = ['tokenIn', 'tokenOut', 'amountIn', 'decimalsIn', 'decimalsOut', 'slippageBps',
    'generatedAt', 'expiresAt', 'baselineAmountOut', 'baselineKind', 'search', 'gasSearch', 'gasCandidates', 'selectedPlan'];
  return stable({ ...Object.fromEntries(fields.map(key => [key, quote[key]])), policy: canonicalPolicy(quote.policy) });
}

function validateQuote(quote, owner) {
  if (quote?.schemaVersion !== 2 || quote.mode !== 'automatic' || quote.status !== 'ok') fail('Refresh the automatic quote before comparing gas.');
  const buy = quote.tokenIn === SUI_TYPE && quote.tokenOut === TREE_TYPE;
  const sell = quote.tokenIn === TREE_TYPE && quote.tokenOut === SUI_TYPE;
  if ((!buy && !sell) || quote.decimalsIn !== (buy ? 9 : 6) || quote.decimalsOut !== (buy ? 6 : 9)) fail('Unexpected assets in the gas comparison quote.');
  if (stable(quote.policy) !== stable(POLICY)) fail('Refresh the automatic quote before comparing gas.');
  if (quote.search?.maxParallelLegs !== TREE_SPLIT_MAX_ROUTES || quote.search.globalOptimumClaimed !== false) fail('Unexpected quote search metadata.');
  const search = quote.gasSearch, candidates = quote.gasCandidates;
  if (!Array.isArray(candidates) || candidates.length < 1 || candidates.length > MAX_CANDIDATES
    || search?.method !== 'quoted-subset-shortlist' || search.maxCandidates !== MAX_CANDIDATES
    || search.candidateCount !== candidates.length || search.requiresWallet !== true || search.globalOptimumClaimed !== false
    || !Number.isInteger(search.eligibleSubsets) || search.eligibleSubsets < candidates.length || search.eligibleSubsets > 63) fail('Missing or invalid gas comparison candidates. Refresh the quote.');
  const baseline = unsigned(quote.baselineAmountOut, 'baseline output', true);
  const ids = new Set();
  for (const plan of [quote.selectedPlan, ...candidates]) {
    validateSplitPlan(plan, { owner });
    validateTreePoolParticipation(plan);
    if (plan.tokenIn !== quote.tokenIn || plan.tokenOut !== quote.tokenOut || plan.amountIn !== quote.amountIn
      || plan.slippageBps !== quote.slippageBps || plan.minVisibleBps !== 500 || plan.gasEstimate !== null
      || plan.generatedAt !== quote.generatedAt || plan.expiresAt !== quote.expiresAt
      || BigInt(plan.amountOut) * 10000n < baseline * 9950n) fail('A gas candidate changed the reviewed amount, visibility, expiry, or output protection.');
  }
  for (const plan of candidates) {
    if (ids.has(plan.id)) fail('Duplicate gas comparison candidate.');
    ids.add(plan.id);
  }
  if (!candidates.some(plan => stable(plan) === stable(quote.selectedPlan))) fail('Gas comparison must include the original quoted plan.');
  return quote;
}

function checkedFunding(data, owner) {
  if (address(data?.sender) !== owner || address(data?.gasData?.owner) !== owner) fail('The prepared gas owner differs from the connected wallet.');
  const gas = data.gasData;
  unsigned(gas.price, 'gas price', true); unsigned(gas.budget, 'gas budget', true);
  if (!Array.isArray(gas.payment)) fail('The SDK did not resolve the wallet gas payment.');
  const seen = new Set();
  const payment = gas.payment.map(ref => {
    const objectId = address(ref.objectId);
    if (seen.has(objectId) || typeof ref.digest !== 'string' || !ref.digest) fail('Invalid wallet gas object reference.');
    seen.add(objectId); unsigned(ref.version, 'gas payment version');
    return { objectId, version: ref.version, digest: ref.digest };
  });
  // In the pinned gRPC SDK an empty payment can request mocked gas when gas
  // selection is disabled. Do not advertise an owner-funded comparison for it.
  if (!payment.length) fail('Gas comparison currently requires a SUI coin for network fees; address-balance gas is not supported here.');
  // The SDK can prepend a version-zero compatibility reservation when tx.gas
  // draws on a real address balance. It is an explicit payment, not mocked gas;
  // enabled network checks validate the owner's reserved funds. Keep its replay
  // protection identical for all candidates as well as its exact reference.
  if (payment.some(ref => ref.version === '0')) {
    const valid = data.expiration?.ValidDuring;
    if (!valid || valid.chain !== MAINNET_GENESIS || valid.minTimestamp != null || valid.maxTimestamp != null
      || !Number.isSafeInteger(valid.nonce) || valid.nonce < 0 || valid.nonce > 0xffffffff) fail('The gas reservation has invalid replay protection.');
    const min = unsigned(valid.minEpoch, 'reservation minimum epoch'), max = unsigned(valid.maxEpoch, 'reservation maximum epoch');
    if (max < min || max > min + 1n) fail('The gas reservation has invalid epoch bounds.');
    return { price: gas.price, payment, expiration: clone(data.expiration) };
  }
  return { price: gas.price, payment };
}

function rank(measured, buy, input) {
  const gas = BigInt(measured.inspection.gasCost), output = BigInt(measured.inspection.amountOut);
  if (buy && input + gas <= 0n) fail('A nonpositive total SUI cost cannot be ranked as an exchange rate.');
  return { ...measured, gas, output, denominator: buy ? input + gas : 1n, numerator: buy ? output : output - gas };
}
function better(a, b) {
  const delta = a.numerator * b.denominator - b.numerator * a.denominator;
  if (delta !== 0n) return delta > 0n;
  if (a.output !== b.output) return a.output > b.output;
  if (a.gas !== b.gas) return a.gas < b.gas;
  if (a.plan.legs.length !== b.plan.legs.length) return a.plan.legs.length < b.plan.legs.length;
  return a.plan.id.localeCompare(b.plan.id) < 0;
}
function raceAbort(promise, signal) {
  if (signal.aborted) return Promise.reject(signal.reason || new Error('Gas comparison was cancelled.'));
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason || new Error('Gas comparison was cancelled.'));
    signal.addEventListener('abort', abort, { once: true });
    Promise.resolve(promise).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

/**
 * Compare at most eight source-quoted allocations, with at most two builds or
 * simulations in flight. The original plan anchors gas objects and price;
 * cached TREE coin pages keep input-coin cleanup identical across candidates.
 * The pinned SDK's build RPC cannot be cancelled; its late response is ignored.
 */
export async function compareTreeGasPlans({ Transaction, client, owner, quote, signal,
  assertCurrent = () => {}, onProgress = () => {} }) {
  owner = address(owner);
  const snapshot = freeze(validateQuote(clone(quote), owner));
  if (!client?.core?.simulateTransaction || !client.core.getChainIdentifier || typeof Transaction?.from !== 'function') fail('Gas comparison dependencies are unavailable.');
  const expires = Date.parse(snapshot.expiresAt), deadline = Math.min(Date.now() + MAX_COMPARE_MS, expires - EXPIRY_MARGIN_MS);
  if (deadline <= Date.now()) fail('The quote is too close to expiry. Refresh it before comparing gas.');
  const controller = new AbortController();
  const externalAbort = () => controller.abort(signal.reason || new Error('Gas comparison was cancelled.'));
  if (signal?.aborted) externalAbort(); else signal?.addEventListener('abort', externalAbort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error('Gas comparison reached its time limit.')), deadline - Date.now());
  const check = () => {
    assertCurrent();
    if (signal?.aborted) throw signal.reason || new Error('Gas comparison was cancelled.');
    if (controller.signal.aborted || Date.now() >= deadline) throw controller.signal.reason || new Error('Gas comparison reached its time limit.');
  };
  // This wrapper is used only by the existing builder's owned-input reader;
  // transaction resolution still receives the original, pinned SDK client.
  const coinPages = new Map();
  const coinClient = { core: { listCoins(options) {
    check(); const key = stable(options);
    if (!coinPages.has(key)) coinPages.set(key, raceAbort(client.core.listCoins({ ...options, signal: controller.signal }), controller.signal).then(clone));
    return coinPages.get(key).then(clone);
  } } };
  let anchor, winner;
  const measurements = [], failures = [];
  const ordered = [snapshot.selectedPlan, ...snapshot.gasCandidates.filter(plan => plan.id !== snapshot.selectedPlan.id)];
  const buy = snapshot.tokenIn === SUI_TYPE, input = BigInt(snapshot.amountIn);
  const progress = () => onProgress(freeze({ candidateCount: ordered.length, measuredCount: measurements.length, failedCount: failures.length }));
  async function measure(plan) {
    check();
    const tx = await raceAbort(buildSplitTransaction({ Transaction, client: coinClient, owner, plan, requireAllTreePools: true }), controller.signal);
    check();
    if (anchor) {
      tx.setGasPrice(anchor.price); tx.setGasPayment(clone(anchor.payment));
      if (anchor.expiration) tx.setExpiration(clone(anchor.expiration));
    }
    const bytes = new Uint8Array(await raceAbort(tx.build({ client }), controller.signal));
    check();
    const resolved = Transaction.from(bytes), funding = checkedFunding(resolved.getData(), owner);
    if (anchor && stable(funding) !== stable(anchor)) fail('Gas selection changed across candidates; refresh before comparing them.');
    if (!anchor) anchor = funding;
    const digest = await raceAbort(resolved.getDigest(), controller.signal);
    const result = await raceAbort(client.core.simulateTransaction({ transaction: bytes, checksEnabled: true,
      doGasSelection: false, include: INCLUDE, signal: controller.signal }), controller.signal);
    check();
    const core = result?.Transaction;
    for (const field of ['computationCost', 'storageCost', 'storageRebate']) unsigned(core?.effects?.gasUsed?.[field], `gas ${field}`);
    if (!sameBytes(core?.bcs, bytes)) fail('Gas simulation did not return the exact prepared transaction bytes.');
    // Mainnet's pinned 2.23.1 response supplies effects.transactionDigest but
    // can omit top-level digest. Matching full BCS and effects digest are both
    // mandatory; any additional returned digest must agree too.
    if ((core?.digest != null && core.digest !== digest) || core?.effects?.transactionDigest !== digest) fail('Gas simulation did not return the exact prepared transaction digest.');
    const inspection = inspectSplitSimulation({ result, owner, plan });
    const measured = rank({ plan, inspection, bytes }, buy, input);
    measurements.push(measured);
    if (!winner || better(measured, winner)) winner = measured;
    progress();
  }
  try {
    check();
    const network = await raceAbort(client.core.getChainIdentifier({ signal: controller.signal }), controller.signal);
    if (network.chainIdentifier !== MAINNET_GENESIS) fail('Gas comparison requires Sui mainnet.');
    // Require a checked original-plan baseline before comparing alternatives.
    await measure(ordered[0]);
    let next = 1;
    await Promise.all(Array.from({ length: Math.min(2, ordered.length - 1) }, async () => {
      while (next < ordered.length && !controller.signal.aborted && Date.now() < deadline) {
        const plan = ordered[next++];
        try { await measure(plan); }
        catch (error) {
          assertCurrent();
          if (signal?.aborted) throw signal.reason || error;
          if (controller.signal.aborted || Date.now() >= deadline) return;
          failures.push({ planId: plan.id, reason: String(error?.message || error).slice(0, 240) }); progress();
        }
      }
    }));
    assertCurrent();
    if (signal?.aborted) throw signal.reason || new Error('Gas comparison was cancelled.');
    if (Date.now() >= expires - EXPIRY_MARGIN_MS) fail('The gas comparison quote is expiring. Refresh it before continuing.');
    if (!winner) fail('No complete transaction passed the gas comparison.');
    const measuredCount = measurements.length, complete = measuredCount === ordered.length;
    const summary = { method: 'checked-owner-shortlist', objective: buy ? 'tree-per-total-sui' : 'net-sui-output',
      candidateCount: ordered.length, measuredCount, failedCount: failures.length, complete, globalOptimumClaimed: false,
      comparedAt: new Date().toISOString(), expiresAt: snapshot.expiresAt, originalPlanId: snapshot.selectedPlan.id,
      selectedPlanId: winner.plan.id, changed: snapshot.selectedPlan.id !== winner.plan.id,
      netSuiOutput: buy ? null : winner.numerator.toString(), totalSuiCost: buy ? winner.denominator.toString() : null,
      gasCost: winner.gas.toString() };
    const candidates = ordered.map(plan => {
      const measured = measurements.find(item => item.plan.id === plan.id), failed = failures.find(item => item.planId === plan.id);
      return { planId: plan.id, routeCount: plan.legs.length, quotedAmountOut: plan.amountOut,
        ...(measured ? { status: 'measured', simulatedAmountOut: measured.output.toString(), gasCost: measured.gas.toString(),
          netSuiOutput: buy ? null : measured.numerator.toString(), totalSuiCost: buy ? measured.denominator.toString() : null }
          : { status: failed ? 'failed' : 'not-measured', ...(failed ? { reason: failed.reason } : {}) }) };
    });
    const comparison = freeze({ owner, quoteId: snapshot.selectedPlan.id, plan: winner.plan, inspection: winner.inspection,
      summary, candidates, warnings: complete ? [] : [`Compared ${measuredCount} of ${ordered.length} quoted candidates successfully; the selection is best among those measured.`] });
    prepared.set(comparison, { owner, expires, bytes: new Uint8Array(winner.bytes),
      binding: quoteBinding({ ...snapshot, selectedPlan: winner.plan }) });
    return comparison;
  } finally {
    clearTimeout(timer); signal?.removeEventListener('abort', externalAbort);
    controller.abort(new Error('Gas comparison finished.'));
  }
}

/** Only the original, owner-bound result can transfer its winning bytes once. */
export function consumeTreeGasPreparation(comparison, { quote, owner, now = Date.now() }) {
  const value = prepared.get(comparison);
  if (!value) fail('The gas comparison is unknown or was already used. Compare again.');
  if (!Number.isFinite(now) || now >= value.expires || now < Date.parse(comparison.summary.comparedAt) - 5000
    || address(owner) !== value.owner || quote?.status !== 'ok'
    || !((quote.schemaVersion === 2 && quote.mode === 'automatic' && quote.policy?.previewOnly === true)
      || (quote.schemaVersion === 3 && quote.mode === 'wallet-test' && quote.policy?.previewOnly === false)
      || (quote.schemaVersion === 4 && quote.mode === 'wallet-swap' && quote.policy?.previewOnly === false))
    || quoteBinding(quote) !== value.binding) fail('The gas comparison no longer matches this wallet, quote, or plan. Compare again.');
  validateSplitPlan(quote.selectedPlan, { owner, now });
  prepared.delete(comparison);
  return new Uint8Array(value.bytes);
}
