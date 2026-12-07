// Source-recorded quotes exercise read-only presentation; these are not fresh trade evidence.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTreeSwapComparisonModel, renderTreeSwapComparison } from '../dapp/tree-swap-comparison.js';

const acceptance = JSON.parse(fs.readFileSync('docs/tree-normal-swap-unsigned-acceptance.json', 'utf8'));
const clone = value => JSON.parse(JSON.stringify(value));

function fixture(id = 'buy-0.2') {
  const sample = clone(acceptance.samples.find(sample => sample.id === id));
  const quote = sample.sourceQuote;
  // Acceptance retains the final plan. Reconstruct the original quote selection
  // from the recorded comparison identity, without changing any candidate data.
  quote.selectedPlan = quote.gasCandidates.find(plan => plan.id === sample.gasComparison.summary.originalPlanId);
  const comparison = { ...sample.gasComparison, owner: acceptance.owner, quoteId: quote.selectedPlan.id,
    plan: quote.gasCandidates.find(plan => plan.id === sample.gasComparison.summary.selectedPlanId) };
  const now = Date.parse(quote.generatedAt) + 10_000;
  return { quote, comparison, now };
}

test('quoted comparison uses actual same-input candidate allocations and never invents gas or one-pool alternatives', () => {
  const { quote, now } = fixture(), before = JSON.stringify(quote);
  const model = createTreeSwapComparisonModel({ quote, now });
  assert.equal(model.status, 'quoted');
  assert.equal(model.rows.length, quote.gasCandidates.length);
  assert.equal(model.rows[0].id, quote.selectedPlan.id);
  assert.equal(model.rows.filter(row => row.selected).length, 1);
  assert.match(model.description, /network cost has not been compared/);
  for (const row of model.rows) {
    assert.equal(row.status, 'quoted'); assert.equal(row.gas, null); assert.equal(row.cost, null); assert.equal(row.rate, null);
    for (const venue of ['Cetus', 'Turbos', 'SuiDEX V2', 'SuiDEX V3']) assert.ok(row.allocations.some(item => item.name === venue));
    assert.equal(row.outputLabel, 'Quoted receive');
  }
  assert.ok(model.rows.some(row => row.optional.includes('SHOCK')));
  assert.equal(JSON.stringify(quote), before, 'Presentation cannot alter the route selected by the router.');
});

test('checked buy comparison displays the actual winner, measured gas and total-cost objective', () => {
  const values = fixture(), before = JSON.stringify(values);
  const model = createTreeSwapComparisonModel(values);
  assert.equal(model.status, 'measured');
  assert.equal(model.rows[0].id, values.comparison.summary.selectedPlanId);
  assert.notEqual(model.rows[0].id, values.quote.selectedPlan.id);
  assert.equal(model.rows[0].output, '7,415.2198 TREE');
  assert.equal(model.rows[0].gas, '0.004388906 SUI');
  assert.equal(model.rows[0].cost, '0.204388906 SUI');
  assert.equal(model.rows[0].outputLabel, 'Simulated receive');
  assert.equal(model.rows[0].costLabel, 'Total SUI incl. gas');
  assert.match(model.rows[0].rate, /TREE \/ SUI$/);
  assert.match(model.description, /TREE received per total SUI, including gas/);
  assert.equal(JSON.stringify(values), before);
});

test('checked sells show actual net SUI output and do not use the buy-rate objective', () => {
  const values = fixture('sell-10000'), model = createTreeSwapComparisonModel(values);
  assert.equal(model.status, 'measured');
  assert.equal(model.rows[0].output, '0.268908155 SUI');
  assert.equal(model.rows[0].gas, '0.006756638 SUI');
  assert.equal(model.rows[0].cost, '0.262151517 SUI');
  assert.equal(model.rows[0].costLabel, 'SUI after gas');
  assert.equal(model.rows[0].rate, null);
  assert.match(model.description, /SUI received after gas/);
});

test('failed and unfinished measurements remain visibly unmeasured instead of becoming fabricated zero-gas competitors', () => {
  const values = fixture();
  const alternative = values.comparison.candidates.find(row => row.planId !== values.comparison.summary.selectedPlanId);
  alternative.status = 'failed'; alternative.reason = 'Provider error with arbitrary text';
  values.comparison.summary.measuredCount -= 1; values.comparison.summary.failedCount = 1; values.comparison.summary.complete = false;
  const model = createTreeSwapComparisonModel(values), row = model.rows.find(row => row.id === alternative.planId);
  assert.equal(model.status, 'measured'); assert.equal(model.incomplete, true);
  assert.equal(row.status, 'failed'); assert.equal(row.gas, null); assert.equal(row.cost, null);
  assert.equal(row.outputLabel, 'Quoted receive'); assert.match(row.reason, /did not complete/);
  assert.doesNotMatch(row.reason, /Provider error/);
  alternative.status = 'not-measured'; values.comparison.summary.failedCount = 0;
  const unfinished = createTreeSwapComparisonModel(values).rows.find(row => row.id === alternative.planId);
  assert.equal(unfinished.status, 'not-measured'); assert.match(unfinished.reason, /has not been measured/);
});

