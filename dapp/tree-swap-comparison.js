/** Read-only presentation of the router's sampled allocations and checked costs. */
import { SUI_TYPE, TREE_TYPE, TREE_SPLIT_POOLS, TREE_REQUIRED_POOL_IDS,
  validateSplitPlan } from './tree-split-transaction.js';

const POOL_LABELS = new Map([
  [TREE_SPLIT_POOLS.cetus, 'Cetus'], [TREE_SPLIT_POOLS.turbos, 'Turbos'],
  [TREE_SPLIT_POOLS.v2, 'SuiDEX V2'], [TREE_SPLIT_POOLS.v3, 'SuiDEX V3'],
]);
const uint = value => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value);
const integer = value => typeof value === 'string' && /^(0|-?[1-9]\d*)$/.test(value);
const copy = value => JSON.parse(JSON.stringify(value));

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  return JSON.stringify(value);
}

function amount(value, decimals, digits = decimals) {
  let raw = BigInt(value); const negative = raw < 0n; if (negative) raw = -raw;
  const scale = 10n ** BigInt(decimals), whole = (raw / scale).toLocaleString('en-US');
  const fraction = (raw % scale).toString().padStart(decimals, '0').slice(0, digits).replace(/0+$/, '');
  return `${negative ? '−' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}

function share(part, total) {
  return amount(BigInt(part) * 10_000n / BigInt(total), 2);
}

function empty(message) {
  return { status: 'empty', message, rows: [], measuredCount: 0, candidateCount: 0 };
}

function quotedPlans(quote, now) {
  if (quote.schemaVersion !== 4 || quote.mode !== 'wallet-swap' || quote.status !== 'ok') return null;
  const buying = quote.tokenIn === SUI_TYPE && quote.tokenOut === TREE_TYPE;
  if ((!buying && !(quote.tokenIn === TREE_TYPE && quote.tokenOut === SUI_TYPE))
    || quote.decimalsIn !== (buying ? 9 : 6) || quote.decimalsOut !== (buying ? 6 : 9)
    || !uint(quote.amountIn) || BigInt(quote.amountIn) <= 0n || quote.slippageBps !== 100
    || quote.policy?.id !== 'tree-four-pool-visible-5-v1' || quote.policy.minParallelLegs !== 4
    || stable(quote.policy.requiredPoolIds) !== stable(TREE_REQUIRED_POOL_IDS)) return null;
  const plans = quote.gasCandidates;
  if (!Array.isArray(plans) || !plans.length || plans.length > 8
    || quote.gasSearch?.candidateCount !== plans.length || quote.gasSearch.globalOptimumClaimed !== false) return null;
  const seen = new Set();
  for (const plan of plans) {
    validateSplitPlan(plan, { now, requireAllTreePools: true });
    if (seen.has(plan.id) || plan.tokenIn !== quote.tokenIn || plan.tokenOut !== quote.tokenOut
      || plan.amountIn !== quote.amountIn || plan.slippageBps !== quote.slippageBps
      || plan.generatedAt !== quote.generatedAt || plan.expiresAt !== quote.expiresAt) return null;
    seen.add(plan.id);
  }
  const selected = plans.find(plan => plan.id === quote.selectedPlan?.id);
  if (!selected || stable(selected) !== stable(quote.selectedPlan)) return null;
  return { plans, buying };
}

function checkedComparison(comparison, quote, plans, buying, now) {
  if (!comparison) return null;
  const summary = comparison.summary;
  if (comparison.quoteId !== quote.selectedPlan.id || summary?.originalPlanId !== quote.selectedPlan.id
    || summary.method !== 'checked-owner-shortlist' || summary.globalOptimumClaimed !== false
    || summary.objective !== (buying ? 'tree-per-total-sui' : 'net-sui-output')
    || summary.expiresAt !== quote.expiresAt || Date.parse(summary.comparedAt) < Date.parse(quote.generatedAt)
    || !Number.isFinite(Date.parse(summary.comparedAt)) || Date.parse(summary.comparedAt) > now + 5000
    || !Array.isArray(comparison.candidates) || comparison.candidates.length !== plans.length
    || summary.candidateCount !== plans.length) return null;
  const byId = new Map(), input = BigInt(quote.amountIn);
  for (const row of comparison.candidates) {
    const plan = plans.find(plan => plan.id === row.planId);
    if (!plan || byId.has(row.planId) || row.quotedAmountOut !== plan.amountOut || row.routeCount !== plan.legs.length) return null;
    if (row.status === 'measured') {
      if (!uint(row.simulatedAmountOut) || BigInt(row.simulatedAmountOut) <= 0n || !integer(row.gasCost)) return null;
      const output = BigInt(row.simulatedAmountOut), gas = BigInt(row.gasCost);
      if (buying ? !uint(row.totalSuiCost) || BigInt(row.totalSuiCost) !== input + gas || input + gas <= 0n
        : !integer(row.netSuiOutput) || BigInt(row.netSuiOutput) !== output - gas) return null;
    } else if (!['failed', 'not-measured'].includes(row.status)) return null;
    byId.set(row.planId, row);
  }
  const selected = plans.find(plan => plan.id === summary.selectedPlanId);
  if (!selected || stable(selected) !== stable(comparison.plan) || byId.get(selected.id)?.status !== 'measured') return null;
  const measuredCount = [...byId.values()].filter(row => row.status === 'measured').length;
  const failedCount = [...byId.values()].filter(row => row.status === 'failed').length;
  if (summary.measuredCount !== measuredCount || summary.failedCount !== failedCount
    || summary.complete !== (measuredCount === plans.length)) return null;
  return { byId, selected, measuredCount, failedCount };
}

/** Does not select a route, mutate a quote, read a wallet or request a transaction. */
export function createTreeSwapComparisonModel({ quote, comparison = null, now = Date.now() } = {}) {
  if (!quote) return empty('A fresh quote is needed to compare route allocations.');
  if (!Number.isFinite(now) || !Number.isFinite(Date.parse(quote.expiresAt)) || Date.parse(quote.expiresAt) <= now)
    return empty('Refresh the quote to see current route comparisons.');
  if (quote.status === 'unavailable') return empty('A complete four-pool route is not currently available for this amount.');
  let result;
  try { result = quotedPlans(quote, now); } catch { return empty('Refresh the quote to see current route comparisons.'); }
  if (!result) return empty('A current four-pool quote is required for comparison.');
  const { plans, buying } = result;
  let checked;
  try { checked = checkedComparison(comparison, quote, plans, buying, now); } catch { checked = null; }
  const selected = checked?.selected || quote.selectedPlan;
  const outputSymbol = buying ? 'TREE' : 'SUI';
  const rows = [selected, ...plans.filter(plan => plan.id !== selected.id)].map((plan, index) => {
    const measured = checked?.byId.get(plan.id), isMeasured = measured?.status === 'measured';
    const output = isMeasured ? measured.simulatedAmountOut : plan.amountOut;
    const status = measured?.status || 'quoted';
    const optional = plan.legs.filter(leg => leg.type === 'multi-hop').map(leg => leg.id === 'aftermath-shock' ? 'SHOCK' : 'BOOM');
    return {
      id: plan.id, selected: index === 0, label: index === 0 ? 'Selected allocation' : `Alternative ${index}`,
      routeCount: plan.legs.length, optional,
      status, outputLabel: isMeasured ? 'Simulated receive' : 'Quoted receive',
      output: `${amount(output, quote.decimalsOut)} ${outputSymbol}`,
      gas: isMeasured ? `${amount(measured.gasCost, 9)} SUI` : null,
      rebate: isMeasured && BigInt(measured.gasCost) < 0n,
      costLabel: buying ? 'Total SUI incl. gas' : 'SUI after gas',
      cost: isMeasured ? `${amount(buying ? measured.totalSuiCost : measured.netSuiOutput, 9)} SUI` : null,
      rate: isMeasured && buying ? `${amount(BigInt(output) * 1_000_000_000n / BigInt(measured.totalSuiCost), 6, 4)} TREE / SUI` : null,
      reason: status === 'failed' ? 'Network-cost check did not complete for this allocation.'
        : status === 'not-measured' ? 'Network cost has not been measured for this allocation.' : null,
      allocations: plan.legs.map(leg => ({
        name: POOL_LABELS.get(leg.pairId) || (leg.id === 'aftermath-shock' ? 'Aftermath · SHOCK' : 'Aftermath · BOOM'),
        share: `${share(leg.amountIn, plan.amountIn)}%`, optional: leg.type === 'multi-hop',
      })),
    };
  });
  return {
    status: checked ? 'measured' : 'quoted', tokenIn: buying ? 'SUI' : 'TREE', tokenOut: outputSymbol,
    input: `${amount(quote.amountIn, quote.decimalsIn)} ${buying ? 'SUI' : 'TREE'}`,
    candidateCount: plans.length, measuredCount: checked?.measuredCount || 0, rows,
    description: checked
      ? `Network cost checked for ${checked.measuredCount} of ${plans.length} sampled allocations. ${buying ? 'Selection compares TREE received per total SUI, including gas.' : 'Selection compares SUI received after gas.'}`
      : 'Sampled allocations for the same input. Quoted outputs include pool fees; network cost has not been compared yet.',
    note: 'Every allocation includes Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Aftermath is optional. Routing is automatic; this sampled comparison does not cover every possible allocation.',
    incomplete: checked ? checked.measuredCount < plans.length : quote.search?.complete === false,
  };
}

/** All quote text is inserted with textContent; the comparison has no trade controls. */
export function renderTreeSwapComparison(container, options = {}) {
  if (!container) return;
  const model = createTreeSwapComparisonModel(options), doc = container.ownerDocument || document;
  const el = (tag, className, text) => {
    const node = doc.createElement(tag); if (className) node.className = className;
    if (text != null) node.textContent = String(text); return node;
  };
  container.replaceChildren(); container.dataset.comparisonState = model.status;
  if (model.status === 'empty') { container.append(el('p', 'comparison-empty', model.message)); return model; }
  const heading = el('div', 'comparison-heading');
  heading.append(el('strong', 'comparison-pair', `${model.tokenIn} → ${model.tokenOut}`),
    el('span', 'comparison-count', `${model.candidateCount} sampled ${model.candidateCount === 1 ? 'allocation' : 'allocations'}`));
  container.append(heading, el('p', 'comparison-description', model.description));
  const list = el('ol', 'comparison-list');
  for (const row of model.rows) {
    const card = el('li', `comparison-card${row.selected ? ' is-selected' : ''}`);
    const top = el('div', 'comparison-card-heading');
    top.append(el('h3', '', row.label), el('span', `comparison-badge${row.selected ? ' selected' : ''}`, row.selected ? 'Selected' : `${row.routeCount} routes`));
    const receive = el('div', 'comparison-receive');
    receive.append(el('span', '', row.outputLabel), el('strong', '', row.output));
    card.append(top, receive);
    const allocations = el('ul', 'comparison-allocations');
    for (const allocation of row.allocations) {
      const chip = el('li', allocation.optional ? 'optional' : '');
      chip.append(el('span', '', allocation.name), el('strong', '', allocation.share)); allocations.append(chip);
    }
    card.append(allocations);
    if (row.status === 'measured') {
      const metrics = el('dl', 'comparison-metrics');
      for (const [label, value] of [[row.rebate ? 'Net gas · storage rebate' : 'Estimated net gas', row.gas],
        [row.costLabel, row.cost], ...(row.rate ? [['Effective rate incl. gas', row.rate]] : [])]) {
        const field = el('div'); field.append(el('dt', '', label), el('dd', '', value)); metrics.append(field);
      }
      card.append(metrics);
    } else card.append(el('p', 'comparison-cost-note', row.reason || 'Network cost not measured'));
    list.append(card);
  }
  container.append(list);
  if (model.incomplete) container.append(el('p', 'comparison-incomplete', 'Some checks did not finish. Only the available results are shown.'));
  container.append(el('p', 'comparison-footnote', model.note));
  return copy(model);
}
