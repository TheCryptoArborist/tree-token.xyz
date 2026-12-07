#!/usr/bin/env node
// Public, unsigned Mainnet checks. No wallet connection, signer or submission.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import * as core from '../dapp/earn-v2-add-core.js';
import { V2_POOL, V2_PACKAGE, SUI_TYPE, TREE_TYPE } from '../dapp/earn-transactions-core.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const evidenceDir = resolve(process.env.EVIDENCE_DIR || '/tmp/tree-earn-v2-add-unsigned');
const reportPath = resolve(evidenceDir, 'report.json');
const sdkRoot = process.env.SUI_SDK_ROOT ? resolve(process.env.SUI_SDK_ROOT) : null;
const sdkImport = part => sdkRoot ? pathToFileURL(resolve(sdkRoot, `dist/${part}/index.mjs`)).href : `@mysten/sui/${part}`;
const OWNER = '0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6';
const paths = [
  'dapp/earn-v2-add-core.js', 'dapp/earn-v2-add.js', 'dapp/earn-transactions-core.js',
  'tests/earn-v2-add-core.test.mjs', 'scripts/validate-tree-earn-v2-add.mjs',
];
const json = value => JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item, 2);
const sourceCommit = process.env.SOURCE_COMMIT || execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
assert.match(sourceCommit, /^[a-f0-9]{40}$/i, 'SOURCE_COMMIT must be a full Git commit ID.');
const report = { schemaVersion: 1, ok: false, sourceCommit, startedAt: new Date().toISOString(), completedAt: null,
  network: 'mainnet', sdkVersion: null, sourceFiles: {}, walletConnected: false, signatureRequested: false, transactionSubmitted: false,
  simulationValidation: 'Full transaction validation on independently built unsigned bytes. Gas resolves only on a clone. Simulated LP never becomes a live stake input.',
  checks: [] };
await mkdir(evidenceDir, { recursive: true });
async function check(name, task) {
  try { const proof = await task(); report.checks.push({ name, ok: true, ...proof }); return proof; }
  catch (error) { report.checks.push({ name, ok: false, error: String(error?.message || error) }); throw error; }
}

