/** Read-only comparison of the planner's selected routes, including actual PTB gas. */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { Transaction } from '@mysten/sui/transactions';
import { quoteTreeSplitPlans } from '../netlify/lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { buildSplitTransaction, inspectSplitSimulation, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';

// Public treasury address supplied for read-only verification. No key material,
// wallet connection, signature request, or transaction submission is used.
const owner = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
const sdkPackage = JSON.parse(await readFile(new URL('../node_modules/@mysten/sui/package.json', import.meta.url), 'utf8'));
const outputArgument = process.argv.find(argument => argument.startsWith('--out='));
const outputPath = resolve(outputArgument?.slice(6) ?? 'docs/tree-swap-preview-gas-comparison-20261204.json');
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const cases = [
  { label: 'Buy with 10 SUI', direction: 'buy', tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000' },
  { label: 'Sell 10,000 TREE', direction: 'sell', tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000' },
];

function ratioString(numerator, denominator, decimals = 12) {
  if (denominator <= 0n) throw new Error('A comparison cost must be positive.');
  const scale = 10n ** BigInt(decimals);
  const value = numerator * scale / denominator;
  const text = value.toString().padStart(decimals + 1, '0');
  return `${text.slice(0, -decimals)}.${text.slice(-decimals)}`;
}

async function simulateSelectedPlan(choice, testCase, plan) {
  const startedAt = Date.now();
  const tx = await buildSplitTransaction({ Transaction, client, owner, plan });
  const transaction = await tx.build({ client });
  if (Date.now() >= Date.parse(plan.expiresAt)) throw new Error('The reviewed quote expired before simulation.');
  const raw = await client.core.simulateTransaction({
    transaction, checksEnabled: true,
    include: { transaction: true, effects: true, balanceChanges: true },
    signal: AbortSignal.timeout(15_000),
  });
  const inspection = inspectSplitSimulation({ result: raw, owner, plan });
  const simulatedAt = new Date().toISOString();
  const withinQuoteWindow = Date.parse(simulatedAt) < Date.parse(plan.expiresAt);
  const amountOut = BigInt(inspection.amountOut), gas = BigInt(inspection.gasCost);
  const totalSuiCost = testCase.direction === 'buy' ? BigInt(plan.amountIn) + gas : null;
  return {
    choice, success: true, withinQuoteWindow, simulatedAt, simulationMs: Date.now() - startedAt,
    planId: plan.id, planType: plan.type, minVisibleBps: plan.minVisibleBps,
    visibleAmountIn: plan.visibleAmountIn, quoteGeneratedAt: plan.generatedAt, quoteExpiresAt: plan.expiresAt,
    ...inspection, quotedAmountOut: plan.amountOut,
    quoteDifferenceRaw: (amountOut - BigInt(plan.amountOut)).toString(),
    totalSuiCostRaw: totalSuiCost?.toString() ?? null,
    // TREE has 6 decimals and SUI has 9. Retain the exact raw cost as well as
    // this fixed-point ratio, rounded down after 12 decimal places.
    treePerTotalSui: totalSuiCost === null ? null : ratioString(amountOut * 1000n, totalSuiCost),
    netSuiReceivedRaw: testCase.direction === 'sell' ? inspection.netSuiChange : null,
    gasUsed: raw.Transaction.effects.gasUsed,
    commandCount: tx.getData().commands.length,
    allocations: plan.legs.map(leg => ({ id: leg.id, label: leg.venueLabel, amountIn: leg.amountIn,
      amountOut: leg.amountOut, minAmountOut: leg.minAmountOut, poolIds: leg.poolIds })),
    ownerBalanceChanges: raw.Transaction.balanceChanges.filter(change => change.address.toLowerCase() === owner),
    simulatedSender: raw.Transaction.transaction.sender,
    simulatedGasOwner: raw.Transaction.transaction.gasData.owner,
    gasPrice: raw.Transaction.transaction.gasData.price,
    gasBudget: raw.Transaction.transaction.gasData.budget,
    gasPayment: raw.Transaction.transaction.gasData.payment,
    checksEnabled: true, inputSource: 'public treasury owner coins/address balance',
    signed: false, submitted: false,
  };
}

const report = {
  schemaVersion: 1,
  classification: 'READ_ONLY_OWNER_SELECTED_PLAN_GAS_COMPARISON',
  collectedAt: new Date().toISOString(), network: 'mainnet', owner,
  ownerSource: 'Public treasury address supplied for read-only checks; no wallet account was connected.',
  sdk: { package: '@mysten/sui', version: sdkPackage.version, transport: 'SuiGrpcClient', runtime: process.version },
  checksEnabled: true, signed: false, submitted: false,
  units: { SUI: 'raw MIST, 9 decimals', TREE: 'raw TREE units, 6 decimals' },
  comparison: {
    planSelection: 'Actual baseline and selected 5%/10% participation plans from one fresh quoteTreeSplitPlans call per case.',
    quoteRankingIncludesGas: false,
    gasFormula: 'computationCost + storageCost - storageRebate',
    buyMetric: 'TREE output / (SUI swap input + simulated gas), after converting their respective raw units.',
    sellMetric: 'SUI output - simulated gas = the owner SUI balance change.',
    rankScope: 'Only these three selected plans; no claim of a global optimum or comparison of all alternatives after gas.',
  },
  limitations: [
    'Current-state simulations with validity checks enabled. They do not authorize, sign, submit, or publish any transaction.',
    'The public treasury coin layout and address-balance gas selection can differ from another wallet, changing gas cost.',
    'Net gas may be negative when storage rebates exceed computation plus storage charges. That is an observed rebate for this simulation, not a generally free swap.',
    'Separate simulations are concurrent within each quote window, not an atomic snapshot of all pools. Prices and gas can change.',
    'Simulation cannot verify DEX Screener indexing or Telegram notifications.',
  ],
  cases: [],
};

for (const testCase of cases) {
  const startedAt = Date.now();
  try {
    const quoted = await quoteTreeSplitPlans({ tokenIn: testCase.tokenIn, tokenOut: testCase.tokenOut,
      amountIn: testCase.amountIn, slippageBps: 100, maxOutputLossBps: 50 }, quotePreviewRoutes);
    const quoteCollectionMs = Date.now() - startedAt;
    const choices = [{ choice: 'baseline', plan: quoted.baseline }, ...quoted.policies.map(policy => ({
      choice: `${policy.minVisibleBps / 100}% participation`, plan: policy.plan, unavailableReason: policy.reason,
    }))];
    // Simulating all three concurrently uses the same fresh quoted inputs and
    // fits the 30-second review window without changing the expiration policy.
    console.log(`${testCase.label}: quote collection ${quoteCollectionMs} ms; remaining freshness ${Date.parse(quoted.expiresAt) - Date.now()} ms.`);
    const settled = await Promise.allSettled(choices.map(async choice => {
      if (!choice.plan) throw new Error(`${choice.choice}: ${choice.unavailableReason ?? 'No complete baseline quote.'}`);
      return simulateSelectedPlan(choice.choice, testCase, choice.plan);
    }));
    const plans = settled.map((result, index) => result.status === 'fulfilled' ? result.value : ({
      choice: choices[index].choice, success: false, error: String(result.reason?.message ?? result.reason),
      checksEnabled: true, signed: false, submitted: false,
    }));
    const baseline = plans.find(plan => plan.choice === 'baseline' && plan.success);
    if (baseline) {
      for (const plan of plans.filter(plan => plan.success)) {
        plan.outputDifferenceFromBaselineRaw = (BigInt(plan.amountOut) - BigInt(baseline.amountOut)).toString();
        plan.gasDifferenceFromBaselineRaw = (BigInt(plan.gasCost) - BigInt(baseline.gasCost)).toString();
        plan.netSuiDifferenceFromBaselineRaw = (BigInt(plan.netSuiChange) - BigInt(baseline.netSuiChange)).toString();
      }
    }
    const comparable = plans.filter(plan => plan.success && plan.withinQuoteWindow);
    const ranked = [...comparable].sort((left, right) => {
      const delta = testCase.direction === 'sell'
        ? BigInt(left.netSuiReceivedRaw) - BigInt(right.netSuiReceivedRaw)
        : BigInt(left.amountOut) * BigInt(right.totalSuiCostRaw) - BigInt(right.amountOut) * BigInt(left.totalSuiCostRaw);
      return delta > 0n ? -1 : delta < 0n ? 1 : 0;
    });
    report.cases.push({ ...testCase, quoteGeneratedAt: quoted.generatedAt, quoteExpiresAt: quoted.expiresAt,
      quoteCollectionMs, totalCollectionMs: Date.now() - startedAt, quoteWarnings: quoted.warnings,
      success: comparable.length === 3, gasAdjustedOrder: ranked.map(plan => plan.choice), plans });
    for (const plan of plans) console.log(`${testCase.label} | ${plan.choice}: ${plan.success
      ? `output=${plan.amountOut}, gas=${plan.gasCost}, ${testCase.direction === 'sell' ? `netSUI=${plan.netSuiReceivedRaw}` : `TREE/totalSUI=${plan.treePerTotalSui}`}, fresh=${plan.withinQuoteWindow}`
      : plan.error}`);
  } catch (error) {
    report.cases.push({ ...testCase, success: false, error: String(error.message ?? error), totalCollectionMs: Date.now() - startedAt });
    console.error(`${testCase.label}: ${error.message ?? error}`);
  }
}

report.completedAt = new Date().toISOString();
await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Saved ${outputPath}`);
if (report.cases.some(testCase => !testCase.success)) process.exitCode = 1;
