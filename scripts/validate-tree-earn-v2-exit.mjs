// Read-only mainnet verification. This script never connects, signs or submits.
// SUI_SDK_ROOT must point to @mysten/sui@2.23.1. EVIDENCE_FILE controls output.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  verifyV2ExitInterfaces, loadV2ExitSnapshot, quoteV2Exit, buildV2UnstakeTransaction,
  buildV2RemoveLiquidityTransaction, simulateV2Exit,
} from '../dapp/earn-preview/native/earn-v2-exit-core.js';
import { V2_LP_COIN_TYPE, V2_LP_TYPE, SUI_TYPE, V2_PACKAGE } from '../dapp/earn-transactions-core.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sdkRoot = process.env.SUI_SDK_ROOT;
assert(sdkRoot, 'Set SUI_SDK_ROOT to the installed @mysten/sui@2.23.1 package directory.');
const sdkVersion = JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8')).version;
assert.equal(sdkVersion, '2.23.1', 'The evidence must use the deployed SDK version.');
const [{ SuiGrpcClient }, { Transaction }, { bcs }] = await Promise.all(['grpc', 'transactions', 'bcs'].map(name => import(pathToFileURL(resolve(sdkRoot, 'dist', name, 'index.mjs')).href)));
const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const devOwner = '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
const output = resolve(process.env.EVIDENCE_FILE || '/tmp/tree-earn-v2-exit-evidence.json');
const sourceFiles = {};
for (const path of ['dapp/earn-preview/native/earn-v2-exit-core.js', 'dapp/earn-preview/native/earn-v2-exit.js', 'dapp/earn-transactions-core.js', 'scripts/validate-tree-earn-v2-exit.mjs']) {
  sourceFiles[path] = createHash('sha256').update(await readFile(resolve(root, path))).digest('hex');
}
const report = {
  schemaVersion: 1, ok: false,
  sourceCommit: process.env.SOURCE_COMMIT || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  sourceFiles, startedAt: new Date().toISOString(), completedAt: null, network: 'mainnet', sdkVersion,
  walletConnected: false, signatureRequested: false, transactionSubmitted: false,
  simulationValidation: 'Full checks enabled; no skipChecks and no staged simulation outputs used as live inputs.',
  checks: [],
};
const json = value => JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item, 2);
const add = (name, evidence) => { report.checks.push({ name, ok: true, ...evidence }); console.log(`${name}: PASS`); };

async function simulateUnstake(name, percent) {
  const snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner: devOwner });
  assert.equal(snapshot.unstakeBlocked, ''); assert.equal(snapshot.canUnstakeNow, true);
  const quote = quoteV2Exit(snapshot, { source: 'staked', action: 'withdraw', percent });
  const built = buildV2UnstakeTransaction({ Transaction, snapshot, quote, owner: devOwner });
  const { result, receipt } = await simulateV2Exit({ client, Transaction, built });
  assert.equal(receipt.feeLpRaw, quote.amountRaw * snapshot.withdrawalFeeBps / 10_000n);
  assert.equal(receipt.receivedLpRaw, quote.receivedLpRaw);
  const positionEffect = result.Transaction.effects.changedObjects.find(item => item.objectId === snapshot.position.objectId);
  assert(positionEffect, 'The owned staking position effect is required.');
  if (percent === '100') assert.equal(positionEffect.idOperation, 'Deleted');
  else { assert.equal(positionEffect.idOperation, 'None'); assert.equal(positionEffect.outputOwner?.AddressOwner, devOwner); }
  assert.equal(built.transaction.getData().gasData.budget, null, 'Simulation must leave the original gas selection to the wallet.');
  add(name, {
    owner: devOwner, ownerRole: 'Public developer wallet from the supplied test; unsigned simulation only.',
    percent, positionId: snapshot.position.objectId, stakedLpRaw: snapshot.stakedLpRaw,
    developerWalletLpRaw: snapshot.walletLpRaw, withdrawalFeeBps: snapshot.withdrawalFeeBps,
    deployedEligibility: { canUnstakeNow: snapshot.canUnstakeNow, minimumUnstakeTimeSeconds: snapshot.unlockAtSeconds },
    poolEvidence: snapshot.evidence, selectedLpRaw: quote.amountRaw, receivedLpRaw: receipt.receivedLpRaw,
    farmFeeLpRaw: receipt.feeLpRaw, victoryRewardsRaw: receipt.victoryRaw, netGasRaw: receipt.netGasRaw,
    simulatedDigest: receipt.digest, positionEffect,
    events: result.Transaction.events, balanceChanges: result.Transaction.balanceChanges,
    removalNotComposed: true, originalTransactionRetainsWalletGas: true,
  });
}

