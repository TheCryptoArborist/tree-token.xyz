const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const CETUS_POOL = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
const TURBOS_POOL = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
const SLIPPAGE_BPS = 100;
const MAX_U64 = (1n << 64n) - 1n;
const API_URL = '/api/tree-swap-plan';
const state = {
  direction: 'buy',
  quote: null,
  selectedKey: null,
  requestId: 0,
  requestController: null,
  loading: false,
  simulating: false,
  connecting: false,
  simulations: new Map(),
  simulationOwner: null,
  simulationVersion: 0,
};
const elements = Object.fromEntries([
  'quoteForm', 'amountInput', 'amountPresets', 'quoteButton', 'quoteStatus',
  'buyDirection', 'sellDirection', 'inputSymbol', 'inputSymbolLabel', 'inputIcon',
  'comparisonRows', 'quoteFreshness', 'quoteWarnings', 'costPolicyDescription',
  'slippageDescription', 'allocationDetails', 'selectedPolicyLabel', 'coverageList',
  'walletButton', 'simulateButton', 'refreshQuoteButton', 'simulationHint', 'simulationStatus',
  'simulationResult', 'quoteDataDetails', 'quoteData',
].map(id => [id, document.getElementById(id)]));

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = String(text);
  return element;
}

function setStatus(element, text, tone = '') {
  element.textContent = text;
  element.dataset.tone = tone;
}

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

