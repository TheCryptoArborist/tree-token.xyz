import { Transaction } from 'https://esm.run/@mysten/sui@2.23.1/transactions';
import { SuiGrpcClient } from 'https://esm.run/@mysten/sui@2.23.1/grpc';
import { bcs } from 'https://esm.run/@mysten/sui@2.23.1/bcs';
import {
  EXIT_JOURNAL_KEY, loadV2ExitSnapshot, quoteV2Exit, buildV2UnstakeTransaction,
  buildV2RemoveLiquidityTransaction, assertFreshExitSnapshot, assertV2ExitTransaction,
  simulateV2Exit, verifyV2ExitReceipt, parseExitJournal, journalBuilt, createExitOwnerGuard, exitFailure,
} from './earn-v2-exit-core.js';

const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const executionEnabled = ['tree-token.xyz', 'www.tree-token.xyz'].includes(location.hostname.toLowerCase());
const state = { snapshot: null, quote: null, busy: false, request: 0, journal: null, receipt: null, error: '', gas: null };
const guard = createExitOwnerGuard(() => window.playerAddress);
const el = {};
const format = (value, decimals = 0) => {
  const amount = BigInt(value ?? 0); const negative = amount < 0n; const absolute = negative ? -amount : amount;
  const scale = 10n ** BigInt(decimals); const fraction = decimals ? (absolute % scale).toString().padStart(decimals, '0').replace(/0+$/, '') : '';
  return `${negative ? '−' : ''}${(absolute / scale).toLocaleString()}${fraction ? `.${fraction}` : ''}`;
};
const message = (text, kind = '') => { el.status.textContent = text; el.status.className = `status ${kind}`; };
const txDigest = result => result?.Transaction?.digest || result?.digest || result?.effects?.transactionDigest || result?.transactionBlockDigest;
const rejected = error => error?.code === 4001 || /reject|denied|declined|cancelled|canceled/i.test(String(error?.message || ''));
const savedKey = owner => `${EXIT_JOURNAL_KEY}:${owner.toLowerCase()}`;

function saveJournal(value) {
  // A persisted intent prevents a reload from repeating an uncertain wallet request.
  localStorage.setItem(savedKey(value.owner), JSON.stringify(value));
  state.journal = value;
}
function clearJournal() {
  if (state.journal) localStorage.removeItem(savedKey(state.journal.owner));
  state.journal = null; state.receipt = null; state.gas = null; state.error = '';
}
function setBusy(value) {
  state.busy = value; render();
}
function selectedQuote(snapshot) {
  const ready = state.journal?.phase === 'ready';
  return quoteV2Exit(snapshot, ready
    ? { source: 'wallet', action: 'withdraw', amountRaw: state.journal.receivedLpRaw, slippageBps: Number(el.slippage.value) }
    : { source: el.source.value, action: el.action.value, percent: el.percent.value, slippageBps: Number(el.slippage.value) });
}
function calculate() {
  state.quote = null; state.gas = null;
  if (state.snapshot) {
    try { state.quote = selectedQuote(state.snapshot); state.error = ''; }
    catch (error) { state.error = error.message; }
  }
  render();
}

function receiptView(receipt) {
  el.receipt.replaceChildren();
  if (!receipt) { el.receipt.hidden = true; return; }
  el.receipt.hidden = false;
  const title = document.createElement('strong');
  title.textContent = receipt.operation === 'unstake' ? 'LP unstaked on Sui Mainnet' : 'SUI and TREE withdrawn on Sui Mainnet';
  el.receipt.append(title);
  const text = document.createElement('p');
  text.textContent = receipt.operation === 'unstake'
    ? `${format(receipt.receivedLpRaw)} LP units received. Farm fee: ${format(receipt.feeLpRaw)} LP units. ${format(receipt.victoryRaw, 6)} VICTORY rewards received.`
    : `${format(receipt.suiRaw, 9)} SUI and ${format(receipt.treeRaw, 6)} TREE received.`;
  el.receipt.append(text);
  const gas = document.createElement('p'); gas.textContent = `Net network cost: ${format(receipt.netGasRaw, 9)} SUI.`; el.receipt.append(gas);
  if (receipt.digest) {
    const link = document.createElement('a'); link.href = `https://suiscan.xyz/mainnet/tx/${encodeURIComponent(receipt.digest)}`;
    link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'View transaction ↗'; el.receipt.append(link);
  }
}

