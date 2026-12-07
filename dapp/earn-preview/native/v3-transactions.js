import {
  SUI_COIN_TYPE, TREE_COIN_TYPE, TREE_DECIMALS, SUI_DECIMALS, DEFAULT_SLIPPAGE_BPS, MIN_SUI_GAS_RESERVE_RAW, TREE_V3_REWARD_TOKENS,
  isTreeV3ExecutionHost,
  decimalToRaw, rawToDecimal, ticksFromDisplayedPrices, minimumAfterSlippage, pairedV3IncreaseRaw, validateVerifiedPool,
  buildCreateTreeV3Position, buildIncreaseTreeV3Position, buildRemoveTreeV3Position,
  buildClaimAllTreeV3Position, buildWithdrawAllAndCloseTreeV3Position,
  extractAddLiquidityEvent, extractRemoveLiquidityEvent, extractFeeCollectedEvent, extractRewardCollectedEvents, simulationSucceeded, positionDeleted,
} from '../../v3-transaction-core.js?v=20260913-paired1';
import { confirmTransaction } from '../../transaction-review.js';
import { prepareExistingSuiZap } from '../../v3-existing-zap.js?v=20260913-zap1';

const EXECUTION_ENABLED = isTreeV3ExecutionHost(location.hostname);
const PRODUCTION_EXECUTION = ['tree-token.xyz', 'www.tree-token.xyz'].includes(location.hostname.toLowerCase());
const SDK_URL = 'https://esm.run/@mysten/sui@2.23.1/transactions';
let slippageBps = DEFAULT_SLIPPAGE_BPS;
let busy = false;
const increaseBusy = new Set();
const increaseSlippage = new Map();
const removeBusy = new Set();
const removeStates = new WeakMap();
const REMOVE_REFRESH_MS = 30_000;
let removeWalletRevision = 0;
const claimAllBusy = new Set();

