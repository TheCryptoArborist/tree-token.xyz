const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS_POOL = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const TURBOS_POOL = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
const V2_POOL = '0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc';
const V3_POOL = '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf';
const REQUIRED_POOLS = Object.freeze([V2_POOL, V3_POOL, CETUS_POOL, TURBOS_POOL]);
const REQUIRED_VENUES = Object.freeze(['suidex', 'v3', 'cetus', 'turbos']);
const REQUIRED_KINDS = Object.freeze(['suidex-v2-direct', 'suidex-v3-direct', 'cetus-direct', 'turbos-direct']);
// Only the main Command Center explicitly opts into ordinary wallet swaps.
// The standalone review page keeps its existing bounded test permissions.
const NORMAL_SWAP = document.getElementById('treeNormalSwap')?.dataset.treeSwapMode === 'live';
const SLIPPAGE_BPS = 100;
const MAX_U64 = (1n << 64n) - 1n;
const SUI_GAS_RESERVE = 100_000_000n;
const NFTREE_RESERVE = 25_000_000_000n;
// Main-page checks are unsigned, single-flight and finite while unattended.
const MAIN_PREPARATION = Object.freeze({ settleMs: 600, refreshAheadMs: 5000,
  retryDelays: [5000, 15000], idleMs: 120000 });
const API_URL = '/api/tree-swap-plan';
const TEST_ORIGIN = 'https://tree-token.xyz';
const TEST_AMOUNT = '10000000000';
const TEST_BUY_AMOUNT = '1000000000';
const MAX_ROUTES = 6;
const TEST_EXECUTION = Object.freeze({ id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: TEST_AMOUNT,
  requiredPool: CETUS_POOL, requiresWalletApproval: true });
const TEST_BUY_EXECUTION = Object.freeze({ id: 'tree-buy-1-sui-v1', chain: 'sui:mainnet', amountIn: TEST_BUY_AMOUNT,
  requiredPool: CETUS_POOL, requiresWalletApproval: true });
const POLICY = Object.freeze({ id: 'tree-four-pool-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true, minParallelLegs: 4, requiredPoolIds: REQUIRED_POOLS });
const state = { direction: 'buy', quote: null, requestId: 0, requestController: null, quoteTimer: null,
  loading: false, simulating: false, connecting: false, measurement: null, simulationOwner: null,
  gasComparison: null, gasComparisonContext: null, gasRequestController: null, testQuote: null,
  simulationVersion: 0, expired: false, testController: null, testControllerPromise: null,
  testReview: null, testReviewContext: null, testPending: null, testReceipt: null, testPhase: 'idle', testError: '', testLoadError: '',
  preparing: false, approving: false, reconciling: false, testRequestController: null,
  balances: null, balanceOwner: null, balanceRequest: 0, balancesLoading: false, balanceError: '',
  formRevision: 0, checkingReviewBalance: false,
  mainTimer: null, mainGeneration: 0, mainRunning: false, mainQueued: false, mainDueAt: 0,
  mainFailures: 0, mainPaused: false, mainStage: 'idle', mainError: '', mainLastActivity: Date.now(),
  mainWasVisible: null, mainReceiptKey: null, mainReceiptRenderKey: null,
  pricesUsd: { sui: null, tree: null }, purchaseDigests: new Set() };
const elements = Object.fromEntries([
  'quoteForm', 'amountInput', 'amountPresets', 'quoteButton', 'quoteStatus', 'buyDirection', 'sellDirection',
  'inputIcon', 'inputSymbol', 'outputIcon', 'outputSymbol', 'outputLabel', 'expectedOutput', 'minimumReceived', 'networkCost',
  'quoteFreshness', 'routeCaption', 'routeDetails', 'routeSummary', 'routeExplanation', 'allocationDetails', 'coverageList',
  'quoteWarnings', 'gasComparisonSummary', 'walletButton', 'simulateButton', 'simulationHint', 'simulationStatus', 'simulationResult',
  'modeBadge', 'previewNote', 'testReview', 'testReviewDetails', 'testReviewExpiry', 'realTransactionNote', 'approveSwapButton',
  'cancelReviewButton', 'testStatus', 'testAttempt', 'testDigest', 'checkSwapButton', 'copyDigestButton',
  'transactionLink', 'cetusPairLink', 'turbosPairLink', 'receiptDetails', 'indexingNote',
  'mainInputBalance', 'mainOutputBalance', 'mainInputUsd', 'mainOutputUsd', 'mainMax',
  'mainReserveNftree', 'mainReserveRow', 'mainBalanceNotice',
  'mainReceiptSummary', 'mainReceiptDetails', 'routeComparison',
  'mainRouteButton', 'mainRouteDialog', 'mainRouteClose',
].map(id => [id, document.getElementById(id)]));

let mainComparisonRenderer = null;
let mainComparisonSource = null;
async function loadMainComparison() {
  if (!NORMAL_SWAP) return;
  try {
    const module = await import('/dapp/tree-swap-comparison.js');
    mainComparisonRenderer = module.renderTreeSwapComparison;
    renderMainComparison();
  } catch {
    if (elements.routeComparison) elements.routeComparison.textContent = 'Route comparison is unavailable. Refresh the page to try again.';
  }
}
function renderMainComparison() {
  if (!NORMAL_SWAP || !mainComparisonRenderer || state.approving) return;
  const quote = quoteIsFresh() ? state.quote : null, comparison = currentGasComparison();
  if (mainComparisonSource?.quote === quote && mainComparisonSource?.comparison === comparison) return;
  mainComparisonRenderer(elements.routeComparison, { quote, comparison, now: Date.now() });
  mainComparisonSource = { quote, comparison };
}

function mainOperationLocked() { return state.approving || state.reconciling || unresolvedAttempt(); }
function mainCanEdit() { return NORMAL_SWAP ? !mainOperationLocked() : !state.simulating && !testBusy(); }
function mainVisible() {
  if (!NORMAL_SWAP || document.hidden === true || document.visibilityState === 'hidden') return false;
  const root = document.getElementById('treeNormalSwap');
  if (!root || root.hidden) return false;
  for (let element = root; element; element = element.parentElement) if (element.hidden) return false;
  return typeof root.getClientRects !== 'function' || root.getClientRects().length > 0;
}
function mainRecentlyActive() { return Date.now() - state.mainLastActivity < MAIN_PREPARATION.idleMs; }
function mainInputValid() { try { currentRequest(); return true; } catch { return false; } }
function stopMainTimer() { window.clearTimeout(state.mainTimer); state.mainTimer = null; state.mainQueued = false; }
function invalidateMainPreparation({ resetFailures = true, clear = true } = {}) {
  if (!NORMAL_SWAP || state.approving) return;
  stopMainTimer(); state.mainGeneration += 1; state.mainStage = 'idle';
  if (resetFailures) { state.mainFailures = 0; state.mainPaused = false; state.mainError = ''; }
  if (clear) clearQuote();
  else clearSimulation();
}
function scheduleMainPreparation(delay = 0, { activity = false, resetFailures = false } = {}) {
  if (!NORMAL_SWAP) return;
  if (activity) state.mainLastActivity = Date.now();
  if (resetFailures) { state.mainFailures = 0; state.mainPaused = false; state.mainError = ''; }
  if (mainOperationLocked() || !mainVisible() || !mainRecentlyActive() || !mainInputValid() || state.mainPaused) return;
  window.clearTimeout(state.mainTimer); state.mainTimer = null;
  state.mainDueAt = Date.now() + Math.max(0, delay);
  if (state.mainRunning) { state.mainQueued = true; return; }
  state.mainTimer = window.setTimeout(() => { state.mainTimer = null; void runMainPreparation(); }, Math.max(0, delay));
}
function mainActivity({ restart = false, readOnly = false } = {}) {
  if (!NORMAL_SWAP || state.approving) return;
  const wasIdle = !mainRecentlyActive(); state.mainLastActivity = Date.now();
  if (restart) invalidateMainPreparation();
  if (readOnly && quoteIsFresh() && state.mainStage !== 'paused') return;
  const needsPreparation = connection().connected && isCanonicalOrigin() && !currentTestReview();
  if ((!quoteIsFresh() || needsPreparation) && !state.mainRunning)
    scheduleMainPreparation(0, { resetFailures: restart || wasIdle });
}
function syncMainVisibility() {
  if (!NORMAL_SWAP || state.approving) return;
  const visible = mainVisible(), previous = state.mainWasVisible;
  state.mainWasVisible = visible;
  if (!visible || !mainRecentlyActive()) {
    if (state.mainStage !== 'paused') {
      if (state.mainTimer != null || state.mainRunning || currentTestReview())
        invalidateMainPreparation({ resetFailures: false, clear: false });
      state.mainStage = 'paused'; updateControls();
    }
    return;
  }
  if (previous === false) mainActivity({ restart: true });
}
async function runMainPreparation() {
  if (!NORMAL_SWAP || state.mainRunning || state.connecting || mainOperationLocked()
    || !mainVisible() || !mainRecentlyActive() || !mainInputValid() || state.mainPaused) return;
  const generation = state.mainGeneration, request = currentRequest();
  const starting = { wallet: window.currentWallet, account: window.currentAccount, fingerprint: walletContextFingerprint() };
  const current = () => generation === state.mainGeneration && requestMatchesInput(request)
    && starting.wallet === window.currentWallet && starting.account === window.currentAccount
    && starting.fingerprint === walletContextFingerprint() && mainVisible() && mainRecentlyActive() && !mainOperationLocked();
  state.mainRunning = true; state.mainQueued = false; state.mainStage = 'quoting'; state.mainError = '';
  let nextDelay = null;
  updateControls();
  try {
    await requestQuote(null, { automatic: true });
    if (!current()) return;
    if (!quoteIsFresh() || !selectedPlan()) throw new Error(state.quote?.reason || elements.quoteStatus.textContent || 'A fresh route is unavailable.');
    if (connection().connected && isCanonicalOrigin()) {
      state.mainStage = 'preparing'; updateControls();
      await simulateSwap({ allowLiveReview: true, automatic: true });
      if (!current()) return;
      if (!currentTestReview()) throw new Error(state.testError || elements.simulationStatus.textContent || 'The swap could not be checked.');
      state.mainStage = 'ready';
    } else state.mainStage = 'quoted';
    state.mainFailures = 0; state.mainError = ''; state.mainPaused = false;
    nextDelay = Math.max(1000, Date.parse(state.quote.expiresAt) - Date.now() - MAIN_PREPARATION.refreshAheadMs);
  } catch (error) {
    if (!current()) return;
    state.mainFailures += 1; state.mainStage = 'error';
    state.mainError = error.message || 'The swap could not be checked.';
    clearSimulation();
    nextDelay = MAIN_PREPARATION.retryDelays[state.mainFailures - 1] ?? null;
    state.mainPaused = nextDelay === null;
    setStatus(elements.quoteStatus, state.mainPaused ? `${state.mainError} Refresh the quote to try again.`
      : `${state.mainError} Trying again shortly.`, 'error');
  } finally {
    state.mainRunning = false;
    if (generation !== state.mainGeneration) {
      if (state.mainQueued) scheduleMainPreparation(Math.max(0, state.mainDueAt - Date.now()));
    } else if (nextDelay != null) scheduleMainPreparation(nextDelay);
    updateControls();
  }
}

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}

function setStatus(element, text, tone = '') { element.textContent = text; element.dataset.tone = tone; }

function normalizeType(value) {
  const [address, ...parts] = String(value || '').split('::');
  return `0x${address.replace(/^0x/i, '').replace(/^0+/, '').toLowerCase() || '0'}::${parts.join('::')}`;
}

function symbol(type) {
  if (normalizeType(type) === normalizeType(SUI)) return 'SUI';
  if (normalizeType(type) === normalizeType(TREE)) return 'TREE';
  return String(type || '').split('::').at(-1) || 'tokens';
}

function coinConfig() {
  return state.direction === 'buy'
    ? { tokenIn: SUI, tokenOut: TREE, decimalsIn: 9, decimalsOut: 6 }
    : { tokenIn: TREE, tokenOut: SUI, decimalsIn: 6, decimalsOut: 9 };
}

function integer(value, allowZero = false) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) throw new Error('The quote contains an invalid token amount.');
  const amount = BigInt(value);
  if ((!allowZero && amount === 0n) || amount > MAX_U64) throw new Error('The quote contains an unsupported token amount.');
  return amount;
}