function render() {
  if (!el.panel) return;
  const owner = window.playerAddress; const journal = state.journal; const ready = journal?.phase === 'ready';
  const pending = journal && ['wallet', 'unknown', 'pending'].includes(journal.phase);
  const complete = journal?.phase === 'complete';
  for (const control of [el.action, el.source, el.percent, el.slippage, ...el.percentButtons]) control.disabled = state.busy || Boolean(journal) || guard.invalid;
  el.refresh.disabled = state.busy || guard.invalid;
  el.source.querySelector('[value="wallet"]').disabled = el.action.value === 'unstake';
  el.available.textContent = state.snapshot ? `Staked: ${format(state.snapshot.stakedLpRaw)} LP units · Wallet: ${format(state.snapshot.walletLpRaw)} LP units` : 'Connect your wallet to load LP balances.';
  const q = state.quote;
  el.lp.textContent = q ? `${format(q.amountRaw)} LP units` : '—';
  el.fee.textContent = q ? q.source === 'staked' ? `${format(q.withdrawalFeeBps, 2)}% · ${format(q.feeLpRaw)} LP units` : 'No farm withdrawal fee for wallet LP' : '—';
  el.netLp.textContent = q ? `${format(q.receivedLpRaw)} LP units` : '—';
  el.sui.textContent = q?.action === 'withdraw' ? `${format(q.suiRaw, 9)} SUI` : 'LP stays in your wallet';
  el.tree.textContent = q?.action === 'withdraw' ? `${format(q.treeRaw, 6)} TREE` : 'LP stays in your wallet';
  el.min.textContent = q?.action === 'withdraw' ? `${format(q.minSuiRaw, 9)} SUI + ${format(q.minTreeRaw, 6)} TREE` : 'Not a liquidity removal';
  el.gas.textContent = state.gas === null ? 'Checked before wallet approval' : `${format(state.gas, 9)} SUI`;
  el.steps.textContent = ready ? 'Step 2 of 2: remove the LP received from your confirmed unstake.'
    : el.action.value === 'unstake' ? 'One wallet approval. Your SUI/TREE liquidity stays together as LP in your wallet.'
      : el.source.value === 'staked' ? 'Two wallet approvals: unstake LP, then withdraw SUI and TREE. Continue here after the first confirmation.'
        : 'One wallet approval. The selected LP returns SUI and TREE to your wallet.';
  el.submit.textContent = state.busy ? 'Checking…' : !owner ? 'Connect wallet' : pending ? 'Check transaction status'
    : complete ? journal.failed ? 'Transaction failed' : 'Exit confirmed' : ready ? 'Withdraw SUI + TREE'
      : el.action.value === 'unstake' ? 'Unstake LP' : el.source.value === 'staked' ? 'Unstake for withdrawal' : 'Withdraw SUI + TREE';
  el.submit.disabled = state.busy || guard.invalid || complete || Boolean(owner && !pending && (!q || !executionEnabled));
  el.recovery.hidden = !(journal && !journal.digest && ['wallet', 'unknown'].includes(journal.phase));
  el.newAction.hidden = !complete;
  el.finishUnstake.hidden = !ready; el.finishUnstake.disabled = state.busy || guard.invalid;
  el.cancelUnknown.hidden = el.recovery.hidden;
  if (guard.invalid) message('The wallet changed. Reload this page before managing another position.', 'error');
  else if (state.error) message(state.error, 'error');
}

async function refresh({ recover = true } = {}) {
  if (state.busy) return;
  const request = ++state.request;
  if (!window.playerAddress || !guard.observe()) { state.snapshot = null; state.quote = null; render(); return; }
  const token = guard.capture(); state.error = ''; setBusy(true);
  try {
    state.journal = parseExitJournal(localStorage.getItem(savedKey(token.owner)), token.owner);
    if (state.journal?.phase === 'wallet') saveJournal({ ...state.journal, phase: 'unknown' });
    message('Loading your LP balance, farm fee and withdrawal eligibility…');
    const snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner: token.owner });
    guard.assert(token); if (request !== state.request) return;
    state.snapshot = snapshot;
    if (!state.journal && !snapshot.stakedLpRaw && snapshot.walletLpRaw) el.source.value = 'wallet';
    if (recover && state.journal?.digest) await reconcile(token);
    guard.assert(token);
    state.quote = state.journal && ['complete', 'pending', 'unknown', 'wallet'].includes(state.journal.phase) ? null : selectedQuote(snapshot);
    if (!state.journal) message(snapshot.unstakeBlocked && el.source.value === 'staked' ? snapshot.unstakeBlocked : 'Choose how much liquidity to manage. Outputs and network cost are checked before wallet approval.');
  } catch (error) { state.error = String(error?.message || error); }
  finally { if (request === state.request) setBusy(false); }
}

