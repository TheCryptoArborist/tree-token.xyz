const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS_POOL = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const TURBOS_POOL = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
const SLIPPAGE_BPS = 100;
const MAX_U64 = (1n << 64n) - 1n;
const API_URL = '/api/tree-swap-plan';
const POLICY = Object.freeze({ id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true });
const state = { direction: 'buy', quote: null, requestId: 0, requestController: null, quoteTimer: null,
  loading: false, simulating: false, connecting: false, measurement: null, simulationOwner: null,
  simulationVersion: 0, expired: false };
const elements = Object.fromEntries([
  'quoteForm', 'amountInput', 'amountPresets', 'quoteButton', 'quoteStatus', 'buyDirection', 'sellDirection',
  'inputIcon', 'inputSymbol', 'outputIcon', 'outputSymbol', 'expectedOutput', 'minimumReceived', 'networkCost',
  'quoteFreshness', 'routeCaption', 'routeDetails', 'routeSummary', 'routeExplanation', 'allocationDetails', 'coverageList',
  'quoteWarnings', 'walletButton', 'simulateButton', 'simulationHint', 'simulationStatus', 'simulationResult',
].map(id => [id, document.getElementById(id)]));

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
  return { ...config, amountIn: parseAmount(elements.amountInput.value, config.decimalsIn), slippageBps: SLIPPAGE_BPS };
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
    if (current?.connected && /^0x[0-9a-f]{64}$/i.test(current.address)) return current;
  } catch { /* Quotes are available without a wallet. */ }
  return { connected: false, address: null, name: null };
}

function shortAddress(address) { return `${address.slice(0, 6)}…${address.slice(-4)}`; }
function selectedPlan() { return state.quote?.selectedPlan ?? null; }
function quoteIsFresh() { return Boolean(state.quote && Date.now() < Date.parse(state.quote.expiresAt) && requestMatchesInput(state.quote)); }

function isVisibleLeg(leg) {
  return leg.type === 'direct' && ((leg.venue === 'cetus' && leg.pairId === CETUS_POOL)
    || (leg.venue === 'turbos' && leg.pairId === TURBOS_POOL));
}