async function positiveWalletHolder() {
  const seen = new Set(); let after = null;
  for (let page = 0; page < 8; page++) {
    const response = await fetch('https://graphql.mainnet.sui.io/graphql', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({ query: 'query($type:String!,$after:String){objects(first:50,after:$after,filter:{type:$type}){pageInfo{hasNextPage endCursor}nodes{address owner{__typename ... on AddressOwner{address{address}}}asMoveObject{contents{json}}}}}', variables: { type: V2_LP_COIN_TYPE, after } }),
    });
    const payload = await response.json(); assert(response.ok && !payload.errors?.length && payload.data?.objects, 'Public LP discovery failed.');
    for (const coin of payload.data.objects.nodes) {
      const owner = coin.owner?.__typename === 'AddressOwner' ? coin.owner.address?.address : null;
      if (!owner || /^0x0+$/.test(owner) || owner === devOwner || seen.has(owner) || BigInt(coin.asMoveObject?.contents?.json?.balance || 0) <= 0n) continue;
      seen.add(owner);
      const balance = await client.core.getBalance({ owner, coinType: SUI_TYPE });
      if (BigInt(balance.balance?.balance ?? balance.balance?.totalBalance ?? balance.balance ?? 0) < 100_000_000n) continue;
      const snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner });
      if (snapshot.walletLpRaw > 100_000n && !snapshot.removalBlocked) return { owner, snapshot, discoveryCoinId: coin.address, gasBalance: balance };
    }
    if (!payload.data.objects.pageInfo.hasNextPage) break;
    after = payload.data.objects.pageInfo.endCursor;
  }
  throw new Error('No separate public owner with verified positive wallet LP and sufficient SUI was found. No removal coverage is claimed.');
}

try {
  const functions = await verifyV2ExitInterfaces(client);
  add('deployed-interfaces', { packageId: V2_PACKAGE, functions, stakedExitRequiresSeparateTransactions: true });
  await simulateUnstake('partial-unstake', '25');
  await simulateUnstake('full-unstake', '100');
  const holder = await positiveWalletHolder();
  const quote = quoteV2Exit(holder.snapshot, { source: 'wallet', percent: '1', slippageBps: 100 });
  const built = buildV2RemoveLiquidityTransaction({ Transaction, snapshot: holder.snapshot, quote, owner: holder.owner });
  const { result, receipt } = await simulateV2Exit({ client, Transaction, built });
  assert(receipt.suiRaw >= quote.minSuiRaw && receipt.treeRaw >= quote.minTreeRaw);
  assert.equal(quote.feeLpRaw, 0n);
  add('wallet-lp-removal', {
    owner: holder.owner, ownerRole: 'Separate public positive-LP holder; not the developer wallet and not a staged unstake output.',
    discoveryCoinId: holder.discoveryCoinId, gasBalance: holder.gasBalance, walletLpRaw: holder.snapshot.walletLpRaw,
    selectedCoinIds: built.coinIds, selectedLpRaw: quote.amountRaw, withdrawalFeeBps: 0,
    minSuiRaw: quote.minSuiRaw, minTreeRaw: quote.minTreeRaw, receivedSuiRaw: receipt.suiRaw, receivedTreeRaw: receipt.treeRaw,
    netGasRaw: receipt.netGasRaw, simulatedDigest: receipt.digest, poolEvidence: holder.snapshot.evidence,
    events: result.Transaction.events, balanceChanges: result.Transaction.balanceChanges,
    lpType: V2_LP_TYPE, actualPositiveWalletCoinsVerified: true,
  });
  report.ok = true;
} catch (error) {
  report.error = String(error?.stack || error); process.exitCode = 1; console.error(String(error?.message || error));
} finally {
  report.completedAt = new Date().toISOString(); await mkdir(dirname(output), { recursive: true }); await writeFile(output, `${json(report)}\n`);
  console.log(`Evidence: ${output}`);
}
