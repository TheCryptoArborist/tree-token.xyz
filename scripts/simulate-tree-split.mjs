/** Read-only mainnet PTB simulation. There is no signing or submission path. */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { quotePreviewRoutes } from '../netlify/lib/tree-split-quote-provider.ts';
import { buildSplitTransaction, inspectSplitSimulation, SUI_TYPE, TREE_TYPE } from '../dapp/tree-split-transaction.js';

const args = process.argv.slice(2);
function option(name, fallback) { const index = args.indexOf(name); return index < 0 ? fallback : args[index + 1]; }
// Optional isolated SDK directory is useful for testing the unchanged browser
// pin. It never changes this repository's dependencies or lockfile.
const sdkRoot = resolve(option('--sdk-root', fileURLToPath(new URL('../node_modules/@mysten/sui', import.meta.url))));
const sdkPackage = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'));
const [{ SuiGrpcClient }, { Transaction }, { bcs }] = await Promise.all(['grpc', 'transactions', 'bcs'].map(name =>
  import(pathToFileURL(resolve(sdkRoot, sdkPackage.exports[`./${name}`].import)).href)));
const owner = option('--owner', `0x${'1'.padStart(64, '0')}`);
const syntheticInput = !args.includes('--owner');
const visibleBps = Number(option('--visible-bps', '1000'));
if (![500, 1000].includes(visibleBps)) throw new Error('--visible-bps must be 500 or 1000.');
if (!/^0x[0-9a-fA-F]{64}$/.test(owner)) throw new Error('--owner must be a complete Sui address.');
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const directions = option('--direction', 'both') === 'both' ? ['buy', 'sell'] : [option('--direction')];
if (directions.some(value => !['buy', 'sell'].includes(value))) throw new Error('--direction must be buy, sell, or both.');
const scenarios = args.includes('--matrix')
  ? [
      ['suidex-v2', null], ['suidex-v3', null], ['turbos', null], ['cetus', null],
      ['aftermath-boom', null], ['aftermath-shock', null],
      ['suidex-v3', 'cetus'], ['suidex-v2', 'turbos'], ['aftermath-boom', 'cetus'], ['aftermath-shock', 'turbos'],
    ]
  : [[option('--route', 'suidex-v3'), option('--visible', 'cetus') === 'none' ? null : option('--visible', 'cetus')]];
const results = [];
const findRoute = (set, id) => set.routes.find(route => id === 'cetus' ? route.type === 'direct' && route.venue === 'cetus' : route.id === id);