function validatePlan(plan, quote, request) {
  if (!plan || !['direct', 'split'].includes(plan.type) || !Array.isArray(plan.legs)
    || !plan.legs.length || plan.legs.length > 2 || (plan.type === 'direct') !== (plan.legs.length === 1))
    throw new Error('The quote has no complete automatic route.');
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

function validateQuote(quote, request) {
  if (!quote || quote.schemaVersion !== 2 || quote.mode !== 'automatic' || !['ok', 'unavailable'].includes(quote.status)
    || !Array.isArray(quote.coverage) || !Array.isArray(quote.warnings)) throw new Error('The quote service returned an unsupported response.');
  if (normalizeType(quote.tokenIn) !== normalizeType(request.tokenIn) || normalizeType(quote.tokenOut) !== normalizeType(request.tokenOut)
    || quote.amountIn !== request.amountIn || quote.decimalsIn !== request.decimalsIn || quote.decimalsOut !== request.decimalsOut
    || quote.slippageBps !== request.slippageBps) throw new Error('The returned quote does not match your input and slippage. Please refresh.');
  if (!quote.policy || Object.entries(POLICY).some(([key, value]) => quote.policy[key] !== value))
    throw new Error('The quote changed the automatic routing policy.');
  const generated = Date.parse(quote.generatedAt), expires = Date.parse(quote.expiresAt);
  if (typeof quote.generatedAt !== 'string' || typeof quote.expiresAt !== 'string' || !Number.isFinite(generated) || !Number.isFinite(expires)
    || expires <= generated || generated > Date.now() + 5000 || expires - generated > 30_000)
    throw new Error('The quote has an invalid freshness window.');
  if (quote.baselineAmountOut !== null) integer(quote.baselineAmountOut);
  if (quote.coverage.length > 12 || quote.coverage.some(item => !item || !['available', 'unavailable'].includes(item.status)
    || !Array.isArray(item.poolIds)) || quote.warnings.length > 20 || quote.warnings.some(value => typeof value !== 'string'))
    throw new Error('The quote contains invalid pool availability.');
  if (quote.status === 'ok') validatePlan(quote.selectedPlan, quote, request);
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
  const plan = quoteIsFresh() ? selectedPlan() : null;
  elements.expectedOutput.textContent = plan ? formatAmount(plan.amountOut, state.quote.decimalsOut) : '—';
  elements.minimumReceived.textContent = plan ? `${formatAmount(plan.minAmountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}` : '—';
  const measuredGas = currentMeasurement()?.result.gasCost;
  elements.networkCost.textContent = measuredGas == null ? 'Estimate with simulation' : `${formatAmount(measuredGas, 9)} SUI`;
  elements.networkCost.title = measuredGas != null && BigInt(measuredGas) < 0n ? 'This simulation includes a net storage rebate.' : '';
  elements.routeCaption.textContent = plan ? 'Automatically routed across TREE liquidity' : state.loading ? 'Finding your route…' : state.expired ? 'Refresh for a current quote' : 'A current quote is required';
  elements.routeDetails.hidden = !quoteIsFresh();
  elements.routeExplanation.hidden = !plan;
  elements.routeSummary.textContent = plan ? `${plan.legs.length} ${plan.legs.length === 1 ? 'route' : 'routes'}` : 'Availability';
  renderAllocation(); renderCoverage();
}

function clearSimulation() {
  state.measurement = null; state.simulationOwner = null; state.simulationVersion += 1;
  elements.simulationResult.replaceChildren(); elements.simulationResult.hidden = true;
  setStatus(elements.simulationStatus, '');
}

function clearQuote() {
  state.requestController?.abort(); state.requestController = null; state.requestId += 1;
  window.clearTimeout(state.quoteTimer); state.quoteTimer = null;
  state.loading = false; state.quote = null; state.expired = false; clearSimulation();
  elements.quoteFreshness.textContent = 'Awaiting quote'; delete elements.quoteFreshness.dataset.state;
  renderQuote(); updateControls();
}

function updateControls() {
  const wallet = connection();
  if (state.simulationOwner && state.simulationOwner !== wallet.address) { clearSimulation(); renderQuote(); }
  const busy = state.loading || state.simulating || state.connecting;
  elements.walletButton.disabled = state.connecting || state.simulating;
  elements.walletButton.textContent = state.connecting ? 'Opening wallet…' : wallet.connected ? `${wallet.name || 'Wallet'} · ${shortAddress(wallet.address)}` : 'Connect wallet';
  elements.walletButton.title = wallet.connected ? wallet.address : 'Use the existing TREE wallet connection';
  elements.amountInput.disabled = state.simulating;
  elements.buyDirection.disabled = state.simulating; elements.sellDirection.disabled = state.simulating;
  for (const button of elements.amountPresets.querySelectorAll('button')) button.disabled = state.simulating;
  elements.quoteButton.disabled = state.loading || state.simulating;
  let validInput = true; try { currentRequest(); } catch { validInput = false; }
  const fresh = quoteIsFresh(), available = fresh && selectedPlan();
  elements.simulateButton.disabled = busy || !validInput || Boolean(fresh && !available);
  elements.simulateButton.textContent = state.simulating ? 'Simulating swap…' : state.connecting ? 'Opening wallet…'
    : state.loading ? 'Finding route…' : !validInput ? 'Enter an amount' : !fresh ? state.expired ? 'Refresh quote' : 'Get quote'
      : !available ? 'Route unavailable' : wallet.connected ? 'Simulate swap' : 'Connect wallet to simulate';
  elements.simulationHint.textContent = wallet.connected
    ? `Simulation uses ${shortAddress(wallet.address)} and needs enough balance for the swap and gas. No signature is requested.`
    : 'Preview the swap with your wallet address. No signature or payment is requested.';
}

function updateFreshness() {
  if (!state.quote) { updateControls(); return; }
  const remaining = Math.ceil((Date.parse(state.quote.expiresAt) - Date.now()) / 1000);
  if (remaining > 0 && requestMatchesInput(state.quote)) {
    elements.quoteFreshness.textContent = `Quote valid for ${remaining}s`; elements.quoteFreshness.dataset.state = 'fresh';
  } else {
    elements.quoteFreshness.textContent = 'Quote expired'; elements.quoteFreshness.dataset.state = 'expired';
    if (!state.expired) { state.expired = true; clearSimulation(); renderQuote(); setStatus(elements.quoteStatus, 'Refresh for a current quote.'); }
  }
  updateControls();
}

async function requestQuote(event) {
  event?.preventDefault(); if (state.simulating) return;
  let request;
  try { request = currentRequest(); }
  catch (error) { clearQuote(); elements.amountInput.setAttribute('aria-invalid', 'true'); setStatus(elements.quoteStatus, error.message, 'error'); return; }
  clearQuote(); elements.amountInput.removeAttribute('aria-invalid');
  const requestId = ++state.requestId, controller = new AbortController();
  state.requestController = controller; state.loading = true;
  const timeout = window.setTimeout(() => controller.abort(), 45_000);
  setStatus(elements.quoteStatus, 'Finding a route for your swap…', 'pending'); renderQuote(); updateControls();
  try {
    const params = new URLSearchParams({ mode: 'automatic', tokenIn: request.tokenIn, tokenOut: request.tokenOut,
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
}

function setDirection(direction) {
  if (state.simulating || !['buy', 'sell'].includes(direction) || direction === state.direction) return;
  clearQuote(); state.direction = direction; elements.amountInput.value = direction === 'buy' ? '10' : '10000';
  renderDirection(); void requestQuote();
}

async function connectWallet() {
  if (state.connecting || state.simulating) return;
  state.connecting = true; updateControls();
  try {
    if (typeof window.openWalletManager !== 'function') await import('/scripts/wallet.js');
    if (typeof window.openWalletManager !== 'function') throw new Error('The TREE wallet manager is unavailable. Quotes still work without a wallet.');
    await window.openWalletManager();
  } catch (error) { if (error?.code !== 'CANCELLED') setStatus(elements.simulationStatus, error.message || 'Wallet connection is unavailable.', 'error'); }
  finally { state.connecting = false; updateControls(); updateFreshness(); }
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
  for (const warning of result.warnings || []) panel.append(node('p', '', warning));
  elements.simulationResult.append(panel); elements.simulationResult.hidden = false;
}

async function loadSimulationModules() {
  const [transactionModule, sdk] = await Promise.all([
    import('/dapp/tree-split-transaction.js'), import('https://esm.run/@mysten/sui@2.23.1/transactions'),
  ]);
  return { transactionModule, Transaction: sdk.Transaction };
}

async function simulateSwap() {
  const plan = selectedPlan(), wallet = connection();
  if (!plan || !wallet.connected || !quoteIsFresh() || state.simulating || state.loading || state.connecting) return;
  const snapshot = structuredClone(plan), quote = state.quote, owner = wallet.address;
  clearSimulation(); state.simulationOwner = owner; const version = state.simulationVersion;
  state.simulating = true; renderQuote(); updateControls();
  setStatus(elements.simulationStatus, 'Preparing the swap for simulation…', 'pending');
  try {
    const { transactionModule, Transaction } = await loadSimulationModules();
    const client = window.initSuiClient?.();
    if (!client?.core?.simulateTransaction) throw new Error('The current Sui client cannot simulate this swap.');
    transactionModule.validateSplitPlan(snapshot, { owner });
    const tx = await transactionModule.buildSplitTransaction({ Transaction, client, owner, plan: snapshot });
    if (!quoteIsFresh()) throw new Error('The quote expired while preparing the swap. Refresh and try again.');
    const bytes = await tx.build({ client });
    if (!quoteIsFresh()) throw new Error('The quote expired while building the swap. Refresh and try again.');
    if (connection().address !== owner || state.simulationVersion !== version) throw new Error('The connected wallet changed. Request a new simulation.');
    setStatus(elements.simulationStatus, 'Checking the swap on Sui Mainnet. No signature is requested…', 'pending');
    const raw = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true, signal: AbortSignal.timeout(15000),
      include: { effects: true, balanceChanges: true, events: true, transaction: true } });
    const result = transactionModule.inspectSplitSimulation({ result: raw, owner, plan: snapshot });
    recordSimulation(plan, result, quote, owner, version);
    renderSimulation(result, owner); renderQuote();
    setStatus(elements.simulationStatus, 'The swap passed simulation. No transaction was sent.', 'success');
  } catch (error) {
    if (state.quote === quote && connection().address === owner && state.simulationVersion === version) {
      elements.simulationResult.hidden = true;
      setStatus(elements.simulationStatus, error.message || 'The swap could not be simulated.', 'error');
    }
  } finally { state.simulating = false; updateFreshness(); updateControls(); }
}

async function primaryAction() {
  if (state.loading || state.simulating || state.connecting) return;
  if (!quoteIsFresh()) { await requestQuote(); return; }
  if (!selectedPlan()) return;
  if (!connection().connected) { await connectWallet(); return; }
  await simulateSwap();
}

elements.quoteForm.addEventListener('submit', requestQuote);
elements.buyDirection.addEventListener('click', () => setDirection('buy'));
elements.sellDirection.addEventListener('click', () => setDirection('sell'));
elements.amountInput.addEventListener('input', queueQuote);
elements.amountPresets.addEventListener('click', event => {
  const button = event.target.closest('button[data-amount]'); if (!button || state.simulating) return;
  elements.amountInput.value = button.dataset.amount; void requestQuote();
});
elements.walletButton.addEventListener('click', connectWallet);
elements.simulateButton.addEventListener('click', primaryAction);
window.addEventListener('tree:wallet-changed', () => { clearSimulation(); renderQuote(); updateControls(); });
window.addEventListener('pagehide', () => { state.requestController?.abort(); window.clearTimeout(state.quoteTimer); state.requestId += 1; clearSimulation(); });
window.setInterval(updateFreshness, 1000);
renderDirection(); updateControls(); void requestQuote();
