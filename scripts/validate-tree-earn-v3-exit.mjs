import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  SUI_COIN_TYPE, TREE_V3_REWARD_TOKENS, MIN_SUI_GAS_RESERVE_RAW, validateVerifiedPool,
  buildRemoveTreeV3Position, buildWithdrawAllAndCloseTreeV3Position, minimumAfterSlippage,
  simulationSucceeded, extractRemoveLiquidityEvent, extractFeeCollectedEvent,
  extractRewardCollectedEvents, positionDeleted,
} from '../dapp/v3-transaction-core.js';

// Unsigned current-state regression only. There is no browser, wallet, keypair,
// signature operation, or transaction submission in this script.
// SUI_SDK_ROOT must point to an existing @mysten/sui 2.23.1 installation.
// Optional: TREE_V3_OWNER, TREE_V3_POSITION_ID, SOURCE_COMMIT, EVIDENCE_FILE.
const repo = fileURLToPath(new URL('..', import.meta.url));
const sdkRoot = process.env.SUI_SDK_ROOT;
const owner = process.env.TREE_V3_OWNER || '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
assert.match(owner, /^0x[0-9a-f]{64}$/i, 'A valid public owner address is required.');
assert.ok(sdkRoot, 'Set SUI_SDK_ROOT to an existing @mysten/sui 2.23.1 installation.');
const sourcePaths = [
  'dapp/earn-preview/native/v3-transactions.js',
  'dapp/earn-preview/native/v3-workspace.js',
  'dapp/v3-transaction-core.js',
  'scripts/validate-tree-earn-v3-exit.mjs',
  'tests/tree-earn-preview-v3-remove.test.mjs',
];
async function sourceHashes() {
  return Object.fromEntries(await Promise.all(sourcePaths.map(async (name) => [name, createHash('sha256').update(await readFile(path.join(repo, name))).digest('hex')])));
}
const report = {
  schemaVersion: 1,
  ok: false,
  sourceCommit: process.env.SOURCE_COMMIT || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(),
  sourceFiles: await sourceHashes(),
  startedAt: new Date().toISOString(),
  completedAt: null,
  network: 'mainnet',
  walletConnected: false,
  signatureRequested: false,
  transactionSubmitted: false,
  counts: { simulations: 0, signatures: 0, submissions: 0 },
  checks: [],
};

function verify(result, positionId, liquidityRaw, close, minSuiRaw = 0n, minTreeRaw = 0n) {
  assert.ok(simulationSucceeded(result), 'The unsigned removal simulation must succeed.');
  const removal = extractRemoveLiquidityEvent(result, positionId);
  assert.ok(removal, 'The verified pool and position must emit a removal event.');
  assert.equal(removal.liquidityRaw, liquidityRaw, 'Removed liquidity must match the requested amount.');
  assert.ok(removal.suiRaw >= minSuiRaw && removal.treeRaw >= minTreeRaw, 'Both displayed minimum amounts must be respected.');
  const fees = close ? extractFeeCollectedEvent(result, positionId) : null;
  const rewards = close ? extractRewardCollectedEvents(result, positionId) : [];
  if (close) {
    assert.ok(fees, 'Full withdrawal must collect fees.');
    assert.equal(rewards.length, TREE_V3_REWARD_TOKENS.length, 'Full withdrawal must collect all supported rewards.');
    for (const token of TREE_V3_REWARD_TOKENS) assert.equal(rewards.filter((reward) => reward.coinType === token.coinType).length, 1);
    assert.ok(positionDeleted(result, positionId), 'Full withdrawal must close the position.');
  } else assert.equal(positionDeleted(result, positionId), false, 'Partial withdrawal must leave the position open.');
  return { removal, fees, rewards, positionDeleted: positionDeleted(result, positionId) };
}

