import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { quoteTreeSplitPlans } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { SUI_TYPE, TREE_TYPE } from '../netlify/lib/tree-swap-route.ts';

// Read-only quote sweep. It never connects a wallet, signs, or submits a swap.
const outputFlag = process.argv.find(arg => arg.startsWith('--out='));
const outputPath = outputFlag ? resolve(outputFlag.slice(6)) : null;
const cases = [
  ['Buy with 1 SUI', SUI_TYPE, TREE_TYPE, '1000000000'],
  ['Buy with 10 SUI', SUI_TYPE, TREE_TYPE, '10000000000'],
  ['Buy with 100 SUI', SUI_TYPE, TREE_TYPE, '100000000000'],
  ['Sell 10,000 TREE', TREE_TYPE, SUI_TYPE, '10000000000'],
  ['Sell 100,000 TREE', TREE_TYPE, SUI_TYPE, '100000000000'],
  ['Sell 1,000,000 TREE', TREE_TYPE, SUI_TYPE, '1000000000000'],
];
const report = {
  schemaVersion: 1,
  collectedAt: new Date().toISOString(),
  scope: 'Live read-only quote snapshots; not signed or executed transactions.',
  priceComparison: 'Output before gas versus the best single complete route in the quoted set. This is not a global optimum claim.',
  gasIncluded: false,
  cases: [],
};

for (const [label, tokenIn, tokenOut, amountIn] of cases) {
  const startedAt = Date.now();
  const result = await quoteTreeSplitPlans({ tokenIn, tokenOut, amountIn, slippageBps: 100, maxOutputLossBps: 50 }, quotePreviewRoutes);
  report.cases.push({ label, collectionMs: Date.now() - startedAt, result });
  const policies = result.policies.map(policy => policy.plan
    ? `${policy.minVisibleBps / 100}% floor: ${policy.plan.legs.map(leg => leg.venueLabel).join(' + ')}, output ${policy.plan.amountOut}, loss ${policy.plan.outputLossBps} bps`
    : `${policy.minVisibleBps / 100}% floor: unavailable (${policy.reason})`);
  console.log(`${label}: ${result.status}; ${policies.join('; ')}`);
}
report.completedAt = new Date().toISOString();
if (outputPath) {
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Saved ${report.cases.length} quote snapshots: ${outputPath}`);
} else {
  console.log(JSON.stringify(report, null, 2));
}
