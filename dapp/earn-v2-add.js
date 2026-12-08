const JOURNAL_PREFIX = 'tree:v2:add-both:v1:';
const QUANTITY_FIELDS = ['amountRaw', 'suiRaw', 'treeRaw', 'minSuiRaw', 'minTreeRaw', 'expectedLpRaw', 'deadline'];
const PENDING_PHASES = new Set(['wallet', 'unknown', 'pending']);
const DIGEST = /^[1-9A-HJ-NP-Za-km-z]{32,64}$/;
const ADDRESS = /^0x[0-9a-f]{64}$/i;
const GAS_RESERVE = 100_000_000n;
const INCLUDE = { effects: true, balanceChanges: true, events: true, transaction: true, objectTypes: true };

export function formatV2AddAmount(value, decimals = 0, grouped = true) {
  const signed = BigInt(value), raw = signed < 0n ? -signed : signed; const scale = 10n ** BigInt(decimals);
  const fraction = (raw % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  return `${signed < 0n ? '-' : ''}${grouped ? (raw / scale).toLocaleString('en-US') : raw / scale}${fraction ? `.${fraction}` : ''}`;
}

export function parseV2AddAmount(value, decimals) {
  const text = String(value ?? '').trim();
  if (!/^\d+(?:\.\d*)?$/.test(text)) throw new Error('Enter a positive token amount.');
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > decimals) throw new Error(`Use no more than ${decimals} decimal places.`);
  const raw = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0') || '0');
  if (raw <= 0n) throw new Error('Enter a positive token amount.');
  if (raw > 18_446_744_073_709_551_615n) throw new Error('The amount is too large.');
  return raw;
}

function normalizeOwner(value) { return ADDRESS.test(value || '') ? value.toLowerCase() : null; }
function quantity(value) {
  if (!/^\d{1,78}$/.test(String(value))) throw new Error('The saved deposit amount is invalid.');
  return BigInt(value);
}
function stakeTermsRecord(value, amountRaw) {
  const amount = quantity(amountRaw), bps = Number(value?.depositFeeBps);
  if (!Number.isSafeInteger(bps) || bps < 0 || bps >= 10_000 || amount <= 0n
    || quantity(value?.amountRaw) !== amount || quantity(value?.feeLpRaw) !== amount * BigInt(bps) / 10_000n
    || quantity(value?.creditedLpRaw) !== amount - quantity(value?.feeLpRaw)
    || !Number.isSafeInteger(value?.capturedAt) || value.capturedAt < 0) throw new Error('The farm deposit fee could not be verified.');
  return { amountRaw: amount.toString(), depositFeeBps: bps, feeLpRaw: quantity(value.feeLpRaw).toString(),
    creditedLpRaw: quantity(value.creditedLpRaw).toString(), capturedAt: value.capturedAt };
}
function quoteRecord(quote, owner) {
  if (!quote || normalizeOwner(quote.owner) !== owner || !['SUI', 'TREE'].includes(quote.token)) throw new Error('The saved deposit belongs to another wallet.');
  const record = { owner, token: quote.token, slippageBps: Number(quote.slippageBps), capturedAt: Number(quote.capturedAt), expiresAt: Number(quote.expiresAt) };
  for (const key of QUANTITY_FIELDS) record[key] = quantity(quote[key]).toString();
  if (![50, 100, 200].includes(record.slippageBps) || !Number.isSafeInteger(record.capturedAt) || !Number.isSafeInteger(record.expiresAt)
    || record.capturedAt < 0 || record.expiresAt <= record.capturedAt || quantity(record.suiRaw) <= 0n || quantity(record.treeRaw) <= 0n
    || quantity(record.amountRaw) !== quantity(record.token === 'SUI' ? record.suiRaw : record.treeRaw)
    || quantity(record.expectedLpRaw) <= 0n || quantity(record.deadline) <= 0n
    || quantity(record.minSuiRaw) <= 0n || quantity(record.minTreeRaw) <= 0n
    || quantity(record.minSuiRaw) > quantity(record.suiRaw) || quantity(record.minTreeRaw) > quantity(record.treeRaw)) throw new Error('The saved deposit quote is invalid.');
  return record;
}
function restoreQuote(record, owner) {
  const valid = quoteRecord(record, owner);
  for (const key of QUANTITY_FIELDS) valid[key] = BigInt(valid[key]);
  return valid;
}
export function parseV2AddJournal(raw, owner) {
  if (!raw) return null;
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!data || data.version !== 1 || normalizeOwner(data.owner) !== owner || !['add', 'stake'].includes(data.operation)
    || !['wallet', 'unknown', 'pending', 'ready', 'complete', 'failed'].includes(data.phase)) throw new Error('The saved deposit record could not be validated.');
  const result = { version: 1, owner, operation: data.operation, phase: data.phase, quote: quoteRecord(data.quote, owner),
    digest: data.digest || null, depositDigest: data.depositDigest || null, stake: null };
  for (const digest of [result.digest, result.depositDigest]) if (digest !== null && !DIGEST.test(digest)) throw new Error('The saved transaction digest is invalid.');
  if (['pending', 'ready', 'complete', 'failed'].includes(result.phase) && !result.digest) throw new Error('The saved transaction digest is missing.');
  if (result.phase === 'ready' && result.operation !== 'add') throw new Error('The saved deposit continuation is invalid.');
  if (result.operation === 'stake') {
    const stake = data.stake;
    if (!result.depositDigest || !stake || !Array.isArray(stake.lpCoinIds) || stake.lpCoinIds.length !== 1
      || !ADDRESS.test(stake.lpCoinIds[0]) || stake.positionId !== null && !ADDRESS.test(stake.positionId || '')
      || stake.vaultId !== null && !ADDRESS.test(stake.vaultId || '') || Boolean(stake.positionId) !== Boolean(stake.vaultId)
      || !Number.isSafeInteger(stake.capturedAt) || stake.capturedAt < 0
      || quantity(stake.amountRaw) <= 0n || stake.depositDigest !== result.depositDigest) throw new Error('The saved LP stake is invalid.');
    result.stake = { ...stakeTermsRecord(stake, stake.amountRaw), lpCoinIds: [...stake.lpCoinIds], positionId: stake.positionId, vaultId: stake.vaultId,
      depositDigest: result.depositDigest };
  }
  return result;
}
function builtFromJournal(journal) {
  return journal.operation === 'add' ? { operation: 'add', owner: journal.owner, quote: restoreQuote(journal.quote, journal.owner) }
    : { operation: 'stake', owner: journal.owner, ...journal.stake, amountRaw: BigInt(journal.stake.amountRaw) };
}
function walletDigest(result) { return result?.Transaction?.digest || result?.digest || result?.effects?.transactionDigest || result?.transactionBlockDigest; }
function wasRejected(error) {
  return [4001, '4001', 'USER_REJECTED_REQUEST'].includes(error?.code) || error?.name === 'UserRejectedRequestError'
    || /\buser\s+(?:rejected|denied|declined|cancelled|canceled)\b|\b(?:rejected|denied|declined|cancelled|canceled)\s+by\s+(?:the\s+)?user\b/i.test(String(error?.message || ''));
}
function failedTransaction(result) { return result?.$kind === 'FailedTransaction' || result?.Transaction?.effects?.status?.success === false || result?.Transaction?.status?.success === false; }
function sameAmounts(a, b) { return a && b && ['suiRaw', 'treeRaw', 'minSuiRaw', 'minTreeRaw', 'amountRaw'].every(key => String(a[key]) === String(b[key])) && a.token === b.token && a.slippageBps === b.slippageBps; }