function parseAmount(text, decimals) {
  const value = String(text || '').trim().replace(/,/g, '').replace(/^\./, '0.');
  if (!/^\d+(?:\.\d*)?$/.test(value)) throw new Error('Enter a positive amount using numbers and a decimal point.');
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > decimals) throw new Error(`${symbol(coinConfig().tokenIn)} supports up to ${decimals} decimal places.`);
  const amount = BigInt(`${whole}${fraction.padEnd(decimals, '0')}`);
  if (amount <= 0n) throw new Error('Enter an amount greater than zero.');
  if (amount > MAX_U64) throw new Error('This amount exceeds the supported transaction size.');
  return amount.toString();
}

function currentRequest() {
  const config = coinConfig();
  const amountIn = parseAmount(elements.amountInput.value, config.decimalsIn);
  if (NORMAL_SWAP && BigInt(amountIn) > (state.direction === 'buy' ? 1_000_000_000_000_000_000n : 1_000_000_000_000_000n))
    throw new Error('This amount exceeds the supported quote size. Enter a smaller amount.');
  return { ...config, amountIn, slippageBps: SLIPPAGE_BPS };
}

function requestMatchesInput(request) {
  try {
    const current = currentRequest();
    return current.amountIn === request.amountIn && normalizeType(current.tokenIn) === normalizeType(request.tokenIn)
      && normalizeType(current.tokenOut) === normalizeType(request.tokenOut);
  } catch { return false; }
}