try {
  for (const path of paths) report.sourceFiles[path] = createHash('sha256').update(await readFile(resolve(root, path))).digest('hex');
  const installed = sdkRoot ? JSON.parse(await readFile(resolve(sdkRoot, 'package.json'), 'utf8'))
    : JSON.parse(await readFile(resolve(root, 'node_modules/@mysten/sui/package.json'), 'utf8'));
  assert.equal(installed.version, '2.23.1', 'This release must preserve the installed Sui SDK.'); report.sdkVersion = installed.version;
  const [{ SuiGrpcClient }, { Transaction }] = await Promise.all([import(sdkImport('grpc')), import(sdkImport('transactions'))]);
  const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });

  await check('deployed-v2-add-interfaces', async () => {
    const interfaces = await core.verifyV2AddInterfaces(client);
    const farmTerms = await core.loadV2AddStakeTerms({ client, Transaction, amountRaw: 1_000_000n });
    return { packageId: V2_PACKAGE, functions: interfaces.map(item => `${item.moduleName}::${item.name}`),
      depositReturnsComposableLp: interfaces.find(item => item.name === 'add_liquidity').returns.length !== 0,
      optionalStakeUsesSeparateTransaction: true, farmDepositFeeBps: farmTerms.depositFeeBps, farmFeeEvidence: farmTerms.evidence,
      stakeTermsExample: { submittedLpRaw: farmTerms.amountRaw, creditedLpRaw: farmTerms.creditedLpRaw, feeLpRaw: farmTerms.feeLpRaw } };
  });
  await check('public-pool-quote', async () => {
    let walletRead = false;
    const publicClient = { core: {
      getMoveFunction: args => client.core.getMoveFunction(args), getObjects: args => client.core.getObjects(args),
      getBalance: () => { walletRead = true; throw new Error('A disconnected quote requested a wallet balance.'); },
      listCoins: () => { walletRead = true; throw new Error('A disconnected quote requested wallet coins.'); },
    } };
    const snapshot = await core.loadV2AddSnapshot({ client: publicClient });
    const buy = core.quoteV2Add(snapshot, { token: 'SUI', amountRaw: 10_000_000n });
    const reverse = core.quoteV2Add(snapshot, { token: 'TREE', amountRaw: buy.treeRaw });
    assert.equal(snapshot.owner, null); assert.equal(snapshot.balances, null); assert.equal(walletRead, false);
    assert.ok(buy.treeRaw > 0n && reverse.suiRaw > 0n);
    return { poolId: V2_POOL, poolVersion: snapshot.evidence.poolVersion, disconnectedBalanceReads: 0,
      suiInput: buy.suiRaw, pairedTree: buy.treeRaw, treeInput: reverse.treeRaw, pairedSui: reverse.suiRaw };
  });

  const successful = [];
  async function simulate(token, amountRaw) {
    const snapshot = await core.loadV2AddSnapshot({ client, owner: OWNER });
    const quote = core.quoteV2Add(snapshot, { token, amountRaw });
    const built = await core.buildV2AddTransaction({ Transaction, client, snapshot, quote, owner: OWNER });
    const beforeGas = JSON.stringify(built.transaction.getData().gasData);
    const simulation = await core.simulateV2Add({ client, Transaction, built });
    assert.equal(JSON.stringify(built.transaction.getData().gasData), beforeGas);
    assert.equal(built.transaction.getData().gasData.payment, null);
    assert.equal(built.transaction.getData().gasData.budget, null);
    assert.equal(simulation.receipt.simulated, true); assert.equal(simulation.receipt.digest, null);
    const calls = simulation.result.Transaction.transaction.commands.filter(item => item.MoveCall).map(item => item.MoveCall);
    assert.equal(calls.filter(call => call.module === 'router' && call.function === 'add_liquidity').length, 1);
    assert.ok(calls.every(call => call.function === 'add_liquidity' || call.function === 'redeem_funds'));
    const proof = { anchor: token, inputCaps: { suiRaw: quote.suiRaw, treeRaw: quote.treeRaw },
      protectedMinimums: { suiRaw: quote.minSuiRaw, treeRaw: quote.minTreeRaw },
      deposited: { suiRaw: simulation.receipt.suiRaw, treeRaw: simulation.receipt.treeRaw }, mintedLpRaw: simulation.receipt.lpRaw,
      netGasRaw: simulation.receipt.netGasRaw, simulatedLpCoinId: simulation.receipt.lpCoinId,
      poolId: V2_POOL, poolVersion: snapshot.evidence.poolVersion, unsignedBytes: simulation.bytes.length,
      addressBalanceFunding: calls.filter(call => call.function === 'redeem_funds').map(call => call.typeArguments[0]),
      walletTransactionGasUnmodified: true, simulationOnly: true };
    successful.push({ built, simulation, proof });
    return proof;
  }
  await check('direct-deposit-sui-input', () => simulate('SUI', 10_000_000n));
  await check('direct-deposit-tree-input', () => simulate('TREE', 1_000_000n));
  await check('no-swap-and-wallet-gas-preserved', async () => {
    for (const { built, simulation } of successful) {
      core.assertV2AddTransaction(built);
      assert.deepEqual(built.transaction.getData().gasData, { budget: null, price: null, owner: null, payment: null });
      const calls = simulation.result.Transaction.transaction.commands.filter(item => item.MoveCall).map(item => item.MoveCall.function);
      assert.ok(!calls.some(name => /swap/i.test(name)));
    }
    return { directionsChecked: successful.length, sdkVersion: installed.version, swapCalls: 0, walletGasFieldsPinned: 0,
      fundingTypes: [SUI_TYPE, TREE_TYPE], reserveSuiRaw: core.V2_ADD_GAS_RESERVE_RAW };
  });
  await check('deposit-receipt-created-lp', async () => {
    for (const { built, simulation } of successful) {
      assert.deepEqual(simulation.receipt.createdObjectIds, [simulation.receipt.lpCoinId]);
      assert.ok(simulation.receipt.lpRaw > 0n);
      assert.throws(() => core.verifyV2AddReceipt(simulation.result, built), /digest/,
        'An unsigned simulation must never verify as a finalized deposit receipt.');
      await assert.rejects(core.buildV2AddedLpStake({ Transaction, client, owner: OWNER, receipt: simulation.receipt }), /finalized/);
    }
    return { mintEventAndCoinTypeVerified: true, exactSenderVerified: true, protectedCapsAndMinimumsVerified: true,
      mintedLpObjectsChecked: successful.length, simulatedOutputsUsedAsLiveInputs: 0,
      optionalStakeValidation: 'Deployed ABI plus strict minted-LP-only unit regressions; no nonexistent simulated LP is submitted or used as a live input.' };
  });
  await check('v2-add-safety-regressions', async () => {
    const output = execFileSync(process.execPath, [resolve(root, 'tests/earn-v2-add-core.test.mjs')], {
      cwd: root, encoding: 'utf8', timeout: 60_000, env: { ...process.env, ...(sdkRoot ? { SUI_SDK_ROOT: sdkRoot } : {}) },
    });
    assert.match(output, /V2 add core regressions passed/);
    return { summary: output.trim(), isolatedWalletBoundary: true };
  });
  report.ok = true;
} catch (error) {
  report.error = String(error?.message || error); process.exitCode = 1;
} finally {
  report.completedAt = new Date().toISOString();
  await writeFile(reportPath, `${json(report)}\n`);
  console.log(json({ ok: report.ok, reportPath, checks: report.checks.map(({ name, ok }) => ({ name, ok })), error: report.error }));
}