// A restored, settled request is history while the holder types a new deposit.
function hasRestoredResult(state) {
  return !state.receipt && !state.stakeReceipt && ['ready', 'complete', 'failed'].includes(state.journal?.phase);
}
function journalForForm(state) {
  return hasRestoredResult(state) && (state.input.trim() || state.journal.phase === 'complete') ? null : state.journal;
}

/** The controller never signs from quote refresh, wallet events, or recovery. */
export function createV2AddController(deps) {
  const now = deps.now || Date.now;
  const state = { owner: null, invalidOwner: false, mode: 'both', token: 'SUI', input: '', slippageBps: 100,
    snapshot: null, quote: null, loading: false, busy: false, phase: 'idle', status: 'Enter either token amount. The other amount is calculated from the current pool.',
    statusKind: '', error: '', gas: null, receipt: null, stakeReceipt: null, stakeTerms: null, termsLoading: false, termsError: '', journal: null, storageBlocked: false, revision: 0 };
  let restoredDeposit = null, termsRequest = 0;
  let boundOwner = null, readRequest = 0, journalOwner = null;
  const emit = () => deps.onChange?.({ ...state });
  const message = (text, kind = '') => { state.status = text; state.statusKind = kind; };
  const currentOwner = () => normalizeOwner(deps.getOwner?.());
  const journalKey = owner => JOURNAL_PREFIX + owner;
  const pending = () => Boolean(state.journal && PENDING_PHASES.has(state.journal.phase));
  function observeOwner() {
    const owner = currentOwner();
    if (boundOwner && owner !== boundOwner) {
      state.invalidOwner = true; state.revision++; readRequest++; state.snapshot = null; state.quote = null;
      state.receipt = null; state.stakeReceipt = null; state.stakeTerms = null; state.journal = null; state.owner = owner;
      message('The wallet changed. Reload this page before adding liquidity with another wallet.', 'error'); emit(); return false;
    }
    if (owner !== state.owner) { state.revision++; readRequest++; state.snapshot = null; state.quote = null; }
    if (owner && !boundOwner) boundOwner = owner;
    state.owner = owner; return !state.invalidOwner;
  }
  function saveJournal(value) {
    const record = parseV2AddJournal(value, value.owner);
    deps.storage.setItem(journalKey(record.owner), JSON.stringify(record));
    state.journal = record; return record;
  }
  function clearJournal() {
    termsRequest++; restoredDeposit = null; state.termsLoading = false;
    if (state.journal) deps.storage.removeItem(journalKey(state.journal.owner));
    state.journal = null; state.receipt = null; state.stakeReceipt = null; state.stakeTerms = null; state.termsError = ''; state.gas = null;
  }
  function readJournal(owner) {
    if (!owner || journalOwner === owner) return;
    journalOwner = owner;
    try {
      state.journal = parseV2AddJournal(deps.storage.getItem(journalKey(owner)), owner);
      if (state.journal?.phase === 'wallet') saveJournal({ ...state.journal, phase: 'unknown' });
    } catch (error) { state.storageBlocked = true; throw error; }
  }
  function assertContext(context, { requireVisible = true, requireForm = true } = {}) {
    if (!observeOwner() || !context.owner || currentOwner() !== context.owner || context.revision !== state.revision
      || state.mode !== 'both' || requireVisible && deps.isVisible?.() === false
      || deps.legacyBusy?.() || requireForm && deps.formMatches?.(state) === false) throw new Error('The deposit details changed. Review the current amounts before continuing.');
  }
  function calculate() {
    state.quote = null; state.gas = null;
    if (!state.snapshot || !state.input.trim()) { emit(); return; }
    try {
      const amountRaw = parseV2AddAmount(state.input, state.token === 'SUI' ? 9 : 6);
      state.quote = deps.quote(state.snapshot, { token: state.token, amountRaw, slippageBps: state.slippageBps }, now());
      state.error = '';
      if (!journalForForm(state)) message('The paired amounts are ready. Your deposit uses the SUI and TREE already in your wallet.');
    } catch (error) { state.error = String(error?.message || error); message(state.error, 'error'); }
    emit();
  }
  async function refresh() {
    if (state.busy || state.loading || !observeOwner() || state.receipt || state.stakeReceipt || deps.isVisible?.() === false || state.mode !== 'both') return;
    const request = ++readRequest, owner = state.owner;
    state.loading = true; state.error = ''; message('Reading the current SUI/TREE pool…'); emit();
    try {
      readJournal(owner);
      if (journalForForm(state)?.phase === 'ready' && !state.receipt && !state.stakeTerms && !state.termsLoading && !state.termsError) {
        void refreshStakeTerms();
      }
      const snapshot = await deps.loadSnapshot(owner);
      if (request !== readRequest || !observeOwner() || currentOwner() !== owner) return;
      state.snapshot = snapshot; calculate();
      if (pending()) message(state.journal.digest ? 'A previous request is recorded. Check its transaction status before starting another deposit.'
        : 'A previous wallet request has no recorded digest. Check your wallet, then recover it below.', 'warning');
      else if (journalForForm(state)?.phase === 'ready' && !state.receipt) message('Your earlier deposit was confirmed. Stake its LP for farm rewards, or enter either amount for a new deposit.');
      else if (!journalForForm(state) && !state.input.trim()) message('Enter either token amount. The other amount is calculated from the current pool.');
    } catch (error) {
      if (request !== readRequest) return;
      state.snapshot = null; state.quote = null; state.error = String(error?.message || error); message(state.error, 'error');
    } finally { if (request === readRequest) { state.loading = false; emit(); } }
  }
  function setInput(token, value) {
    if (!['SUI', 'TREE'].includes(token)) return;
    state.token = token; state.input = String(value); state.revision++; state.error = ''; calculate();
    if (!state.snapshot || Number(state.snapshot.expiresAt) <= now()) refresh();
  }
  function setSlippage(value) {
    const bps = Number(value); if (![50, 100, 200].includes(bps)) return;
    state.slippageBps = bps; state.revision++; state.error = ''; calculate();
  }
  function setMode(mode) {
    if (!['both', 'zap'].includes(mode) || deps.legacyBusy?.() || pending() || state.phase === 'wallet') return false;
    if (mode !== state.mode) { state.mode = mode; state.revision++; readRequest++; state.loading = false; }
    emit(); if (mode === 'both') refresh(); return true;
  }
  function cancelPreparation() {
    if (state.phase !== 'checking') return;
    state.revision++; state.quote = null;
    message('The deposit view changed. Review the amounts before starting again.'); emit();
  }
  function setMax(token) {
    if (state.busy || !state.snapshot?.balances || !observeOwner()) return;
    try {
      const balance = state.snapshot.balances;
      const availableSui = balance.suiRaw > GAS_RESERVE ? balance.suiRaw - GAS_RESERVE : 0n;
      const availableTree = balance.treeRaw;
      const amountRaw = token === 'SUI' ? availableSui : availableTree;
      if (amountRaw <= 0n || availableSui <= 0n || availableTree <= 0n) throw new Error('Both tokens and 0.1 SUI reserved for network fees are required.');
      let quote = deps.quote(state.snapshot, { token, amountRaw, slippageBps: state.slippageBps }, now());
      if (quote.suiRaw > availableSui) quote = deps.quote(state.snapshot, { token: 'SUI', amountRaw: availableSui, slippageBps: state.slippageBps }, now());
      if (quote.treeRaw > availableTree) quote = deps.quote(state.snapshot, { token: 'TREE', amountRaw: availableTree, slippageBps: state.slippageBps }, now());
      setInput(quote.token, formatV2AddAmount(quote.amountRaw, quote.token === 'SUI' ? 9 : 6, false));
    } catch (error) { message(String(error?.message || error), 'error'); emit(); }
  }
  async function refreshStakeTerms() {
    if (!observeOwner() || state.journal?.phase !== 'ready' || state.journal.operation !== 'add') return;
    const journal = state.journal, digest = journal.depositDigest, request = ++termsRequest;
    const current = () => request === termsRequest && currentOwner() === journal.owner
      && state.journal?.phase === 'ready' && state.journal.depositDigest === digest;
    state.termsLoading = true; state.termsError = ''; emit();
    try {
      let receipt = state.receipt || restoredDeposit;
      if (receipt?.digest !== digest) {
        const result = await deps.getDepositTransaction(digest);
        if (!current()) return;
        receipt = deps.verifyAdd(result, builtFromJournal(journal), digest);
        restoredDeposit = receipt;
      }
      const value = await deps.loadStakeTerms(receipt.lpRaw);
      if (current()) state.stakeTerms = stakeTermsRecord(value, receipt.lpRaw);
    } catch (error) {
      if (current()) { state.stakeTerms = null; state.termsError = String(error?.message || error); }
    } finally {
      if (request === termsRequest) { state.termsLoading = false; emit(); }
    }
  }
  async function acceptFinality(journal, result, digest, manual = false) {
    if (!manual && failedTransaction(result)) {
      saveJournal({ ...journal, digest, phase: 'failed' });
      message('The transaction failed on-chain. No staking continuation was started.', 'error'); return;
    }
    const built = builtFromJournal(journal);
    const receipt = journal.operation === 'add' ? deps.verifyAdd(result, built, digest) : deps.verifyStake(result, built, digest);
    if (journal.operation === 'add') {
      state.receipt = receipt;
      state.input = '';
      state.quote = null;
      state.gas = null;
      saveJournal({ ...journal, digest, depositDigest: digest, phase: 'ready' });
      message('Liquidity added. Your pool shares are in your wallet. Stake them below if you want farm rewards.', 'success');
      emit(); await refreshStakeTerms();
    } else {
      state.stakeReceipt = receipt; saveJournal({ ...journal, digest, phase: 'complete' });
      message('The pool shares from this deposit are staked in the V2 farm.', 'success');
    }
    deps.onSuccess?.(receipt);
  }
  async function recover(digestOverride = null) {
    if (state.busy || !observeOwner() || !state.owner || !state.journal) return;
    const journal = state.journal; const owner = state.owner;
    const digest = String(digestOverride || journal.digest || '').trim();
    if (!DIGEST.test(digest)) { message('Enter the transaction digest from your wallet to recover this request.', 'warning'); emit(); return; }
    state.busy = true; state.phase = 'recovering'; message('Checking the saved transaction on Sui Mainnet…'); emit();
    try {
      const result = await deps.wait(digest);
      if (!observeOwner() || currentOwner() !== owner) return;
      // An unverified pasted digest never replaces the recoverable intent.
      await acceptFinality(journal, result, digest, Boolean(digestOverride));
    } catch (error) { message(String(error?.message || error), 'error'); }
    finally { state.busy = false; state.phase = 'idle'; emit(); }
  }
  async function execute(operation = 'add') {
    if (state.busy || (operation === 'add' ? state.loading : state.termsLoading) || deps.legacyBusy?.() || !observeOwner() || state.storageBlocked) return;
    if (!state.owner) { await deps.openWallet?.(); observeOwner(); await refresh(); return; }
    if (!deps.executionEnabled) { message('Liquidity deposits are available on tree-token.xyz.', 'error'); emit(); return; }
    const journal = operation === 'add' ? journalForForm(state) : state.journal;
    if (pending() || operation === 'add' && journal?.phase === 'ready' && !state.receipt) { await recover(); return; }
    if (operation === 'add' && journal) return;
    const deposit = state.receipt || restoredDeposit;
    if (operation === 'stake' && (journalForForm(state)?.phase !== 'ready' || deposit?.digest !== journal.depositDigest || !state.stakeTerms)) return;
    const context = { owner: state.owner, revision: state.revision };
    const priorJournal = state.journal; let askedWallet = false, walletJournal = null;
    // Validate the displayed fields before a render can replace an unreported edit.
    try { assertContext(context, { requireForm: operation === 'add' }); }
    catch (error) { message(String(error?.message || error), 'error'); emit(); return; }
    state.busy = true; state.phase = 'checking'; state.error = ''; emit();
    try {
      assertContext(context, { requireForm: operation === 'add' });
      let built, simulated;
      if (operation === 'add') {
        const displayed = state.quote;
        if (!displayed) throw new Error('Enter both deposit amounts before continuing.');
        message('Checking your deposit and network cost…'); emit();
        const snapshot = await deps.loadSnapshot(context.owner);
        assertContext(context);
        const quote = deps.quote(snapshot, { token: state.token, amountRaw: parseV2AddAmount(state.input, state.token === 'SUI' ? 9 : 6), slippageBps: state.slippageBps }, now());
        state.snapshot = snapshot;
        if (!sameAmounts(displayed, quote)) {
          state.quote = quote; state.gas = null;
          message('The pool proportions changed. Review the updated amounts, then choose Add liquidity again.'); return;
        }
        state.quote = quote;
        built = await deps.buildAdd(snapshot, quote, context.owner);
        assertContext(context);
        simulated = await deps.simulateAdd(built);
        assertContext(context);
        if (now() >= Number(quote.expiresAt)) throw new Error('The deposit quote expired during checking. Refresh the amounts before continuing.');
        deps.assertAdd?.(built);
        walletJournal = { version: 1, owner: context.owner, operation: 'add', phase: 'wallet', digest: null, depositDigest: null, quote: quoteRecord(quote, context.owner), stake: null };
      } else {
        message('Checking the pool shares from your confirmed deposit…'); emit();
        built = await deps.buildStake(context.owner, deposit);
        assertContext(context, { requireForm: false });
        const freshTerms = stakeTermsRecord(built, deposit.lpRaw);
        if (['depositFeeBps', 'feeLpRaw', 'creditedLpRaw'].some(key => String(freshTerms[key]) !== String(state.stakeTerms[key]))) {
          state.stakeTerms = freshTerms;
          message('The farm deposit fee changed. Review the updated fee below, then choose Stake LP again.', 'warning'); return;
        }
        state.stakeTerms = freshTerms;
        simulated = await deps.simulateStake(built);
        assertContext(context, { requireForm: false }); deps.assertStake?.(built);
        if (now() < built.capturedAt || now() - built.capturedAt >= 60_000) throw new Error('The farm stake check expired. Check the current fee before continuing.');
        if (simulated.receipt.feeChanged) {
          await refreshStakeTerms();
          message('The farm deposit fee changed during checking. Review the current fee, then choose Stake LP again.', 'warning'); return;
        }
        walletJournal = { ...priorJournal, operation: 'stake', phase: 'wallet', digest: null, stake: {
          amountRaw: String(built.amountRaw), lpCoinIds: [...built.lpCoinIds], positionId: built.positionId ?? null,
          vaultId: built.vaultId ?? null, ...freshTerms, depositDigest: built.depositDigest } };
      }
      state.gas = simulated.receipt.netGasRaw; emit();
      saveJournal(walletJournal);
      assertContext(context, { requireForm: operation === 'add' });
      state.phase = 'wallet'; askedWallet = true;
      message(operation === 'add' ? 'Approve the SUI and TREE deposit in your wallet.' : 'Approve staking these pool shares in your wallet.'); emit();
      const result = await deps.sign(built.transaction);
      const digest = walletDigest(result);
      if (!DIGEST.test(digest || '')) throw new Error('The wallet returned no transaction digest. Check your wallet before repeating this request.');
      // Keep the original owner's result even if an account changes in the wallet.
      saveJournal({ ...walletJournal, digest, phase: 'pending', depositDigest: operation === 'add' ? digest : walletJournal.depositDigest });
      if (!observeOwner() || currentOwner() !== context.owner) return;
      state.phase = 'confirming'; message('Waiting for transaction confirmation…'); emit();
      const finalized = await deps.wait(digest);
      if (!observeOwner() || currentOwner() !== context.owner) return;
      await acceptFinality(state.journal, finalized, digest);
    } catch (error) {
      if (askedWallet && wasRejected(error) && state.journal?.phase === 'wallet') {
        if (priorJournal) saveJournal(priorJournal); else clearJournal();
        message(operation === 'stake' ? 'Staking was cancelled. Your pool shares remain in your wallet.' : 'The deposit was cancelled in your wallet.');
      } else {
        if (askedWallet && state.journal?.phase === 'wallet') saveJournal({ ...state.journal, phase: 'unknown' });
        else if (!askedWallet && walletJournal && state.journal?.phase === 'wallet') { if (priorJournal) saveJournal(priorJournal); else clearJournal(); }
        if (!state.invalidOwner) message(String(error?.message || error), 'error');
      }
    } finally { state.busy = false; state.phase = 'idle'; emit(); }
  }
  function acknowledgeRejection() {
    if (state.busy || !observeOwner() || !state.journal || state.journal.digest || !PENDING_PHASES.has(state.journal.phase)) return;
    if (state.journal.operation === 'stake') saveJournal({ ...state.journal, operation: 'add', phase: 'ready', digest: state.journal.depositDigest, stake: null });
    else clearJournal();
    message('The rejected wallet request was cleared. Review the amounts before starting another action.'); emit();
  }
  function newDeposit() {
    if (state.busy || pending() || !observeOwner() || state.storageBlocked) return;
    clearJournal();
    resetAmounts();
    return true;
  }
  function reopenDeposit() {
    if (state.busy || state.storageBlocked || !observeOwner() || !['ready', 'complete', 'failed'].includes(state.journal?.phase)) return;
    if (state.receipt) restoredDeposit = state.receipt;
    // Retain the saved receipt for recovery until the next deposit is approved.
    state.receipt = null; state.stakeReceipt = null; state.stakeTerms = null; state.termsError = '';
    resetAmounts();
  }
  function resetAmounts() {
    state.revision++; state.quote = null; state.gas = null; state.token = 'SUI'; state.input = ''; state.error = '';
    message('Enter either token amount. The other amount is calculated from the current pool.');
    emit(); refresh();
  }
  function walletChanged() {
    if (!observeOwner()) return;
    state.loading = false; readRequest++; emit(); refresh();
  }
  observeOwner();
  return { getState: () => ({ ...state }), refresh, setInput, setSlippage, setMode, setMax, execute, recover,
    acknowledgeRejection, newDeposit, reopenDeposit, walletChanged, cancelPreparation, refreshStakeTerms, render: emit };
}