async function simulate(direction, mainId, visibleId) {
  const tokenIn = direction === 'buy' ? SUI_TYPE : TREE_TYPE;
  const tokenOut = direction === 'buy' ? TREE_TYPE : SUI_TYPE;
  const amount = BigInt(option('--amount', direction === 'buy' ? '1000000000' : '10000000000'));
  const generated = Date.now();
  const base = { tokenIn, tokenOut, slippageBps: 100 };
  const mainAmount = visibleId ? amount - (amount * BigInt(visibleBps) + 9999n) / 10000n : amount;
  const requests = [mainAmount, ...(visibleId ? [amount - mainAmount] : [])];
  const sets = await Promise.all(requests.map(value => quotePreviewRoutes({ ...base, amountIn: value.toString() })));
  const ids = [mainId, ...(visibleId ? [visibleId] : [])];
  const legs = sets.map((set, index) => {
    const route = findRoute(set, ids[index]);
    if (!route) throw new Error(`${ids[index]} unavailable: ${JSON.stringify(set.coverage.filter(item => item.status === 'unavailable'))}`);
    return route;
  });
  const visible = legs.filter(leg => leg.type === 'direct' && ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n);
  const plan = {
    id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'), type: legs.length > 1 ? 'split' : 'direct', tokenIn, tokenOut,
    amountIn: amount.toString(), amountOut: legs.reduce((sum, leg) => sum + BigInt(leg.amountOut), 0n).toString(),
    minAmountOut: legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n).toString(),
    legs, slippageBps: 100, minVisibleBps: visibleId ? visibleBps : 0, visibleAmountIn: visible.toString(), outputLossBps: 0, gasEstimate: null,
    generatedAt: new Date(generated).toISOString(), expiresAt: new Date(generated + 30_000).toISOString(),
  };
  const coinProvider = syntheticInput ? async ({ tx, coinType, amount: value }) =>
    tx.moveCall({ target: '0x2::coin::from_balance', typeArguments: [coinType], arguments: [tx.pure(bcs.u64().serialize(value))] }) : undefined;
  const tx = await buildSplitTransaction({ Transaction, client, owner, plan, coinProvider });
  const transaction = syntheticInput ? tx : await tx.build({ client });
  const raw = await client.core.simulateTransaction({ transaction, checksEnabled: !syntheticInput, include: { effects: true, balanceChanges: true, events: true, transaction: true } });
  const inspection = inspectSplitSimulation({ result: raw, owner, plan, syntheticInput });
  const effects = raw.Transaction.effects;
  return {
    direction, mainId, visibleId, minVisibleBps: plan.minVisibleBps, owner, checksEnabled: !syntheticInput, inputSource: syntheticInput ? 'synthetic Balance fixture' : 'owner coins',
    quoteGeneratedAt: plan.generatedAt, simulatedAt: new Date().toISOString(),
    tokenIn, tokenOut, amountIn: plan.amountIn, quotedAmountOut: plan.amountOut,
    quoteDifferenceRaw: (BigInt(inspection.amountOut) - BigInt(plan.amountOut)).toString(),
    ...inspection, commandCount: tx.getData().commands.length,
    pools: legs.flatMap(leg => leg.poolIds), allocations: legs.map(leg => ({ id: leg.id, amountIn: leg.amountIn, amountOut: leg.amountOut, minAmountOut: leg.minAmountOut })),
    ownerBalanceChanges: raw.Transaction.balanceChanges.filter(change => change.address.toLowerCase() === owner.toLowerCase()),
    gasUsed: effects.gasUsed, gasIncludesSyntheticSetup: syntheticInput,
    simulatedSender: raw.Transaction.transaction?.sender ?? null,
    simulatedGasOwner: raw.Transaction.transaction?.gasData?.owner ?? null,
    gasPayment: raw.Transaction.transaction?.gasData?.payment ?? null,
    ownedInputObjects: tx.getData().inputs.flatMap(input => input.Object?.ImmOrOwnedObject ? [input.Object.ImmOrOwnedObject] : []),
    signed: false, submitted: false,
  };
}
for (const direction of directions) {
  for (const [mainId, visibleId] of scenarios) {
    try {
      const result = await simulate(direction, mainId, visibleId); results.push(result);
      console.error(`${direction} ${mainId}${visibleId ? ` + ${visibleId}` : ''}: OK output=${result.amountOut} netGas=${result.gasCost}`);
    } catch (error) {
      results.push({ direction, mainId, visibleId, success: false, error: error.message, signed: false, submitted: false });
      console.error(`${direction} ${mainId}${visibleId ? ` + ${visibleId}` : ''}: ${error.message}`);
    }
  }
}
const report = {
  classification: syntheticInput ? 'READ_ONLY_SYNTHETIC_SPLIT_PTB_SIMULATION' : 'READ_ONLY_OWNER_SPLIT_PTB_SIMULATION',
  generatedAt: new Date().toISOString(), sdkVersion: sdkPackage.version, browserSdkVersion: '2.23.1 (unchanged)', network: 'mainnet', owner,
  ownerSource: option('--owner-source', syntheticInput ? 'synthetic fixture address' : 'explicit CLI owner'),
  checksEnabled: !syntheticInput, signed: false, submitted: false,
  limitations: syntheticInput
    ? ['Synthetic Balance inputs and disabled validity checks. This validates real pool calls and output accounting, not wallet ownership, spendability, gas selection, or signed execution.', 'Simulation does not publish swaps and cannot prove chart-indexer behavior.']
    : ['Simulation does not publish swaps and cannot prove chart-indexer behavior.'],
  results,
};
const text = `${JSON.stringify(report, null, 2)}\n`;
if (option('--out')) await writeFile(option('--out'), text);
else console.log(text);
if (results.some(result => !result.success)) process.exitCode = 1;