function formatAmount(value, decimals, maximumFractionDigits = decimals) {
  try {
    let raw = BigInt(value);
    const negative = raw < 0n;
    if (negative) raw = -raw;
    const scale = 10n ** BigInt(decimals);
    const whole = (raw / scale).toLocaleString('en-US');
    const fraction = (raw % scale).toString().padStart(decimals, '0')
      .slice(0, maximumFractionDigits).replace(/0+$/, '');
    if (raw > 0n && raw < scale && !fraction && maximumFractionDigits < decimals) {
      return `${negative ? '−' : ''}<0.${'0'.repeat(Math.max(0, maximumFractionDigits - 1))}1`;
    }
    return `${negative ? '−' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
  } catch { return 'Unavailable'; }
}

function sharePercent(part, total) {
  try {
    const denominator = BigInt(total);
    if (denominator <= 0n) return '0';
    const hundredths = BigInt(part) * 10_000n / denominator;
    return (Number(hundredths) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
  } catch { return '0'; }
}

function basisPointsPercent(bps) {
  return (Number(bps) / 100).toLocaleString('en-US', { maximumFractionDigits: 4 });
}

function isVisibleLeg(leg) {
  return leg.type === 'direct' && (
    (leg.venue === 'cetus' && leg.pairId === CETUS_POOL)
    || (leg.venue === 'turbos' && leg.pairId === TURBOS_POOL)
  );
}

function planEntries() {
  if (!state.quote) return [];
  return [
    { key: 'baseline', label: 'Best single route', description: 'Highest quoted single-route output', plan: state.quote.baseline, floor: 0 },
    ...[500, 1000].map(floor => {
      const policy = state.quote.policies.find(item => item.minVisibleBps === floor);
      return {
        key: String(floor), label: `${floor / 100}% participation floor`,
        description: 'Combined Cetus / Turbos input share', floor,
        plan: policy?.plan ?? null, reason: policy?.reason || 'This policy could not be quoted.',
      };
    }),
  ];
}

function selectedEntry() {
  return planEntries().find(entry => entry.key === state.selectedKey) || null;
}

function simulationForEntry(entry) {
  const measurement = entry && state.simulations.get(entry.key);
  return measurement?.quote === state.quote && measurement.plan === entry.plan
    && measurement.owner === connection().address ? measurement : null;
}

function quoteIsFresh() {
  return Boolean(state.quote && Date.now() < Date.parse(state.quote.expiresAt));
}

function connection() {
  try {
    const current = window.getWalletConnectionState?.();
    if (current?.connected && /^0x[0-9a-f]{64}$/i.test(current.address)) return current;
  } catch { /* A quote does not depend on a wallet. */ }
  return { connected: false, address: null, name: null };
}

function shortAddress(address) {
  return `${address.slice(0,6)}…${address.slice(-4)}`;
}

function validatePlan(plan, request, floor = 0) {
  if (!plan) return;
  if (!['direct', 'split'].includes(plan.type) || !Array.isArray(plan.legs) || !plan.legs.length) throw new Error('The quote has no complete route plan.');
  if (normalizeType(plan.tokenIn) !== normalizeType(request.tokenIn)
    || normalizeType(plan.tokenOut) !== normalizeType(request.tokenOut)
    || integer(plan.amountIn) !== integer(request.amountIn)) throw new Error('The quote does not match the requested trade.');
  if (plan.slippageBps !== request.slippageBps) throw new Error('The route changed the requested slippage tolerance.');
  const output = integer(plan.amountOut);
  const minimum = integer(plan.minAmountOut);
  if (minimum > output) throw new Error('The quote has an invalid minimum output.');
  const sum = field => plan.legs.reduce((total, leg) => total + integer(leg[field]), 0n);
  if (sum('amountIn') !== integer(plan.amountIn) || sum('amountOut') !== output || sum('minAmountOut') !== minimum) throw new Error('The route amounts do not add up to the quoted trade.');
  for (const leg of plan.legs) {
    if (normalizeType(leg.tokenIn) !== normalizeType(request.tokenIn)
      || normalizeType(leg.tokenOut) !== normalizeType(request.tokenOut)) throw new Error('A route uses an unexpected token pair.');
    const legOutput = integer(leg.amountOut);
    if (integer(leg.minAmountOut) !== legOutput - legOutput * BigInt(request.slippageBps) / 10_000n) throw new Error('A route minimum does not match the requested slippage tolerance.');
  }
  const visible = plan.legs.filter(isVisibleLeg).reduce((total, leg) => total + integer(leg.amountIn), 0n);
  if (visible !== integer(plan.visibleAmountIn, true) || visible * 10_000n < integer(plan.amountIn) * BigInt(floor)) throw new Error('The quote does not satisfy its stated pool participation.');
}

function validateQuote(quote, request) {
  if (!quote || quote.schemaVersion !== 1 || !['ok', 'unavailable'].includes(quote.status)
    || !Array.isArray(quote.policies) || !Array.isArray(quote.coverage)) throw new Error('The quote service returned an unsupported response.');
  if (normalizeType(quote.tokenIn) !== normalizeType(request.tokenIn)
    || normalizeType(quote.tokenOut) !== normalizeType(request.tokenOut)
    || quote.amountIn !== request.amountIn
    || quote.decimalsIn !== request.decimalsIn || quote.decimalsOut !== request.decimalsOut
    || quote.slippageBps !== request.slippageBps) throw new Error('The returned quote does not match your input and slippage. Please refresh.');
  const generated = Date.parse(quote.generatedAt);
  const expires = Date.parse(quote.expiresAt);
  if (!Number.isFinite(generated) || !Number.isFinite(expires) || expires <= generated
    || generated > Date.now() + 5000 || expires - generated > 60_000) throw new Error('The quote has an invalid freshness window.');
  validatePlan(quote.baseline, request);
  for (const floor of [500, 1000]) {
    const matching = quote.policies.filter(policy => policy.minVisibleBps === floor);
    if (matching.length !== 1) throw new Error('The quote is missing a comparison policy.');
    validatePlan(matching[0].plan, request, floor);
  }
  return quote;
}

function outputCell(raw, decimals, outputSymbol, label) {
  const cell = node('td');
  cell.dataset.label = label;
  cell.append(node('span', 'quote-value', formatAmount(raw, decimals, Math.min(6, decimals))), node('span', 'quote-unit', outputSymbol));
  cell.title = `${formatAmount(raw, decimals)} ${outputSymbol}`;
  return cell;
}

function differenceCell(plan, baseline) {
  const cell = node('td');
  cell.dataset.label = 'Output difference';
  if (!baseline) { cell.append(node('span', '', 'Unavailable')); return cell; }
  const difference = BigInt(plan.amountOut) - BigInt(baseline.amountOut);
  if (difference === 0n) {
    cell.append(node('span', '', 'Same output'), node('small', 'table-detail', 'Before gas'));
    return cell;
  }
  const positive = difference > 0n;
  const amount = positive ? difference : -difference;
  const percent = Number(amount * 1_000_000n / BigInt(baseline.amountOut)) / 10_000;
  const percentageLabel = percent < 0.0001 ? `<0.0001% ${positive ? 'more' : 'less'}`
    : `${positive ? '+' : '−'}${percent.toLocaleString('en-US', { maximumFractionDigits: 4 })}%`;
  cell.append(node('span', positive ? 'difference-better' : 'difference-worse', percentageLabel));
  cell.append(node('small', 'table-detail', `${formatAmount(amount, state.quote.decimalsOut, Math.min(6, state.quote.decimalsOut))} ${symbol(state.quote.tokenOut)} ${positive ? 'more' : 'less'}`));
  return cell;
}

function gasCell(entry) {
  const cell = node('td');
  cell.dataset.label = 'Gas estimate';
  const measurement = simulationForEntry(entry);
  const measured = measurement?.result.gasCost ?? null;
  const gas = measured ?? entry.plan.gasEstimate;
  cell.append(node('span', '', gas === null || gas === undefined ? 'Not measured' : `${formatAmount(gas, 9)} SUI`));
  cell.append(node('small', 'table-detail', measured === null ? 'Excluded from ranking' : 'From simulation'));
  if (measurement) cell.title = `Simulated ${measurement.generatedAt} for ${shortAddress(measurement.owner)}`;
  return cell;
}

function renderComparison() {
  elements.comparisonRows.replaceChildren();
  for (const entry of planEntries()) {
    const row = node('tr', entry.plan ? '' : 'unavailable');
    row.dataset.planKey = entry.key;
    row.classList.toggle('selected', state.selectedKey === entry.key);
    const policyCell = node('td');
    const label = node('label', 'plan-choice');
    const radio = node('input');
    radio.type = 'radio'; radio.name = 'routePolicy'; radio.value = entry.key;
    radio.checked = state.selectedKey === entry.key;
    radio.disabled = !entry.plan || state.simulating || state.loading;
    const text = node('span');
    text.append(node('strong', '', entry.label), node('small', '', entry.description));
    label.append(radio, text); policyCell.append(label); row.append(policyCell);
    if (!entry.plan) {
      const reason = node('td', 'unavailable-reason', entry.reason || 'No complete single-route quote is available.');
      reason.colSpan = 5; reason.dataset.fullWidth = 'true'; reason.dataset.label = 'Unavailable';
      row.append(reason);
    } else {
      row.append(outputCell(entry.plan.amountOut, state.quote.decimalsOut, symbol(state.quote.tokenOut), 'Expected output'));
      row.append(outputCell(entry.plan.minAmountOut, state.quote.decimalsOut, symbol(state.quote.tokenOut), 'Minimum received'));
      row.append(differenceCell(entry.plan, state.quote.baseline));
      const visible = node('td'); visible.dataset.label = 'Cetus / Turbos';
      visible.append(node('span', 'quote-value', `${sharePercent(entry.plan.visibleAmountIn, entry.plan.amountIn)}%`), node('small', 'table-detail', 'Of the input amount'));
      row.append(visible, gasCell(entry));
    }
    elements.comparisonRows.append(row);
  }
}

function poolDetails(poolIds, label = 'Pool identifiers') {
  const valid = [...new Set((poolIds || []).filter(id => /^0x[0-9a-f]{64}$/i.test(id)))];
  if (!valid.length) return null;
  const details = node('details', 'leg-pools');
  details.append(node('summary', '', label));
  for (const pool of valid) details.append(node('code', '', pool));
  return details;
}

function renderAllocation() {
  const entry = selectedEntry();
  elements.allocationDetails.replaceChildren();
  elements.selectedPolicyLabel.textContent = entry?.label || 'No selection';
  if (!entry?.plan) {
    elements.allocationDetails.append(node('p', 'empty-copy', state.quote
      ? 'Select an available plan above to inspect it. An unavailable participation policy is not replaced with the baseline.'
      : 'The selected plan’s actual input and output amounts will appear here.'));
    return;
  }
  const plan = entry.plan;
  const summary = node('div', 'allocation-summary');
  summary.append(node('span', '', `${plan.legs.length} ${plan.legs.length === 1 ? 'route' : 'routes'} · one proposed transaction`), node('strong', '', `${formatAmount(plan.amountIn, state.quote.decimalsIn)} ${symbol(plan.tokenIn)}`));
  elements.allocationDetails.append(summary);
  for (const leg of plan.legs) {
    const item = node('article', 'allocation-leg');
    const header = node('div', 'leg-heading');
    header.append(node('h3', '', leg.venueLabel || leg.venue), node('span', 'leg-share', `${sharePercent(leg.amountIn, plan.amountIn)}%`));
    const bar = node('div', 'allocation-bar');
    bar.setAttribute('aria-hidden', 'true');
    const fill = node('span');
    fill.style.width = `${Math.min(100, Number(BigInt(leg.amountIn) * 10_000n / BigInt(plan.amountIn)) / 100)}%`;
    bar.append(fill);
    const values = node('div', 'leg-values');
    values.append(node('span', '', `${formatAmount(leg.amountIn, state.quote.decimalsIn)} ${symbol(plan.tokenIn)} → ${formatAmount(leg.amountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}`));
    values.append(node('small', '', `Minimum: ${formatAmount(leg.minAmountOut, state.quote.decimalsOut)} ${symbol(plan.tokenOut)}`));
    if (leg.type === 'multi-hop' && Array.isArray(leg.hops) && leg.hops.length) {
      values.append(node('small', '', `Path: ${[symbol(plan.tokenIn), ...leg.hops.map(hop => symbol(hop.tokenOut))].join(' → ')}`));
    }
    item.append(header, bar, values);
    if (isVisibleLeg(leg)) item.append(node('span', 'visibility-tag', 'Counts toward the Cetus / Turbos floor'));
    const details = poolDetails(leg.poolIds || [leg.pairId]);
    if (details) item.append(details);
    elements.allocationDetails.append(item);
  }
}

function renderCoverage() {
  elements.coverageList.replaceChildren();
  if (!state.quote.coverage.length) {
    elements.coverageList.append(node('li', 'empty-copy', 'The quote service did not return pool coverage.'));
    return;
  }
  for (const coverage of state.quote.coverage) {
    const item = node('li', 'coverage-item');
    const header = node('div', 'coverage-topline');
    const available = coverage.status === 'available';
    header.append(node('strong', '', coverage.label || coverage.venue), node('span', `coverage-state${available ? ' available' : ''}`, available ? 'Available' : 'Unavailable'));
    item.append(header);
    if (coverage.reason) item.append(node('p', '', coverage.reason));
    const details = poolDetails(coverage.poolIds);
    if (details) item.append(details);
    elements.coverageList.append(item);
  }
}

function renderQuoteNotes() {
  const policy = state.quote.costPolicy;
  if (policy && Number.isFinite(policy.maxOutputLossBps)) {
    let description = `For these trials, expected output may be up to ${basisPointsPercent(policy.maxOutputLossBps)}% below the single-route baseline, before gas.`;
    if (/^\d+$/.test(policy.minVisibleSui || '')) description += ` At least ${formatAmount(policy.minVisibleSui, 9)} SUI equivalent must pass through Cetus or Turbos.`;
    elements.costPolicyDescription.textContent = description;
  }
  elements.slippageDescription.textContent = `Slippage is ${basisPointsPercent(state.quote.slippageBps ?? SLIPPAGE_BPS)}% for all three comparisons.`;
  const warnings = Array.isArray(state.quote.warnings) ? state.quote.warnings.filter(value => typeof value === 'string') : [];
  elements.quoteWarnings.hidden = !warnings.length;
  elements.quoteWarnings.replaceChildren();
  if (warnings.length) {
    const list = node('ul');
    for (const warning of warnings) list.append(node('li', '', warning));
    elements.quoteWarnings.append(list);
  }
  elements.quoteData.textContent = JSON.stringify(state.quote, null, 2);
  elements.quoteDataDetails.hidden = false;
}

function updateFreshness() {
  if (!state.quote) return;
  const remaining = Math.ceil((Date.parse(state.quote.expiresAt) - Date.now()) / 1000);
  if (remaining > 0) {
    elements.quoteFreshness.textContent = `Quote valid for ${remaining}s`;
    elements.quoteFreshness.dataset.state = 'fresh';
  } else {
    elements.quoteFreshness.textContent = 'Quote expired · refresh before simulation';
    elements.quoteFreshness.dataset.state = 'expired';
  }
  updateControls();
}

function updateControls() {
  const busy = state.loading || state.simulating;
  elements.quoteButton.disabled = state.simulating;
  elements.quoteButton.textContent = state.loading ? 'Refresh live routes' : 'Compare live routes →';
  elements.amountInput.disabled = state.simulating;
  elements.buyDirection.disabled = state.simulating;
  elements.sellDirection.disabled = state.simulating;
  for (const button of elements.amountPresets.querySelectorAll('button')) button.disabled = state.simulating;
  const wallet = connection();
  if (state.simulationOwner && state.simulationOwner !== wallet.address) {
    clearSimulation(); renderComparison();
  }
  elements.walletButton.disabled = state.connecting || state.simulating;
  elements.walletButton.textContent = state.connecting ? 'Opening wallet…' : wallet.connected ? `${wallet.name || 'Wallet'} · ${shortAddress(wallet.address)}` : 'Connect for simulation';
  elements.walletButton.title = wallet.connected ? wallet.address : 'Use the existing TREE wallet connection';
  elements.simulateButton.disabled = busy || !quoteIsFresh() || !selectedEntry()?.plan || !wallet.connected;
  elements.simulateButton.textContent = state.simulating ? 'Simulating on Sui…' : 'Simulate selected route';
  elements.refreshQuoteButton.hidden = !state.quote || quoteIsFresh();
  elements.refreshQuoteButton.disabled = busy;
  elements.simulationHint.textContent = wallet.connected
    ? `Simulation uses ${shortAddress(wallet.address)} and requires enough balance for this trade and gas. No signature or payment is requested.`
    : 'Connect your existing Sui wallet to simulate using its address. No signature or payment is requested.';
  for (const radio of elements.comparisonRows.querySelectorAll('input[type="radio"]')) {
    radio.disabled = busy || !planEntries().find(entry => entry.key === radio.value)?.plan;
  }
}

function clearSimulationView() {
  elements.simulationResult.replaceChildren();
  elements.simulationResult.hidden = true;
  setStatus(elements.simulationStatus, '');
}

function clearSimulation() {
  state.simulations.clear();
  state.simulationOwner = null;
  state.simulationVersion += 1;
  clearSimulationView();
}

function clearQuote(message = 'Get a fresh quote for this trade.') {
  state.requestController?.abort();
  state.requestId += 1;
  state.loading = false;
  state.quote = null;
  state.selectedKey = null;
  clearSimulation();
  const row = node('tr', 'empty-row');
  const cell = node('td', '', message); cell.colSpan = 6; row.append(cell);
  elements.comparisonRows.replaceChildren(row);
  elements.coverageList.replaceChildren(node('li', 'empty-copy', 'Coverage will be checked with your next quote.'));
  elements.quoteFreshness.textContent = 'Awaiting quote';
  delete elements.quoteFreshness.dataset.state;
  elements.quoteWarnings.hidden = true;
  elements.quoteDataDetails.hidden = true;
  renderAllocation(); updateControls();
}

async function requestQuote(event) {
  event?.preventDefault();
  if (state.simulating) return;
  let request;
  try {
    const config = coinConfig();
    request = { ...config, amountIn: parseAmount(elements.amountInput.value, config.decimalsIn), slippageBps: SLIPPAGE_BPS };
  } catch (error) {
    clearQuote(); setStatus(elements.quoteStatus, error.message, 'error');
    elements.amountInput.setAttribute('aria-invalid', 'true');
    return;
  }
  elements.amountInput.removeAttribute('aria-invalid');
  clearQuote('Fetching live single-route and split quotes…');
  const requestId = ++state.requestId;
  const controller = new AbortController();
  state.requestController = controller; state.loading = true;
  const timeout = window.setTimeout(() => controller.abort(), 45_000);
  setStatus(elements.quoteStatus, 'Comparing current pool liquidity and actual portion quotes…', 'pending');
  updateControls();
  try {
    const params = new URLSearchParams({ tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn, slippageBps: String(SLIPPAGE_BPS) });
    const response = await fetch(`${API_URL}?${params}`, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal });
    if (!response.ok) {
      let detail = '';
      try { const body = await response.json(); detail = typeof body.error === 'string' ? body.error : typeof body.message === 'string' ? body.message : ''; } catch { /* Keep the useful status code. */ }
      throw new Error(detail || `Live quotes are unavailable (${response.status}). Please try again.`);
    }
    const quote = validateQuote(await response.json(), request);
    if (requestId !== state.requestId) return;
    state.quote = quote;
    state.selectedKey = quote.policies.find(policy => policy.minVisibleBps === 500)?.plan ? '500'
      : quote.policies.find(policy => policy.minVisibleBps === 1000)?.plan ? '1000' : null;
    renderComparison(); renderAllocation(); renderCoverage(); renderQuoteNotes();
    const anyPolicy = quote.policies.some(policy => policy.plan);
    setStatus(elements.quoteStatus, anyPolicy
      ? 'Live comparison ready. Select a policy to inspect its actual allocation.'
      : 'No participation policy met the preview requirements. Any baseline below is shown for comparison only.', anyPolicy ? 'success' : '');
    updateFreshness();
  } catch (error) {
    if (requestId !== state.requestId) return;
    setStatus(elements.quoteStatus, error.name === 'AbortError' ? 'The quote request timed out. Please refresh.' : error.message || 'Could not fetch a live quote.', 'error');
    const row = node('tr', 'empty-row'); const cell = node('td', '', 'A live quote is required to show prices and allocations.'); cell.colSpan = 6; row.append(cell);
    elements.comparisonRows.replaceChildren(row);
  } finally {
    window.clearTimeout(timeout);
    if (requestId === state.requestId) { state.loading = false; state.requestController = null; updateControls(); }
  }
}

function setDirection(direction) {
  if (state.simulating || direction === state.direction) return;
  state.direction = direction;
  const buying = direction === 'buy';
  elements.buyDirection.setAttribute('aria-pressed', String(buying));
  elements.sellDirection.setAttribute('aria-pressed', String(!buying));
  const inputSymbol = buying ? 'SUI' : 'TREE';
  elements.inputSymbol.textContent = inputSymbol;
  elements.inputSymbolLabel.textContent = inputSymbol;
  elements.inputIcon.src = buying ? '/assets/sui-token.svg' : '/assets/tree-token.png';
  elements.amountInput.value = buying ? '10' : '100000';
  elements.amountInput.removeAttribute('aria-invalid');
  const amounts = buying ? ['1', '10', '100'] : ['10000', '100000', '1000000'];
  elements.amountPresets.replaceChildren();
  for (const amount of amounts) {
    const button = node('button', '', `${Number(amount).toLocaleString('en-US')} ${inputSymbol}`);
    button.type = 'button'; button.dataset.amount = amount; elements.amountPresets.append(button);
  }
  clearQuote(); setStatus(elements.quoteStatus, 'Ready to compare the new direction.');
}

async function connectWallet() {
  if (state.connecting || state.simulating) return;
  state.connecting = true; updateControls();
  try {
    // Reuse the unchanged TREE wallet manager. Quote fetching never imports a wallet SDK.
    if (typeof window.openWalletManager !== 'function') await import('/scripts/wallet.js');
    if (typeof window.openWalletManager !== 'function') throw new Error('The TREE wallet manager is unavailable. Quotes still work without a wallet.');
    await window.openWalletManager();
    updateControls();
  } catch (error) {
    if (error?.code !== 'CANCELLED') setStatus(elements.simulationStatus, error.message || 'Wallet connection is unavailable.', 'error');
  } finally { state.connecting = false; updateControls(); }
}

function renderSimulation(entry, result, owner) {
  elements.simulationResult.replaceChildren();
  const panel = node('div', 'simulation-summary');
  panel.append(node('h3', '', 'Simulation passed'));
  const list = node('dl', 'summary-grid');
  for (const [label, value] of [
    ['Route policy', entry.label],
    ['Simulated output', `${formatAmount(result.amountOut, state.quote.decimalsOut)} ${symbol(state.quote.tokenOut)}`],
    ['Minimum received', `${formatAmount(result.minAmountOut, state.quote.decimalsOut)} ${symbol(state.quote.tokenOut)}`],
    ['Estimated net gas', result.gasCost == null ? 'Not available' : `${formatAmount(result.gasCost, 9)} SUI`],
    ['Wallet', shortAddress(owner)],
  ]) list.append(node('dt', '', label), node('dd', '', value));
  panel.append(list, node('p', '', 'This is a current-state simulation. It is not a submitted transaction, and it does not update the route ranking to include gas.'));
  for (const warning of result.warnings || []) panel.append(node('p', '', warning));
  elements.simulationResult.append(panel); elements.simulationResult.hidden = false;
}

function renderSelectedSimulation() {
  clearSimulationView();
  const entry = selectedEntry();
  const measurement = simulationForEntry(entry);
  if (!measurement) return;
  renderSimulation(entry, measurement.result, measurement.owner);
  setStatus(elements.simulationStatus, quoteIsFresh()
    ? 'Showing the recorded simulation for this route, quote, and wallet. No swap was sent.'
    : 'Showing the recorded simulation for this expired quote. Refresh before another simulation.', 'success');
}

function recordSimulation(entry, result, quote, owner, version) {
  if (state.quote !== quote || state.selectedKey !== entry.key || selectedEntry()?.plan !== entry.plan
    || connection().address !== owner || state.simulationVersion !== version) {
    throw new Error('The quote or wallet changed. This simulation result was discarded.');
  }
  state.simulations.set(entry.key, { quote, plan: entry.plan, owner, result, generatedAt: new Date().toISOString() });
}

async function simulateSelectedRoute() {
  const entry = selectedEntry();
  const wallet = connection();
  if (!entry?.plan || !wallet.connected || !quoteIsFresh() || state.simulating || state.loading) return;
  const snapshot = structuredClone(entry.plan);
  const quote = state.quote;
  const key = entry.key;
  const owner = wallet.address;
  if (state.simulationOwner !== owner) clearSimulation();
  const version = state.simulationVersion;
  state.simulating = true; state.simulationOwner = owner;
  state.simulations.delete(key);
  clearSimulationView(); renderComparison(); updateControls();
  setStatus(elements.simulationStatus, 'Building the selected route for read-only simulation…', 'pending');
  try {
    const [transactionModule, sdk] = await Promise.all([
      import('/dapp/tree-split-transaction.js'),
      import('https://esm.run/@mysten/sui@2.23.1/transactions'),
    ]);
    const client = window.initSuiClient?.();
    if (!client?.core?.simulateTransaction) throw new Error('The current Sui client cannot simulate this route.');
    transactionModule.validateSplitPlan(snapshot, { owner });
    const tx = await transactionModule.buildSplitTransaction({ Transaction: sdk.Transaction, client, owner, plan: snapshot });
    if (!quoteIsFresh()) throw new Error('The quote expired while preparing the simulation. Refresh the quote and try again.');
    const bytes = await tx.build({ client });
    if (!quoteIsFresh()) throw new Error('The quote expired while building the transaction. Refresh before simulating.');
    if (connection().address !== owner || state.simulationVersion !== version) throw new Error('The connected wallet changed. Request a new simulation.');
    setStatus(elements.simulationStatus, 'Simulating the exact route on Sui Mainnet. No signature is requested…', 'pending');
    const raw = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true, include: { effects: true, balanceChanges: true, events: true, transaction: true } });
    const result = transactionModule.inspectSplitSimulation({ result: raw, owner, plan: snapshot });
    if (result.success !== true) throw new Error('The selected route did not pass simulation.');
    recordSimulation(entry, result, quote, owner, version);
    renderSimulation(entry, result, owner); renderComparison();
    setStatus(elements.simulationStatus, quoteIsFresh() ? 'The selected transaction passed simulation. No swap was sent.' : 'Simulation passed for the displayed quote, which has now expired. Refresh before another simulation.', 'success');
  } catch (error) {
    elements.simulationResult.hidden = true;
    setStatus(elements.simulationStatus, error.message || 'The selected transaction could not be simulated.', 'error');
  } finally { state.simulating = false; updateControls(); updateFreshness(); }
}

elements.quoteForm.addEventListener('submit', requestQuote);
elements.buyDirection.addEventListener('click', () => setDirection('buy'));
elements.sellDirection.addEventListener('click', () => setDirection('sell'));
elements.amountInput.addEventListener('input', () => {
  clearQuote(); elements.amountInput.removeAttribute('aria-invalid'); setStatus(elements.quoteStatus, 'Input changed. Compare routes to get a fresh quote.');
});
elements.amountPresets.addEventListener('click', event => {
  const button = event.target.closest('button[data-amount]');
  if (!button || state.simulating) return;
  elements.amountInput.value = button.dataset.amount;
  void requestQuote();
});
elements.comparisonRows.addEventListener('change', event => {
  const radio = event.target.closest('input[name="routePolicy"]');
  if (!radio || state.simulating || state.loading) return;
  if (!planEntries().find(entry => entry.key === radio.value)?.plan) return;
  state.selectedKey = radio.value;
  renderComparison(); renderAllocation(); renderSelectedSimulation(); updateControls();
});
elements.walletButton.addEventListener('click', connectWallet);
elements.simulateButton.addEventListener('click', simulateSelectedRoute);
elements.refreshQuoteButton.addEventListener('click', requestQuote);
window.addEventListener('tree:wallet-changed', () => {
  clearSimulation();
  if (state.quote) renderComparison();
  updateControls();
});
window.addEventListener('pagehide', () => state.requestController?.abort());
window.setInterval(updateFreshness, 1000);
updateControls();
void requestQuote();