let runtimePromise;
async function runtime() {
  if (!runtimePromise) runtimePromise = Promise.all([
    import('https://esm.run/@mysten/sui@2.23.1/transactions'), import('https://esm.run/@mysten/sui@2.23.1/grpc'), import('./earn-v2-add-core.js'),
  ]).then(([{ Transaction }, { SuiGrpcClient }, core]) => ({ Transaction, core,
    client: new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' }) }))
    .catch(error => { runtimePromise = null; throw error; });
  return runtimePromise;
}

export function mountV2Add(doc = document, win = window) {
  const host = doc.getElementById('earnV2ZapPanel');
  if (!host || doc.getElementById('earnV2DepositChooser')) return null;
  const originalChildren = [...host.childNodes];
  const zap = doc.createElement('div'); zap.id = 'earnV2ZapModePanel'; zap.className = 'earn-v2-deposit-view'; zap.setAttribute('role', 'tabpanel'); zap.setAttribute('aria-labelledby', 'earnV2ModeZap');
  zap.append(...originalChildren);
  const chooser = doc.createElement('div'); chooser.id = 'earnV2DepositChooser'; chooser.className = 'earn-v2-deposit-modes'; chooser.setAttribute('role', 'tablist'); chooser.setAttribute('aria-label', 'V2 deposit method');
  chooser.innerHTML = '<button id="earnV2ModeBoth" type="button" role="tab" aria-selected="true" aria-controls="earnV2AddBothPanel" tabindex="0">Add both tokens</button><button id="earnV2ModeZap" type="button" role="tab" aria-selected="false" aria-controls="earnV2ZapModePanel" tabindex="-1">Zap one token</button>';
  const both = doc.createElement('div'); both.id = 'earnV2AddBothPanel'; both.className = 'earn-v2-deposit-view'; both.setAttribute('role', 'tabpanel'); both.setAttribute('aria-labelledby', 'earnV2ModeBoth');
  both.innerHTML = `
    <div id="earnV2AddHeading" class="earn-v2-add-heading"><h3>Add SUI + TREE</h3><p>Use tokens already in your wallet. Enter either amount to calculate its pair.</p></div>
    <div id="earnV2AddReceipt" class="earn-v2-add-receipt" tabindex="-1" hidden></div>
    <div id="earnV2AddStakeControls" class="earn-v2-add-continuation" hidden><p>Staking your new pool shares for farm rewards uses a separate wallet approval.</p><p id="earnV2AddStakeTerms">Checking the current farm deposit fee…</p><button class="button secondary" type="button" id="earnV2AddTermsRefresh" hidden>Retry stake details</button><button class="button primary" type="button" id="earnV2AddStakeAction">Stake LP for farm rewards</button></div>
    <button class="button gold" type="button" id="earnV2AddNew" hidden>Start a new deposit</button>
    <div id="earnV2AddFields" class="earn-v2-deposit-view">
      <label class="earn-v2-add-label" for="earnV2AddSuiAmount"><span>SUI to add</span><span id="earnV2AddSuiBalance">Connect wallet</span></label>
      <div class="earn-zap-input"><input id="earnV2AddSuiAmount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.0"><button type="button" id="earnV2AddSuiMax">MAX</button><span>SUI</span></div>
      <label class="earn-v2-add-label" for="earnV2AddTreeAmount"><span>TREE to add</span><span id="earnV2AddTreeBalance">Connect wallet</span></label>
      <div class="earn-zap-input"><input id="earnV2AddTreeAmount" type="text" inputmode="decimal" autocomplete="off" placeholder="0.0"><button type="button" id="earnV2AddTreeMax">MAX</button><span>TREE</span></div>
      <p class="earn-v2-add-reserve">MAX keeps 0.1 SUI available for network fees.</p>
      <p id="earnV2AddQuoteSummary" class="earn-v2-add-quote">The current pool determines the required proportions.</p>
      <details class="earn-v2-add-details"><summary>Deposit details</summary><dl><dt>Minimum deposited</dt><dd id="earnV2AddMinimum">—</dd><dt>Quoted pool shares</dt><dd id="earnV2AddLpQuote">—</dd><dt>Network cost</dt><dd id="earnV2AddGas">Checked before wallet approval</dd></dl><label for="earnV2AddSlippage">Deposit slippage</label><select id="earnV2AddSlippage"><option value="50">0.5%</option><option value="100" selected>1%</option><option value="200">2%</option></select><p>Unused token amounts are returned by the pool. Confirmed pool shares are shown in the receipt.</p></details>
    </div>
    <button class="button primary" type="button" id="earnV2AddAction">Connect wallet</button>
    <p id="earnV2AddStatus" class="status" role="status" aria-live="polite">Enter either token amount.</p>
    <div id="earnV2AddRecovery" class="earn-v2-add-recovery" hidden><label for="earnV2AddDigest">Transaction digest from your wallet</label><input id="earnV2AddDigest" type="text" autocomplete="off" spellcheck="false"><button class="button secondary" type="button" id="earnV2AddRecover">Check this transaction</button><p>If you explicitly rejected the request in your wallet, you can clear that rejected request below.</p><button class="button secondary" type="button" id="earnV2AddRejected">I rejected the wallet request</button></div>`;
  host.append(chooser, both, zap); host.classList.add('earn-v2-deposit-host'); zap.hidden = true;
  const el = Object.fromEntries(['ModeBoth', 'ModeZap', 'Heading', 'Fields', 'SuiAmount', 'TreeAmount', 'SuiBalance', 'TreeBalance', 'SuiMax', 'TreeMax', 'QuoteSummary', 'Minimum', 'LpQuote', 'Gas', 'Slippage', 'Action', 'Status', 'Receipt', 'StakeControls', 'StakeTerms', 'TermsRefresh', 'Stake', 'Recovery', 'Digest', 'Recover', 'Rejected', 'New'].map(key => [key, doc.getElementById(key.startsWith('Mode') ? `earnV2${key}` : key === 'Stake' ? 'earnV2AddStakeAction' : `earnV2Add${key}`)]));
  const stakeWalletLp = doc.getElementById('earnStakeExisting');
  const stakeStatus = doc.getElementById('earnStakeStatus');
  const categoryDescription = doc.getElementById('earnCategoryDescription');
  const addV2 = doc.querySelector('.earn-group-actions [data-earn-open="v2"]');
  if (addV2 && stakeWalletLp && stakeStatus && categoryDescription) {
    const actions = doc.createElement('div');
    actions.className = 'earn-v2-position-shortcuts';
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'Classic liquidity actions');
    const addHome = addV2.parentElement;
    const desktopStake = doc.createElement('div');
    desktopStake.className = 'earn-v2-wallet-stake';
    categoryDescription.after(desktopStake);
    stakeWalletLp.textContent = 'Stake all wallet V2 LP';
    const hint = doc.createElement('p');
    hint.id = 'earnV2StakeHint';
    hint.textContent = stakeWalletLp.title || 'Connect your wallet to check for unstaked pool shares.';
    if (!stakeWalletLp.title) stakeWalletLp.disabled = true;
    categoryDescription.before(actions);
    const phone = win.matchMedia('(max-width: 760px)');
    function placeActions() {
      if (phone.matches) {
        addV2.textContent = 'Add V2 liquidity';
        addV2.classList.replace('secondary', 'gold');
        stakeWalletLp.classList.replace('gold', 'secondary');
        stakeWalletLp.setAttribute('aria-describedby', hint.id);
        hint.textContent = stakeWalletLp.title || hint.textContent;
        actions.append(addV2, stakeWalletLp, hint, stakeStatus);
      } else {
        addV2.textContent = 'Add liquidity';
        addV2.classList.replace('gold', 'secondary');
        addHome.append(addV2);
        stakeWalletLp.classList.replace('secondary', 'gold');
        stakeWalletLp.removeAttribute('aria-describedby');
        desktopStake.append(stakeWalletLp, stakeStatus);
      }
    }
    placeActions();
    phone.addEventListener('change', placeActions);
  }
  const legacyAction = doc.getElementById('earnZapAction');
  const legacyBusy = () => legacyAction?.textContent.trim() === 'Working…';
  const isVisible = () => !host.closest('[hidden]') && !both.hidden && doc.visibilityState !== 'hidden';
  let coreCache = null, controller;
  const quote = (...args) => { if (!coreCache) throw new Error('The pool is still loading.'); return coreCache.quoteV2Add(...args); };
  const withRuntime = async callback => { const r = await runtime(); coreCache = r.core; return callback(r); };
  function render(state) {
    const pending = state.journal && PENDING_PHASES.has(state.journal.phase);
    const journal = journalForForm(state);
    const ready = journal?.phase === 'ready';
    const complete = ['complete', 'failed'].includes(journal?.phase);
    const methodLocked = legacyBusy() || Boolean(pending) || state.phase === 'wallet' || state.invalidOwner;
    el.ModeBoth.disabled = methodLocked; el.ModeZap.disabled = methodLocked;
    for (const [mode, button, panel] of [['both', el.ModeBoth, both], ['zap', el.ModeZap, zap]]) {
      const selected = state.mode === mode;
      button.setAttribute('aria-selected', String(selected)); button.tabIndex = selected ? 0 : -1; panel.hidden = !selected;
    }
    const controlsLocked = state.busy || state.invalidOwner || state.storageBlocked || legacyBusy()
      || Boolean(state.journal && !hasRestoredResult(state));
    for (const control of [el.SuiAmount, el.TreeAmount, el.Slippage]) control.disabled = controlsLocked;
    for (const control of [el.SuiMax, el.TreeMax]) control.disabled = controlsLocked || !state.snapshot?.balances;
    if (state.quote) {
      el.SuiAmount.value = state.token === 'SUI' ? state.input : formatV2AddAmount(state.quote.suiRaw, 9, false);
      el.TreeAmount.value = state.token === 'TREE' ? state.input : formatV2AddAmount(state.quote.treeRaw, 6, false);
    } else {
      if (state.token === 'SUI') { el.SuiAmount.value = state.input; el.TreeAmount.value = ''; }
      else { el.TreeAmount.value = state.input; el.SuiAmount.value = ''; }
    }
    el.Slippage.value = String(state.slippageBps);
    el.SuiBalance.textContent = !state.owner ? 'Connect wallet' : state.snapshot?.balances ? `Balance ${formatV2AddAmount(state.snapshot.balances.suiRaw, 9)}` : state.loading ? 'Loading balance…' : 'Balance unavailable';
    el.TreeBalance.textContent = !state.owner ? 'Connect wallet' : state.snapshot?.balances ? `Balance ${formatV2AddAmount(state.snapshot.balances.treeRaw, 6)}` : state.loading ? 'Loading balance…' : 'Balance unavailable';
    el.QuoteSummary.textContent = state.quote ? `${formatV2AddAmount(state.quote.suiRaw, 9)} SUI + ${formatV2AddAmount(state.quote.treeRaw, 6)} TREE` : state.loading ? 'Reading current pool proportions…' : 'The current pool determines the required proportions.';
    el.Minimum.textContent = state.quote ? `${formatV2AddAmount(state.quote.minSuiRaw, 9)} SUI + ${formatV2AddAmount(state.quote.minTreeRaw, 6)} TREE` : '—';
    el.LpQuote.textContent = state.quote ? `${formatV2AddAmount(state.quote.expectedLpRaw)} LP units` : '—';
    el.Gas.textContent = state.gas === null ? 'Checked before wallet approval' : `${formatV2AddAmount(state.gas, 9)} SUI`;
    el.Status.textContent = state.status; el.Status.className = `status ${state.statusKind}`;
    el.Action.textContent = state.busy ? state.phase === 'wallet' ? 'Waiting for wallet…' : 'Checking…' : !state.owner ? 'Connect wallet'
      : pending ? 'Check transaction status' : complete ? state.journal.phase === 'failed' ? 'Transaction failed' : 'Liquidity confirmed'
        : ready ? 'Liquidity added' : 'Add liquidity';
    el.Action.disabled = state.busy || state.loading || state.invalidOwner || state.storageBlocked || legacyBusy() || Boolean(complete)
      || Boolean(ready && state.receipt) || Boolean(state.owner && !pending && !ready && !state.quote);
    const showingReceipt = Boolean(state.receipt || state.stakeReceipt);
    el.Heading.hidden = showingReceipt;
    el.Fields.hidden = showingReceipt;
    el.Action.hidden = !pending && (showingReceipt || ready);
    el.StakeControls.hidden = !ready;
    el.StakeTerms.textContent = state.termsLoading ? 'Checking the current farm deposit fee…' : state.stakeTerms
      ? `Current farm deposit fee: ${formatV2AddAmount(state.stakeTerms.depositFeeBps, 2)}% (${formatV2AddAmount(state.stakeTerms.feeLpRaw)} LP units). The farm credits ${formatV2AddAmount(state.stakeTerms.creditedLpRaw)} LP units.`
      : state.termsError || 'The current farm deposit fee must be checked before staking.';
    el.TermsRefresh.hidden = Boolean(state.stakeTerms) || state.termsLoading; el.TermsRefresh.disabled = state.busy || state.invalidOwner;
    el.Stake.disabled = state.busy || state.storageBlocked || state.invalidOwner || legacyBusy() || state.termsLoading || !state.stakeTerms;
    el.Recovery.hidden = !(pending && !state.journal.digest); el.Recover.disabled = state.busy || state.invalidOwner; el.Rejected.disabled = state.busy || state.invalidOwner;
    el.New.hidden = pending || !(showingReceipt || journal?.phase === 'failed');
    el.New.disabled = state.busy || state.invalidOwner || state.storageBlocked;
    renderReceipt(state);
  }
  let shownReceipt = '';
  function renderReceipt(state) {
    const receipt = state.receipt, stake = state.stakeReceipt;
    const key = `${receipt?.digest || ''}:${stake?.digest || ''}`;
    if (key === shownReceipt) return;
    shownReceipt = key; el.Receipt.replaceChildren(); el.Receipt.hidden = !receipt && !stake;
    if (!receipt && !stake) return;
    const title = doc.createElement('strong'); title.textContent = stake ? 'Pool shares staked' : 'Liquidity added'; el.Receipt.append(title);
    if (receipt) {
      const amounts = doc.createElement('p'); amounts.textContent = `${formatV2AddAmount(receipt.suiRaw, 9)} SUI + ${formatV2AddAmount(receipt.treeRaw, 6)} TREE deposited.`;
      const shares = doc.createElement('p'); shares.textContent = `${formatV2AddAmount(receipt.lpRaw)} LP units created.`; el.Receipt.append(amounts, shares);
    }
    if (stake) {
      const credit = doc.createElement('p'); credit.textContent = `${formatV2AddAmount(stake.creditedLpRaw)} LP units credited to the farm.`;
      const fee = doc.createElement('p'); fee.textContent = `Farm deposit fee: ${formatV2AddAmount(stake.feeLpRaw)} LP units.`;
      el.Receipt.append(credit, fee);
      if (stake.feeChanged) { const changed = doc.createElement('p'); changed.textContent = 'The farm fee changed before execution. These are the confirmed amounts.'; el.Receipt.append(changed); }
    }
    const details = doc.createElement('details'); const summary = doc.createElement('summary'); summary.textContent = 'Transaction details'; details.append(summary);
    for (const [label, value] of [['Deposit', receipt], ['Stake', stake]]) if (value?.digest) {
      const line = doc.createElement('p'); const link = doc.createElement('a'); link.href = `https://suiscan.xyz/mainnet/tx/${encodeURIComponent(value.digest)}`;
      link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = `${label} transaction ↗`; line.append(link); details.append(line);
      if (value.netGasRaw !== undefined) { const gas = doc.createElement('p'); gas.textContent = `${label} network cost: ${formatV2AddAmount(value.netGasRaw, 9)} SUI`; details.append(gas); }
    }
    el.Receipt.append(details);
    if (isVisible() && el.Receipt.getClientRects().length && (doc.activeElement === doc.body || both.contains(doc.activeElement))) {
      el.Receipt.focus();
    }
  }
  controller = createV2AddController({
    getOwner: () => win.playerAddress, now: Date.now, storage: win.localStorage, isVisible, legacyBusy,
    executionEnabled: ['tree-token.xyz', 'www.tree-token.xyz'].includes(win.location.hostname.toLowerCase()),
    formMatches: state => {
      if (!state.quote || el.Slippage.value !== String(state.slippageBps)) return false;
      try { return parseV2AddAmount(el.SuiAmount.value, 9) === BigInt(state.quote.suiRaw) && parseV2AddAmount(el.TreeAmount.value, 6) === BigInt(state.quote.treeRaw); } catch { return false; }
    },
    loadSnapshot: owner => withRuntime(({ client, core }) => core.loadV2AddSnapshot({ client, owner })), quote,
    buildAdd: (snapshot, quote, owner) => withRuntime(({ Transaction, client, core }) => core.buildV2AddTransaction({ Transaction, client, snapshot, quote, owner })),
    simulateAdd: built => withRuntime(({ Transaction, client, core }) => core.simulateV2Add({ Transaction, client, built })),
    assertAdd: built => coreCache.assertV2AddTransaction(built), verifyAdd: (...args) => coreCache.verifyV2AddReceipt(...args),
    buildStake: (owner, receipt) => withRuntime(({ Transaction, client, core }) => core.buildV2AddedLpStake({ Transaction, client, owner, receipt })),
    loadStakeTerms: amountRaw => withRuntime(({ Transaction, client, core }) => core.loadV2AddStakeTerms({ Transaction, client, amountRaw })),
    simulateStake: built => withRuntime(({ Transaction, client, core }) => core.simulateV2AddedLpStake({ Transaction, client, built })),
    assertStake: built => coreCache.assertV2AddedLpStakeTransaction(built), verifyStake: (...args) => coreCache.verifyV2AddedLpStakeReceipt(...args),
    getDepositTransaction: digest => withRuntime(({ client }) => client.core.getTransaction({ digest, include: INCLUDE })),
    wait: digest => withRuntime(({ client }) => client.core.waitForTransaction({ digest, timeout: 60_000, include: INCLUDE })),
    sign: transaction => { if (typeof win.signAndExecuteTransactionBlock !== 'function') throw new Error('The connected wallet cannot sign this transaction.'); return win.signAndExecuteTransactionBlock(transaction); },
    openWallet: () => win.openWalletManager?.({ mode: 'picker' }), onChange: render,
    onSuccess: () => { doc.getElementById('earnV2PositionRefresh')?.click(); },
  });
  const bind = (element, event, callback) => element.addEventListener(event, () => Promise.resolve(callback()).catch(error => { el.Status.textContent = String(error?.message || error); el.Status.className = 'status error'; }));
  for (const input of [el.SuiAmount, el.TreeAmount]) {
    input.parentElement.addEventListener('click', event => {
      if (!input.disabled && !event.target.closest('input, button')) input.focus();
    });
  }
  bind(el.SuiAmount, 'input', () => controller.setInput('SUI', el.SuiAmount.value)); bind(el.TreeAmount, 'input', () => controller.setInput('TREE', el.TreeAmount.value));
  bind(el.SuiMax, 'click', () => controller.setMax('SUI')); bind(el.TreeMax, 'click', () => controller.setMax('TREE'));
  bind(el.Slippage, 'change', () => controller.setSlippage(el.Slippage.value));
  bind(el.ModeBoth, 'click', () => controller.setMode('both')); bind(el.ModeZap, 'click', () => controller.setMode('zap'));
  for (const button of [el.ModeBoth, el.ModeZap]) button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const target = event.key === 'Home' ? el.ModeBoth : event.key === 'End' ? el.ModeZap : button === el.ModeBoth ? el.ModeZap : el.ModeBoth;
    if (target.disabled) return; event.preventDefault(); if (controller.setMode(target === el.ModeBoth ? 'both' : 'zap')) target.focus();
  });
  bind(el.Action, 'click', () => controller.execute('add')); bind(el.Stake, 'click', () => controller.execute('stake'));
  function startNewDeposit() {
    if (controller.newDeposit()) el.SuiAmount.focus();
  }
  bind(el.New, 'click', startNewDeposit);
  doc.addEventListener('click', event => {
    const opener = event.target.closest?.('[data-earn-open="v2"], #earnV2ZapOpen');
    if (opener && (opener.id !== 'earnV2ZapOpen' || host.hidden)) controller.reopenDeposit();
  }, true);
  bind(el.TermsRefresh, 'click', () => controller.refreshStakeTerms());
  bind(el.Recover, 'click', () => controller.recover(el.Digest.value.trim())); bind(el.Rejected, 'click', () => controller.acknowledgeRejection());
  const visibilityChanged = () => { if (!isVisible()) controller.cancelPreparation(); else controller.refresh(); };
  win.addEventListener('tree:wallet-changed', () => controller.walletChanged());
  win.addEventListener('hashchange', visibilityChanged); doc.addEventListener('visibilitychange', visibilityChanged);
  const visibilityObserver = new win.MutationObserver(visibilityChanged);
  visibilityObserver.observe(host, { attributes: true, attributeFilter: ['hidden'] });
  visibilityObserver.observe(doc.body, { attributes: true, attributeFilter: ['data-earn-view', 'data-earn-category', 'data-active-panel'] });
  if (legacyAction) new win.MutationObserver(() => controller.render()).observe(legacyAction, { attributes: true, attributeFilter: ['disabled'], childList: true, subtree: true });
  win.setInterval(() => { const state = controller.getState(); if (isVisible() && !state.busy && !state.loading && !journalForForm(state) && (!state.snapshot || Number(state.snapshot.expiresAt) - Date.now() < 2000)) controller.refresh(); }, 15_000);
  controller.render(); visibilityChanged();
  return controller;
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountV2Add(), { once: true });
  else mountV2Add();
}