function formatAmount(value, decimals, maximumFractionDigits = decimals) {
  try {
    let raw = BigInt(value); const negative = raw < 0n; if (negative) raw = -raw;
    const scale = 10n ** BigInt(decimals), whole = (raw / scale).toLocaleString('en-US');
    const fraction = (raw % scale).toString().padStart(decimals, '0').slice(0, maximumFractionDigits).replace(/0+$/, '');
    if (raw > 0n && raw < scale && !fraction && maximumFractionDigits < decimals)
      return `${negative ? '−' : ''}<0.${'0'.repeat(Math.max(0, maximumFractionDigits - 1))}1`;
    return `${negative ? '−' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
  } catch { return 'Unavailable'; }
}

function sharePercent(part, total) {
  return (Number(BigInt(part) * 10_000n / BigInt(total)) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function connection() {
  try {
    const current = window.getWalletConnectionState?.();
    if (current?.connected && /^0x[0-9a-f]{64}$/i.test(current.address)) return { ...current, address: current.address.toLowerCase() };
  } catch { /* Quotes are available without a wallet. */ }
  return { connected: false, address: null, name: null };
}

function shortAddress(address) { return `${address.slice(0, 6)}…${address.slice(-4)}`; }

function mainBalanceReady() {
  return NORMAL_SWAP && state.balances && state.balanceOwner === connection().address
    && state.balanceFingerprint === walletContextFingerprint();
}
function spendableMainInput() {
  if (!mainBalanceReady()) return 0n;
  if (state.direction === 'sell') return state.balances.treeCoin;
  const reserve = SUI_GAS_RESERVE + (elements.mainReserveNftree?.checked ? NFTREE_RESERVE : 0n);
  return state.balances.sui > reserve ? state.balances.sui - reserve : 0n;
}
function mainBalanceProblem({ requireLoaded = false, gasBudget = SUI_GAS_RESERVE } = {}) {
  if (!NORMAL_SWAP || !connection().connected) return '';
  if (!mainBalanceReady()) return requireLoaded ? 'Wallet balances could not be checked. Refresh the quote and try again.' : '';
  let request; try { request = currentRequest(); } catch { return ''; }
  const input = BigInt(request.amountIn), buying = request.tokenIn === SUI;
  if (!buying && input > state.balances.treeCoin) return input > state.balances.tree
    ? 'Insufficient TREE balance for this swap.'
    : `Only ${formatAmount(state.balances.treeCoin, 6)} TREE is available to this swapper. TREE held in your address balance is not supported.`;
  const gas = BigInt(gasBudget) > SUI_GAS_RESERVE ? BigInt(gasBudget) : SUI_GAS_RESERVE;
  const nft = buying && elements.mainReserveNftree?.checked ? NFTREE_RESERVE : 0n;
  if (state.balances.sui < (buying ? input : 0n) + gas + nft)
    return nft ? 'Keep 25 SUI plus gas available for NFTree, or adjust the reserve option.'
      : 'Insufficient SUI balance for the swap and gas reserve.';
  return '';
}
function usdLabel(raw, decimals, price) {
  if (!price || raw == null) return '—';
  const value = Number(raw) / 10 ** decimals * price;
  if (!Number.isFinite(value) || value <= 0) return '—';
  return value < .01 ? '<$0.01' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}
function renderMainBalances() {
  if (!NORMAL_SWAP || state.approving) return;
  const ready = mainBalanceReady(), buying = state.direction === 'buy';
  elements.mainInputBalance.textContent = ready
    ? `Balance ${formatAmount(buying ? state.balances.sui : state.balances.tree, buying ? 9 : 6, buying ? 4 : 2)}` : 'Balance —';
  elements.mainOutputBalance.textContent = ready
    ? `Balance ${formatAmount(buying ? state.balances.tree : state.balances.sui, buying ? 6 : 9, buying ? 2 : 4)}` : 'Balance —';
  elements.mainReserveRow.hidden = !buying;
  elements.mainMax.disabled = !ready || state.balancesLoading || !mainCanEdit();
  let input; try { input = currentRequest().amountIn; } catch { input = null; }
  const plan = quoteIsFresh() ? selectedPlan() : null;
  elements.mainInputUsd.textContent = usdLabel(input, buying ? 9 : 6, buying ? state.pricesUsd.sui : state.pricesUsd.tree);
  elements.mainOutputUsd.textContent = usdLabel(plan?.amountOut, buying ? 6 : 9, buying ? state.pricesUsd.tree : state.pricesUsd.sui);
  const problem = mainBalanceProblem();
  const availability = ready && !buying && state.balances.tree > state.balances.treeCoin
    ? `${formatAmount(state.balances.treeCoin, 6)} TREE is available to swap. TREE held in your address balance is not supported.` : '';
  setStatus(elements.mainBalanceNotice, problem || state.balanceError || (state.balancesLoading ? 'Checking wallet balances…' : availability), problem || state.balanceError ? 'error' : '');
}
async function loadMainBalances() {
  if (!NORMAL_SWAP) return;
  const owner = connection().address, fingerprint = walletContextFingerprint(), requestId = ++state.balanceRequest;
  state.balanceError = ''; state.balancesLoading = Boolean(owner);
  if (!owner) { state.balances = null; state.balanceOwner = null; renderMainBalances(); return; }
  renderMainBalances();
  try {
    let client = window.initSuiClient?.();
    if (!client?.core?.getBalance) {
      const { SuiGrpcClient } = await loadTestModules();
      client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
    }
    const [sui, tree] = await Promise.all([
      client.core.getBalance({ owner, coinType: SUI, signal: AbortSignal.timeout(15000) }),
      client.core.getBalance({ owner, coinType: TREE, signal: AbortSignal.timeout(15000) }),
    ]);
    if (requestId !== state.balanceRequest || owner !== connection().address || fingerprint !== walletContextFingerprint()) return;
    const balances = { sui: integer(sui?.balance?.balance, true), tree: integer(tree?.balance?.balance, true),
      treeCoin: integer(tree?.balance?.coinBalance, true) };
    if (balances.treeCoin > balances.tree) throw new Error('The returned TREE balances are inconsistent.');
    state.balances = balances; state.balanceOwner = owner; state.balanceFingerprint = fingerprint;
  } catch {
    if (requestId !== state.balanceRequest || owner !== connection().address) return;
    state.balances = null; state.balanceOwner = null;
    state.balanceError = 'Wallet balances are unavailable. Review checks them again before any wallet approval.';
  } finally {
    if (requestId === state.balanceRequest) { state.balancesLoading = false; renderMainBalances(); updateControls(); }
  }
}
async function loadMainPrices() {
  if (!NORMAL_SWAP) return;
  try {
    const response = await fetch('/api/tree-v3-overview', { cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Price unavailable');
    const value = await response.json(), positive = n => Number.isFinite(Number(n)) && Number(n) > 0 ? Number(n) : null;
    const sui = positive(value?.market?.suiUsd), ratio = positive(value?.pool?.priceSuiPerTree ?? value?.market?.priceSuiPerTree);
    state.pricesUsd = { sui, tree: positive(value?.market?.treeUsd) ?? (sui && ratio ? sui * ratio : null) };
  } catch { state.pricesUsd = { sui: null, tree: null }; }
  renderMainBalances();
}
async function useMainMax() {
  if (!NORMAL_SWAP || !mainCanEdit()) return;
  const starting = { direction: state.direction, value: elements.amountInput.value, revision: state.formRevision,
    wallet: window.currentWallet, account: window.currentAccount, fingerprint: walletContextFingerprint() };
  await loadMainBalances();
  if (!mainBalanceReady() || !mainCanEdit() || starting.direction !== state.direction
    || starting.value !== elements.amountInput.value || starting.revision !== state.formRevision
    || starting.wallet !== window.currentWallet || starting.account !== window.currentAccount
    || starting.fingerprint !== walletContextFingerprint()) return;
  const amount = spendableMainInput();
  elements.amountInput.value = amount > 0n ? formatAmount(amount, coinConfig().decimalsIn).replace(/,/g, '') : '';
  queueQuote(); renderMainBalances();
}

function isBuyQuote(quote) {
  return normalizeType(quote?.tokenIn) === normalizeType(SUI) && normalizeType(quote?.tokenOut) === normalizeType(TREE);
}
function matchesPolicy(policy, expected) {
  return policy && typeof policy === 'object' && !Array.isArray(policy)
    && Object.keys(policy).length === Object.keys(expected).length
    && Object.entries(expected).every(([key, value]) => Array.isArray(value)
      ? Array.isArray(policy[key]) && policy[key].length === value.length && value.every((item, index) => policy[key][index] === item)
      : policy[key] === value);
}
function currentGasComparison() {
  const comparison = state.gasComparison, context = state.gasComparisonContext;
  if (!(comparison && context && context.quote === state.quote && quoteIsFresh()
    && context.sourceKey === JSON.stringify(state.quote)
    && comparison.owner === connection().address?.toLowerCase() && context.version === state.simulationVersion
    && context.wallet === window.currentWallet && context.account === window.currentAccount
    && context.origin === window.location?.origin && context.fingerprint === walletContextFingerprint()
    && Date.now() < Date.parse(comparison.summary?.expiresAt))) return null;
  try {
    if (!matchesPolicy(state.quote.policy, NORMAL_SWAP ? { ...POLICY, previewOnly: false } : POLICY)) return null;
    validatePlan(comparison.plan, state.quote, state.quote);
    return comparison;
  } catch { return null; }
}
function selectedPlan() { return currentGasComparison()?.plan ?? state.quote?.selectedPlan ?? null; }
function quoteIsFresh() { return Boolean(state.quote && Date.now() < Date.parse(state.quote.expiresAt) && requestMatchesInput(state.quote)); }

function isCanonicalOrigin() { return window.location?.origin === TEST_ORIGIN; }
function testExecutionFor(request) {
  if (NORMAL_SWAP && request && ((request.tokenIn === SUI && request.tokenOut === TREE)
    || (request.tokenIn === TREE && request.tokenOut === SUI))) {
    try { integer(request.amountIn); } catch { return null; }
    return { id: request.tokenIn === SUI ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1', chain: 'sui:mainnet',
      tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn,
      requiredPoolIds: [...REQUIRED_POOLS], requiresWalletApproval: true };
  }
  if (request?.tokenIn === SUI && request.tokenOut === TREE && request.amountIn === TEST_BUY_AMOUNT) return TEST_BUY_EXECUTION;
  if (request?.tokenIn === TREE && request.tokenOut === SUI && request.amountIn === TEST_AMOUNT) return TEST_EXECUTION;
  return null;
}
function isTestAmount() {
  try { return Boolean(testExecutionFor(currentRequest())); }
  catch { return false; }
}
function isTestPlanEligible() {
  if (!isTestAmount() || !quoteIsFresh()) return false;
  const plan = selectedPlan();
  if (!plan || plan.legs.length < POLICY.minParallelLegs || plan.legs.length > MAX_ROUTES
    || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split')) return false;
  if (!hasRequiredPools(plan)) return false;
  const cetus = plan.legs.find(leg => leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === CETUS_POOL);
  try { return Boolean(cetus && integer(cetus.amountIn) * 10_000n >= integer(plan.amountIn) * 500n
    && integer(cetus[plan.tokenIn === SUI ? 'amountIn' : 'amountOut']) >= BigInt(POLICY.minVisibleSui)); } catch { return false; }
}
function testBusy() { return state.preparing || state.approving || state.reconciling || state.checkingReviewBalance; }
function unresolvedAttempt() { return state.testPending?.status === 'pending'; }

function getTestContext() {
  const current = connection(), wallet = window.currentWallet, account = window.currentAccount;
  const liveAccount = wallet?.accounts?.find(item => item?.address?.toLowerCase() === current.address);
  const mainnet = list => Array.isArray(list) && list.includes('sui:mainnet');
  return { connected: Boolean(current.connected && wallet && account?.address?.toLowerCase() === current.address && liveAccount
      && mainnet(wallet.chains) && mainnet(account.chains) && mainnet(liveAccount.chains)),
    owner: current.address?.toLowerCase() || null, wallet, account, chain: 'sui:mainnet', origin: window.location?.origin,
    version: state.simulationVersion };
}

let watchedWallet = null, watchedAccount = null, watchedSignMethod = null, walletUnsubscribe = null, walletFingerprint = '';
function walletContextFingerprint() {
  const wallet = window.currentWallet, account = window.currentAccount;
  const metadata = item => [item?.address, item?.chains || [], item?.features || [],
    item?.publicKey ? Array.from(item.publicKey) : []];
  return JSON.stringify([connection().address, wallet?.version, wallet?.chains || [], metadata(account),
    (wallet?.accounts || []).map(metadata), wallet?.features?.['sui:signTransaction']?.version,
    wallet?.features?.['sui:signTransactionBlock']?.version]);
}
function walletContextChanged() {
  if (NORMAL_SWAP) {
    if (state.approving) {
      // Preserve the exact in-flight review, but revoke its session revision on
      // an observed wallet change even when that change is later reversed.
      state.simulationVersion += 1;
      return;
    }
    invalidateMainPreparation(); renderQuote(); updateControls();
    scheduleMainPreparation(MAIN_PREPARATION.settleMs, { activity: true });
    if (!state.mainRunning) void loadMainBalances();
  } else { clearSimulation(); renderQuote(); updateControls(); }
}
function watchWalletContext() {
  const wallet = window.currentWallet || null;
  const account = window.currentAccount || null;
  const signMethod = wallet?.features?.['sui:signTransaction']?.signTransaction
    || wallet?.features?.['sui:signTransactionBlock']?.signTransactionBlock || null;
  const replaced = wallet !== watchedWallet || account !== watchedAccount || signMethod !== watchedSignMethod;
  watchedAccount = account; watchedSignMethod = signMethod;
  if (wallet !== watchedWallet) {
    try { walletUnsubscribe?.(); } catch { /* A disconnected wallet may already have removed its listener. */ }
    watchedWallet = wallet; walletUnsubscribe = null;
    try { walletUnsubscribe = wallet?.features?.['standard:events']?.on?.('change', () => {
      if (NORMAL_SWAP) watchWalletContext();
      else { walletFingerprint = walletContextFingerprint(); walletContextChanged(); }
    }); } catch { /* Synchronous account validation still runs before every live action. */ }
  }
  const next = walletContextFingerprint();
  if ((walletFingerprint && walletFingerprint !== next) || (NORMAL_SWAP && replaced)) walletContextChanged();
  walletFingerprint = next;
}

function isVisibleLeg(leg) {
  return leg.type === 'direct' && ((leg.venue === 'cetus' && leg.pairId === CETUS_POOL)
    || (leg.venue === 'turbos' && leg.pairId === TURBOS_POOL));
}

function hasRequiredPools(plan) {
  return Array.isArray(plan?.legs) && REQUIRED_POOLS.every((pool, index) => plan.legs.some(leg =>
    leg.type === 'direct' && leg.pairId === pool && leg.venue === REQUIRED_VENUES[index]
    && leg.executionKind === REQUIRED_KINDS[index] && leg.hops == null
    && normalizeType(leg.tokenIn) === normalizeType(plan.tokenIn) && normalizeType(leg.tokenOut) === normalizeType(plan.tokenOut)
    && Array.isArray(leg.poolIds) && leg.poolIds.length === 1 && leg.poolIds[0] === pool
    && typeof leg.amountIn === 'string' && /^\d+$/.test(leg.amountIn) && BigInt(leg.amountIn) > 0n));
}

function validatePlan(plan, quote, request) {
  if (!plan || !['direct', 'split'].includes(plan.type) || !Array.isArray(plan.legs)
    || !plan.legs.length || plan.legs.length > MAX_ROUTES || (plan.type === 'direct') !== (plan.legs.length === 1))
    throw new Error('The quote has no complete automatic route.');
  if (plan.legs.length < POLICY.minParallelLegs || !hasRequiredPools(plan))
    throw new Error('Every TREE swap must include Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Refresh the quote.');
  if (normalizeType(plan.tokenIn) !== normalizeType(request.tokenIn) || normalizeType(plan.tokenOut) !== normalizeType(request.tokenOut)
    || integer(plan.amountIn) !== integer(request.amountIn)) throw new Error('The route does not match the requested trade.');
  if (plan.slippageBps !== request.slippageBps) throw new Error('The route changed the requested slippage tolerance.');
  if (plan.minVisibleBps !== POLICY.minVisibleBps) throw new Error('The route changed the automatic participation rule.');
  if (plan.generatedAt !== quote.generatedAt || plan.expiresAt !== quote.expiresAt) throw new Error('The route freshness does not match the quote.');
  const output = integer(plan.amountOut), minimum = integer(plan.minAmountOut);
  if (minimum > output) throw new Error('The quote has an invalid minimum output.');
  const sum = field => plan.legs.reduce((total, leg) => total + integer(leg[field]), 0n);
  if (sum('amountIn') !== integer(plan.amountIn) || sum('amountOut') !== output || sum('minAmountOut') !== minimum)
    throw new Error('The route amounts do not add up to the quoted trade.');
  const usedPools = new Set();
  for (const leg of plan.legs) {
    if (!['direct', 'multi-hop'].includes(leg.type)
      || normalizeType(leg.tokenIn) !== normalizeType(request.tokenIn) || normalizeType(leg.tokenOut) !== normalizeType(request.tokenOut))
      throw new Error('A route uses an unexpected token pair.');
    if (!Number.isFinite(leg.feePercent) || leg.feePercent < 0 || leg.feePercent > 100
      || !Number.isFinite(leg.priceImpactPercent) || leg.priceImpactPercent < 0 || leg.priceImpactPercent > 5)
      throw new Error('A route has invalid fee or price-impact information.');
    if (!Array.isArray(leg.poolIds) || !leg.poolIds.length || !leg.poolIds.includes(leg.pairId)) throw new Error('A route is missing its pool identity.');
    for (const pool of leg.poolIds) {
      if (!/^0x[0-9a-f]{64}$/.test(pool) || usedPools.has(pool)) throw new Error('The route has an invalid or overlapping pool.');
      usedPools.add(pool);
    }
    const legOutput = integer(leg.amountOut);
    if (integer(leg.minAmountOut) !== legOutput - legOutput * BigInt(request.slippageBps) / 10_000n)
      throw new Error('A route minimum does not match the requested slippage tolerance.');
  }
  const visibleLegs = plan.legs.filter(isVisibleLeg);
  const visibleInput = visibleLegs.reduce((total, leg) => total + integer(leg.amountIn), 0n);
  const visibleSui = visibleLegs.reduce((total, leg) => total + integer(leg[request.tokenIn === SUI ? 'amountIn' : 'amountOut']), 0n);
  if (visibleInput !== integer(plan.visibleAmountIn, true) || visibleInput * 10_000n < integer(plan.amountIn) * BigInt(POLICY.minVisibleBps)
    || visibleSui < BigInt(POLICY.minVisibleSui)) throw new Error('The quote does not satisfy TREE pool participation.');
  if (output * 10_000n < integer(quote.baselineAmountOut) * BigInt(10_000 - POLICY.maxOutputLossBps))
    throw new Error('The automatic route exceeds the permitted output difference.');
}

function validateQuote(quote, request, { walletTest = false, walletSwap = NORMAL_SWAP } = {}) {
  const walletQuote = walletTest || walletSwap;
  if (!quote || quote.schemaVersion !== (walletSwap ? 4 : walletTest ? 3 : 2)
    || quote.mode !== (walletSwap ? 'wallet-swap' : walletTest ? 'wallet-test' : 'automatic') || !['ok', 'unavailable'].includes(quote.status)
    || !Array.isArray(quote.coverage) || !Array.isArray(quote.warnings)) throw new Error('The quote service returned an unsupported response.');
  if (normalizeType(quote.tokenIn) !== normalizeType(request.tokenIn) || normalizeType(quote.tokenOut) !== normalizeType(request.tokenOut)
    || quote.amountIn !== request.amountIn || quote.decimalsIn !== request.decimalsIn || quote.decimalsOut !== request.decimalsOut
    || quote.slippageBps !== request.slippageBps) throw new Error('The returned quote does not match your input and slippage. Please refresh.');
  const expectedPolicy = walletQuote ? { ...POLICY, previewOnly: false } : POLICY;
  if (!matchesPolicy(quote.policy, expectedPolicy))
    throw new Error('The quote changed the automatic routing policy.');
  const execution = walletQuote ? testExecutionFor(request) : null;
  if (walletQuote && (!execution || !matchesPolicy(quote.execution, execution)))
    throw new Error(walletSwap ? 'The wallet quote must match the exact tokens, amount and four required pools.'
      : 'The live test quote must match the exact 1 SUI buy or 10,000 TREE sell.');
  const generated = Date.parse(quote.generatedAt), expires = Date.parse(quote.expiresAt);
  if (typeof quote.generatedAt !== 'string' || typeof quote.expiresAt !== 'string' || !Number.isFinite(generated) || !Number.isFinite(expires)
    || expires <= generated || generated > Date.now() + 5000 || expires - generated > 30_000)
    throw new Error('The quote has an invalid freshness window.');
  if (quote.baselineAmountOut !== null) integer(quote.baselineAmountOut);
  if (quote.coverage.length > 12 || quote.coverage.some(item => !item || !['available', 'unavailable'].includes(item.status)
    || !Array.isArray(item.poolIds)) || quote.warnings.length > 20 || quote.warnings.some(value => typeof value !== 'string'))
    throw new Error('The quote contains invalid pool availability.');
  const search = quote.search;
  if (!search || typeof search.method !== 'string' || !search.method.trim() || search.method.length > 160
    || search.maxParallelLegs !== MAX_ROUTES || search.globalOptimumClaimed !== false
    || !Array.isArray(search.sampledInputBps) || !search.sampledInputBps.length || search.sampledInputBps.length > 20
    || search.sampledInputBps.some((value, index, values) => !Number.isInteger(value) || value < 500 || value > 10_000
      || value % 500 !== 0 || (index > 0 && value <= values[index - 1])))
    throw new Error('The quote contains unsupported routing search information.');
  if (quote.status === 'ok') {
    validatePlan(quote.selectedPlan, quote, request);
    if (!walletTest) {
      if (!Array.isArray(quote.gasCandidates) || !quote.gasCandidates.length || quote.gasCandidates.length > 8)
        throw new Error('The quote is missing its four-pool candidates. Refresh the quote.');
      for (const plan of quote.gasCandidates) validatePlan(plan, quote, request);
    }
    if (walletQuote) {
      const plan = quote.selectedPlan;
      const cetus = plan.legs.find(leg => leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === CETUS_POOL);
      if (plan.legs.length < POLICY.minParallelLegs || plan.legs.length > MAX_ROUTES
        || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split') || !cetus
        || integer(cetus.amountIn) * 10_000n < integer(plan.amountIn) * 500n
        || integer(cetus[request.tokenIn === SUI ? 'amountIn' : 'amountOut']) < BigInt(POLICY.minVisibleSui))
        throw new Error('The swap needs all four required pools with meaningful direct Cetus TREE/SUI participation.');
    }
  }
  else if (quote.selectedPlan !== null || typeof quote.reason !== 'string' || !quote.reason.trim())
    throw new Error('The quote does not describe why the route is unavailable.');
  return quote;
}

function poolDetails(poolIds) {
  const valid = [...new Set(poolIds.filter(id => /^0x[0-9a-f]{64}$/i.test(id)))];
  if (!valid.length) return null;
  const details = node('details', 'leg-pools'); details.append(node('summary', '', 'Pool identifiers'));
  for (const pool of valid) details.append(node('code', '', pool));
  return details;
}

function renderAllocation() {
  elements.allocationDetails.replaceChildren();
  const plan = selectedPlan();
  if (!plan || !quoteIsFresh()) {
    elements.allocationDetails.append(node('p', 'empty-copy', state.quote?.reason || 'A fresh route is required.'));
    return;
  }
  const summary = node('div', 'allocation-summary');
  summary.append(node('span', '', 'One proposed transaction'), node('strong', '', `${formatAmount(plan.amountIn, state.quote.decimalsIn)} ${symbol(plan.tokenIn)}`));
  elements.allocationDetails.append(summary);
  for (const leg of plan.legs) {
    const item = node('article', 'allocation-leg'), header = node('div', 'leg-heading');
    header.append(node('h3', '', leg.venueLabel || leg.venue), node('span', 'leg-share', `${sharePercent(leg.amountIn, plan.amountIn)}%`));
    const bar = node('div', 'allocation-bar'); bar.setAttribute('aria-hidden', 'true');
    const fill = node('span'); fill.style.width = `${Number(BigInt(leg.amountIn) * 10_000n / BigInt(plan.amountIn)) / 100}%`; bar.append(fill);
    const values = node('div', 'leg-values');
    values.append(node('span', '', `${formatAmount(leg.amountIn, state.quote.decimalsIn)} ${symbol(plan.tokenIn)} → ${formatAmount(leg.amountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}`),
      node('small', '', `Minimum: ${formatAmount(leg.minAmountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}`));
    if (leg.type === 'multi-hop' && Array.isArray(leg.hops) && leg.hops.length)
      values.append(node('small', '', `Path: ${[symbol(plan.tokenIn), ...leg.hops.map(hop => symbol(hop.tokenOut))].join(' → ')}`));
    item.append(header, bar, values);
    if (isVisibleLeg(leg)) item.append(node('span', 'visibility-tag', 'Direct TREE/SUI pool'));
    const pools = poolDetails(leg.poolIds); if (pools) item.append(pools);
    elements.allocationDetails.append(item);
  }
}

function renderCoverage() {
  elements.coverageList.replaceChildren();
  for (const coverage of state.quote?.coverage || []) {
    const item = node('li', 'coverage-item'), header = node('div', 'coverage-topline');
    const available = coverage.status === 'available';
    header.append(node('strong', '', coverage.label || coverage.venue), node('span', `coverage-state${available ? ' available' : ''}`, available ? 'Available' : 'Unavailable'));
    item.append(header);
    if (coverage.reason) item.append(node('p', '', coverage.reason));
    const pools = poolDetails(coverage.poolIds); if (pools) item.append(pools);
    elements.coverageList.append(item);
  }
  elements.quoteWarnings.replaceChildren();
  const warnings = state.quote?.warnings || []; elements.quoteWarnings.hidden = !warnings.length;
  if (warnings.length) { const list = node('ul'); for (const warning of warnings) list.append(node('li', '', warning)); elements.quoteWarnings.append(list); }
}

function currentMeasurement() {
  const measurement = state.measurement;
  return measurement?.quote === state.quote && measurement.plan === selectedPlan() && measurement.owner === connection().address
    && measurement.version === state.simulationVersion && quoteIsFresh() ? measurement : null;
}

function renderQuote() {
  if (NORMAL_SWAP && state.approving) return;
  if (state.gasComparison && !currentGasComparison()) clearSimulation();
  const plan = quoteIsFresh() ? selectedPlan() : null;
  const comparison = currentGasComparison();
  const review = currentTestReview(), measurement = currentMeasurement();
  const measuredOutput = review?.expectedAmountOut ?? measurement?.result.amountOut;
  elements.outputLabel.textContent = NORMAL_SWAP ? 'You receive' : measuredOutput == null ? 'You receive · estimated' : 'You receive · simulated';
  elements.expectedOutput.textContent = plan ? formatAmount(measuredOutput ?? plan.amountOut, state.quote.decimalsOut) : '—';
  elements.minimumReceived.textContent = plan ? `${formatAmount(plan.minAmountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}` : '—';
  const measuredGas = review?.gasEstimate ?? measurement?.result.gasCost;
  elements.networkCost.textContent = measuredGas == null ? NORMAL_SWAP ? connection().connected ? 'Checking…' : 'Connect wallet to estimate'
    : connection().connected ? 'Estimate with simulation' : 'Compare after wallet connection' : `${formatAmount(measuredGas, 9)} SUI`;
  elements.networkCost.title = measuredGas != null && BigInt(measuredGas) < 0n ? 'This simulation includes a net storage rebate.' : '';
  elements.routeCaption.textContent = plan ? `${plan.legs.length} ${plan.legs.length === 1 ? 'route selected' : 'routes selected'} across TREE liquidity` : state.loading ? 'Finding your route…' : state.expired ? 'Refresh for a current quote' : 'A current quote is required';
  elements.routeDetails.hidden = NORMAL_SWAP ? false : !quoteIsFresh();
  elements.routeExplanation.hidden = !plan;
  elements.routeSummary.textContent = plan ? NORMAL_SWAP ? `${plan.legs.length} routes` : `${plan.legs.length} selected · ${new Set((state.quote.coverage || []).flatMap(item => item.poolIds).filter(id => /^0x[0-9a-f]{64}$/i.test(id))).size} pools checked`
    : NORMAL_SWAP ? state.loading ? 'Updating…' : 'Awaiting quote' : 'Availability';
  if (plan) elements.routeExplanation.textContent = `Every swap includes the direct TREE/SUI pools on Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Both Aftermath paths are considered and may receive an additional allocation. Only these selected routes receive an allocation. Pool fees are included.${comparison ? ' Network cost is included in this wallet’s candidate comparison.' : NORMAL_SWAP ? ' Connect a wallet to compare network costs.' : ' Connect a wallet and simulate to compare network costs.'}${state.quote.search.complete === false ? ' Some quote checks did not finish; the allocation search is incomplete.' : ''}`;
  elements.gasComparisonSummary.hidden = !comparison;
  elements.gasComparisonSummary.textContent = comparison ? gasComparisonText(comparison) : '';
  renderAllocation(); renderCoverage(); renderMainBalances(); renderMainComparison();
}

function clearSimulation() {
  if (NORMAL_SWAP && state.approving) return;
  state.gasRequestController?.abort(); state.gasRequestController = null;
  state.gasComparison = null; state.gasComparisonContext = null;
  state.measurement = null; state.simulationOwner = null; state.simulationVersion += 1;
  invalidateTestReview();
  elements.simulationResult.replaceChildren(); elements.simulationResult.hidden = true;
  setStatus(elements.simulationStatus, '');
}

function clearQuote() {
  if (NORMAL_SWAP && state.approving) return;
  state.requestController?.abort(); state.requestController = null; state.requestId += 1;
  window.clearTimeout(state.quoteTimer); state.quoteTimer = null;
  state.loading = false; state.quote = null; state.expired = false; clearSimulation();
  elements.quoteFreshness.textContent = 'Awaiting quote'; delete elements.quoteFreshness.dataset.state;
  renderQuote(); updateControls();
}

function updateControls() {
  const wallet = connection();
  if (!state.approving && state.simulationOwner && state.simulationOwner !== wallet.address) { clearSimulation(); renderQuote(); }
  const liveBusy = testBusy(), pending = unresolvedAttempt();
  const busy = state.loading || state.simulating || state.connecting || liveBusy;
  const editLocked = NORMAL_SWAP ? mainOperationLocked() : state.simulating || liveBusy;
  elements.walletButton.disabled = state.connecting || editLocked;
  elements.walletButton.textContent = state.connecting ? 'Opening wallet…' : wallet.connected ? `${wallet.name || 'Wallet'} · ${shortAddress(wallet.address)}` : 'Connect wallet';
  elements.walletButton.title = wallet.connected ? wallet.address : 'Use the existing TREE wallet connection';
  elements.amountInput.disabled = editLocked;
  elements.buyDirection.disabled = editLocked; elements.sellDirection.disabled = editLocked;
  for (const button of elements.amountPresets.querySelectorAll('button')) button.disabled = editLocked;
  elements.quoteButton.disabled = NORMAL_SWAP ? editLocked : state.loading || state.simulating || liveBusy;
  let validInput = true; try { currentRequest(); } catch { validInput = false; }
  const fresh = quoteIsFresh(), available = fresh && selectedPlan();
  const liveEligible = isCanonicalOrigin() && isTestPlanEligible();
  const balanceProblem = NORMAL_SWAP && validInput ? mainBalanceProblem() : '';
  if (elements.mainReserveNftree) elements.mainReserveNftree.disabled = editLocked;
  if (NORMAL_SWAP) {
    const review = currentTestReview(), preparing = state.mainRunning || state.loading || state.simulating || state.checkingReviewBalance || state.preparing;
    const paused = state.mainPaused || state.mainStage === 'paused';
    elements.simulateButton.hidden = false;
    elements.simulateButton.disabled = state.approving || state.reconciling || state.connecting
      || (!pending && (!validInput || Boolean(balanceProblem) || Boolean(state.testLoadError)
        || (wallet.connected && (!isCanonicalOrigin() || (preparing || (!review && !paused))))));
    elements.simulateButton.textContent = state.approving ? 'Confirm in wallet' : state.reconciling ? 'Checking confirmation…'
      : pending ? 'Check confirmation' : state.connecting ? 'Connecting…' : !wallet.connected ? 'Connect wallet'
      : !validInput ? 'Enter an amount' : balanceProblem ? 'Insufficient balance' : !isCanonicalOrigin() ? 'Preview only'
      : preparing ? 'Preparing swap…' : paused ? 'Refresh quote' : review ? 'Swap' : 'Preparing swap…';
    elements.simulationHint.textContent = pending ? 'Checking your submitted swap.'
      : state.approving ? 'Confirm this swap in your wallet.' : '';
    elements.modeBadge.textContent = isCanonicalOrigin() ? 'Automatic routing' : 'Preview';
    elements.previewNote.textContent = '';
    renderMainBalances(); renderTestState();
    return;
  }
  elements.simulateButton.disabled = busy || (!pending && (!validInput || Boolean(fresh && !available) || Boolean(balanceProblem))) || Boolean(liveEligible && state.testLoadError);
  elements.simulateButton.hidden = Boolean(currentTestReview() && !liveBusy && !pending);
  elements.simulateButton.textContent = state.approving ? 'Waiting for wallet…' : state.checkingReviewBalance ? 'Checking balances…'
    : state.preparing ? NORMAL_SWAP ? 'Preparing swap…' : 'Preparing test swap…'
    : state.reconciling ? 'Checking confirmation…' : pending ? 'Check confirmation'
    : state.simulating ? 'Simulating swap…' : state.connecting ? 'Opening wallet…'
    : state.loading ? 'Finding route…' : !validInput ? 'Enter an amount' : !fresh ? state.expired ? 'Refresh quote' : 'Get quote'
      : !available ? 'Route unavailable' : balanceProblem ? 'Adjust amount or reserve' : liveEligible ? wallet.connected ? NORMAL_SWAP ? 'Review swap' : 'Review test swap' : 'Connect wallet to review'
        : wallet.connected ? 'Simulate swap' : 'Connect wallet to simulate';
  elements.simulationHint.textContent = pending ? 'A submitted swap is still being checked. Do not submit it again.'
    : NORMAL_SWAP ? 'Routing includes Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Review the amounts and network cost before approving in your wallet.'
    : liveEligible ? `Live test: ${state.direction === 'buy' ? 'buy TREE with 1 SUI' : 'sell 10,000 TREE'} across Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Review and simulation come before a separate wallet approval.`
    : isCanonicalOrigin() && isTestAmount() && available ? 'This quote supports simulation. Live approval requires all four pools and meaningful direct Cetus TREE/SUI participation.'
    : isCanonicalOrigin() ? 'Live tests support a 1 SUI buy or a 10,000 TREE sell. Other amounts support unsigned simulation.'
    : wallet.connected
    ? `Simulation uses ${shortAddress(wallet.address)} and needs enough balance for the swap and gas. No signature is requested.`
    : 'Preview the swap with your wallet address. No signature or payment is requested.';
  elements.modeBadge.textContent = isCanonicalOrigin() ? NORMAL_SWAP ? 'Automatic routing' : 'Limited live test' : 'Simulation only';
  elements.previewNote.textContent = NORMAL_SWAP
    ? 'Every swap includes all four required pools. Aftermath routes are available when they improve a valid allocation. Your wallet approves the final transaction.'
    : isCanonicalOrigin()
    ? 'Only the 1 SUI buy and 10,000 TREE sell tests can request approval here. Your wallet authorizes the real swap; other amounts remain simulation-only.'
    : 'This preview quotes and simulates swaps. Live test approval is available only on tree-token.xyz.';
  renderMainBalances(); renderTestState();
}

function updateFreshness() {
  if (NORMAL_SWAP && state.approving) { updateControls(); return; }
  if (!state.quote) { updateControls(); return; }
  const remaining = Math.ceil((Date.parse(state.quote.expiresAt) - Date.now()) / 1000);
  if (remaining > 0 && requestMatchesInput(state.quote)) {
    elements.quoteFreshness.textContent = `Quote valid for ${remaining}s`; elements.quoteFreshness.dataset.state = 'fresh';
  } else {
    elements.quoteFreshness.textContent = 'Quote expired'; elements.quoteFreshness.dataset.state = 'expired';
    if (!state.expired) {
      state.expired = true;
      if (NORMAL_SWAP) {
        invalidateMainPreparation({ resetFailures: false, clear: false });
        renderQuote(); scheduleMainPreparation(0);
      } else { clearSimulation(); renderQuote(); setStatus(elements.quoteStatus, 'Refresh for a current quote.'); }
    }
  }
  updateControls();
}

async function requestQuote(event, { automatic = false } = {}) {
  event?.preventDefault();
  if (NORMAL_SWAP && !automatic) {
    if (!mainCanEdit()) return;
    invalidateMainPreparation(); scheduleMainPreparation(0, { activity: true }); return;
  }
  if (state.simulating || testBusy()) return;
  let request;
  try { request = currentRequest(); }
  catch (error) { clearQuote(); elements.amountInput.setAttribute('aria-invalid', 'true'); setStatus(elements.quoteStatus, error.message, 'error'); return; }
  clearQuote(); elements.amountInput.removeAttribute('aria-invalid');
  const requestId = ++state.requestId, controller = new AbortController();
  state.requestController = controller; state.loading = true;
  const timeout = window.setTimeout(() => controller.abort(), 45_000);
  setStatus(elements.quoteStatus, 'Finding a route for your swap…', 'pending'); renderQuote(); updateControls();
  try {
    const params = new URLSearchParams({ mode: NORMAL_SWAP ? 'wallet-swap' : 'automatic', tokenIn: request.tokenIn, tokenOut: request.tokenOut,
      amountIn: request.amountIn, slippageBps: String(SLIPPAGE_BPS) });
    const response = await fetch(`${API_URL}?${params}`, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal });
    if (!response.ok) {
      let detail = ''; try { const body = await response.json(); detail = typeof body.message === 'string' ? body.message : typeof body.error === 'string' ? body.error : ''; } catch { /* Retain the HTTP status. */ }
      throw new Error(detail || `Live quotes are unavailable (${response.status}). Please try again.`);
    }
    const quote = validateQuote(await response.json(), request);
    if (requestId !== state.requestId || !requestMatchesInput(request)) return;
    state.quote = quote;
    setStatus(elements.quoteStatus, quote.selectedPlan ? '' : quote.reason, quote.selectedPlan ? '' : 'error');
    renderQuote(); updateFreshness();
  } catch (error) {
    if (requestId !== state.requestId) return;
    setStatus(elements.quoteStatus, error.name === 'AbortError' ? 'The quote request timed out. Refresh to try again.' : error.message || 'A live quote could not be obtained.', 'error');
  } finally {
    window.clearTimeout(timeout);
    if (requestId === state.requestId) { state.loading = false; state.requestController = null; renderQuote(); updateControls(); }
  }
}

function queueQuote() {
  if (NORMAL_SWAP) {
    if (!mainCanEdit()) return;
    state.formRevision += 1; invalidateMainPreparation();
    elements.amountInput.removeAttribute('aria-invalid');
    if (!elements.amountInput.value.trim()) { setStatus(elements.quoteStatus, ''); return; }
    try { currentRequest(); } catch (error) {
      elements.amountInput.setAttribute('aria-invalid', 'true'); setStatus(elements.quoteStatus, error.message, 'error'); return;
    }
    scheduleMainPreparation(MAIN_PREPARATION.settleMs, { activity: true }); updateControls(); return;
  }
  if (testBusy()) return;
  state.formRevision += 1;
  clearQuote(); elements.amountInput.removeAttribute('aria-invalid');
  if (!elements.amountInput.value.trim()) { setStatus(elements.quoteStatus, 'Enter an amount to get a quote.'); return; }
  setStatus(elements.quoteStatus, 'Updating quote…', 'pending');
  state.quoteTimer = window.setTimeout(() => { state.quoteTimer = null; void requestQuote(); }, 400);
}

function renderDirection() {
  const buying = state.direction === 'buy';
  elements.buyDirection.setAttribute('aria-pressed', String(buying)); elements.sellDirection.setAttribute('aria-pressed', String(!buying));
  elements.inputSymbol.textContent = buying ? 'SUI' : 'TREE'; elements.outputSymbol.textContent = buying ? 'TREE' : 'SUI';
  elements.inputIcon.src = buying ? '/assets/sui-token.svg' : '/assets/tree-token.png';
  elements.outputIcon.src = buying ? '/assets/tree-token.png' : '/assets/sui-token.svg';
  elements.amountInput.setAttribute('aria-label', `${buying ? 'SUI' : 'TREE'} amount to pay`);
  elements.amountPresets.replaceChildren();
  for (const amount of buying ? ['1', '10', '100'] : ['10000', '100000', '1000000']) {
    const button = node('button', '', `${Number(amount).toLocaleString('en-US')} ${buying ? 'SUI' : 'TREE'}`);
    button.type = 'button'; button.dataset.amount = amount; elements.amountPresets.append(button);
  }
  renderMainBalances();
}

function setDirection(direction) {
  if (!mainCanEdit() || !['buy', 'sell'].includes(direction) || direction === state.direction) return;
  state.formRevision += 1;
  clearQuote(); state.direction = direction; elements.amountInput.value = NORMAL_SWAP ? '' : direction === 'buy' ? '10' : '10000';
  renderDirection();
  if (NORMAL_SWAP) { queueQuote(); updateControls(); }
  else void requestQuote();
}

async function connectWallet() {
  if (state.connecting || !mainCanEdit()) return;
  if (NORMAL_SWAP) invalidateMainPreparation();
  state.connecting = true; updateControls();
  try {
    if (typeof window.openWalletManager !== 'function') {
      if (NORMAL_SWAP) await new Promise((resolve, reject) => {
        const ready = () => { window.clearTimeout(timer); window.removeEventListener('tree:wallet-manager-ready', ready); resolve(); };
        const timer = window.setTimeout(() => {
          window.removeEventListener('tree:wallet-manager-ready', ready);
          reject(new Error('Wallet connection tools could not load. Refresh this page and try again.'));
        }, 8000);
        window.addEventListener('tree:wallet-manager-ready', ready);
      });
      else await import('/scripts/wallet.js');
    }
    if (typeof window.openWalletManager !== 'function') throw new Error('The TREE wallet manager is unavailable. Quotes still work without a wallet.');
    await window.openWalletManager();
  } catch (error) { if (error?.code !== 'CANCELLED') setStatus(elements.simulationStatus, error.message || 'Wallet connection is unavailable.', 'error'); }
  finally { state.connecting = false; updateControls(); updateFreshness(); if (NORMAL_SWAP) {
    void loadMainBalances(); scheduleMainPreparation(MAIN_PREPARATION.settleMs, { activity: true, resetFailures: true });
  } }
}

function recordSimulation(plan, result, quote, owner, version) {
  if (state.quote !== quote || selectedPlan() !== plan || !requestMatchesInput(quote)
    || connection().address !== owner || state.simulationVersion !== version || !quoteIsFresh())
    throw new Error('The quote or wallet changed. This simulation result was discarded.');
  if (result.success !== true || integer(result.amountOut) < integer(plan.minAmountOut) || result.minAmountOut !== plan.minAmountOut
    || (result.gasCost !== null && result.gasCost !== undefined && (typeof result.gasCost !== 'string' || !/^-?\d+$/.test(result.gasCost))))
    throw new Error('The simulation result did not match the reviewed swap.');
  state.measurement = { quote, plan, owner, version, result, generatedAt: new Date().toISOString() };
}

function renderSimulation(result, owner) {
  elements.simulationResult.replaceChildren();
  const panel = node('div', 'simulation-summary'); panel.append(node('h2', '', 'Simulation passed'));
  const list = node('dl', 'summary-grid');
  for (const [label, value] of [
    ['Simulated output', `${formatAmount(result.amountOut, state.quote.decimalsOut)} ${symbol(state.quote.tokenOut)}`],
    ['Minimum received', `${formatAmount(result.minAmountOut, state.quote.decimalsOut)} ${symbol(state.quote.tokenOut)}`],
    ['Estimated net gas', result.gasCost == null ? 'Not available' : `${formatAmount(result.gasCost, 9)} SUI`],
    ['Wallet', shortAddress(owner)],
  ]) list.append(node('dt', '', label), node('dd', '', value));
  panel.append(list, node('p', '', 'The current-state check passed. No swap was sent.'));
  const comparison = currentGasComparison();
  if (comparison) panel.append(node('p', '', gasComparisonText(comparison)));
  for (const warning of result.warnings || []) panel.append(node('p', '', warning));
  elements.simulationResult.append(panel); elements.simulationResult.hidden = false;
}

async function loadSimulationModules() {
  const [transactionModule, sdk, gasModule] = await Promise.all([
    import('/dapp/tree-split-transaction.js'), import('https://esm.run/@mysten/sui@2.23.1/transactions'),
    import('/dapp/tree-gas-routing.js'),
  ]);
  return { transactionModule, Transaction: sdk.Transaction, gasModule };
}

function gasComparisonText(comparison) {
  const summary = comparison.summary;
  const objective = summary.objective === 'net-sui-output' ? 'SUI received after network cost' : 'TREE received per total SUI spent, including network cost';
  return `Compared ${summary.measuredCount} successful ${summary.measuredCount === 1 ? 'allocation' : 'allocations'} from ${summary.candidateCount} candidates for this wallet. Selected by ${objective}.${summary.changed ? ' Network cost changed the selected allocation.' : ''}${summary.complete ? '' : ' Some candidate checks did not complete.'} This is a bounded comparison; a better allocation may exist.`;
}

function gasComparisonQuote(quote) {
  if (!NORMAL_SWAP) return quote;
  // The gas sampler accepts the automatic envelope. Keep the exact server
  // timestamp, candidates and policy limits; only its execution label changes.
  const { execution, ...automatic } = quote;
  return { ...automatic, schemaVersion: 2, mode: 'automatic', policy: { ...quote.policy, previewOnly: true } };
}

async function simulateSwap({ allowLiveReview = false, automatic = false } = {}) {
  const plan = selectedPlan(), wallet = connection();
  if (!plan || !wallet.connected || !quoteIsFresh() || state.simulating || state.loading || state.connecting || testBusy()) return;
  watchWalletContext();
  const request = currentRequest(), owner = wallet.address.toLowerCase();
  const startingContext = { wallet: window.currentWallet, account: window.currentAccount,
    origin: window.location?.origin, fingerprint: walletContextFingerprint() };
  if (allowLiveReview && !getTestContext().connected) {
    state.testError = 'Select an authorized Sui Mainnet account in your wallet before reviewing the swap.'; renderTestState(); return;
  }
  if (NORMAL_SWAP) {
    state.checkingReviewBalance = true; updateControls();
    try { await loadMainBalances(); }
    finally { state.checkingReviewBalance = false; updateControls(); }
    if (!requestMatchesInput(request) || owner !== connection().address || startingContext.fingerprint !== walletContextFingerprint()) return;
    const problem = mainBalanceProblem({ requireLoaded: true });
    if (problem) { if (NORMAL_SWAP) state.testError = problem; setStatus(elements.simulationStatus, problem, 'error'); return; }
  }
  // Refresh the automatic candidate set once. Its original expiry remains the
  // deadline for comparison, fresh preparation and the separate wallet approval.
  const refreshing = automatic ? Promise.resolve() : requestQuote(), version = state.simulationVersion;
  await refreshing;
  const sameContext = () => state.simulationVersion === version && requestMatchesInput(request)
    && connection().address?.toLowerCase() === owner && startingContext.wallet === window.currentWallet
    && startingContext.account === window.currentAccount && startingContext.origin === window.location?.origin
    && startingContext.fingerprint === walletContextFingerprint();
  if (!sameContext() || !quoteIsFresh() || !state.quote?.selectedPlan) return;
  const quote = state.quote, sourceKey = JSON.stringify(quote), controller = new AbortController();
  const assertCurrent = () => {
    if (controller.signal.aborted || !sameContext() || state.quote !== quote || JSON.stringify(quote) !== sourceKey)
      throw new Error('The quote, wallet or network changed. This comparison was discarded.');
    if (!quoteIsFresh()) throw new Error('The quote expired while comparing routes. Refresh and try again.');
  };
  state.gasRequestController = controller; state.simulationOwner = owner;
  state.simulating = true; renderQuote(); updateControls();
  setStatus(elements.simulationStatus, 'Comparing candidate routes with network costs. No signature is requested…', 'pending');
  try {
    const { gasModule, Transaction } = await loadSimulationModules();
    assertCurrent();
    const client = window.initSuiClient?.();
    if (!client?.core?.simulateTransaction) throw new Error('The current Sui client cannot simulate this swap.');
    const comparison = await gasModule.compareTreeGasPlans({ Transaction, client, owner, quote: gasComparisonQuote(quote),
      signal: controller.signal, assertCurrent, onProgress: () => {
        assertCurrent(); setStatus(elements.simulationStatus, 'Checking candidate routes and network costs on Sui Mainnet…', 'pending');
      } });
    assertCurrent();
    state.gasComparison = comparison; state.gasComparisonContext = { ...startingContext, quote, sourceKey, version };
    if (!currentGasComparison()) throw new Error('The gas comparison returned an invalid allocation. Refresh and try again.');
    recordSimulation(comparison.plan, comparison.inspection, quote, owner, version);
    renderQuote();
    // Eligibility is evaluated only after the economic winner is selected.
    // A winner without the required direct Cetus leg stays simulation-only.
    if (allowLiveReview && isCanonicalOrigin() && isTestPlanEligible()) {
      state.preparing = true; state.testError = ''; updateControls();
      const test = await ensureTestController(); assertCurrent();
      if (unresolvedAttempt()) throw new Error('Reconcile the saved transaction before preparing another swap.');
      const walletQuote = NORMAL_SWAP
        ? validateQuote({ ...quote, selectedPlan: comparison.plan }, request, { walletSwap: true })
        : validateQuote({ ...quote, schemaVersion: 3, mode: 'wallet-test',
          policy: { ...quote.policy, previewOnly: false }, execution: { ...testExecutionFor(request) }, selectedPlan: comparison.plan }, request, { walletTest: true });
      state.testQuote = walletQuote;
      const preparedContext = getTestContext();
      const review = await test.prepare(walletQuote, { gasComparison: comparison });
      assertCurrent();
      const balanceProblem = mainBalanceProblem({ requireLoaded: true, gasBudget: review.gasBudget });
      if (balanceProblem) throw new Error(balanceProblem);
      state.testReview = review; state.testReviewContext = preparedContext;
      setStatus(elements.simulationStatus, NORMAL_SWAP ? ''
        : 'Network costs compared. Review the test before approving in your wallet.', 'success');
    } else {
      renderSimulation(comparison.inspection, owner);
      setStatus(elements.simulationStatus, 'The swap passed simulation. No transaction was sent.', 'success');
    }
    renderQuote();
  } catch (error) {
    if (state.quote === quote && sameContext()) {
      clearSimulation(); renderQuote();
      if (allowLiveReview) state.testError = error.message || 'The swap could not be prepared.';
      setStatus(elements.simulationStatus, error.message || 'The swap could not be checked.', 'error');
    } else if (state.gasComparisonContext?.quote === quote) {
      clearSimulation(); renderQuote();
    }
  } finally {
    if (state.gasRequestController === controller) state.gasRequestController = null;
    state.simulating = false; state.preparing = false; updateFreshness(); updateControls();
  }
}

function currentTestReview() {
  const review = state.testReview, context = state.testReviewContext, current = getTestContext();
  return review && context && isCanonicalOrigin() && isTestAmount() && current.connected
    && quoteIsFresh() && state.testQuote?.mode === (NORMAL_SWAP ? 'wallet-swap' : 'wallet-test') && state.testQuote.selectedPlan === selectedPlan()
    && review.expiresAt === state.quote.expiresAt
    && review.owner === current.owner && context.wallet === current.wallet && context.account === current.account
    && context.version === current.version && Date.now() < Date.parse(review.expiresAt) ? review : null;
}

function invalidateTestReview() {
  state.testRequestController?.abort(); state.testRequestController = null;
  state.testReview = null; state.testReviewContext = null; state.testQuote = null;
  state.testController?.invalidate();
  elements.testReview.hidden = true; elements.approveSwapButton.disabled = true;
}

function appendSummary(container, rows) {
  const list = node('dl', 'summary-grid');
  for (const [label, value] of rows) list.append(node('dt', '', label), node('dd', '', value));
  container.append(list);
}

// The controller verifies the actual events and pool writes. Render its complete
// proof only when every row still matches the saved plan for this receipt.
function verifiedReceiptPools(receipt, attempt) {
  const verification = receipt?.poolVerification;
  if (receipt?.status !== 'confirmed' || attempt?.policy?.id !== POLICY.id
    || verification?.schemaVersion !== 1 || verification.complete !== true
    || !Array.isArray(verification.pools) || verification.pools.length !== REQUIRED_POOLS.length) return null;
  const descriptors = [['cetus', CETUS_POOL, 'Cetus'], ['suidex', V2_POOL, 'SuiDEX V2'],
    ['v3', V3_POOL, 'SuiDEX V3'], ['turbos', TURBOS_POOL, 'Turbos']];
  try {
    return descriptors.map(([venue, poolId, label]) => {
      const matches = verification.pools.filter(pool => pool?.venue === venue && pool.poolId === poolId);
      const legs = attempt.plan?.legs?.filter(leg => leg.type === 'direct' && leg.venue === venue && leg.pairId === poolId);
      if (matches.length !== 1 || legs?.length !== 1) throw new Error('Missing required pool proof.');
      const pool = matches[0], leg = legs[0];
      if (pool.eventCount !== 1 || pool.amountIn !== leg.amountIn
        || integer(pool.amountIn) <= 0n || integer(pool.amountOut) < integer(leg.minAmountOut))
        throw new Error('Pool proof does not match the saved allocation.');
      return { ...pool, label };
    });
  } catch { return null; }
}

function renderReceiptPools(container, pools, attempt, buying) {
  const section = node('section', 'receipt-pools');
  section.setAttribute('aria-label', 'Verified pool activity');
  const heading = node('div', 'receipt-pools-heading');
  heading.append(node('h3', '', 'Pool activity'), node('span', '', '4 of 4 verified'));
  const list = node('ul', 'receipt-pool-list');
  for (const pool of pools) {
    const item = node('li', 'receipt-pool'), topline = node('div', 'receipt-pool-heading');
    const link = node('a', '', `${pool.label} ↗`);
    link.href = `https://suiscan.xyz/mainnet/object/${pool.poolId}`;
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `View the ${pool.label} TREE/SUI pool`);
    topline.append(link, node('span', 'receipt-pool-state', 'Verified on-chain'));
    item.append(topline, node('span', 'receipt-pool-amount',
      `${formatAmount(pool.amountIn, buying ? 9 : 6)} ${buying ? 'SUI' : 'TREE'} → ${formatAmount(pool.amountOut, buying ? 6 : 9)} ${buying ? 'TREE' : 'SUI'}`),
    node('span', 'receipt-pool-share', `${sharePercent(pool.amountIn, attempt.plan.amountIn)}% of swap input`));
    list.append(item);
  }
  section.append(heading, list);
  if (attempt.plan.legs.some(leg => leg.type === 'multi-hop'))
    section.append(node('p', 'receipt-pool-note', 'This swap also used an optional Aftermath route. The checks above cover the four required direct pools.'));
  container.append(section);
}

function renderTestState() {
  const review = currentTestReview(), pending = unresolvedAttempt(), busy = testBusy();
  elements.testReview.hidden = NORMAL_SWAP || !review;
  elements.approveSwapButton.disabled = NORMAL_SWAP || !review || busy || pending || !isCanonicalOrigin();
  elements.approveSwapButton.hidden = NORMAL_SWAP || !isCanonicalOrigin();
  elements.approveSwapButton.textContent = state.approving ? 'Waiting for wallet…' : 'Approve swap in wallet';
  elements.cancelReviewButton.disabled = busy;
  if (review && !NORMAL_SWAP) {
    const buying = review.plan.tokenIn === SUI, inputDecimals = buying ? 9 : 6, outputDecimals = buying ? 6 : 9;
    elements.testReviewExpiry.textContent = `Review valid for ${Math.max(0, Math.ceil((Date.parse(review.expiresAt) - Date.now()) / 1000))}s`;
    elements.realTransactionNote.textContent = `This is a real transaction. Approving will ${buying
      ? `spend ${formatAmount(review.amountIn, 9)} SUI to buy TREE` : `sell ${formatAmount(review.amountIn, 6)} TREE`} on Sui Mainnet. Network gas is paid in SUI.`;
    elements.testReviewDetails.replaceChildren();
    appendSummary(elements.testReviewDetails, [
      ['You pay', `${formatAmount(review.amountIn, inputDecimals)} ${symbol(review.plan.tokenIn)}`],
      ['Expected output', `${formatAmount(review.expectedAmountOut, outputDecimals)} ${symbol(review.plan.tokenOut)}`],
      ['Minimum received', `${formatAmount(review.minAmountOut, outputDecimals)} ${symbol(review.plan.tokenOut)}`],
      ['Estimated net gas', review.gasEstimate == null ? 'Not available' : `${formatAmount(review.gasEstimate, 9)} SUI`],
      ['Gas budget', `${formatAmount(review.gasBudget, 9)} SUI`],
      ['Slippage', '1%'], ['Wallet', review.owner], ['Network', 'Sui Mainnet'],
      ['Route', review.plan.legs.map(leg => `${leg.venueLabel || leg.venue} ${sharePercent(leg.amountIn, review.amountIn)}%`).join(' + ')],
    ]);
  }
  const attempt = state.testPending || state.testReceipt;
  // A retained receipt belongs to its own digest. A later unresolved attempt
  // must never inherit the prior swap's success or indexing presentation.
  const receipt = attempt?.status !== 'pending' && state.testReceipt?.digest === attempt?.digest
    && state.testReceipt?.status === attempt?.status ? state.testReceipt : null;
  const verifiedPools = verifiedReceiptPools(receipt, attempt);
  const canRefreshPools = receipt?.status === 'confirmed' && attempt?.policy?.id === POLICY.id && !verifiedPools;
  const receiptRenderKey = NORMAL_SWAP ? JSON.stringify([attempt?.digest, attempt?.status, attempt?.owner,
    receipt?.amountIn, receipt?.amountOut, receipt?.gasCost, receipt?.poolVerification, canRefreshPools]) : null;
  const renderReceipt = !NORMAL_SWAP || receiptRenderKey !== state.mainReceiptRenderKey;
  elements.testAttempt.hidden = !attempt;
  elements.checkSwapButton.hidden = !pending && !canRefreshPools;
  elements.checkSwapButton.disabled = busy || state.simulating || !isCanonicalOrigin();
  elements.checkSwapButton.textContent = state.reconciling ? canRefreshPools ? 'Checking pool activity…' : 'Checking confirmation…'
    : canRefreshPools ? 'Check all pool activity' : 'Check confirmation';
  elements.copyDigestButton.disabled = !attempt?.digest;
  elements.indexingNote.hidden = receipt?.status !== 'confirmed';
  if (NORMAL_SWAP && elements.mainReceiptSummary && renderReceipt) {
    const key = attempt ? `${attempt.digest}:${attempt.status}` : null;
    if (state.mainReceiptKey !== key) {
      state.mainReceiptKey = key;
      if (elements.mainReceiptDetails) elements.mainReceiptDetails.open = false;
    }
    elements.mainReceiptSummary.replaceChildren();
    elements.mainReceiptSummary.dataset.status = receipt?.status || (attempt ? 'pending' : '');
    if (receipt?.status === 'confirmed') {
      const buying = isBuyQuote(attempt.plan);
      elements.mainReceiptSummary.append(node('strong', '', 'Swap confirmed'), node('span', '',
        `${formatAmount(receipt.amountIn, buying ? 9 : 6)} ${buying ? 'SUI' : 'TREE'} → ${formatAmount(receipt.amountOut, buying ? 6 : 9)} ${buying ? 'TREE' : 'SUI'}`));
    } else if (receipt?.status === 'failed') elements.mainReceiptSummary.append(node('strong', '', 'Swap failed'),
      node('span', '', 'Network gas may have been charged.'));
    else if (attempt) elements.mainReceiptSummary.append(node('strong', '', 'Confirmation pending'),
      node('span', '', 'Your submitted transaction is saved.'));
  }
  if (attempt && renderReceipt) {
    elements.testDigest.textContent = attempt.digest;
    elements.transactionLink.href = `https://suiscan.xyz/mainnet/tx/${encodeURIComponent(attempt.digest)}`;
    elements.receiptDetails.replaceChildren();
    if (receipt?.status === 'confirmed') {
      const buying = isBuyQuote(attempt.plan);
      elements.receiptDetails.append(node('h2', '', NORMAL_SWAP ? 'Swap confirmed' : 'Test swap confirmed'));
      appendSummary(elements.receiptDetails, [
        [buying ? 'Spent' : 'Sold', `${formatAmount(receipt.amountIn, buying ? 9 : 6)} ${buying ? 'SUI' : 'TREE'}`],
        ['Received', `${formatAmount(receipt.amountOut, buying ? 6 : 9)} ${buying ? 'TREE' : 'SUI'}`],
        ['Net gas', receipt.gasCost == null ? 'Not available' : `${formatAmount(receipt.gasCost, 9)} SUI`],
        ['Wallet', receipt.owner],
      ]);
      if (verifiedPools) renderReceiptPools(elements.receiptDetails, verifiedPools, attempt, buying);
      else {
        appendSummary(elements.receiptDetails, [['Cetus activity', 'Verified on-chain']]);
        elements.receiptDetails.append(node('p', 'receipt-pool-note', canRefreshPools
          ? 'This saved receipt checked Cetus activity. Check all pool activity to verify the four required pools. This only reads the existing transaction; no wallet approval or new swap is needed.'
          : 'This earlier receipt verified Cetus activity. It does not include verification for all four pools.'));
      }
    } else if (receipt?.status === 'failed') {
      elements.receiptDetails.append(node('h2', '', 'Transaction failed on-chain'), node('p', '', 'The swap did not complete. Network gas may have been charged.'));
    } else {
      elements.receiptDetails.append(node('h2', '', 'Confirmation pending'),
        node('p', '', `The saved transaction belongs to ${attempt.owner}. Check its confirmation before approving another swap.`));
    }
  }
  if (NORMAL_SWAP) state.mainReceiptRenderKey = receiptRenderKey;
  if (NORMAL_SWAP) {
    elements.simulationResult.hidden = true;
    setStatus(elements.simulationStatus, '');
    setStatus(elements.testStatus, state.testLoadError || (!state.mainRunning && state.testError ? state.testError : ''), 'error');
    return;
  }
  if (state.testLoadError) setStatus(elements.testStatus, state.testLoadError, 'error');
  else if (state.preparing) setStatus(elements.testStatus, NORMAL_SWAP
    ? 'Checking the exact transaction for the reviewed quote. No signature has been requested.'
    : 'Getting a fresh test quote and checking the exact transaction. No signature has been requested.', 'pending');
  else if (state.reconciling) setStatus(elements.testStatus, 'Checking the saved transaction independently on Sui Mainnet…', 'pending');
  else if (state.approving) setStatus(elements.testStatus, state.testPhase === 'submitting'
    ? 'Your signature is being checked and the approved transaction is being submitted. Do not submit again.'
    : 'Review the real swap in your wallet. Waiting for your decision; no automatic retry will occur.', 'pending');
  else if (pending) setStatus(elements.testStatus, 'Submission status is not yet confirmed. Use Check confirmation; do not approve the swap again.', 'pending');
  else if (state.testError) setStatus(elements.testStatus, state.testError, 'error');
  else if (receipt?.status === 'confirmed') setStatus(elements.testStatus, verifiedPools
    ? 'The swap and activity in all four required pools were verified on Sui Mainnet.'
    : 'The swap and direct Cetus activity were verified on Sui Mainnet. Additional pool checks are not recorded in this receipt.', 'success');
  else if (receipt?.status === 'failed') setStatus(elements.testStatus, 'The transaction failed on-chain. See the transaction record for details.', 'error');
  else if (review) setStatus(elements.testStatus, 'Simulation passed. Review the amounts, then approve the real swap in your wallet.', 'success');
  else setStatus(elements.testStatus, '');
}

function applyTestControllerState(snapshot) {
  const observedPending = state.observedPendingDigest;
  state.testPhase = snapshot.phase; state.testPending = snapshot.pending || null; state.testReceipt = snapshot.receipt || null;
  state.testError = typeof snapshot.error === 'string' ? snapshot.error : snapshot.error?.message || '';
  if (snapshot.review) state.testReview = snapshot.review;
  else if (!state.preparing) state.testReview = null;
  if (snapshot.pending?.status === 'pending') state.observedPendingDigest = snapshot.pending.digest;
  else if (observedPending && snapshot.receipt?.digest === observedPending) {
    state.observedPendingDigest = null;
    const receipt = snapshot.receipt, attempt = snapshot.pending || receipt;
    if (NORMAL_SWAP && receipt.status === 'confirmed' && isBuyQuote(attempt.plan)
      && receipt.owner === connection().address && verifiedReceiptPools(receipt, attempt)
      && !state.purchaseDigests.has(receipt.digest)) {
      state.purchaseDigests.add(receipt.digest);
      const estimatedUsd = state.pricesUsd.sui ? Number(receipt.amountIn) / 1e9 * state.pricesUsd.sui : null;
      window.dispatchEvent(new CustomEvent('tree:qualifying-purchase-submitted', {
        detail: { digest: receipt.digest, wallet: receipt.owner, estimatedUsd },
      }));
    }
    if (NORMAL_SWAP) void loadMainBalances();
  }
  updateControls();
}

async function loadTestModules() {
  const [test, sdk, utils, walletStandard, grpc] = await Promise.all([
    import('/dapp/tree-swap-test.js'), import('https://esm.run/@mysten/sui@2.23.1/transactions'),
    import('https://esm.run/@mysten/sui@2.23.1/utils'), import('https://esm.run/@mysten/wallet-standard@0.21.14'),
    import('https://esm.run/@mysten/sui@2.23.1/grpc'),
  ]);
  return { ...test, Transaction: sdk.Transaction, fromBase64: utils.fromBase64, toBase64: utils.toBase64,
    signTransaction: walletStandard.signTransaction, SuiGrpcClient: grpc.SuiGrpcClient };
}

async function ensureTestController() {
  if (!isCanonicalOrigin()) throw new Error('Wallet approval is available only on https://tree-token.xyz.');
  if (!state.testControllerPromise) state.testControllerPromise = (async () => {
    const modules = await loadTestModules();
    const client = window.initSuiClient?.() || new modules.SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
    const controller = modules.createTreeSwapTestController({ client, Transaction: modules.Transaction,
      signTransaction: modules.signTransaction, fromBase64: modules.fromBase64, toBase64: modules.toBase64,
      getContext: getTestContext, storage: window.localStorage, onChange: applyTestControllerState });
    state.testController = controller; applyTestControllerState(controller.getState()); return controller;
  })().catch(error => {
    state.testLoadError = `${NORMAL_SWAP ? 'Wallet swap' : 'Live test'} unavailable: ${error.message || 'The transaction checks could not be loaded.'} ${NORMAL_SWAP ? 'Quotes remain available. Refresh the page to retry wallet preparation.' : 'Quotes and simulation remain available.'}`;
    updateControls(); throw error;
  });
  return state.testControllerPromise;
}

async function prepareTestSwap() {
  if (!isCanonicalOrigin() || !isTestAmount() || testBusy() || state.simulating || state.loading || unresolvedAttempt()) return;
  await simulateSwap({ allowLiveReview: true });
}

async function approveTestSwap() {
  if (!isCanonicalOrigin() || testBusy() || unresolvedAttempt()) return;
  if (NORMAL_SWAP && (!mainVisible() || state.mainRunning)) return;
  watchWalletContext();
  const review = currentTestReview();
  if (!review || !state.testController) {
    invalidateTestReview();
    if (NORMAL_SWAP) { scheduleMainPreparation(0, { activity: true, resetFailures: true }); updateControls(); return; }
    state.testError = 'The review expired or the wallet changed. Review the swap again.'; updateControls(); return;
  }
  const balanceProblem = mainBalanceProblem({ requireLoaded: true, gasBudget: review.gasBudget });
  if (balanceProblem) { invalidateTestReview(); state.testError = balanceProblem; updateControls(); return; }
  if (NORMAL_SWAP) stopMainTimer();
  state.approving = true; state.testError = ''; updateControls();
  // Calling approve synchronously from this gesture opens the wallet before any
  // network await. The controller checks signed bytes before a single broadcast.
  let failure = '';
  try { await state.testController.approve(review); }
  catch (error) { failure = error.message || 'Wallet approval did not complete. No automatic retry will occur.'; }
  finally { state.approving = false; state.testReview = null; state.testReviewContext = null;
    applyTestControllerState(state.testController.getState()); renderQuote(); updateFreshness();
    if (failure) state.testError = failure;
    if (NORMAL_SWAP) {
      // An approved attempt never causes another automatic preparation or
      // submission. A confirmed trade clears its input; a rejection waits for
      // another explicit interaction before rebuilding anything.
      stopMainTimer(); state.mainGeneration += 1; state.mainStage = 'paused'; state.mainPaused = true;
      const saved = state.testController.getState();
      if (saved.receipt?.status === 'confirmed' && saved.receipt.digest === review.digest) {
        elements.amountInput.value = ''; state.formRevision += 1; clearQuote();
      }
    }
    updateControls(); }
}

async function checkTestConfirmation() {
  if (!isCanonicalOrigin() || testBusy() || state.simulating) return;
  const wasPending = unresolvedAttempt();
  const digest = state.testPending?.digest || state.testReceipt?.digest;
  if (!digest) return;
  state.reconciling = true; state.testError = ''; updateControls();
  let failure = '';
  try { const controller = await ensureTestController(); await controller.reconcile(digest); }
  catch (error) { failure = error.message || 'The transaction check is still unavailable. Keep the saved digest.'; }
  finally { state.reconciling = false; if (state.testController) applyTestControllerState(state.testController.getState());
    if (failure) state.testError = failure;
    if (NORMAL_SWAP && wasPending && !unresolvedAttempt() && !failure) {
      // A restored pending attempt may have stopped an input's queued checks
      // before they started. Resolve that pause with unsigned work only.
      invalidateMainPreparation(); scheduleMainPreparation(0, { activity: true });
    }
    updateControls(); }
}

async function copyTestDigest() {
  const digest = state.testPending?.digest || state.testReceipt?.digest;
  if (!digest) return;
  try { await window.navigator.clipboard.writeText(digest); elements.copyDigestButton.textContent = 'Copied'; }
  catch { elements.copyDigestButton.textContent = 'Select the digest to copy'; }
}

async function primaryAction() {
  if (NORMAL_SWAP) {
    if (state.approving || state.reconciling || state.connecting) return;
    if (unresolvedAttempt()) { await checkTestConfirmation(); return; }
    if (!connection().connected) { await connectWallet(); return; }
    if (state.mainRunning || state.simulating || testBusy()) return;
    if (currentTestReview()) return approveTestSwap();
    invalidateMainPreparation(); scheduleMainPreparation(0, { activity: true }); return;
  }
  if (state.loading || state.simulating || state.connecting || testBusy()) return;
  if (unresolvedAttempt()) { await checkTestConfirmation(); return; }
  if (!quoteIsFresh()) { await requestQuote(); return; }
  if (!selectedPlan()) return;
  if (!connection().connected) { await connectWallet(); return; }
  await simulateSwap({ allowLiveReview: isCanonicalOrigin() && isTestAmount() });
}

elements.quoteForm.addEventListener('submit', requestQuote);
elements.buyDirection.addEventListener('click', () => setDirection('buy'));
elements.sellDirection.addEventListener('click', () => setDirection('sell'));
elements.amountInput.addEventListener('input', queueQuote);
elements.amountPresets.addEventListener('click', event => {
  const button = event.target.closest('button[data-amount]'); if (!button || !mainCanEdit()) return;
  if (NORMAL_SWAP) { elements.amountInput.value = button.dataset.amount; queueQuote(); return; }
  state.formRevision += 1; elements.amountInput.value = button.dataset.amount; void requestQuote();
});
elements.walletButton.addEventListener('click', connectWallet);
elements.simulateButton.addEventListener('click', primaryAction);
elements.approveSwapButton.addEventListener('click', approveTestSwap);
elements.cancelReviewButton.addEventListener('click', () => {
  if (testBusy()) return;
  clearSimulation(); state.testError = ''; renderQuote(); updateControls();
});
elements.checkSwapButton.addEventListener('click', checkTestConfirmation);
elements.copyDigestButton.addEventListener('click', copyTestDigest);
window.addEventListener('tree:wallet-changed', () => {
  watchWalletContext();
  if (NORMAL_SWAP) { if (!state.approving) mainActivity({ restart: true }); }
  else { clearSimulation(); renderQuote(); updateControls(); }
});
window.addEventListener('focus', () => {
  watchWalletContext();
  if (NORMAL_SWAP && !state.approving) { syncMainVisibility(); mainActivity(); }
  updateFreshness();
});
if (NORMAL_SWAP) {
  elements.mainMax.addEventListener('click', useMainMax);
  elements.mainReserveNftree.addEventListener('change', () => {
    if (!mainCanEdit()) return;
    state.formRevision += 1; invalidateMainPreparation();
    scheduleMainPreparation(MAIN_PREPARATION.settleMs, { activity: true }); renderQuote(); updateControls();
  });
  elements.mainRouteButton?.addEventListener('click', () => {
    renderMainComparison();
    if (elements.mainRouteDialog && !elements.mainRouteDialog.open) elements.mainRouteDialog.showModal();
    mainActivity({ readOnly: true });
  });
  elements.mainRouteClose?.addEventListener('click', () => elements.mainRouteDialog?.close());
  elements.mainRouteDialog?.addEventListener('cancel', event => { event.preventDefault(); elements.mainRouteDialog.close(); });
  elements.mainRouteDialog?.addEventListener('close', () => elements.mainRouteButton?.focus());
  document.addEventListener?.('visibilitychange', () => { syncMainVisibility(); updateFreshness(); });
  window.addEventListener('tree:panel-shown', event => {
    syncMainVisibility();
    if (!state.approving && (event.detail?.panelId === 'swap' || event.detail?.panelId === 'v3') && mainVisible()) {
      mainActivity(); void loadMainPrices();
    }
  });
}
window.addEventListener('pagehide', () => {
  if (NORMAL_SWAP) { stopMainTimer(); state.mainGeneration += 1; }
  state.requestController?.abort(); window.clearTimeout(state.quoteTimer); state.requestId += 1; clearSimulation();
  try { walletUnsubscribe?.(); } catch { /* The page is closing. */ }
  walletUnsubscribe = null; watchedWallet = null;
});
window.setInterval(() => { watchWalletContext(); if (NORMAL_SWAP) syncMainVisibility(); updateFreshness(); }, 1000);
const buyTest = new URLSearchParams(window.location?.search || '').get('test') === 'buy-1-sui';
if (NORMAL_SWAP) {
  state.direction = 'buy'; elements.amountInput.value = '';
} else if (buyTest) {
  state.direction = 'buy'; elements.amountInput.value = '1';
} else if (isCanonicalOrigin()) {
  state.direction = 'sell'; elements.amountInput.value = '10000';
}
renderDirection(); updateControls();
if (NORMAL_SWAP) {
  queueQuote(); void loadMainBalances(); void loadMainPrices(); void loadMainComparison();
} else void requestQuote();
if (isCanonicalOrigin()) void ensureTestController().catch(() => { /* The quote and simulation flow remains usable. */ });