test('comparison identity, timestamps and arithmetic must match the fresh quote before measured claims are shown', () => {
  const mutations = [
    value => { value.comparison.quoteId = 'another-quote'; },
    value => { value.comparison.summary.expiresAt = new Date(value.now + 60_000).toISOString(); },
    value => { value.comparison.summary.comparedAt = new Date(value.now + 10_000).toISOString(); },
    value => { value.comparison.summary.measuredCount = 0; },
    value => { value.comparison.candidates[0].totalSuiCost = '1'; },
    value => { value.comparison.candidates[0].quotedAmountOut = '1'; },
    value => { value.comparison.candidates[0].planId = 'foreign-plan'; },
    value => { value.comparison.plan = clone(value.comparison.plan); value.comparison.plan.amountOut = '1'; },
  ];
  for (const mutate of mutations) {
    const values = fixture(); mutate(values);
    const model = createTreeSwapComparisonModel(values);
    assert.equal(model.status, 'quoted');
    assert.ok(model.rows.every(row => row.gas === null && row.cost === null));
    assert.equal(model.rows[0].id, values.quote.selectedPlan.id);
  }
});

test('missing core pools, changed input and stale quotes never expose a partial comparison', () => {
  for (const mutate of [
    value => { value.now = Date.parse(value.quote.expiresAt); },
    value => { value.quote.gasCandidates[0].legs = value.quote.gasCandidates[0].legs.filter(leg => leg.venue !== 'turbos'); },
    value => { value.quote.gasCandidates[0].amountIn = '2'; },
    value => { value.quote.gasCandidates.push(clone(value.quote.gasCandidates[0])); value.quote.gasSearch.candidateCount += 1; },
    value => { value.quote.schemaVersion = 3; value.quote.mode = 'wallet-test'; },
  ]) {
    const values = fixture(); mutate(values);
    const model = createTreeSwapComparisonModel(values);
    assert.equal(model.status, 'empty'); assert.deepEqual(model.rows, []);
  }
  assert.equal(createTreeSwapComparisonModel().status, 'empty');
});

test('negative net gas is labeled as a storage rebate and exact total cost is retained', () => {
  const values = fixture(), id = values.comparison.summary.selectedPlanId;
  const measured = values.comparison.candidates.find(row => row.planId === id);
  measured.gasCost = '-1000000'; measured.totalSuiCost = (BigInt(values.quote.amountIn) - 1000000n).toString();
  values.comparison.summary.gasCost = measured.gasCost; values.comparison.summary.totalSuiCost = measured.totalSuiCost;
  const row = createTreeSwapComparisonModel(values).rows[0];
  assert.equal(row.rebate, true); assert.equal(row.gas, '−0.001 SUI'); assert.equal(row.cost, '0.199 SUI');
});

class Node {
  constructor(tagName, ownerDocument) { this.tagName = tagName; this.ownerDocument = ownerDocument; this.children = []; this.dataset = {}; this.className = ''; this._text = ''; }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(value) { throw new Error(`HTML injection is forbidden: ${value}`); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; this._text = ''; }
}

test('renderer creates read-only DOM text and removes stale comparisons without leaving a previous selection', () => {
  const document = { createElement(tag) { return new Node(tag, document); } }, container = document.createElement('section');
  const values = fixture();
  const model = renderTreeSwapComparison(container, values);
  assert.equal(container.dataset.comparisonState, 'measured');
  assert.match(container.textContent, /Selected allocation/);
  assert.match(container.textContent, /Simulated receive/);
  const nodes = [], visit = item => { nodes.push(item); item.children.forEach(visit); }; visit(container);
  assert.equal(nodes.filter(node => node.className.includes('comparison-card is-selected')).length, 1);
  assert.ok(nodes.every(node => !['button', 'input', 'select', 'form', 'a'].includes(node.tagName)));
  assert.equal(model.rows.length, values.quote.gasCandidates.length);
  renderTreeSwapComparison(container, { ...values, now: Date.parse(values.quote.expiresAt) });
  assert.equal(container.dataset.comparisonState, 'empty');
  assert.doesNotMatch(container.textContent, /Selected allocation|Simulated receive|7,415/);
  assert.match(container.textContent, /Refresh the quote/);
});