async function reconcile(token) {
  const journal = state.journal;
  if (!journal?.digest) {
    message('The previous wallet request has no recorded digest. Check your wallet before starting another exit.', 'warning'); return;
  }
  message('Checking the recorded transaction on Sui Mainnet…');
  const result = await client.core.waitForTransaction({ digest: journal.digest, timeout: 60_000,
    include: { effects: true, balanceChanges: true, events: true } });
  guard.assert(token);
  if (result.$kind === 'FailedTransaction' || result.Transaction?.effects?.status?.success === false) {
    saveJournal({ ...journal, phase: 'complete', failed: true });
    message(exitFailure(result, 'The transaction failed on-chain. No withdrawal continuation was started.'), 'error'); return;
  }
  const receipt = verifyV2ExitReceipt(result, journalBuilt(journal), journal.digest);
  guard.assert(token); state.receipt = receipt; receiptView(receipt);
  if (journal.operation === 'unstake' && journal.action === 'withdraw') {
    saveJournal({ ...journal, phase: 'ready', receivedLpRaw: receipt.receivedLpRaw.toString(), createdObjectIds: receipt.createdObjectIds });
    el.action.value = 'withdraw'; el.source.value = 'wallet';
    message(receipt.feeChanged ? 'LP is in your wallet. The final farm fee differed from the earlier estimate. The next withdrawal uses only the LP actually received.'
      : 'LP is in your wallet. Continue below to withdraw SUI and TREE.', receipt.feeChanged ? 'warning' : 'success');
  } else {
    saveJournal({ ...journal, phase: 'complete' });
    message(journal.operation === 'unstake' ? 'Unstaking is complete. Your LP remains in your wallet.' : 'Withdrawal is complete. SUI and TREE were returned to your wallet.', 'success');
  }
}

function newJournal(built, action) {
  return { version: 1, owner: built.owner, action, operation: built.operation, phase: 'wallet', digest: null,
    amountRaw: built.quote.amountRaw.toString(), receivedLpRaw: built.quote.receivedLpRaw.toString(),
    minSuiRaw: built.quote.minSuiRaw.toString(), minTreeRaw: built.quote.minTreeRaw.toString(),
    previousUnstakeDigest: state.journal?.operation === 'unstake' ? state.journal.digest : null,
    previousReady: state.journal?.phase === 'ready' ? { ...state.journal } : null };
}

function acknowledgeCancelledRequest() {
  if (state.busy || !state.journal || state.journal.digest) return;
  const previous = state.journal.previousReady;
  if (previous) {
    const checked = parseExitJournal(JSON.stringify(previous), window.playerAddress);
    if (!checked || checked.phase !== 'ready') throw new Error('The previous unstake could not be recovered.');
    saveJournal(checked);
  } else clearJournal();
}

function finishAfterUnstaking() {
  if (state.busy || state.journal?.phase !== 'ready') return;
  guard.capture();
  saveJournal({ ...state.journal, action: 'unstake', phase: 'complete' });
  state.quote = null; state.error = '';
  message('Your confirmed unstake is saved. You can manage wallet LP later to withdraw SUI and TREE.', 'success');
  render();
}