function validAddress(value) { return typeof value === 'string' && /^0x[0-9a-f]{64}$/i.test(value) ? value : null; }
function addressFrom(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 2) return null;
  for (const key of ['address','accountAddress','currentAddress','walletAddress','selectedAddress']) { const found = validAddress(value[key]); if (found) return found; }
  for (const key of ['account','currentAccount','selectedAccount','state','walletState']) { const found = addressFrom(value[key], depth + 1); if (found) return found; }
  for (const account of Array.isArray(value.accounts) ? value.accounts : []) { const found = addressFrom(account, depth + 1); if (found) return found; }
  return null;
}
function walletGlobals() {
  return Object.entries(window).filter(([name, value]) => value && (/(?:tree|sui).*wallet|wallet.*(?:tree|sui)|sign.*execute/i.test(name)));
}
async function connectedAddress() {
  const sharedAddress = validAddress(window.playerAddress); if (sharedAddress) return sharedAddress;
  for (const [name, value] of walletGlobals()) {
    const direct = addressFrom(value); if (direct) return direct;
    if (typeof value === 'function' && /(?:get|current|connected).*(?:address|account|wallet|state)/i.test(name)) {
      try { const result = await value(); const found = validAddress(result) || addressFrom(result); if (found) return found; } catch { }
    }
  }
  return validAddress(document.getElementById('dappWallet')?.dataset?.address);
}
async function suiClient() {
  if (typeof window.initSuiClient === 'function') return window.initSuiClient();
  for (const [name, value] of Object.entries(window)) {
    if (value?.core?.simulateTransaction) return value;
    if (typeof value === 'function' && /sui.*client|client.*sui/i.test(name)) { try { const client = await value(); if (client?.core?.simulateTransaction) return client; } catch { } }
  }
  throw new Error('The Sui Mainnet client is unavailable.');
}
async function signAndExecute(transaction) {
  for (const [name, value] of walletGlobals()) {
    if (typeof value === 'function' && /sign.*execute/i.test(name)) {
      try { return await value(transaction); } catch (first) {
        if (/reject|cancel|denied/i.test(String(first?.message || first))) throw first;
        try { return await value({ transaction }); } catch (second) { if (/reject|cancel|denied/i.test(String(second?.message || second))) throw second; }
      }
    }
    for (const object of [value, value?.wallet, value?.currentWallet, value?.selectedWallet, value?.state?.wallet].filter(Boolean)) {
      for (const methodName of ['signAndExecuteTransaction','signAndExecuteTransactionBlock']) {
        if (typeof object?.[methodName] !== 'function') continue;
        try { return await object[methodName]({ transaction }); } catch (first) {
          try { return await object[methodName](transaction); } catch (second) { if (/reject|cancel|denied/i.test(String(second?.message || second))) throw second; }
        }
      }
    }
  }
  throw new Error('The connected wallet does not expose a compatible signing method.');
}
async function simulate(client, transaction) {
  let lastError;
  for (const request of [
    { transaction, checksEnabled: true, include: { effects: true, events: true, balanceChanges: true, commandResults: true } },
    { transaction, include: { effects: true, events: true, balanceChanges: true, commandResults: true } },
    { transaction, checksEnabled: true },
  ]) { try { return await client.core.simulateTransaction(request); } catch (error) { lastError = error; } }
  throw lastError || new Error('Sui Mainnet simulation failed.');
}
function digestFrom(result) { return result?.digest || result?.transactionDigest || result?.effects?.transactionDigest || result?.result?.digest || null; }
async function waitForFinality(client, digest) {
  if (!digest) throw new Error('The wallet returned no transaction digest.');
  if (client?.core?.waitForTransaction) return client.core.waitForTransaction({ digest, timeout: 60000, include: { effects: true, balanceChanges: true, events: true } });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) { try { const result = await client.core.getTransaction({ digest, include: { effects: true, balanceChanges: true, events: true } }); if (result) return result; } catch { } await new Promise((resolve) => setTimeout(resolve, 1500)); }
  throw new Error('Transaction finality could not be confirmed within 60 seconds.');
}
function node(...ids) { for (const id of ids) { const found = document.getElementById(id); if (found) return found; } return null; }
function setStatus(message, kind = '') { const target = node('v3CreateStatus','v3AddStatus','v3Status'); if (!target) return; target.textContent = message; target.classList.remove('ok','error','warning'); if (kind) target.classList.add(kind); }
async function overview(owner = null) { const query = owner ? `?owner=${encodeURIComponent(owner)}` : ''; const response = await fetch(`/api/tree-v3-overview${query}`, { headers: { Accept: 'application/json' }, cache: 'no-store' }); if (!response.ok) throw new Error(`V3 overview returned ${response.status}.`); const payload = await response.json(); validateVerifiedPool(payload?.pool); return payload; }
function createButton() { return node('v3CreatePosition') || document.querySelector('#v3 .v3-disabled-action') || [...document.querySelectorAll('#v3 button')].find((item) => /position transaction builder|create.*position/i.test(item.textContent || '')); }
function installControls(button) {
  if (!document.getElementById('v3TransactionControls')) {
    const wrapper = document.createElement('div'); wrapper.id = 'v3TransactionControls'; wrapper.className = 'v3-transaction-controls';
    wrapper.innerHTML = '<div class="v3-slippage-row"><span>Position slippage</span><div role="group" aria-label="V3 position slippage"><button type="button" data-v3-position-slippage="50">0.5%</button><button class="active" type="button" data-v3-position-slippage="100">1%</button><button type="button" data-v3-position-slippage="200">2%</button></div></div><p class="status" id="v3CreateStatus" role="status" aria-live="polite"></p>';
    button.parentNode?.insertBefore(wrapper, button);
    wrapper.querySelectorAll('[data-v3-position-slippage]').forEach((choice) => choice.addEventListener('click', () => { slippageBps = Number(choice.dataset.v3PositionSlippage); wrapper.querySelectorAll('[data-v3-position-slippage]').forEach((item) => item.classList.toggle('active', item === choice)); }));
  }
  button.id = 'v3CreatePosition'; button.dataset.v3TransactionsReady = 'true'; button.disabled = !EXECUTION_ENABLED;
  button.textContent = EXECUTION_ENABLED ? 'Create SUI/TREE V3 Position' : 'V3 position execution unavailable';
  if (EXECUTION_ENABLED) {
    const phaseBadge = document.querySelector('#v3 .section-heading .data-state');
    const plannerNote = document.querySelector('#v3 .v3-add-card .v3-status');
    if (phaseBadge) phaseBadge.textContent = PRODUCTION_EXECUTION ? 'Mainnet transactions live' : 'Preview transaction review';
    if (plannerNote) plannerNote.textContent = 'Transaction builder enabled. Nothing is signed or submitted until you approve the final wallet request.';
    button.classList.remove('v3-disabled-action', 'secondary'); button.classList.add('button', 'primary'); setStatus('Every position transaction is simulated twice before wallet approval.');
  }
  else setStatus('Native V3 position execution is unavailable on this host.');
}
function confirmText(data) {
  return ['Create this SUI/TREE V3 position?','',`Range ticks: ${data.tickLower} to ${data.tickUpper}`,`Maximum TREE supplied: ${rawToDecimal(data.treeRaw,TREE_DECIMALS,6)} TREE`,`Maximum SUI supplied: ${rawToDecimal(data.suiRaw,SUI_DECIMALS,9)} SUI`,`Simulated TREE deposit: ${rawToDecimal(data.preliminary.treeRaw,TREE_DECIMALS,6)} TREE`,`Simulated SUI deposit: ${rawToDecimal(data.preliminary.suiRaw,SUI_DECIMALS,9)} SUI`,`Minimum TREE deposit: ${rawToDecimal(data.minTreeRaw,TREE_DECIMALS,6)} TREE`,`Minimum SUI deposit: ${rawToDecimal(data.minSuiRaw,SUI_DECIMALS,9)} SUI`,`Slippage: ${(slippageBps/100).toFixed(2)}%`,'','The exact transaction was simulated again before this wallet request.'].join('\n');
}
function increasePanel(positionId, contextNode = null) {
  const card = contextNode?.closest?.('.v3-position-card');
  const contextual = card ? [...card.querySelectorAll('[data-v3-increase-panel]')].find((panel) => panel.dataset.v3IncreasePanel === positionId) : null;
  return contextual || [...document.querySelectorAll('[data-v3-increase-panel]')].find((panel) => panel.dataset.v3IncreasePanel === positionId) || null;
}
function setIncreaseStatus(panel, message, kind = '') { const target = panel?.querySelector('[data-v3-increase-status]'); if (!target) return; target.textContent = message; target.classList.remove('ok','error','warning'); if (kind) target.classList.add(kind); }
function balanceRaw(result) { return BigInt(result?.balance?.balance ?? result?.balance ?? result?.totalBalance ?? 0); }
function displayBalance(raw, decimals, maximumFractionDigits) { return Number(rawToDecimal(raw, decimals, maximumFractionDigits)).toLocaleString('en-US', { maximumFractionDigits }); }
async function refreshIncreaseBalances(panel) {
  const suiOutput = panel?.querySelector('[data-v3-increase-sui-balance]');
  const treeOutput = panel?.querySelector('[data-v3-increase-tree-balance]');
  const maxButtons = panel?.querySelectorAll('[data-v3-increase-max]') || [];
  if (!panel || !suiOutput || !treeOutput) return;
  maxButtons.forEach((button) => { button.disabled = true; });
  suiOutput.textContent = 'Loading…'; treeOutput.textContent = 'Loading…';
  try {
    const owner = await connectedAddress();
    if (!owner) throw new Error('Connect wallet');
    const client = await suiClient();
    const [suiResult, treeResult] = await Promise.all([
      client.core.getBalance({ owner, coinType: SUI_COIN_TYPE }),
      client.core.getBalance({ owner, coinType: TREE_COIN_TYPE }),
    ]);
    const suiRaw = balanceRaw(suiResult); const treeRaw = balanceRaw(treeResult);
    const spendableSuiRaw = suiRaw > MIN_SUI_GAS_RESERVE_RAW ? suiRaw - MIN_SUI_GAS_RESERVE_RAW : 0n;
    panel.dataset.v3SuiBalanceRaw = suiRaw.toString();
    panel.dataset.v3SuiSpendableRaw = spendableSuiRaw.toString();
    panel.dataset.v3TreeBalanceRaw = treeRaw.toString();
    suiOutput.textContent = `${displayBalance(suiRaw, SUI_DECIMALS, 6)} SUI`;
    treeOutput.textContent = `${displayBalance(treeRaw, TREE_DECIMALS, 4)} TREE`;
    maxButtons.forEach((button) => { button.disabled = false; });
  } catch (error) {
    const message = /connect wallet/i.test(String(error?.message || error)) ? 'Connect wallet' : 'Balance unavailable';
    suiOutput.textContent = message; treeOutput.textContent = message;
    delete panel.dataset.v3SuiBalanceRaw; delete panel.dataset.v3SuiSpendableRaw; delete panel.dataset.v3TreeBalanceRaw;
  }
}
function updatePairedIncrease(panel, inputToken) {
  if (!panel) return;
  if (panel.dataset.v3SuiZap === 'true') {
    setIncreaseStatus(panel, 'Your total SUI amount funds the swap and deposit. No wallet TREE is required. Select Simulate SUI Zap to review the split.');
    return;
  }
  const input = panel.querySelector(inputToken === 'sui' ? '[data-v3-increase-sui]' : '[data-v3-increase-tree]');
  const pairedInput = panel.querySelector(inputToken === 'sui' ? '[data-v3-increase-tree]' : '[data-v3-increase-sui]');
  const estimate = panel.querySelector('[data-v3-increase-estimate]');
  if (!input || !pairedInput) return;
  const value = String(input.value || '').trim();
  if (!value) {
    pairedInput.value = '';
    if (estimate) estimate.textContent = 'Enter either token amount. The paired amount updates automatically for this position’s current range.';
    return;
  }
  try {
    const inputType = inputToken === 'sui' ? SUI_COIN_TYPE : TREE_COIN_TYPE;
    const inputDecimals = inputToken === 'sui' ? SUI_DECIMALS : TREE_DECIMALS;
    const pairedDecimals = inputToken === 'sui' ? TREE_DECIMALS : SUI_DECIMALS;
    const amountRaw = decimalToRaw(value, inputDecimals);
    const pairedRaw = pairedV3IncreaseRaw({
      amountRaw,
      inputType,
      tickLower: Number(panel.dataset.v3TickLower),
      tickUpper: Number(panel.dataset.v3TickUpper),
      sqrtPriceRaw: panel.dataset.v3SqrtPriceRaw,
    });
    pairedInput.value = rawToDecimal(pairedRaw, pairedDecimals, pairedDecimals);
    const inputSymbol = inputToken === 'sui' ? 'SUI' : 'TREE';
    const pairedSymbol = inputToken === 'sui' ? 'TREE' : 'SUI';
    if (estimate) estimate.textContent = `${displayBalance(amountRaw, inputDecimals, inputDecimals)} ${inputSymbol} pairs with approximately ${displayBalance(pairedRaw, pairedDecimals, pairedDecimals)} ${pairedSymbol} for this range.`;
    const pairedBalanceRaw = BigInt(inputToken === 'sui' ? panel.dataset.v3TreeBalanceRaw || '0' : panel.dataset.v3SuiSpendableRaw || '0');
    setIncreaseStatus(panel, pairedRaw > pairedBalanceRaw
      ? `The calculated ${pairedSymbol} amount is above your available wallet balance. Reduce the ${inputSymbol} amount or use MAX on ${pairedSymbol}.`
      : 'Paired amount calculated. Two Mainnet simulations will confirm the exact deposit before wallet approval.', pairedRaw > pairedBalanceRaw ? 'warning' : 'ok');
  } catch (error) {
    pairedInput.value = '';
    const message = String(error?.message || error || 'The paired amount could not be calculated.');
    if (estimate) estimate.textContent = message;
    setIncreaseStatus(panel, message, 'error');
  }
}
function increaseConfirmText(data) {
  return ['Increase this SUI/TREE V3 position?','',`Position: ${data.positionId}`,`Maximum TREE supplied: ${rawToDecimal(data.treeRaw,TREE_DECIMALS,6)} TREE`,`Maximum SUI supplied: ${rawToDecimal(data.suiRaw,SUI_DECIMALS,9)} SUI`,`Simulated TREE deposit: ${rawToDecimal(data.preliminary.treeRaw,TREE_DECIMALS,6)} TREE`,`Simulated SUI deposit: ${rawToDecimal(data.preliminary.suiRaw,SUI_DECIMALS,9)} SUI`,`Minimum TREE deposit: ${rawToDecimal(data.minTreeRaw,TREE_DECIMALS,6)} TREE`,`Minimum SUI deposit: ${rawToDecimal(data.minSuiRaw,SUI_DECIMALS,9)} SUI`,`Slippage: ${(data.slippage/100).toFixed(2)}%`,'','The exact increase transaction was simulated again before this wallet request.'].join('\n');
}
function removePanel(positionId) { return [...document.querySelectorAll('[data-v3-remove-panel]')].find((panel) => panel.dataset.v3RemovePanel === positionId) || null; }
function setRemoveStatus(panel, message, kind = '') { const target = panel?.querySelector('[data-v3-remove-status]'); if (!target) return; target.textContent = message; target.classList.remove('ok','error','warning'); if (kind) target.classList.add(kind); }
function removeStateFor(panel) {
  if (!removeStates.has(panel)) removeStates.set(panel, { revision: 0, quote: null, timer: null, phase: 'idle' });
  return removeStates.get(panel);
}
function removalSelection(panel) {
  const percentage = Number(panel.querySelector('[data-v3-remove-percent].active')?.dataset.v3RemovePercent ?? 10);
  const slippage = Number(panel.querySelector('[data-v3-remove-slippage].active')?.dataset.v3RemoveSlippage ?? 50);
  if (![10, 25, 50, 100].includes(percentage) || ![50, 100, 200].includes(slippage)) throw new Error('Choose a supported removal amount and slippage.');
  return { percentage, slippage };
}
function setRemovalText(panel, name, value) {
  const target = panel.querySelector(`[data-v3-remove-${name}]`);
  if (target) target.textContent = value;
}
function updateRemovalIntent(panel) {
  const { percentage } = removalSelection(panel);
  const closesPosition = percentage === 100;
  const button = panel.querySelector('[data-v3-remove-submit]');
  if (button) {
    button.textContent = closesPosition ? 'Withdraw all & close position' : 'Remove liquidity';
    button.classList.toggle('danger', closesPosition);
  }
  setRemovalText(panel, 'intent', closesPosition
    ? 'Withdraw all liquidity, collect fees and rewards, and permanently close this position.'
    : `Withdraw ${percentage}% of this position. The remaining liquidity, fees and rewards stay in the position.`);
  setRemovalText(panel, 'share', `${percentage}%`);
  const closeDetails = panel.querySelector('[data-v3-remove-close-details]');
  if (closeDetails) closeDetails.hidden = !closesPosition;
}
function invalidateRemovePreview(panel) {
  const state = removeStateFor(panel);
  clearTimeout(state.timer); state.timer = null;
  state.revision += 1; state.quote = null;
  const button = panel.querySelector('[data-v3-remove-submit]');
  if (button) button.disabled = true;
  panel.querySelector('[data-v3-remove-summary]')?.setAttribute('aria-busy', 'false');
  for (const name of ['sui', 'tree', 'minimum-sui', 'minimum-tree', 'fees', 'rewards', 'gas', 'owner']) setRemovalText(panel, name, '—');
  setRemovalText(panel, 'meta', 'Withdrawal amounts update automatically.');
  return state;
}
function removalContextMatches(panel, intent) {
  const selection = removalSelection(panel);
  return panel.isConnected && !panel.hidden && !panel.closest('[hidden]')
    && panel.dataset.v3RemovePanel === intent.positionId
    && removeStateFor(panel).revision === intent.revision
    && removeWalletRevision === intent.walletRevision
    && selection.percentage === intent.percentage && selection.slippage === intent.slippage;
}
async function assertRemovalContext(panel, intent) {
  const owner = await connectedAddress();
  if (!removalContextMatches(panel, intent) || !owner || owner.toLowerCase() !== intent.owner.toLowerCase()) {
    const error = new Error('The wallet, position or withdrawal selection changed. Review the refreshed amounts before removing liquidity.');
    error.code = 'REMOVAL_CONTEXT_CHANGED';
    throw error;
  }
}
function removalPosition(data, owner, positionId) {
  const position = Array.isArray(data.positions) ? data.positions.find((item) => item.objectId === positionId) : null;
  if (data.status !== 'ok' || !position || validAddress(data.owner)?.toLowerCase() !== owner.toLowerCase()) {
    throw new Error('This verified position is not owned by the connected wallet.');
  }
  return position;
}
function removalPositionKey(position) {
  return [position.objectId, position.liquidityRaw, position.tickLower, position.tickUpper].join(':');
}
function verifyRemovalResult(result, intent) {
  const removal = extractRemoveLiquidityEvent(result, intent.positionId);
  const fees = intent.closesPosition ? extractFeeCollectedEvent(result, intent.positionId) : null;
  const rewards = intent.closesPosition ? extractRewardCollectedEvents(result, intent.positionId) : [];
  const completeRewards = rewards.length === TREE_V3_REWARD_TOKENS.length
    && TREE_V3_REWARD_TOKENS.every((token) => rewards.filter((reward) => reward.coinType === token.coinType).length === 1);
  if (!simulationSucceeded(result) || !removal || removal.liquidityRaw !== intent.liquidityRaw
    || removal.suiRaw < (intent.minSuiRaw ?? 0n) || removal.treeRaw < (intent.minTreeRaw ?? 0n)
    || (intent.closesPosition && (!fees || !completeRewards || !positionDeleted(result, intent.positionId)))) {
    throw new Error(intent.closesPosition
      ? 'The complete withdrawal, fees, rewards and position closure could not be verified.'
      : 'The withdrawal could not be verified with the displayed minimum amounts.');
  }
  return { removal, fees, rewards };
}
function removalGasText(result) {
  const transaction = result?.Transaction || result?.transaction || result;
  const gas = transaction?.effects?.gasUsed || transaction?.gasUsed;
  try {
    if (!gas || gas.computationCost == null || gas.storageCost == null || gas.storageRebate == null) return 'Confirmed by your wallet';
    const net = BigInt(gas.computationCost) + BigInt(gas.storageCost) - BigInt(gas.storageRebate);
    return `${net < 0n ? '−' : ''}${rawToDecimal(net < 0n ? -net : net, SUI_DECIMALS, 9)} SUI · estimated`;
  } catch { return 'Confirmed by your wallet'; }
}
function renderRemovePreview(panel, quote) {
  updateRemovalIntent(panel);
  setRemovalText(panel, 'sui', `${rawToDecimal(quote.removal.suiRaw, SUI_DECIMALS, 9)} SUI`);
  setRemovalText(panel, 'tree', `${rawToDecimal(quote.removal.treeRaw, TREE_DECIMALS, 6)} TREE`);
  setRemovalText(panel, 'minimum-sui', `${rawToDecimal(quote.minSuiRaw, SUI_DECIMALS, 9)} SUI`);
  setRemovalText(panel, 'minimum-tree', `${rawToDecimal(quote.minTreeRaw, TREE_DECIMALS, 6)} TREE`);
  setRemovalText(panel, 'fees', quote.fees ? `${rawToDecimal(quote.fees.suiRaw, SUI_DECIMALS, 9)} SUI + ${rawToDecimal(quote.fees.treeRaw, TREE_DECIMALS, 6)} TREE` : '—');
  setRemovalText(panel, 'rewards', quote.rewards?.filter((reward) => reward.amountRaw > 0n).map((reward) => `${rawToDecimal(reward.amountRaw, reward.decimals, reward.decimals)} ${reward.symbol}`).join(' + ') || 'No rewards to collect');
  setRemovalText(panel, 'gas', quote.gasText);
  setRemovalText(panel, 'owner', `${quote.owner.slice(0, 8)}…${quote.owner.slice(-6)}`);
  const ownerLabel = panel.querySelector('[data-v3-remove-owner]'); if (ownerLabel) ownerLabel.title = quote.owner;
  setRemovalText(panel, 'meta', 'Current withdrawal amounts. The displayed minimums stay protected when you continue to your wallet.');
}
function scheduleRemoveRefresh(positionId, panel) {
  const state = removeStateFor(panel);
  clearTimeout(state.timer);
  state.timer = setTimeout(() => {
    state.timer = null;
    if (panel.isConnected && !panel.hidden && !removeBusy.has(positionId) && document.visibilityState !== 'hidden') {
      refreshRemovePreview(positionId, panel);
    }
  }, REMOVE_REFRESH_MS);
}
async function refreshRemovePreview(positionId, panel) {
  if (removeBusy.has(positionId) || !panel.isConnected || panel.hidden) return;
  const state = invalidateRemovePreview(panel);
  updateRemovalIntent(panel);
  const intent = { ...removalSelection(panel), positionId, revision: state.revision, walletRevision: removeWalletRevision };
  state.phase = 'quoting';
  panel.querySelector('[data-v3-remove-summary]')?.setAttribute('aria-busy', 'true');
  setRemoveStatus(panel, 'Updating withdrawal amounts…');
  try {
    if (!EXECUTION_ENABLED) throw new Error('V3 position management is unavailable on this host.');
    intent.owner = await connectedAddress();
    if (!intent.owner) throw new Error('Connect a Sui wallet to see withdrawal amounts.');
    const client = await suiClient();
    const data = await overview(intent.owner);
    await assertRemovalContext(panel, intent);
    const position = removalPosition(data, intent.owner, positionId);
    const availableLiquidity = BigInt(position.liquidityRaw);
    intent.liquidityRaw = availableLiquidity * BigInt(intent.percentage) / 100n;
    if (intent.liquidityRaw <= 0n || intent.liquidityRaw > availableLiquidity) throw new Error('The selected removal amount is invalid.');
    intent.closesPosition = intent.percentage === 100;
    intent.positionKey = removalPositionKey(position);
    const { Transaction } = await import(SDK_URL);
    const build = intent.closesPosition ? buildWithdrawAllAndCloseTreeV3Position : buildRemoveTreeV3Position;
    const preliminarySimulation = await simulate(client, build({ Transaction, ...intent }));
    await assertRemovalContext(panel, intent);
    const preliminary = verifyRemovalResult(preliminarySimulation, intent);
    intent.minTreeRaw = minimumAfterSlippage(preliminary.removal.treeRaw, intent.slippage);
    intent.minSuiRaw = minimumAfterSlippage(preliminary.removal.suiRaw, intent.slippage);
    const finalSimulation = await simulate(client, build({ Transaction, ...intent }));
    await assertRemovalContext(panel, intent);
    const verified = verifyRemovalResult(finalSimulation, intent);
    state.quote = Object.freeze({ ...intent, ...verified, gasText: removalGasText(finalSimulation), checkedAt: Date.now() });
    renderRemovePreview(panel, state.quote);
    setRemoveStatus(panel, 'Ready. Your wallet authorizes the withdrawal.');
    const button = panel.querySelector('[data-v3-remove-submit]'); if (button) button.disabled = false;
    scheduleRemoveRefresh(positionId, panel);
  } catch (error) {
    if (state.revision === intent.revision && panel.isConnected) {
      setRemoveStatus(panel, String(error?.message || error || 'Withdrawal amounts are unavailable.'), 'error');
      scheduleRemoveRefresh(positionId, panel);
    }
  } finally {
    if (state.revision === intent.revision) { state.phase = 'idle'; panel.querySelector('[data-v3-remove-summary]')?.setAttribute('aria-busy', 'false'); }
  }
}
function claimPanel(positionId) { return [...document.querySelectorAll('[data-v3-claim-panel]')].find((panel) => panel.dataset.v3ClaimPanel === positionId) || null; }
function setClaimStatus(panel, message, kind = '') { const target = panel?.querySelector('[data-v3-claim-status]'); if (!target) return; target.textContent = message; target.classList.remove('ok','error','warning'); if (kind) target.classList.add(kind); }
function rewardSummary(rewards) { return rewards.map((reward) => `${rawToDecimal(reward.amountRaw,reward.decimals,reward.decimals)} ${reward.symbol}`).join(', '); }
function claimAllConfirmText({ positionId, fees, rewards }) {
  const lines = ['Claim all fees and rewards from this SUI/TREE V3 position?','',`Position: ${positionId}`,`SUI fees: ${rawToDecimal(fees.suiRaw,SUI_DECIMALS,9)} SUI`,`TREE fees: ${rawToDecimal(fees.treeRaw,TREE_DECIMALS,6)} TREE`];
  if (rewards.length) lines.push(...rewards.map((reward) => `${reward.symbol}: ${rawToDecimal(reward.amountRaw,reward.decimals,reward.decimals)}`));
  return [...lines,'','Fees and every positive verified reward are combined in one wallet transaction.'].join('\n');
}
const POSITION_MANAGEMENT_PANEL_SELECTOR = '.v3-increase-panel,.v3-remove-panel,.v3-claim-panel';
const POSITION_MANAGEMENT_BUTTON_SELECTOR = '[data-v3-increase-position],[data-v3-remove-position],[data-v3-claim-all-position]';
function togglePositionManagementPanel(button, panel, onOpen) {
  const card = button.closest('.v3-position-card');
  const shouldOpen = panel.hidden;
  if (card) {
    card.querySelectorAll(POSITION_MANAGEMENT_PANEL_SELECTOR).forEach((item) => {
      if (item.matches('[data-v3-remove-panel]')) invalidateRemovePreview(item);
      item.hidden = true;
    });
    card.querySelectorAll(POSITION_MANAGEMENT_BUTTON_SELECTOR).forEach((item) => {
      item.setAttribute('aria-expanded', 'false');
      item.classList.remove('active');
    });
  }
  if (!shouldOpen) return;
  panel.hidden = false;
  button.setAttribute('aria-expanded', 'true');
  button.classList.add('active');
  onOpen?.();
}
async function increasePosition(positionId, panel, button) {
  if (panel.dataset.v3SuiZap === 'true') return increasePositionWithSuiZap(positionId, panel, button);
  if (increaseBusy.has(positionId)) return;
  increaseBusy.add(positionId); button.disabled = true;
  try {
    if (!EXECUTION_ENABLED) throw new Error('V3 position management is unavailable on this host.');
    const owner = await connectedAddress(); if (!owner) throw new Error('Connect a Sui wallet before increasing a position.');
    const client = await suiClient(); const data = await overview(owner);
    const position = Array.isArray(data.positions) ? data.positions.find((item) => item.objectId === positionId) : null;
    if (!position || validAddress(data.owner)?.toLowerCase() !== owner.toLowerCase()) throw new Error('This verified position is not owned by the connected wallet.');
    const suiRaw = decimalToRaw(panel.querySelector('[data-v3-increase-sui]')?.value, SUI_DECIMALS);
    const treeRaw = decimalToRaw(panel.querySelector('[data-v3-increase-tree]')?.value, TREE_DECIMALS);
    const balanceResult = await client.core.getBalance({ owner, coinType: SUI_COIN_TYPE });
    const suiBalance = BigInt(balanceResult?.balance?.balance ?? balanceResult?.balance ?? balanceResult?.totalBalance ?? 0);
    if (suiBalance < suiRaw + MIN_SUI_GAS_RESERVE_RAW) throw new Error('Keep at least 0.05 SUI available for gas after the increase deposit.');
    const { Transaction } = await import(SDK_URL);
    setIncreaseStatus(panel,'Building and simulating the proposed liquidity increase…','warning');
    const preliminaryTx = await buildIncreaseTreeV3Position({ Transaction, client, owner, positionId, treeRaw, suiRaw });
    const preliminarySimulation = await simulate(client, preliminaryTx);
    if (!simulationSucceeded(preliminarySimulation)) throw new Error('The proposed liquidity increase failed Sui Mainnet simulation.');
    const preliminary = extractAddLiquidityEvent(preliminarySimulation, positionId);
    if (!preliminary) throw new Error('SuiDex did not return verified increase amounts during simulation.');
    const selectedSlippage = increaseSlippage.get(positionId) ?? 50;
    const minTreeRaw = minimumAfterSlippage(preliminary.treeRaw, selectedSlippage);
    const minSuiRaw = minimumAfterSlippage(preliminary.suiRaw, selectedSlippage);
    const finalTx = await buildIncreaseTreeV3Position({ Transaction, client, owner, positionId, treeRaw, suiRaw, minTreeRaw, minSuiRaw });
    const finalSimulation = await simulate(client, finalTx);
    if (!simulationSucceeded(finalSimulation) || !extractAddLiquidityEvent(finalSimulation, positionId)) throw new Error('The slippage-protected increase failed Sui Mainnet simulation.');
    if (!(await confirmTransaction(increaseConfirmText({ positionId, treeRaw, suiRaw, minTreeRaw, minSuiRaw, preliminary, slippage: selectedSlippage }), { title: 'Increase V3 Liquidity' }))) { setIncreaseStatus(panel,'Liquidity increase cancelled before wallet approval.'); return; }
    setIncreaseStatus(panel,'Review the exact SUI/TREE increase in your wallet…','warning');
    const signed = await signAndExecute(finalTx); const digest = digestFrom(signed);
    setIncreaseStatus(panel,'Wallet approved. Waiting for Sui finality…','warning');
    const finalized = await waitForFinality(client, digest); if (!simulationSucceeded(finalized)) throw new Error('The submitted increase did not finalize successfully.');
    setIncreaseStatus(panel,`Liquidity increased successfully. Digest: ${digest}`,'ok');
    node('v3RefreshPositions')?.click();
  } catch (error) {
    const message = String(error?.message || error || 'V3 liquidity increase failed.');
    setIncreaseStatus(panel,message,/reject|cancel|denied/i.test(message)?'':'error');
  } finally { increaseBusy.delete(positionId); button.disabled = !EXECUTION_ENABLED; }
}
async function increasePositionWithSuiZap(positionId, panel, button) {
  if (increaseBusy.has(positionId)) return;
  increaseBusy.add(positionId);
  const controls = [...panel.querySelectorAll('input,button')];
  const disabled = controls.map(control => control.disabled);
  controls.forEach(control => { control.disabled = true; });
  try {
    if (!EXECUTION_ENABLED) throw new Error('V3 position management is unavailable on this host.');
    const owner = await connectedAddress();
    if (!owner) throw new Error('Connect a Sui wallet before zapping into a position.');
    const client = await suiClient();
    const amountIn = decimalToRaw(panel.querySelector('[data-v3-increase-sui]').value, SUI_DECIMALS);
    const slippage = Number(panel.querySelector('[data-v3-increase-slippage].active')?.dataset.v3IncreaseSlippage ?? 50);
    const { Transaction } = await import(SDK_URL);
    setIncreaseStatus(panel, 'Quoting the SUI split and simulating the swap plus deposit twice…', 'warning');
    const plan = await prepareExistingSuiZap({ Transaction, client, owner, positionId, amountIn, slippageBps: slippage });
    const summary = [
      'Zap SUI into this existing position?', '', `Position: ${positionId}`,
      `Total SUI budget: ${rawToDecimal(amountIn, SUI_DECIMALS)} SUI (plus gas)`,
      `SUI swapped to TREE: ${rawToDecimal(plan.swapRaw, SUI_DECIMALS)} SUI`,
      `SUI kept for deposit: ${rawToDecimal(amountIn - plan.swapRaw, SUI_DECIMALS)} SUI`,
      'TREE taken from your wallet: 0',
      `Existing range: ${plan.tickLower} to ${plan.tickUpper}`,
      `Simulated deposit: ${rawToDecimal(plan.final.added.suiRaw, SUI_DECIMALS)} SUI + ${rawToDecimal(plan.final.added.treeRaw, TREE_DECIMALS)} TREE`,
      `Minimum swap output: ${rawToDecimal(plan.route.minAmountOut, TREE_DECIMALS)} TREE`,
      `Minimum deposit: ${rawToDecimal(plan.minSuiRaw, SUI_DECIMALS)} SUI + ${rawToDecimal(plan.minTreeRaw, TREE_DECIMALS)} TREE`,
      `Slippage: ${slippage / 100}%`, '',
      'One transaction. Unused tokens return to your wallet. Both Mainnet simulations passed.',
    ].join('\n');
    setIncreaseStatus(panel, `Simulation passed: ${rawToDecimal(plan.swapRaw, SUI_DECIMALS)} of your ${rawToDecimal(amountIn, SUI_DECIMALS)} SUI swaps to TREE.`, 'ok');
    if (!(await confirmTransaction(summary, { title: 'Zap SUI into Existing Position' }))) return;
    if ((await connectedAddress())?.toLowerCase() !== owner.toLowerCase()) throw new Error('Wallet changed. Simulate the zap again.');
    const signed = await signAndExecute(plan.transaction);
    const digest = digestFrom(signed);
    setIncreaseStatus(panel, 'Wallet approved. Waiting for Sui finality…', 'warning');
    const finalized = await waitForFinality(client, digest);
    if (!simulationSucceeded(finalized)) throw new Error('The submitted zap did not finalize successfully.');
    setIncreaseStatus(panel, `SUI zap added to your existing position. Digest: ${digest}`, 'ok');
    node('v3RefreshPositions')?.click();
  } catch (error) {
    setIncreaseStatus(panel, String(error?.message || error || 'Existing-position zap failed.'), 'error');
  } finally {
    increaseBusy.delete(positionId);
    controls.forEach((control, index) => { control.disabled = disabled[index]; });
  }
}
async function removePosition(positionId, panel, button) {
  if (removeBusy.size) return;
  const state = removeStateFor(panel);
  const intent = state.quote;
  if (!intent) { await refreshRemovePreview(positionId, panel); return; }
  removeBusy.add(positionId);
  clearTimeout(state.timer); state.timer = null;
  const controls = [...panel.querySelectorAll('button,input,select')];
  const previousDisabled = controls.map((control) => control.disabled);
  controls.forEach((control) => { control.disabled = true; });
  let walletRequested = false;
  let refreshAfter = false;
  state.phase = 'checking';
  button.textContent = 'Checking withdrawal…';
  setRemoveStatus(panel, 'Checking the current position and your displayed minimum amounts…');
  try {
    if (!EXECUTION_ENABLED) throw new Error('V3 position management is unavailable on this host.');
    await assertRemovalContext(panel, intent);
    const client = await suiClient();
    const data = await overview(intent.owner);
    await assertRemovalContext(panel, intent);
    const position = removalPosition(data, intent.owner, positionId);
    if (removalPositionKey(position) !== intent.positionKey) {
      refreshAfter = true;
      throw new Error('This position changed after the amounts were shown. Review the refreshed withdrawal before continuing.');
    }
    const balanceResult = await client.core.getBalance({ owner: intent.owner, coinType: SUI_COIN_TYPE });
    if (balanceRaw(balanceResult) < MIN_SUI_GAS_RESERVE_RAW) throw new Error('Keep at least 0.05 SUI available for the removal transaction gas.');
    const { Transaction } = await import(SDK_URL);
    await assertRemovalContext(panel, intent);
    const finalTx = intent.closesPosition
      ? buildWithdrawAllAndCloseTreeV3Position({ Transaction, ...intent })
      : buildRemoveTreeV3Position({ Transaction, ...intent });
    // Recheck the exact displayed minimums. A fresh quote must never silently
    // lower them after the user has pressed the withdrawal action.
    const finalSimulation = await simulate(client, finalTx);
    await assertRemovalContext(panel, intent);
    let verified;
    try { verified = verifyRemovalResult(finalSimulation, intent); }
    catch (error) { refreshAfter = true; throw error; }
    renderRemovePreview(panel, { ...intent, ...verified, gasText: removalGasText(finalSimulation) });
    if (typeof window.signAndExecuteTransactionBlock !== 'function') throw new Error('The connected wallet cannot sign this transaction.');
    await assertRemovalContext(panel, intent);
    state.phase = 'wallet';
    button.textContent = 'Waiting for wallet…';
    setRemoveStatus(panel, intent.closesPosition
      ? 'Approve the withdrawal, fee and reward claims, and position closure in your wallet.'
      : 'Approve the liquidity withdrawal in your wallet.');
    walletRequested = true;
    // One call through the existing shared wallet adapter; no review modal or
    // automatic wallet-method retry is inserted into this removal flow.
    const signed = await window.signAndExecuteTransactionBlock(finalTx);
    if (signed?.$kind === 'FailedTransaction') throw new Error(signed.FailedTransaction?.status?.error?.message || 'The withdrawal failed on Sui Mainnet.');
    const digest = digestFrom(signed) || signed?.Transaction?.digest;
    state.phase = 'finalizing';
    button.textContent = 'Confirming withdrawal…';
    setRemoveStatus(panel, 'Wallet approved. Waiting for Sui finality…');
    const finalized = await waitForFinality(client, digest);
    verifyRemovalResult(finalized, intent);
    invalidateRemovePreview(panel);
    setRemoveStatus(panel, intent.closesPosition
      ? `All assets claimed and withdrawn; position closed successfully. Digest: ${digest}`
      : `Liquidity removed successfully. Digest: ${digest}`, 'ok');
    node('v3RefreshPositions')?.click();
  } catch (error) {
    const message = String(error?.message || error || 'V3 liquidity removal failed.');
    const cancelled = /reject|cancel|denied/i.test(message);
    if (!walletRequested) {
      if (refreshAfter || error?.code === 'REMOVAL_CONTEXT_CHANGED') { invalidateRemovePreview(panel); refreshAfter = true; }
    } else if (!cancelled) invalidateRemovePreview(panel);
    setRemoveStatus(panel, cancelled ? 'Withdrawal cancelled in your wallet.' : message, cancelled ? '' : 'error');
  } finally {
    removeBusy.delete(positionId);
    state.phase = 'idle';
    controls.forEach((control, index) => { control.disabled = previousDisabled[index]; });
    updateRemovalIntent(panel);
    button.disabled = !EXECUTION_ENABLED || !state.quote || !removalContextMatches(panel, state.quote);
    if (refreshAfter && panel.isConnected && !panel.hidden) {
      await refreshRemovePreview(positionId, panel);
      if (state.quote) setRemoveStatus(panel, 'Amounts refreshed. Review them, then select the withdrawal action to continue.', 'warning');
    } else if (state.quote) scheduleRemoveRefresh(positionId, panel);
  }
}
async function collectAll(positionId, panel, button) {
  if (claimAllBusy.has(positionId)) return;
  claimAllBusy.add(positionId); button.disabled = true;
  try {
    if (!EXECUTION_ENABLED) throw new Error('V3 position management is unavailable on this host.');
    const owner = await connectedAddress(); if (!owner) throw new Error('Connect a Sui wallet before claiming fees and rewards.');
    const client = await suiClient(); const data = await overview(owner);
    const position = Array.isArray(data.positions) ? data.positions.find((item) => item.objectId === positionId) : null;
    if (!position || validAddress(data.owner)?.toLowerCase() !== owner.toLowerCase()) throw new Error('This verified position is not owned by the connected wallet.');
    const balanceResult = await client.core.getBalance({ owner, coinType: SUI_COIN_TYPE });
    const suiBalance = BigInt(balanceResult?.balance?.balance ?? balanceResult?.balance ?? balanceResult?.totalBalance ?? 0);
    if (suiBalance < MIN_SUI_GAS_RESERVE_RAW) throw new Error('Keep at least 0.05 SUI available for claim-all gas.');
    const { Transaction } = await import(SDK_URL);
    setClaimStatus(panel,'Checking all SUI/TREE fees and verified rewards on Mainnet…','warning');
    const preliminaryTx = buildClaimAllTreeV3Position({ Transaction, owner, positionId });
    const preliminarySimulation = await simulate(client, preliminaryTx);
    const preliminaryFees = extractFeeCollectedEvent(preliminarySimulation, positionId);
    const preliminaryRewards = extractRewardCollectedEvents(preliminarySimulation, positionId);
    if (!simulationSucceeded(preliminarySimulation) || !preliminaryFees || preliminaryRewards.length !== TREE_V3_REWARD_TOKENS.length) throw new Error('The proposed claim-all transaction did not verify every fee and recognized reward.');
    const positiveRewards = preliminaryRewards.filter((reward) => reward.amountRaw > 0n);
    const hasFees = preliminaryFees.suiRaw > 0n || preliminaryFees.treeRaw > 0n;
    if (!hasFees && !positiveRewards.length) { setClaimStatus(panel,'No fees or verified rewards are claimable right now. No wallet request was made.','ok'); return; }
    const rewardCoinTypes = positiveRewards.map((reward) => reward.coinType);
    const finalTx = buildClaimAllTreeV3Position({ Transaction, owner, positionId, rewardCoinTypes });
    const finalSimulation = await simulate(client, finalTx);
    const verifiedFees = extractFeeCollectedEvent(finalSimulation, positionId);
    const verifiedRewards = extractRewardCollectedEvents(finalSimulation, positionId);
    if (!simulationSucceeded(finalSimulation) || !verifiedFees || verifiedRewards.length !== rewardCoinTypes.length
      || verifiedRewards.some((reward) => reward.amountRaw <= 0n || !rewardCoinTypes.includes(reward.coinType))) throw new Error('The optimized claim-all transaction failed its second Mainnet simulation.');
    if (!(await confirmTransaction(claimAllConfirmText({ positionId, fees: verifiedFees, rewards: verifiedRewards }), { title: 'Claim V3 Fees & Rewards' }))) { setClaimStatus(panel,'Claim All cancelled before wallet approval.'); return; }
    setClaimStatus(panel,'Review the combined fee and reward claim in your wallet…','warning');
    const signed = await signAndExecute(finalTx); const digest = digestFrom(signed);
    setClaimStatus(panel,'Wallet approved. Waiting for Sui finality…','warning');
    const finalized = await waitForFinality(client, digest); const claimedFees = extractFeeCollectedEvent(finalized, positionId); const claimedRewards = extractRewardCollectedEvents(finalized, positionId);
    if (!simulationSucceeded(finalized) || !claimedFees || claimedRewards.length !== rewardCoinTypes.length) throw new Error('The submitted Claim All transaction did not finalize with the expected events.');
    const claimedSummary = [`${rawToDecimal(claimedFees.suiRaw,SUI_DECIMALS,9)} SUI fees`,`${rawToDecimal(claimedFees.treeRaw,TREE_DECIMALS,6)} TREE fees`,rewardSummary(claimedRewards)].filter(Boolean).join(' · ');
    setClaimStatus(panel,`Claim All completed: ${claimedSummary}. Digest: ${digest}`,'ok');
    node('v3RefreshPositions')?.click();
  } catch (error) {
    const message = String(error?.message || error || 'V3 Claim All failed.');
    setClaimStatus(panel,message,/reject|cancel|denied/i.test(message)?'':'error');
  } finally { claimAllBusy.delete(positionId); button.disabled = !EXECUTION_ENABLED; }
}
function bindIncreaseActions() {
  document.addEventListener('input', (event) => {
    const input = event.target.closest?.('[data-v3-increase-sui],[data-v3-increase-tree]');
    if (!input) return;
    const panel = input.closest('[data-v3-increase-panel]');
    if (!panel) return;
    const inputToken = input.matches('[data-v3-increase-sui]') ? 'sui' : 'tree';
    clearTimeout(panel._v3PairTimer);
    panel._v3PairTimer = setTimeout(() => updatePairedIncrease(panel, inputToken), 180);
  });
  document.addEventListener('click', (event) => {
    const openButton = event.target.closest?.('[data-v3-increase-position]');
    if (openButton) {
      const positionId = openButton.dataset.v3IncreasePosition; const panel = increasePanel(positionId, openButton); if (!panel) return;
      togglePositionManagementPanel(openButton, panel, () => { setIncreaseStatus(panel, panel.dataset.v3SuiZap === 'true' ? 'Enter the total SUI to zap. Part swaps to TREE; both tokens enter this existing position.' : 'Enter either token amount. The paired amount will be calculated for this position’s current range.'); refreshIncreaseBalances(panel); });
      return;
    }
    const removeButton = event.target.closest?.('[data-v3-remove-position]');
    if (removeButton) {
      const positionId = removeButton.dataset.v3RemovePosition; const panel = removePanel(positionId); if (!panel) return;
      togglePositionManagementPanel(removeButton, panel, () => refreshRemovePreview(positionId, panel));
      return;
    }
    const claimButton = event.target.closest?.('[data-v3-claim-all-position]');
    if (claimButton) {
      const positionId = claimButton.dataset.v3ClaimAllPosition; const panel = claimPanel(positionId); if (!panel) return;
      togglePositionManagementPanel(claimButton, panel, () => setClaimStatus(panel,'Claim all SUI/TREE fees and every positive verified reward in one transaction.'));
      return;
    }
    const slippageButton = event.target.closest?.('[data-v3-increase-slippage]');
    if (slippageButton) {
      const panel = slippageButton.closest('[data-v3-increase-panel]'); const positionId = panel?.dataset.v3IncreasePanel; if (!positionId) return;
      increaseSlippage.set(positionId, Number(slippageButton.dataset.v3IncreaseSlippage));
      panel.querySelectorAll('[data-v3-increase-slippage]').forEach((item) => item.classList.toggle('active', item === slippageButton));
      return;
    }
    const maxButton = event.target.closest?.('[data-v3-increase-max]');
    if (maxButton) {
      const panel = maxButton.closest('[data-v3-increase-panel]');
      const token = maxButton.dataset.v3IncreaseMax;
      const raw = token === 'sui' ? panel?.dataset.v3SuiSpendableRaw : panel?.dataset.v3TreeBalanceRaw;
      const input = panel?.querySelector(token === 'sui' ? '[data-v3-increase-sui]' : '[data-v3-increase-tree]');
      if (input && /^\d+$/.test(raw || '')) {
        input.value = rawToDecimal(BigInt(raw), token === 'sui' ? SUI_DECIMALS : TREE_DECIMALS);
        updatePairedIncrease(panel, token);
      }
      if (token === 'sui') {
        const status = panel?.querySelector('[data-v3-increase-status]');
        if (status && !status.classList.contains('warning')) status.textContent = `MAX keeps 0.05 SUI in the wallet for gas. ${status.textContent}`;
      }
      return;
    }
    const submitButton = event.target.closest?.('[data-v3-increase-submit]');
    if (submitButton) { const positionId = submitButton.dataset.v3IncreaseSubmit; const panel = increasePanel(positionId, submitButton); if (panel) increasePosition(positionId, panel, submitButton); return; }
    const percentageButton = event.target.closest?.('[data-v3-remove-percent]');
    if (percentageButton) {
      const panel = percentageButton.closest('[data-v3-remove-panel]'); const positionId = panel?.dataset.v3RemovePanel; if (!positionId) return;
      if (removeBusy.has(positionId)) return;
      panel.querySelectorAll('[data-v3-remove-percent]').forEach((item) => item.classList.toggle('active', item === percentageButton));
      updateRemovalIntent(panel);
      refreshRemovePreview(positionId, panel);
      return;
    }
    const removeSlippageButton = event.target.closest?.('[data-v3-remove-slippage]');
    if (removeSlippageButton) {
      const panel = removeSlippageButton.closest('[data-v3-remove-panel]'); const positionId = panel?.dataset.v3RemovePanel; if (!positionId) return;
      if (removeBusy.has(positionId)) return;
      panel.querySelectorAll('[data-v3-remove-slippage]').forEach((item) => item.classList.toggle('active', item === removeSlippageButton));
      refreshRemovePreview(positionId, panel);
      return;
    }
    const removeSubmitButton = event.target.closest?.('[data-v3-remove-submit]');
    if (removeSubmitButton) { const positionId = removeSubmitButton.dataset.v3RemoveSubmit; const panel = removePanel(positionId); if (panel) removePosition(positionId, panel, removeSubmitButton); return; }
    const claimSubmitButton = event.target.closest?.('[data-v3-claim-submit]');
    if (claimSubmitButton) { const positionId = claimSubmitButton.dataset.v3ClaimSubmit; const panel = claimPanel(positionId); if (panel) collectAll(positionId, panel, claimSubmitButton); }
  });
}
window.addEventListener('tree:wallet-changed', () => {
  removeWalletRevision += 1;
  document.querySelectorAll('[data-v3-remove-panel]').forEach((panel) => {
    invalidateRemovePreview(panel);
    setRemoveStatus(panel, 'Wallet changed. Open Remove on the current wallet’s position to see its withdrawal amounts.');
  });
  document.querySelectorAll('[data-v3-increase-panel]:not([hidden])').forEach((panel) => refreshIncreaseBalances(panel));
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') return;
  document.querySelectorAll('[data-v3-remove-panel]:not([hidden])').forEach((panel) => {
    const state = removeStateFor(panel);
    if (!removeBusy.has(panel.dataset.v3RemovePanel) && (!state.quote || Date.now() - state.quote.checkedAt >= REMOVE_REFRESH_MS)) {
      refreshRemovePreview(panel.dataset.v3RemovePanel, panel);
    }
  });
});
async function createPosition(button) {
  if (busy) return; busy = true; button.disabled = true;
  try {
    if (!EXECUTION_ENABLED) throw new Error('Native V3 position execution is unavailable on this host.');
    const owner = await connectedAddress(); if (!owner) throw new Error('Connect a Sui wallet before creating a position.');
    const client = await suiClient(); const data = await overview();
    const suiRaw = decimalToRaw(node('v3SuiAmount','v3AmountSui')?.value, SUI_DECIMALS); const treeRaw = decimalToRaw(node('v3TreeAmount','v3AmountTree')?.value, TREE_DECIMALS);
    const balanceResult = await client.core.getBalance({ owner, coinType: SUI_COIN_TYPE }); const suiBalance = BigInt(balanceResult?.balance?.balance ?? balanceResult?.balance ?? balanceResult?.totalBalance ?? 0);
    if (suiBalance < suiRaw + MIN_SUI_GAS_RESERVE_RAW) throw new Error('Keep at least 0.05 SUI available for gas after the position deposit.');
    const minPrice = Number(node('v3MinPrice','v3MinimumPrice')?.value); const maxPrice = Number(node('v3MaxPrice','v3MaximumPrice')?.value);
    const { lower: tickLower, upper: tickUpper } = ticksFromDisplayedPrices({ currentTick: Number(data.pool.currentTick), currentPrice: Number(data.pool.priceSuiPerTree), minPrice, maxPrice, tickSpacing: Number(data.pool.tickSpacing), displayedPriceIncreasesWithTick: false });
    const { Transaction } = await import(SDK_URL);
    setStatus('Building and simulating the proposed SUI/TREE position…','warning');
    const preliminaryTx = await buildCreateTreeV3Position({ Transaction, client, owner, treeRaw, suiRaw, tickLower, tickUpper });
    const preliminarySimulation = await simulate(client, preliminaryTx); if (!simulationSucceeded(preliminarySimulation)) throw new Error('The proposed V3 position failed Sui Mainnet simulation.');
    const preliminary = extractAddLiquidityEvent(preliminarySimulation); if (!preliminary) throw new Error('SuiDex did not return verified add-liquidity amounts during simulation.');
    const minTreeRaw = minimumAfterSlippage(preliminary.treeRaw, slippageBps); const minSuiRaw = minimumAfterSlippage(preliminary.suiRaw, slippageBps);
    const finalTx = await buildCreateTreeV3Position({ Transaction, client, owner, treeRaw, suiRaw, tickLower, tickUpper, minTreeRaw, minSuiRaw });
    const finalSimulation = await simulate(client, finalTx); if (!simulationSucceeded(finalSimulation)) throw new Error('The slippage-protected V3 transaction failed Sui Mainnet simulation.');
    if (!(await confirmTransaction(confirmText({ tickLower, tickUpper, treeRaw, suiRaw, minTreeRaw, minSuiRaw, preliminary }), { title: 'Create V3 Position' }))) { setStatus('Position creation cancelled before wallet approval.'); return; }
    setStatus('Review the exact SUI/TREE position transaction in your wallet…','warning'); const signed = await signAndExecute(finalTx); const digest = digestFrom(signed);
    setStatus('Wallet approved. Waiting for Sui finality…','warning'); const finalized = await waitForFinality(client, digest); if (!simulationSucceeded(finalized)) throw new Error('The submitted V3 transaction did not finalize successfully.');
    setStatus(`Position created successfully. Digest: ${digest}`,'ok'); document.querySelector('[data-v3-tab="positions"],[data-v3-panel-target="positions"]')?.click(); node('v3RefreshPositions')?.click();
  } catch (error) { const message = String(error?.message || error || 'V3 position creation failed.'); setStatus(message,/reject|cancel|denied/i.test(message)?'':'error'); }
  finally { busy = false; button.disabled = !EXECUTION_ENABLED; }
}
function initialize() {
  bindIncreaseActions();
  const activate = () => { const button = createButton(); if (!button || button.dataset.v3TransactionsReady === 'true') return false; installControls(button); button.addEventListener('click', () => createPosition(button)); return true; };
  if (activate()) return; const observer = new MutationObserver(() => { if (activate()) observer.disconnect(); }); observer.observe(document.documentElement,{childList:true,subtree:true}); setTimeout(() => observer.disconnect(),30000);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',initialize,{once:true}); else initialize();