try {
  const sdkPackage = JSON.parse(await readFile(path.join(sdkRoot, 'package.json'), 'utf8'));
  assert.equal(sdkPackage.version, '2.23.1', 'Use the same SDK version as the browser module.');
  const [{ SuiGrpcClient }, { Transaction }] = await Promise.all([
    import(pathToFileURL(path.join(sdkRoot, 'dist/grpc/index.mjs')).href),
    import(pathToFileURL(path.join(sdkRoot, 'dist/transactions/index.mjs')).href),
  ]);
  const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
  const response = await fetch(`https://tree-token.xyz/api/tree-v3-overview?owner=${encodeURIComponent(owner)}`, { signal: AbortSignal.timeout(30_000), headers: { Accept: 'application/json' }, cache: 'no-store' });
  assert.ok(response.ok, `The public V3 position read returned ${response.status}.`);
  const overview = await response.json();
  assert.equal(overview.status, 'ok', 'The wallet position scan must be complete.');
  assert.equal(overview.owner.toLowerCase(), owner.toLowerCase());
  validateVerifiedPool(overview.pool);
  const positions = overview.positions.filter((position) => BigInt(position.liquidityRaw) > 0n);
  const position = process.env.TREE_V3_POSITION_ID
    ? positions.find((item) => item.objectId === process.env.TREE_V3_POSITION_ID)
    : positions[0];
  assert.ok(position, 'No positive verified V3 position is available for an unsigned regression.');
  const balance = await client.core.getBalance({ owner, coinType: SUI_COIN_TYPE });
  assert.ok(BigInt(balance.balance.balance) >= MIN_SUI_GAS_RESERVE_RAW, 'The public owner must have the existing gas reserve required by the preview.');
  report.checks.push({ name: 'verified-current-position-and-gas-reserve', ok: true, owner, positionId: position.objectId, liquidityRaw: position.liquidityRaw, tickLower: position.tickLower, tickUpper: position.tickUpper, sdkVersion: sdkPackage.version });

  for (const percentage of [10, 100]) {
    const close = percentage === 100;
    const liquidityRaw = BigInt(position.liquidityRaw) * BigInt(percentage) / 100n;
    assert.ok(liquidityRaw > 0n);
    const build = close ? buildWithdrawAllAndCloseTreeV3Position : buildRemoveTreeV3Position;
    const simulate = async (transaction) => {
      report.counts.simulations += 1;
      return client.core.simulateTransaction({ transaction, checksEnabled: true, include: { effects: true, events: true, balanceChanges: true, commandResults: true } });
    };
    const params = { Transaction, owner, positionId: position.objectId, liquidityRaw };
    const first = verify(await simulate(build(params)), position.objectId, liquidityRaw, close);
    const minSuiRaw = minimumAfterSlippage(first.removal.suiRaw, 50);
    const minTreeRaw = minimumAfterSlippage(first.removal.treeRaw, 50);
    const final = verify(await simulate(build({ ...params, minSuiRaw, minTreeRaw })), position.objectId, liquidityRaw, close, minSuiRaw, minTreeRaw);
    report.checks.push({ name: close ? 'full-withdraw-and-close' : 'partial-removal', ok: true,
      percentage, slippageBps: 50, positionId: position.objectId, liquidityRaw: String(liquidityRaw),
      suiRaw: String(final.removal.suiRaw), treeRaw: String(final.removal.treeRaw), minSuiRaw: String(minSuiRaw), minTreeRaw: String(minTreeRaw),
      removalEventVerified: true, positionDeleted: final.positionDeleted,
      feeEventVerified: Boolean(final.fees), rewardEventsVerified: final.rewards.length,
      fees: final.fees ? { suiRaw: String(final.fees.suiRaw), treeRaw: String(final.fees.treeRaw) } : null,
      rewards: final.rewards.map((reward) => ({ symbol: reward.symbol, coinType: reward.coinType, amountRaw: String(reward.amountRaw) })),
    });
  }
  assert.deepEqual(await sourceHashes(), report.sourceFiles, 'Source files changed during the unsigned regression.');
  report.ok = true;
} catch (error) {
  report.error = String(error?.stack || error);
  process.exitCode = 1;
} finally {
  report.completedAt = new Date().toISOString();
  const output = `${JSON.stringify(report, null, 2)}\n`;
  if (process.env.EVIDENCE_FILE) {
    await mkdir(path.dirname(path.resolve(process.env.EVIDENCE_FILE)), { recursive: true });
    await writeFile(process.env.EVIDENCE_FILE, output);
  }
  process.stdout.write(output);
}