async function execute() {
  if (state.busy) return;
  if (!window.playerAddress) { await window.openWalletManager?.({ mode: 'picker' }); await refresh(); return; }
  if (!executionEnabled) { message('V2 exits are available on tree-token.xyz.', 'error'); return; }
  state.error = ''; setBusy(true); let askedWallet = false; let priorJournal = state.journal;
  try {
    const token = guard.capture();
    if (state.journal && ['wallet', 'unknown', 'pending'].includes(state.journal.phase)) { await reconcile(token); return; }
    if (state.journal?.phase === 'complete') return;
    const ready = state.journal?.phase === 'ready';
    if (ready) {
      const displayed = state.quote;
      // Re-derive actual received LP from its finalized receipt on every continuation.
      await reconcile(token);
      state.snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner: token.owner });
      guard.assert(token);
      const refreshed = selectedQuote(state.snapshot); state.quote = refreshed; render();
      if (!displayed || displayed.amountRaw !== refreshed.amountRaw || displayed.minSuiRaw !== refreshed.minSuiRaw || displayed.minTreeRaw !== refreshed.minTreeRaw) {
        message('The withdrawal amounts changed while refreshing. Review the updated amounts, then choose Withdraw SUI + TREE again.');
        return;
      }
    }
    assertFreshExitSnapshot(state.snapshot, token.owner);
    const quote = state.quote;
    if (!quote) throw new Error('Refresh the exit amounts before continuing.');
    const built = quote.source === 'staked'
      ? buildV2UnstakeTransaction({ Transaction, snapshot: state.snapshot, quote, owner: token.owner })
      : buildV2RemoveLiquidityTransaction({ Transaction, snapshot: state.snapshot, quote, owner: token.owner,
        allowedCoinIds: ready ? state.journal.createdObjectIds : undefined });
    message('Checking this exact exit and its network cost on Sui Mainnet…');
    const simulated = await simulateV2Exit({ client, Transaction, built });
    guard.assert(token); assertFreshExitSnapshot(state.snapshot, token.owner);
    if (simulated.receipt.feeChanged) throw new Error('The farm withdrawal fee changed. Refresh to review the current fee.');
    state.gas = simulated.receipt.netGasRaw; render();
    if (typeof window.signAndExecuteTransactionBlock !== 'function') throw new Error('The connected wallet cannot sign this transaction.');
    assertV2ExitTransaction(built.transaction, built.operation, token.owner);
    priorJournal = state.journal;
    const journal = newJournal(built, quote.action); saveJournal(journal);
    guard.assert(token); askedWallet = true;
    message(built.operation === 'unstake' ? 'Approve the selected LP unstake in your wallet.' : 'Approve the SUI and TREE withdrawal in your wallet.');
    const result = await window.signAndExecuteTransactionBlock(built.transaction);
    const digest = txDigest(result);
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,64}$/.test(digest || '')) throw new Error('The wallet returned no transaction digest. Check your wallet before repeating this request.');
    // Persist even if the account changed while the wallet was open. Never continue on the new account.
    saveJournal({ ...journal, phase: 'pending', digest });
    guard.assert(token);
    await reconcile(token);
    guard.assert(token);
    state.snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner: token.owner });
    guard.assert(token);
    if (state.journal?.phase === 'ready') state.quote = selectedQuote(state.snapshot);
    document.getElementById('earnV2PositionRefresh')?.click();
  } catch (error) {
    if (askedWallet && rejected(error) && state.journal?.phase === 'wallet') {
      if (priorJournal) saveJournal(priorJournal); else clearJournal();
      message('Wallet approval was cancelled. No new exit was submitted.', '');
    } else {
      if (askedWallet && state.journal?.phase === 'wallet') saveJournal({ ...state.journal, phase: 'unknown' });
      state.error = String(error?.message || error);
    }
  } finally { setBusy(false); }
}

function init() {
  const panel = document.getElementById('earnV2ExitPanel'); const open = document.getElementById('earnV2ManageLiquidity');
  if (!panel || !open) return;
  panel.classList.add('earn-v2-exit-panel');
  panel.innerHTML = `
    <h4>Manage V2 liquidity</h4>
    <p>Withdraw SUI and TREE from your pool share, or move LP out of the farm. Claim rewards stays separate.</p>
    <div class="earn-v2-exit-choices">
      <label for="earnV2ExitAction">What would you like to do?</label><select id="earnV2ExitAction"><option value="withdraw">Withdraw SUI + TREE</option><option value="unstake">Unstake LP only</option></select>
      <label for="earnV2ExitSource">LP to use</label><select id="earnV2ExitSource"><option value="staked">Staked in farm</option><option value="wallet">Unstaked in wallet</option></select>
      <p id="earnV2ExitAvailable"></p><label for="earnV2ExitPercent">Portion of this LP balance (%)</label><input id="earnV2ExitPercent" type="text" inputmode="decimal" value="25" autocomplete="off">
      <div class="earn-v2-exit-actions">${[25, 50, 75, 100].map(value => `<button class="button secondary" type="button" data-v2-exit-percent="${value}">${value}%</button>`).join('')}</div>
      <label for="earnV2ExitSlippage">Withdrawal slippage</label><select id="earnV2ExitSlippage"><option value="50">0.5%</option><option value="100" selected>1%</option><option value="200">2%</option></select>
    </div>
    <dl class="earn-v2-exit-summary"><div><dt>Selected LP</dt><dd id="earnV2ExitLp">—</dd></div><div><dt>Farm withdrawal fee</dt><dd id="earnV2ExitFee">—</dd></div><div><dt>LP after farm fee</dt><dd id="earnV2ExitNetLp">—</dd></div><div><dt>Estimated SUI returned</dt><dd id="earnV2ExitSui">—</dd></div><div><dt>Estimated TREE returned</dt><dd id="earnV2ExitTree">—</dd></div><div><dt>Minimum received</dt><dd id="earnV2ExitMin">—</dd></div><div><dt>Network cost for this step</dt><dd id="earnV2ExitGas">Checked before wallet approval</dd></div></dl>
    <p id="earnV2ExitSteps"></p><p>Unstaking may also pay available VICTORY farm rewards. Removing liquidity returns both tokens; it does not sell TREE.</p>
    <div class="earn-v2-exit-actions"><button class="button primary" id="earnV2ExitSubmit" type="button">Connect wallet</button><button class="button secondary" id="earnV2ExitRefresh" type="button">Refresh amounts</button></div>
    <p class="status" id="earnV2ExitStatus" role="status" aria-live="polite"></p>
    <div class="earn-v2-exit-receipt" id="earnV2ExitReceipt" hidden></div>
    <div id="earnV2ExitRecovery" hidden><label for="earnV2ExitDigest">Transaction digest from your wallet</label><input id="earnV2ExitDigest" type="text" autocomplete="off"><button class="button secondary" id="earnV2ExitRecover" type="button">Check this transaction</button><p>If you cancelled the request in your wallet, confirm that below before starting again.</p></div>
    <button class="button secondary" id="earnV2ExitCancelUnknown" type="button" hidden>I cancelled in my wallet</button>
    <button class="button secondary" id="earnV2ExitFinishUnstake" type="button" hidden>Finish after unstaking</button>
    <button class="button secondary" id="earnV2ExitNew" type="button" hidden>Manage another amount</button>`;
  Object.assign(el, { panel, open, percentButtons: [...panel.querySelectorAll('[data-v2-exit-percent]')] });
  for (const [key, suffix] of Object.entries({ action: 'Action', source: 'Source', percent: 'Percent', slippage: 'Slippage', available: 'Available', lp: 'Lp', fee: 'Fee', netLp: 'NetLp', sui: 'Sui', tree: 'Tree', min: 'Min', gas: 'Gas', steps: 'Steps', submit: 'Submit', refresh: 'Refresh', status: 'Status', receipt: 'Receipt', recovery: 'Recovery', digest: 'Digest', recover: 'Recover', cancelUnknown: 'CancelUnknown', finishUnstake: 'FinishUnstake', newAction: 'New' })) el[key] = document.getElementById(`earnV2Exit${suffix}`);
  open.addEventListener('click', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden && !state.busy) refresh(); });
  el.action.addEventListener('change', () => { if (el.action.value === 'unstake') el.source.value = 'staked'; calculate(); });
  el.source.addEventListener('change', calculate); el.percent.addEventListener('input', calculate); el.slippage.addEventListener('change', calculate);
  for (const button of el.percentButtons) button.addEventListener('click', () => { el.percent.value = button.dataset.v2ExitPercent; calculate(); });
  el.refresh.addEventListener('click', () => refresh()); el.submit.addEventListener('click', execute);
  el.recover.addEventListener('click', async () => {
    if (state.busy || !state.journal || state.journal.digest) return;
    state.error = ''; setBusy(true);
    try {
      const token = guard.capture();
      const value = { ...state.journal, digest: el.digest.value.trim(), phase: 'pending' };
      parseExitJournal(JSON.stringify(value), token.owner);
      const result = await client.core.waitForTransaction({ digest: value.digest, timeout: 60_000,
        include: { effects: true, balanceChanges: true, events: true } });
      guard.assert(token);
      // A mistyped or unrelated digest must not replace the recoverable intent.
      verifyV2ExitReceipt(result, journalBuilt(value), value.digest);
      saveJournal(value); await reconcile(token);
      state.snapshot = await loadV2ExitSnapshot({ client, bcs, Transaction, owner: token.owner });
      guard.assert(token);
      state.quote = state.journal.phase === 'ready' ? selectedQuote(state.snapshot) : null;
    } catch (error) { state.error = error.message; }
    finally { setBusy(false); }
  });
  el.cancelUnknown.addEventListener('click', () => {
    try { acknowledgeCancelledRequest(); refresh(); }
    catch (error) { state.error = error.message; render(); }
  });
  el.finishUnstake.addEventListener('click', () => {
    try { finishAfterUnstaking(); } catch (error) { state.error = error.message; render(); }
  });
  el.newAction.addEventListener('click', () => { if (!state.busy && state.journal?.phase === 'complete') { clearJournal(); receiptView(null); refresh(); } });
  window.addEventListener('tree:wallet-changed', () => {
    state.request++; guard.observe(); state.snapshot = null; state.quote = null; state.receipt = null; receiptView(null);
    if (!guard.invalid && !panel.hidden) refresh(); else render();
  });
  render();
}
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init, { once: true }) : init();
