import { tagVictoryReinvest } from '../../victory-reinvest-tag.js';
import { Transaction } from 'https://esm.run/@mysten/sui@2.23.1/transactions';
import { SuiGrpcClient } from 'https://esm.run/@mysten/sui@2.23.1/grpc';
import { bcs } from 'https://esm.run/@mysten/sui@2.23.1/bcs';
import { confirmTransaction } from '../../transaction-review.js';
import {
  SUI_TYPE, V2_PACKAGE, V2_POOL, VICTORY_DECIMALS, VICTORY_SUI_POOL, VICTORY_TYPE,
  buildV2StakeTransaction, buildVictoryV2ReinvestTransaction, extractPositiveV2Lp, getV2LpBalance,
  parseAmount, quoteVictoryToSui, quoteVictoryV2Reinvest,
} from '../../earn-transactions-core.js';
import {
  VICTORY_EMISSION_CONFIG, VICTORY_LOCKER, VICTORY_LOCKED_VAULT, VICTORY_REWARD_VAULT, VICTORY_SUI_REWARD_VAULT,
  buildSuiClaimPreviewTransaction, buildSuiRewardsClaimTransaction, buildVictoryEmissionPreviewTransaction,
  buildVictoryLockTransaction, buildVictoryRewardsClaimTransaction, buildVictoryUnlockTransaction, buildVictoryV2SustainableReinvestTransaction, calculateVictoryAprs, decodeSuiClaimPreview,
  decodeVictoryEmissionRate, extractSuiClaimedFromEvents, extractVictoryClaimEvents, extractVictoryClaimed,
  extractVictoryLockEvent, extractVictoryLocked, extractVictoryUnlockEvent, getVictoryLocks, parseVictoryLockerSnapshot,
} from '../../victory-transaction-core.js';
import {
  SUIDEX_V3_POOL, SUI_COIN_TYPE, TREE_COIN_TYPE, TREE_V3_FULL_RANGE,
  extractAddLiquidityEvent, minimumAfterSlippage, optimalV3ZapSwapRaw, ticksFromDisplayedPrices, validateVerifiedPool,
} from '../../v3-transaction-core.js';
import { buildVictoryV3ReinvestTransaction } from '../../victory-v3-reinvest-core.js';

const client = new SuiGrpcClient({ network: 'mainnet', baseUrl: 'https://fullnode.mainnet.sui.io:443' });
const EXECUTION_ENABLED = ['tree-token.xyz', 'www.tree-token.xyz'].includes(location.hostname.toLowerCase())
  || /^deploy-preview-\d+--tree-token\.netlify\.app$/i.test(location.hostname)
  || /^[a-f0-9]+--tree-token\.netlify\.app$/i.test(location.hostname)
  || ['localhost', '127.0.0.1'].includes(location.hostname);
const LOCAL_LOCKS_PREVIEW = ['localhost', '127.0.0.1'].includes(location.hostname)
  && new URLSearchParams(location.search).get('victory-locks-preview') === '1';
const state = {
  amount: '', lockDays: 90, activeView: 'locker', victoryBalance: 0n, suiBalance: 0n,
  snapshot: null, lockSchedule: null, emissionRateRaw: null, aprs: null, locks: [], victoryByLock: new Map(), suiClaims: [],
  claimableVictoryRaw: null, claimableSuiRaw: null, victoryPreviewError: '', suiPreviewError: '',
  loading: false, executing: false, claiming: '', unlockingLockId: '',
  reinvest: { amount: '', mode: 'complete', destination: 'v2', reinvestBps: 5_000, lockDays: 90, slippageBps: 100, quote: null, quoting: false, executing: false, timer: null, v3Target: 'new', v3Range: '20', v3Pool: null, v3Positions: [] },
};
const el = {};
const TERM_LABELS = Object.freeze({ 7: '7 days', 90: '90 days', 365: '1 year', 1095: '3 years' });
// Preview-only read model. Financial builders and action handlers are unchanged.
const readState = { owner: '', revision: 0, locks: 'loading', victory: 'loading', sui: 'loading' };
let lastLockMarkup = null;

function victoryReadSnapshot() {
  const owner = String(window.playerAddress || '').toLowerCase();
  const current = /^0x[0-9a-f]{64}$/.test(owner) && owner === readState.owner;
  const emptyStatus = owner ? 'loading' : 'disconnected';
  const reward = (key, amount) => Object.freeze({
    status: current ? readState[key] : emptyStatus,
    amountRaw: current && readState[key] === 'ready' && amount !== null ? amount.toString() : null,
  });
  return Object.freeze({
    version: 1, chain: 'sui:mainnet', owner, revision: readState.revision,
    locks: Object.freeze({ status: current ? readState.locks : emptyStatus,
      records: current && readState.locks === 'ready' ? Object.freeze(state.locks.map((lock) => Object.freeze({
        id: lock.id.toString(), amountRaw: lock.amountRaw.toString(), lockPeriod: lock.lockPeriod,
      }))) : null }),
    rewards: Object.freeze({ victory: reward('victory', state.claimableVictoryRaw), sui: reward('sui', state.claimableSuiRaw) }),
  });
}

function publishVictoryReadState() {
  window.dispatchEvent(new CustomEvent('tree:victory-read-state', { detail: victoryReadSnapshot() }));
}

function setLockMarkup(markup) {
  if (lastLockMarkup === markup) return;
  window.dispatchEvent(new CustomEvent('tree:victory-locks-rendering'));
  el.lockList.innerHTML = markup;
  lastLockMarkup = markup;
}

function formatRaw(value, decimals, precision = 2, groupDigits = true) {
  const raw = BigInt(value || 0); const scale = 10n ** BigInt(decimals); const whole = raw / scale;
  const fraction = (raw % scale).toString().padStart(decimals, '0').slice(0, precision).replace(/0+$/, '');
  return `${groupDigits ? whole.toLocaleString() : whole.toString()}${fraction ? `.${fraction}` : ''}`;
}
function formatApr(value) {
  if (value === null || value === undefined) return '—';
  const hundredths = BigInt(value); return `${hundredths / 100n}.${(hundredths % 100n).toString().padStart(2, '0')}%`;
}
function formatDate(timestampSeconds) {
  return new Date(Number(BigInt(timestampSeconds) * 1000n)).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}
function coreTransaction(result) { return result?.$kind === 'Transaction' ? result.Transaction : result?.Transaction || null; }
function success(result) { return coreTransaction(result)?.effects?.status?.success === true || coreTransaction(result)?.status?.success === true; }
function failure(result, fallback) { return result?.FailedTransaction?.status?.error?.message || result?.FailedTransaction?.status?.error || coreTransaction(result)?.effects?.status?.error?.message || coreTransaction(result)?.effects?.status?.error || coreTransaction(result)?.status?.error?.message || coreTransaction(result)?.status?.error || fallback; }
function digest(result) { return result?.digest || result?.Transaction?.digest || result?.effects?.transactionDigest || result?.transactionBlockDigest || null; }
function setStatus(message, kind = '') { el.status.textContent = message; el.status.className = `status${kind ? ` ${kind}` : ''}`; }
function rawAmount() { try { return parseAmount(state.amount, VICTORY_DECIMALS, 'VICTORY'); } catch { return null; } }
function decodeLockSchedule(preview) {
  const readU64 = (command, result) => {
    const bytes = preview?.commandResults?.[command]?.returnValues?.[result]?.bcs;
    if (!(bytes instanceof Uint8Array)) throw new Error('The contract expiration date is unavailable.');
    return BigInt(bcs.u64().parse(bytes));
  };
  const startSeconds = readU64(1, 0), endWeek = readU64(2, 3);
  if (endWeek <= 0n) throw new Error('The contract expiration schedule is invalid.');
  return { endSeconds: startSeconds > 0n ? startSeconds + endWeek * 7n * 86_400n : null };
}
function lockExpiryForDays(days, nowSeconds = BigInt(Math.floor(Date.now() / 1000))) {
  if (!state.lockSchedule || !Object.hasOwn(TERM_LABELS, days)) return null;
  const requestedEnd = nowSeconds + BigInt(days) * 86_400n;
  const programEnd = state.lockSchedule.endSeconds;
  const fixed = programEnd !== null && requestedEnd >= programEnd;
  return { endSeconds: fixed ? programEnd : requestedEnd, fixed };
}
function unlockDateForDays(days) {
  const expiry = lockExpiryForDays(days);
  return expiry ? formatDate(expiry.endSeconds) : 'Contract date unavailable';
}
function lockTermNote(days) {
  const expiry = lockExpiryForDays(days);
  if (!expiry) return 'The exact contract unlock date will be verified before wallet approval.';
  if (expiry.fixed && Number(days) === 1095) return 'The 3-year option counts down to the program’s fixed expiration. New deposits do not restart a three-year term.';
  return expiry.fixed ? 'This lock is capped at the program’s fixed expiration.' : 'The selected duration cannot extend beyond the program’s fixed expiration. The exact unlock date is verified before wallet approval.';
}
function lockReviewDetails(lock, days) {
  if (!lock || BigInt(lock.lockEnd ?? 0) <= 0n) throw new Error('The simulation did not return the contract unlock date.');
  const date = new Date(Number(lock.lockEnd) * 1000);
  if (!Number.isFinite(date.getTime())) throw new Error('The contract unlock date is invalid.');
  const fixed = Number(days) === 1095 || state.lockSchedule?.endSeconds === BigInt(lock.lockEnd);
  const note = Number(days) === 1095
    ? 'The 3-year option counts down to the program’s fixed expiration. New deposits do not restart a three-year term.'
    : 'This lock is capped at the program’s fixed expiration.';
  return `Contract unlock: ${date.toLocaleString()}${fixed ? `\n\n${note}` : ''}`;
}
function unlockDate() { return unlockDateForDays(state.lockDays); }
function objectJson(result) { return result?.object?.json ?? result?.json ?? null; }
function totalSuiEpochs() { return state.suiClaims.reduce((total, claim) => total + claim.epochs.length, 0); }

function updateLocksBackToTop() {
  if (!el.backToTop || !el.centerCard || !el.lockList) return;
  const viewingLocks = state.activeView === 'locks' && !el.locksView.hidden;
  const longList = el.lockList.scrollHeight > window.innerHeight * 0.8;
  const pastTop = el.centerCard.getBoundingClientRect().top < -180;
  el.backToTop.hidden = !(viewingLocks && longList && pastTop);
}

function scrollLocksToTop() {
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.centerCard.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  document.querySelector('#earnVictoryLocksDisclosure > summary')?.focus({ preventScroll: true });
}

function showVictoryView(view) {
  state.activeView = ['locks', 'reinvest'].includes(view) ? view : 'locker';
  el.lockerView.hidden = state.activeView !== 'locker'; el.locksView.hidden = state.activeView !== 'locks'; el.reinvestView.hidden = state.activeView !== 'reinvest';
  for (const [name, tab] of [['locker', el.lockerTab], ['locks', el.locksTab], ['reinvest', el.reinvestTab]]) {
    const active = name === state.activeView; tab.classList.toggle('active', active); tab.setAttribute('aria-selected', String(active));
  }
  queueMicrotask(updateLocksBackToTop);
}

function renderAprs() {
  document.querySelectorAll('[data-victory-apr]').forEach((target) => {
    const entry = state.aprs?.[Number(target.dataset.victoryApr)]; target.textContent = entry ? formatApr(entry.aprHundredths) : '—';
  });
  document.querySelectorAll('[data-victory-term]').forEach((button) => button.classList.toggle('active', Number(button.dataset.victoryTerm) === state.lockDays));
  document.querySelectorAll('[data-victory-term-option]').forEach((option) => {
    const term = Number(option.dataset.victoryTermOption); const apr = state.aprs?.[term];
    option.textContent = `${TERM_LABELS[term]}${apr ? ` · ${formatApr(apr.aprHundredths)} VICTORY APR` : ''}`;
  });
  el.emissionRate.textContent = state.emissionRateRaw === null ? '—' : `${formatRaw(state.emissionRateRaw, VICTORY_DECIMALS, 6)} VICTORY/sec`;
}

function renderLocks() {
  const connected = Boolean(window.playerAddress);
  const snapshot = victoryReadSnapshot();
  el.myLockCount.textContent = snapshot.locks.status === 'ready' ? snapshot.locks.records.length.toLocaleString() : '—';
  el.claimableVictory.textContent = snapshot.rewards.victory.status === 'ready' ? `${formatRaw(state.claimableVictoryRaw, VICTORY_DECIMALS, 6)} VICTORY` : snapshot.rewards.victory.status === 'loading' ? 'Checking…' : '—';
  el.claimableSui.textContent = snapshot.rewards.sui.status === 'ready' ? `${formatRaw(state.claimableSuiRaw, 9, 9)} SUI` : snapshot.rewards.sui.status === 'loading' ? 'Checking…' : '—';
  if (!connected) { setLockMarkup('<p class="victory-lock-empty">Connect your wallet to load its current VICTORY locks and rewards.</p>'); }
  else if (state.loading && !state.locks.length) { setLockMarkup('<p class="victory-lock-empty">Loading your VICTORY locks and reward previews from Sui Mainnet…</p>'); }
  else if (!state.locks.length) { setLockMarkup('<p class="victory-lock-empty">No current xVICTORY locks were found for this wallet.</p>'); }
  else {
    const now = BigInt(Math.floor(Date.now() / 1000));
    setLockMarkup(state.locks.map((lock) => {
      const lockId = lock.id.toString(); const victoryRaw = state.victoryByLock.get(lockId); const sui = state.suiClaims.find((claim) => claim.lockId === lock.id);
      const unlockReady = now >= lock.lockEnd;
      const unlocking = state.unlockingLockId === lockId;
      const action = unlockReady ? `<div class="victory-user-lock-actions"><button class="button gold victory-unlock-action" type="button" data-victory-unlock="${lockId}" ${state.loading || state.executing || state.claiming || state.unlockingLockId ? 'disabled' : ''}>${unlocking ? 'Unlocking…' : 'Unlock & Collect'}</button><small>Claims this lock's available weekly SUI first, then returns its VICTORY principal and final emission reward in the same wallet transaction.</small></div>` : '';
      return `<article class="victory-user-lock" data-victory-lock-id="${lockId}"><div class="victory-user-lock-head"><strong>Lock #${lockId}</strong><span class="${unlockReady ? 'unlock-ready' : ''}">${unlockReady ? 'Unlock ready' : 'Locked'}</span></div><div class="victory-user-lock-grid"><div><span>Principal</span><strong>${formatRaw(lock.amountRaw, VICTORY_DECIMALS, 6)} VICTORY</strong></div><div><span>Term</span><strong>${TERM_LABELS[lock.lockPeriod] || `${lock.lockPeriod} days`}</strong></div><div><span>Exact unlock date</span><strong>${formatDate(lock.lockEnd)}</strong></div><div><span>Claimable VICTORY</span><strong>${victoryRaw === undefined ? '—' : `${formatRaw(victoryRaw, VICTORY_DECIMALS, 6)} VICTORY`}</strong></div><div><span>Claimable weekly SUI</span><strong>${sui ? `${formatRaw(sui.totalRaw, 9, 9)} SUI` : '—'}</strong></div><div><span>Claimable SUI epochs</span><strong>${sui ? sui.epochs.length.toLocaleString() : '—'}</strong></div><div><span>VICTORY claimed to date</span><strong>${formatRaw(lock.totalVictoryClaimedRaw, VICTORY_DECIMALS, 6)} VICTORY</strong></div><div><span>SUI epochs claimed</span><strong>${lock.claimedSuiEpochs.length.toLocaleString()}</strong></div></div>${action}</article>`;
    }).join(''));
  }
}

function openLocalLocksPreview() {
  if (!LOCAL_LOCKS_PREVIEW) return false;
  showVictoryView('locks'); el.myLockCount.textContent = '14'; el.claimableVictory.textContent = 'Preview'; el.claimableSui.textContent = 'Preview';
  el.lockList.innerHTML = Array.from({ length: 14 }, (_, index) => `<article class="victory-user-lock"><div class="victory-user-lock-head"><strong>Preview lock #${index + 1}</strong><span>Locked</span></div><div class="victory-user-lock-grid"><div><span>Principal</span><strong>${(10_000 + index * 500).toLocaleString()} VICTORY</strong></div><div><span>Exact unlock date</span><strong>November 19, 2026</strong></div></div></article>`).join('');
  queueMicrotask(updateLocksBackToTop); return true;
}

function reinvestRawAmount() { try { return parseAmount(state.reinvest.amount, VICTORY_DECIMALS, 'VICTORY'); } catch { return null; } }
function reinvestAmounts() {
  const totalRaw = reinvestRawAmount(); if (!totalRaw) return { totalRaw: null, reinvestRaw: null, lockRaw: 0n };
  if (state.reinvest.mode !== 'sustainable') return { totalRaw, reinvestRaw: totalRaw, lockRaw: 0n };
  const reinvestRaw = totalRaw * BigInt(state.reinvest.reinvestBps) / 10_000n;
  return { totalRaw, reinvestRaw, lockRaw: totalRaw - reinvestRaw };
}
function setReinvestStatus(message, kind = '') { el.reinvestStatus.textContent = message; el.reinvestStatus.className = `status${kind ? ` ${kind}` : ''}`; }
function formatImpactBps(value) { const bps = BigInt(value || 0); return `${bps / 100n}.${(bps % 100n).toString().padStart(2, '0')}%`; }
function selectedV3Position() { return state.reinvest.v3Positions.find((position) => position.objectId === state.reinvest.v3Target && position.inRange); }
function selectedV3Ticks() {
  const position = selectedV3Position();
  if (position) return { lower: Number(position.tickLower), upper: Number(position.tickUpper) };
  const pool = state.reinvest.v3Pool;
  if (!pool) throw new Error('The verified V3 pool is still loading.');
  if (state.reinvest.v3Range === 'full') return TREE_V3_FULL_RANGE;
  const percentage = Number(state.reinvest.v3Range) / 100; const currentPrice = Number(pool.priceSuiPerTree);
  return ticksFromDisplayedPrices({ currentTick: Number(pool.currentTick), currentPrice, minPrice: currentPrice * (1 - percentage), maxPrice: currentPrice * (1 + percentage), tickSpacing: Number(pool.tickSpacing), displayedPriceIncreasesWithTick: false });
}
function v3RangeText() {
  const position = selectedV3Position();
  if (position) return `Add to ${position.objectId.slice(0, 8)}…${position.objectId.slice(-6)} · ticks ${position.tickLower} to ${position.tickUpper}`;
  if (state.reinvest.v3Range === 'full') return 'New position · full protocol range';
  return `New position · ±${state.reinvest.v3Range}% range`;
}
function renderV3Controls() {
  const isV3 = state.reinvest.destination === 'v3'; el.v3Controls.hidden = !isV3; el.reinvestDestination.value = state.reinvest.destination;
  el.reinvestHeading.textContent = `VICTORY → SUI/TREE ${isV3 ? 'V3' : 'V2'}`;
  el.reinvestRouteCopy.textContent = isV3 ? 'Verified VICTORY/SUI conversion + native SuiDex V3 position' : 'Two verified pools · 0.30% swap fee per conversion';
  if (!isV3) return;
  const positions = state.reinvest.v3Positions.filter((position) => position.inRange);
  const options = ['<option value="new">Create a new V3 position</option>', ...positions.map((position, index) => `<option value="${position.objectId}">Add to in-range position ${index + 1} · ${position.objectId.slice(0, 8)}…${position.objectId.slice(-6)}</option>`)].join('');
  if (el.v3Target.dataset.options !== options) { el.v3Target.innerHTML = options; el.v3Target.dataset.options = options; }
  if (state.reinvest.v3Target !== 'new' && !positions.some((position) => position.objectId === state.reinvest.v3Target)) state.reinvest.v3Target = 'new';
  el.v3Target.value = state.reinvest.v3Target; el.v3Range.value = state.reinvest.v3Range; el.v3RangeControls.hidden = state.reinvest.v3Target !== 'new';
  el.v3RouteSummary.textContent = state.reinvest.v3Pool ? `${v3RangeText()} · ${positions.length} eligible existing position${positions.length === 1 ? '' : 's'}` : 'Loading verified V3 pool…';
}
function renderReinvest() {
  const connected = Boolean(window.playerAddress); const amounts = reinvestAmounts(); const amount = amounts.totalRaw; const quote = state.reinvest.quote; const sustainable = state.reinvest.mode === 'sustainable';
  el.reinvestBalance.textContent = connected ? `Available ${formatRaw(state.victoryBalance, VICTORY_DECIMALS, 6)} VICTORY` : 'Available —';
  el.reinvestAmountLabel.textContent = sustainable ? 'Wallet VICTORY to split' : 'Wallet VICTORY to reinvest';
  el.sustainableControls.hidden = !sustainable; el.reinvestPercent.textContent = `${state.reinvest.reinvestBps / 100}%`; el.lockPercent.textContent = `${100 - state.reinvest.reinvestBps / 100}%`;
  el.reinvestSplit.value = String(state.reinvest.reinvestBps / 100); el.sustainableLockTerm.value = String(state.reinvest.lockDays); el.sustainableUnlockDate.textContent = sustainable ? unlockDateForDays(state.reinvest.lockDays) : '—';
  el.sustainableUnlockLabel.textContent = lockExpiryForDays(state.reinvest.lockDays)?.fixed ? 'Contract expiration date' : 'Estimated unlock date';
  el.sustainableTermNote.textContent = lockTermNote(state.reinvest.lockDays);
  el.reinvestAllocation.textContent = amounts.reinvestRaw ? `${formatRaw(amounts.reinvestRaw, VICTORY_DECIMALS, 6)} VICTORY` : '—'; el.lockAllocation.textContent = amounts.lockRaw > 0n ? `${formatRaw(amounts.lockRaw, VICTORY_DECIMALS, 6)} VICTORY` : 'None';
  const isV3 = state.reinvest.destination === 'v3'; renderV3Controls();
  el.reinvestApprovals.textContent = isV3 ? '1 · Conversion + position' : sustainable ? '2 · Split + lock + liquidity, then stake' : '2 · Liquidity, then stake';
  document.querySelectorAll('[data-victory-reinvest-mode]').forEach((button) => { const active = button.dataset.victoryReinvestMode === state.reinvest.mode; button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); });
  document.querySelectorAll('[data-victory-reinvest-split]').forEach((button) => button.classList.toggle('active', Number(button.dataset.victoryReinvestSplit) * 100 === state.reinvest.reinvestBps));
  el.reinvestSuiMin.textContent = quote ? `${formatRaw(quote.victoryToSui.minAmountOut, 9, 9)} SUI` : '—';
  el.reinvestTreeMin.textContent = quote ? `${formatRaw(isV3 ? quote.minSwapOutRaw : quote.suiToTree.minAmountOut, 6, 6)} TREE` : '—';
  el.reinvestImpact.textContent = quote ? formatImpactBps(BigInt(quote.victoryToSui.priceImpactBps) + BigInt(isV3 ? quote.v3PriceImpactBps : quote.suiToTree.priceImpactBps)) : '—';
  document.querySelectorAll('[data-victory-reinvest-slippage]').forEach((button) => button.classList.toggle('active', Number(button.dataset.victoryReinvestSlippage) === state.reinvest.slippageBps));
  if (state.reinvest.executing) { el.reinvestAction.disabled = true; el.reinvestAction.textContent = 'Reinvesting…'; }
  else if (!connected) { el.reinvestAction.disabled = false; el.reinvestAction.textContent = 'Connect Wallet'; }
  else if (!EXECUTION_ENABLED) { el.reinvestAction.disabled = true; el.reinvestAction.textContent = 'Reinvest unavailable'; }
  else if (!amount) { el.reinvestAction.disabled = true; el.reinvestAction.textContent = state.reinvest.quoting ? 'Loading quote…' : 'Enter an amount'; }
  else if (amount > state.victoryBalance) { el.reinvestAction.disabled = true; el.reinvestAction.textContent = 'Insufficient VICTORY'; }
  else if (state.reinvest.quoting || !quote) { el.reinvestAction.disabled = true; el.reinvestAction.textContent = 'Loading quote…'; }
  else { el.reinvestAction.disabled = false; el.reinvestAction.textContent = sustainable ? 'Review Sustainable Reinvest' : 'Review Complete Reinvest'; }
}

function render() {
  const connected = Boolean(window.playerAddress); const amount = rawAmount(); const busy = state.loading || state.executing || Boolean(state.claiming) || Boolean(state.unlockingLockId) || state.reinvest.executing;
  el.walletBalance.textContent = connected ? `${formatRaw(state.victoryBalance, VICTORY_DECIMALS, 4)} VICTORY` : 'Connect wallet';
  el.totalLocked.textContent = state.snapshot ? `${formatRaw(state.snapshot.totalLockedRaw, VICTORY_DECIMALS, 0)} VICTORY` : '—';
  el.activeLocks.textContent = state.snapshot ? state.snapshot.activeLocks.toLocaleString() : '—';
  el.rewardVault.textContent = state.snapshot ? `${formatRaw(state.snapshot.victoryRewardsRaw, VICTORY_DECIMALS, 0)} VICTORY` : '—';
  el.suiVault.textContent = state.snapshot ? `${formatRaw(state.snapshot.suiRewardsRaw, 9, 2)} SUI` : '—';
  el.unlockDate.textContent = unlockDate(); el.balance.textContent = connected ? `Available ${formatRaw(state.victoryBalance, VICTORY_DECIMALS, 4)} VICTORY` : 'Available —';
  el.unlockLabel.textContent = lockExpiryForDays(state.lockDays)?.fixed ? 'Contract expiration date' : 'Estimated unlock date';
  el.lockTermNote.textContent = lockTermNote(state.lockDays);
  el.refresh.disabled = busy; renderAprs(); renderLocks();
  if (state.executing) { el.action.disabled = true; el.action.textContent = 'Locking…'; }
  else if (!connected) { el.action.disabled = false; el.action.textContent = 'Connect Wallet'; }
  else if (!EXECUTION_ENABLED) { el.action.disabled = true; el.action.textContent = 'VICTORY locking unavailable'; }
  else if (!amount) { el.action.disabled = true; el.action.textContent = 'Enter an amount'; }
  else if (amount > state.victoryBalance) { el.action.disabled = true; el.action.textContent = 'Insufficient VICTORY'; }
  else { el.action.disabled = busy; el.action.textContent = 'Review VICTORY Lock'; }
  el.claimRewards.disabled = busy || (connected && (state.claimableVictoryRaw === null || state.claimableVictoryRaw <= 0n));
  el.claimRewards.textContent = state.claiming === 'victory' ? 'Claiming…' : !connected ? 'Connect Wallet' : state.victoryPreviewError ? 'Preview unavailable' : 'Claim VICTORY Rewards';
  el.claimSui.disabled = busy || (connected && (state.claimableSuiRaw === null || state.claimableSuiRaw <= 0n));
  el.claimSui.textContent = state.claiming === 'sui' ? 'Claiming…' : !connected ? 'Connect Wallet' : state.suiPreviewError ? 'Preview unavailable' : 'Claim Weekly SUI';
  renderReinvest();
  publishVictoryReadState();
}

async function balance(owner, coinType) {
  if (!owner) return 0n;
  const result = await client.core.getBalance({ owner, coinType });
  return BigInt(result?.balance?.balance ?? result?.balance ?? result?.totalBalance ?? 0);
}
async function simulateNoGas(transaction, include) {
  const result = await client.core.simulateTransaction({ transaction, checksEnabled: false, include });
  if (!success(result)) throw new Error(failure(result, 'The read-only Sui Mainnet preview failed.'));
  return result;
}

async function load() {
  if (state.loading) return;
  const requestedOwner = window.playerAddress || null; state.loading = true; state.lockSchedule = null;
  Object.assign(readState, { owner: String(requestedOwner || '').toLowerCase(), revision: readState.revision + 1,
    locks: 'loading', victory: 'loading', sui: 'loading' });
  state.victoryPreviewError = ''; state.suiPreviewError = ''; render();
  try {
    const emissionTransaction = buildVictoryEmissionPreviewTransaction({ Transaction });
    // Read-only getters share the existing APR simulation. Signed transactions are unchanged.
    emissionTransaction.moveCall({ target: `${V2_PACKAGE}::global_emission_controller::get_config_info`, arguments: [emissionTransaction.object(VICTORY_EMISSION_CONFIG)] });
    emissionTransaction.moveCall({ target: `${V2_PACKAGE}::global_emission_controller::get_emission_phase_parameters`, arguments: [] });
    const [locker, vault, victoryRewards, suiRewards, emission, victoryBalance, suiBalance] = await Promise.all([
      client.core.getObject({ objectId: VICTORY_LOCKER, include: { json: true } }),
      client.core.getObject({ objectId: VICTORY_LOCKED_VAULT, include: { json: true } }),
      client.core.getObject({ objectId: VICTORY_REWARD_VAULT, include: { json: true } }),
      client.core.getObject({ objectId: VICTORY_SUI_REWARD_VAULT, include: { json: true } }),
      simulateNoGas(emissionTransaction, { effects: true, commandResults: true }),
      requestedOwner ? balance(requestedOwner, VICTORY_TYPE) : 0n,
      requestedOwner ? balance(requestedOwner, SUI_TYPE) : 0n,
    ]);
    const lockerJson = objectJson(locker);
    state.snapshot = parseVictoryLockerSnapshot({ lockerJson, vaultJson: objectJson(vault), victoryRewardJson: objectJson(victoryRewards), suiRewardJson: objectJson(suiRewards) });
    state.lockSchedule = decodeLockSchedule(emission);
    state.emissionRateRaw = decodeVictoryEmissionRate(emission, bcs); state.aprs = calculateVictoryAprs(state.snapshot, state.emissionRateRaw);
    state.victoryBalance = BigInt(victoryBalance); state.suiBalance = BigInt(suiBalance); state.locks = []; state.victoryByLock = new Map(); state.suiClaims = [];
    state.claimableVictoryRaw = requestedOwner ? 0n : null; state.claimableSuiRaw = requestedOwner ? 0n : null;
    if (requestedOwner) {
      state.locks = await getVictoryLocks({ client, owner: requestedOwner, lockerJson, bcs });
      const identities = new Set();
      for (const lock of state.locks) {
        const id = lock.id.toString();
        if (identities.has(id) || lock.amountRaw <= 0n) throw new Error('The wallet lock records could not be verified uniquely.');
        identities.add(id);
      }
      readState.locks = 'ready';
      setStatus(`${state.locks.length.toLocaleString()} VICTORY lock${state.locks.length === 1 ? '' : 's'} loaded from Sui Mainnet. Checking claimable rewards…`, 'success');
      render();
      if (state.locks.length) {
        const rewardPreview = buildVictoryRewardsClaimTransaction({ Transaction, owner: requestedOwner, locks: state.locks });
        const suiPreview = buildSuiClaimPreviewTransaction({ Transaction, owner: requestedOwner, locks: state.locks });
        const [rewardResult, suiResult] = await Promise.allSettled([
          simulateNoGas(rewardPreview, { effects: true, balanceChanges: true, events: true }),
          simulateNoGas(suiPreview, { effects: true, commandResults: true }),
        ]);
        if (rewardResult.status === 'fulfilled') {
          state.claimableVictoryRaw = extractVictoryClaimed(rewardResult.value, requestedOwner);
          state.victoryByLock = extractVictoryClaimEvents(rewardResult.value, requestedOwner);
          readState.victory = 'ready';
        } else { state.claimableVictoryRaw = null; state.victoryPreviewError = 'VICTORY reward preview unavailable.'; readState.victory = 'error'; }
        if (suiResult.status === 'fulfilled') {
          state.suiClaims = decodeSuiClaimPreview(suiResult.value, state.locks, bcs);
          state.claimableSuiRaw = state.suiClaims.reduce((total, claim) => total + claim.totalRaw, 0n);
          readState.sui = 'ready';
        } else { state.claimableSuiRaw = null; state.suiPreviewError = 'Weekly SUI preview unavailable.'; readState.sui = 'error'; }
      } else {
        readState.victory = 'ready'; readState.sui = 'ready';
      }
    }
    const previewWarning = [state.victoryPreviewError, state.suiPreviewError].filter(Boolean).join(' ');
    setStatus(previewWarning || `Live Sui Mainnet locker, APR, lock, and reward data loaded · epoch ${state.snapshot.currentEpoch.toLocaleString()}.`, previewWarning ? 'warning' : 'success');
  } catch (error) {
    if (readState.locks === 'loading') readState.locks = 'error';
    if (readState.victory === 'loading') { readState.victory = 'error'; state.claimableVictoryRaw = null; state.victoryPreviewError = 'VICTORY reward preview unavailable.'; }
    if (readState.sui === 'loading') { readState.sui = 'error'; state.claimableSuiRaw = null; state.suiPreviewError = 'Weekly SUI preview unavailable.'; }
    setStatus(String(error?.message || error || 'Live VICTORY locker data could not be loaded.'), 'error');
  }
  finally {
    state.loading = false; render();
    if ((window.playerAddress || null) !== requestedOwner) queueMicrotask(load);
  }
}

async function simulateTwice(transaction) {
  const bytes = await transaction.build({ client }); let verified = null;
  for (let pass = 0; pass < 2; pass += 1) {
    const result = await client.core.simulateTransaction({ transaction: bytes, include: { effects: true, balanceChanges: true, events: true } });
    if (!success(result)) throw new Error(failure(result, `Sui Mainnet simulation ${pass + 1} failed.`)); verified = result;
  }
  return verified;
}
async function simulateOnce(transaction, fallback = 'The preliminary Sui Mainnet simulation failed.') {
  const bytes = await transaction.build({ client });
  const result = await client.core.simulateTransaction({ transaction: bytes, include: { effects: true, balanceChanges: true, events: true } });
  if (!success(result)) throw new Error(failure(result, fallback));
  return result;
}
async function submitAndFinalize(transaction) {
  if (typeof window.signAndExecuteTransactionBlock !== 'function') throw new Error('The connected wallet cannot sign this transaction.');
  const signed = await window.signAndExecuteTransactionBlock(transaction); const txDigest = digest(signed);
  if (!txDigest) throw new Error('The wallet returned no transaction digest.');
  const finalized = await client.core.waitForTransaction({ digest: txDigest, timeout: 60_000, include: { effects: true, balanceChanges: true, events: true } });
  if (!success(finalized)) throw new Error(failure(finalized, 'The transaction did not finalize successfully.'));
  return { txDigest, finalized };
}
async function connectIfNeeded() { if (!window.playerAddress) { await window.openWalletManager?.({ mode: 'picker' }); if (window.playerAddress) await load(); } return Boolean(window.playerAddress); }

async function executeLock() {
  if (!(await connectIfNeeded()) || !EXECUTION_ENABLED || state.executing) return;
  const amount = rawAmount(); if (!amount) return;
  if (amount > state.victoryBalance) { setStatus('Insufficient VICTORY balance.', 'error'); return; }
  if (state.suiBalance < 50_000_000n) { setStatus('Keep at least 0.05 SUI available for network gas.', 'error'); return; }
  state.executing = true; el.success.hidden = true; render();
  try {
    const owner = window.playerAddress; const built = await buildVictoryLockTransaction({ Transaction, client, owner, amount, lockDays: state.lockDays });
    setStatus('Simulating the exact VICTORY lock twice on Sui Mainnet…', 'warning'); const simulation = await simulateTwice(built.transaction);
    if (extractVictoryLocked(simulation, owner) !== amount) throw new Error('The simulation did not verify the exact VICTORY amount being locked.');
    const simulatedLock = extractVictoryLockEvent(simulation, owner, { amountRaw: amount, lockDays: state.lockDays });
    const readable = formatRaw(amount, VICTORY_DECIMALS, VICTORY_DECIMALS); const apr = state.aprs?.[state.lockDays];
    if (!(await confirmTransaction(`Lock ${readable} VICTORY in the ${TERM_LABELS[state.lockDays]} option?\n\nCurrent VICTORY emissions APR: ${apr ? formatApr(apr.aprHundredths) : 'unavailable'}\n${lockReviewDetails(simulatedLock, state.lockDays)}\n\nLocked VICTORY cannot be withdrawn early. The exact transaction passed two Sui Mainnet simulations.`, { title: 'Create xVICTORY Lock', confirmLabel: 'Continue to Wallet' }))) { setStatus('VICTORY lock cancelled before wallet approval.'); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    setStatus(`Review the ${readable} VICTORY lock in your wallet…`, 'warning'); const { txDigest, finalized } = await submitAndFinalize(built.transaction);
    if (extractVictoryLocked(finalized, owner) !== amount) throw new Error('The transaction finalized without the exact verified VICTORY lock balance change.');
    el.success.hidden = false; el.success.innerHTML = `<strong>${readable} VICTORY locked in the ${TERM_LABELS[state.lockDays]} option.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(txDigest)}" target="_blank" rel="noopener noreferrer">View ${txDigest.slice(0, 12)}… ↗</a>`;
    state.amount = ''; el.amount.value = ''; setStatus('Your VICTORY lock was confirmed on Sui Mainnet.', 'success'); await load(); showVictoryView('locks');
  } catch (error) { const message = String(error?.message || error || 'VICTORY lock failed.'); setStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled.' : message, 'error'); }
  finally { state.executing = false; render(); }
}

async function unlockVictoryLock(lock) {
  if (!(await connectIfNeeded()) || !EXECUTION_ENABLED || state.unlockingLockId || state.executing || state.claiming) return;
  if (!lock || BigInt(Math.floor(Date.now() / 1000)) < lock.lockEnd) { setStatus('This VICTORY lock has not reached its exact on-chain unlock time.', 'error'); return; }
  const pendingSui = state.suiClaims.find((claim) => claim.lockId === lock.id);
  const expectedSuiRaw = pendingSui?.totalRaw > 0n ? pendingSui.totalRaw : 0n;
  if (state.suiBalance < 50_000_000n) { setStatus('Keep at least 0.05 SUI available for unlock gas.', 'error'); return; }
  const lockId = lock.id.toString(); state.unlockingLockId = lockId; el.success.hidden = true; render();
  try {
    const owner = window.playerAddress; const transaction = buildVictoryUnlockTransaction({ Transaction, owner, lock, suiClaim: expectedSuiRaw > 0n ? pendingSui : null });
    setStatus(`Simulating the exact unlock for lock #${lockId} twice on Sui Mainnet…`, 'warning'); const simulation = await simulateTwice(transaction);
    const unlocked = extractVictoryUnlockEvent(simulation, owner, lock.id);
    if (!unlocked || unlocked.amountRaw !== lock.amountRaw || unlocked.suiRewardsRaw !== 0n) throw new Error('The unlock simulation did not return the exact verified VICTORY principal.');
    const received = extractVictoryClaimed(simulation, owner); const expected = unlocked.amountRaw + unlocked.victoryRewardsRaw;
    if (received !== expected) throw new Error('The unlock simulation did not reconcile the returned principal and final VICTORY reward.');
    const simulatedSui = extractSuiClaimedFromEvents(simulation, owner);
    if (simulatedSui !== expectedSuiRaw) throw new Error('The unlock simulation did not reconcile the weekly SUI collected before unlocking.');
    const principal = formatRaw(unlocked.amountRaw, VICTORY_DECIMALS, VICTORY_DECIMALS);
    const rewards = formatRaw(unlocked.victoryRewardsRaw, VICTORY_DECIMALS, VICTORY_DECIMALS);
    const suiLine = expectedSuiRaw > 0n ? `\nWeekly SUI collected first: ${formatRaw(expectedSuiRaw, 9, 9)} SUI` : '\nWeekly SUI collected first: none currently available';
    if (!(await confirmTransaction(`Unlock ${principal} VICTORY from lock #${lockId} and collect ${rewards} VICTORY in final emission rewards?${suiLine}\n\nThe combined claim-and-unlock transaction passed two Sui Mainnet simulations.`, { title: 'Unlock & Collect', confirmLabel: 'Continue to Wallet' }))) { setStatus('VICTORY unlock cancelled before wallet approval.'); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    setStatus(`Review the unlock for lock #${lockId} in your wallet…`, 'warning'); const { txDigest, finalized } = await submitAndFinalize(transaction);
    const completed = extractVictoryUnlockEvent(finalized, owner, lock.id);
    if (!completed || completed.amountRaw !== lock.amountRaw || completed.suiRewardsRaw !== 0n) throw new Error('The finalized transaction did not contain the exact verified unlock event.');
    const finalizedReceived = extractVictoryClaimed(finalized, owner); const finalizedExpected = completed.amountRaw + completed.victoryRewardsRaw;
    if (finalizedReceived !== finalizedExpected) throw new Error('The finalized unlock did not reconcile the returned principal and final VICTORY reward.');
    const finalizedSui = extractSuiClaimedFromEvents(finalized, owner);
    if (finalizedSui !== expectedSuiRaw) throw new Error('The finalized unlock did not reconcile the weekly SUI claim.');
    const suiResult = finalizedSui > 0n ? ` + ${formatRaw(finalizedSui, 9, 9)} weekly SUI` : '';
    el.success.hidden = false; el.success.innerHTML = `<strong>Lock #${lockId} unlocked: ${formatRaw(completed.amountRaw, VICTORY_DECIMALS, VICTORY_DECIMALS)} VICTORY principal + ${formatRaw(completed.victoryRewardsRaw, VICTORY_DECIMALS, VICTORY_DECIMALS)} VICTORY rewards${suiResult}.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(txDigest)}" target="_blank" rel="noopener noreferrer">View ${txDigest.slice(0, 12)}… ↗</a>`;
    setStatus('Your weekly SUI, VICTORY principal, and final emission rewards were collected successfully.', 'success'); await load(); showVictoryView('locks');
  } catch (error) { const message = String(error?.message || error || 'VICTORY unlock failed.'); setStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled.' : message, 'error'); }
  finally { state.unlockingLockId = ''; render(); }
}

async function claimVictoryRewards() {
  if (!(await connectIfNeeded()) || !EXECUTION_ENABLED || state.claiming) return;
  if (state.claimableVictoryRaw === null || state.claimableVictoryRaw <= 0n) { setStatus('No verified VICTORY locker rewards are claimable right now.', 'success'); return; }
  if (state.suiBalance < 50_000_000n) { setStatus('Keep at least 0.05 SUI available for reward-claim gas.', 'error'); return; }
  state.claiming = 'victory'; el.success.hidden = true; render();
  try {
    const owner = window.playerAddress; const transaction = buildVictoryRewardsClaimTransaction({ Transaction, owner, locks: state.locks });
    setStatus('Simulating the exact all-lock VICTORY claim twice on Sui Mainnet…', 'warning'); const simulation = await simulateTwice(transaction);
    const amount = extractVictoryClaimed(simulation, owner); const events = extractVictoryClaimEvents(simulation, owner); const eventTotal = [...events.values()].reduce((total, item) => total + item, 0n);
    if (amount <= 0n || eventTotal !== amount) throw new Error('The VICTORY claim simulation did not reconcile exactly.');
    const readable = formatRaw(amount, VICTORY_DECIMALS, VICTORY_DECIMALS);
    if (!(await confirmTransaction(`Claim ${readable} VICTORY across ${events.size.toLocaleString()} current lock${events.size === 1 ? '' : 's'}?\n\nThe exact all-lock claim passed two Sui Mainnet simulations.`, { title: 'Claim VICTORY Rewards', confirmLabel: 'Continue to Wallet' }))) { setStatus('VICTORY reward claim cancelled before wallet approval.'); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    setStatus(`Review the ${readable} VICTORY reward claim in your wallet…`, 'warning'); const { txDigest, finalized } = await submitAndFinalize(transaction);
    const claimed = extractVictoryClaimed(finalized, owner); const finalizedEvents = extractVictoryClaimEvents(finalized, owner); const finalizedTotal = [...finalizedEvents.values()].reduce((total, item) => total + item, 0n);
    if (claimed <= 0n || finalizedTotal !== claimed) throw new Error('The finalized VICTORY reward claim did not reconcile exactly.');
    el.success.hidden = false; el.success.innerHTML = `<strong>${formatRaw(claimed, VICTORY_DECIMALS, VICTORY_DECIMALS)} VICTORY claimed from the locker.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(txDigest)}" target="_blank" rel="noopener noreferrer">View ${txDigest.slice(0, 12)}… ↗</a>`;
    setStatus('VICTORY locker rewards were claimed successfully.', 'success'); await load();
  } catch (error) { const message = String(error?.message || error || 'VICTORY reward claim failed.'); setStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled.' : message, 'error'); }
  finally { state.claiming = ''; render(); }
}

async function claimWeeklySui() {
  if (!(await connectIfNeeded()) || !EXECUTION_ENABLED || state.claiming) return;
  const claims = state.suiClaims.filter((claim) => claim.epochs.length && claim.totalRaw > 0n);
  if (!claims.length || !state.claimableSuiRaw) { setStatus('No completed weekly SUI epochs are claimable right now.', 'success'); return; }
  if (state.suiBalance < 50_000_000n) { setStatus('Keep at least 0.05 SUI available for weekly-claim gas.', 'error'); return; }
  state.claiming = 'sui'; el.success.hidden = true; render();
  try {
    const owner = window.playerAddress; const transaction = buildSuiRewardsClaimTransaction({ Transaction, owner, claims });
    setStatus('Simulating the exact weekly SUI claim twice on Sui Mainnet…', 'warning'); const simulation = await simulateTwice(transaction);
    const amount = extractSuiClaimedFromEvents(simulation, owner);
    if (amount <= 0n || amount !== state.claimableSuiRaw) throw new Error('The weekly SUI claim simulation did not reconcile with the live epoch preview.');
    const readable = formatRaw(amount, 9, 9); const epochs = totalSuiEpochs();
    if (!(await confirmTransaction(`Claim ${readable} SUI from ${epochs.toLocaleString()} completed weekly epoch${epochs === 1 ? '' : 's'} across ${claims.length.toLocaleString()} lock${claims.length === 1 ? '' : 's'}?\n\nThe exact batch claim passed two Sui Mainnet simulations.`, { title: 'Claim Weekly SUI', confirmLabel: 'Continue to Wallet' }))) { setStatus('Weekly SUI claim cancelled before wallet approval.'); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    setStatus(`Review the ${readable} SUI weekly-revenue claim in your wallet…`, 'warning'); const { txDigest, finalized } = await submitAndFinalize(transaction);
    const claimed = extractSuiClaimedFromEvents(finalized, owner);
    if (claimed !== amount) throw new Error('The finalized weekly SUI claim did not match the verified simulation.');
    el.success.hidden = false; el.success.innerHTML = `<strong>${formatRaw(claimed, 9, 9)} SUI claimed from completed weekly epochs.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(txDigest)}" target="_blank" rel="noopener noreferrer">View ${txDigest.slice(0, 12)}… ↗</a>`;
    setStatus('Weekly SUI revenue was claimed successfully.', 'success'); await load();
  } catch (error) { const message = String(error?.message || error || 'Weekly SUI claim failed.'); setStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled.' : message, 'error'); }
  finally { state.claiming = ''; render(); }
}

async function loadVictoryV3Context() {
  const owner = window.playerAddress || ''; const overviewQuery = owner ? `?owner=${encodeURIComponent(owner)}` : '';
  const overviewResponse = await fetch(`/api/tree-v3-overview${overviewQuery}`, { cache: 'no-store', headers: { Accept: 'application/json' } });
  const overview = await overviewResponse.json().catch(() => ({}));
  if (!overviewResponse.ok) throw new Error(`The verified V3 pool service returned ${overviewResponse.status}.`);
  validateVerifiedPool(overview.pool); state.reinvest.v3Pool = overview.pool;
  state.reinvest.v3Positions = Array.isArray(overview.positions) ? overview.positions.filter((position) => /^0x[0-9a-f]{64}$/i.test(position?.objectId || '')) : [];
  render(); return overview;
}

async function openVictoryV3Compound({ positionId, mode = 'complete', lockDays = 90, reinvestPercent = 60 } = {}) {
  const normalizedMode = mode === 'sustainable' ? 'sustainable' : 'complete';
  const normalizedLockDays = [7, 90, 365, 1095].includes(Number(lockDays)) ? Number(lockDays) : 90;
  const normalizedPercent = Math.max(10, Math.min(90, Math.round(Number(reinvestPercent) / 5) * 5 || 60));
  state.reinvest.destination = 'v3';
  state.reinvest.mode = normalizedMode;
  state.reinvest.lockDays = normalizedLockDays;
  state.reinvest.reinvestBps = normalizedPercent * 100;
  state.reinvest.quote = null;
  showVictoryView('reinvest');
  render();
  await loadVictoryV3Context();
  const requested = String(positionId || '').toLowerCase();
  const position = state.reinvest.v3Positions.find((item) => String(item.objectId || '').toLowerCase() === requested && item.inRange);
  if (!position) throw new Error('This V3 position is not currently in range or could not be verified for the connected wallet.');
  state.reinvest.v3Target = position.objectId;
  state.reinvest.quote = null;
  render();
  setReinvestStatus(`${normalizedMode === 'sustainable' ? `Sustainable Compound is set to reinvest ${normalizedPercent}% and lock ${100 - normalizedPercent}% for ${normalizedLockDays} days.` : 'Compound is ready for this exact V3 position.'} Enter a VICTORY amount or select MAX to review the route.`, 'success');
  requestAnimationFrame(() => el.reinvestView.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}

async function requestReinvestQuote() {
  const amounts = reinvestAmounts(); const amount = amounts.reinvestRaw; state.reinvest.quote = null;
  if (!amount) {
    if (state.reinvest.destination === 'v3') {
      state.reinvest.quoting = true; render();
      try { await loadVictoryV3Context(); setReinvestStatus('Verified V3 pool and wallet positions loaded. Enter a VICTORY amount to build the route.', 'success'); }
      catch (error) { setReinvestStatus(`${String(error?.message || error || 'The V3 position list is unavailable.')} No transaction was created.`, 'error'); }
      finally { state.reinvest.quoting = false; render(); }
      return;
    }
    setReinvestStatus('Enter a VICTORY amount to build the verified V2 reinvest route.'); render(); return;
  }
  if (amount < 1_000n || (state.reinvest.mode === 'sustainable' && amounts.lockRaw <= 0n)) { setReinvestStatus('The selected sustainable split is too small for the verified route.', 'error'); render(); return; }
  state.reinvest.quoting = true; render();
  try {
    if (state.reinvest.destination === 'v3') {
      const [victoryPoolResult, overview] = await Promise.all([
        client.core.getObject({ objectId: VICTORY_SUI_POOL, include: { json: true } }),
        loadVictoryV3Context(),
      ]);
      const position = selectedV3Position(); if (state.reinvest.v3Target !== 'new' && !position) throw new Error('The selected V3 position is not currently in range or verified for this wallet.');
      const victoryToSui = quoteVictoryToSui({ victorySuiPoolJson: objectJson(victoryPoolResult), amountIn: amount, slippageBps: state.reinvest.slippageBps });
      const fetchV3Route = async (swapAmount) => {
        const query = new URLSearchParams({ tokenIn: SUI_COIN_TYPE, tokenOut: TREE_COIN_TYPE, amountIn: swapAmount.toString(), slippageBps: String(state.reinvest.slippageBps) });
        const response = await fetch(`/api/tree-swap-quote?${query}`, { cache: 'no-store', headers: { Accept: 'application/json' } }); const payload = await response.json().catch(() => ({}));
        const route = Array.isArray(payload.routes) ? payload.routes.find((candidate) => candidate.executionKind === 'suidex-v3-direct') : null;
        if (!response.ok || payload.status !== 'ok' || !route) throw new Error(payload.message || 'A verified SuiDex V3 quote is unavailable.');
        if (String(route.pairId).toLowerCase() !== SUIDEX_V3_POOL || BigInt(route.amountIn) !== swapAmount || BigInt(route.amountOut) <= 0n || BigInt(route.minAmountOut) <= 0n) throw new Error('The V3 quote does not match the verified SUI/TREE pool and amount.');
        return route;
      };
      const availableSui = BigInt(victoryToSui.minAmountOut); const probeRaw = availableSui / 2n;
      if (probeRaw <= 0n) throw new Error('The converted SUI amount is too small for V3 liquidity.');
      const probe = await fetchV3Route(probeRaw); const ticks = selectedV3Ticks();
      const optimizedRaw = optimalV3ZapSwapRaw({ amountIn: availableSui, inputType: SUI_COIN_TYPE, tickLower: ticks.lower, tickUpper: ticks.upper, sqrtPriceRaw: state.reinvest.v3Pool.sqrtPriceRaw, probeAmountIn: probeRaw, probeAmountOut: BigInt(probe.amountOut) });
      const v3Route = optimizedRaw === probeRaw ? probe : await fetchV3Route(optimizedRaw);
      if (reinvestAmounts().reinvestRaw !== amount || state.reinvest.destination !== 'v3') return;
      state.reinvest.quote = Object.freeze({ amountIn: amount, slippageBps: state.reinvest.slippageBps, victoryToSui, v3SwapRaw: optimizedRaw, minSwapOutRaw: BigInt(v3Route.minAmountOut), v3PriceImpactBps: BigInt(v3Route.priceImpactBps || 0), tickLower: ticks.lower, tickUpper: ticks.upper, positionId: position?.objectId || null, generatedAt: Date.now() });
      setReinvestStatus(`${state.reinvest.mode === 'sustainable' ? 'Verified sustainable split' : 'Verified VICTORY conversion'} ready for ${v3RangeText()}. One guarded wallet approval will complete the route.`, 'success');
      return;
    }
    const [victoryPool, treePool] = await Promise.all([
      client.core.getObject({ objectId: VICTORY_SUI_POOL, include: { json: true } }),
      client.core.getObject({ objectId: V2_POOL, include: { json: true } }),
    ]);
    const quote = quoteVictoryV2Reinvest({ victorySuiPoolJson: objectJson(victoryPool), suiTreePoolJson: objectJson(treePool), amountIn: amount, slippageBps: state.reinvest.slippageBps });
    if (reinvestAmounts().reinvestRaw !== amount) return;
    state.reinvest.quote = quote;
    setReinvestStatus(state.reinvest.mode === 'sustainable' ? 'Verified sustainable split ready. The lock and liquidity route will be atomic in the first approval.' : 'Verified VICTORY → SUI → SUI/TREE V2 route ready. Minimum outputs include your selected slippage protection.', 'success');
  } catch (error) { setReinvestStatus(`${String(error?.message || error || `The ${state.reinvest.destination.toUpperCase()} reinvest quote is unavailable.`)} No transaction was created.`, 'error'); }
  finally { state.reinvest.quoting = false; render(); }
}
function scheduleReinvestQuote() { clearTimeout(state.reinvest.timer); state.reinvest.timer = setTimeout(requestReinvestQuote, 300); }

function showVictoryV3ReinvestReceipt({ digest, sustainable, lock, reinvestRaw, added, positionId }) {
  const root = el.reinvestSuccess;
  root.replaceChildren();
  const title = document.createElement('strong');
  title.textContent = sustainable ? 'Sustainable V3 Reinvest Complete' : 'V3 Reinvest Complete';
  root.append(title);
  const details = document.createElement('dl');
  details.className = 'tree-review-details';
  const row = (label, value) => {
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); dd.textContent = value;
    details.append(dt, dd);
  };
  if (lock) {
    row('VICTORY locked', formatRaw(lock.amountRaw, VICTORY_DECIMALS, 6));
    row('Lock ID', '#' + lock.lockId.toString());
    row('Unlock date', new Date(Number(lock.lockEnd) * 1000).toLocaleString());
  }
  row('VICTORY reinvested', formatRaw(reinvestRaw, VICTORY_DECIMALS, 6));
  row('TREE added to liquidity', formatRaw(added.treeRaw, 6, 6));
  row('SUI added to liquidity', formatRaw(added.suiRaw, 9, 9));
  row('Venue', 'SuiDex V3');
  row('Position', positionId ? positionId.slice(0, 10) + '…' + positionId.slice(-8) : 'New position (see transaction)');
  root.append(details);
  const note = document.createElement('small');
  note.textContent = 'Amounts above were verified from finalized on-chain events. Liquidity addition does not mean the position was staked in a farm.';
  root.append(note);
  const link = document.createElement('a');
  link.href = 'https://suiscan.xyz/mainnet/tx/' + encodeURIComponent(digest);
  link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = 'View finalized transaction on SuiScan ↗';
  root.append(link);
  root.hidden = false;
}

async function executeVictoryV3Reinvest(amounts) {
  state.reinvest.executing = true; el.reinvestSuccess.hidden = true; render();
  try {
    const owner = window.playerAddress; const quote = state.reinvest.quote; const sustainable = state.reinvest.mode === 'sustainable';
    const lockDays = state.reinvest.lockDays; const reinvestBps = state.reinvest.reinvestBps; const selectedTarget = state.reinvest.v3Target; const selectedRange = state.reinvest.v3Range;
    const base = { Transaction, client, owner, totalAmount: amounts.totalRaw, reinvestAmount: amounts.reinvestRaw, lockAmount: amounts.lockRaw, lockDays, quote, slippageBps: state.reinvest.slippageBps };
    setReinvestStatus('Running a preliminary Sui Mainnet simulation to measure the exact V3 position deposits…', 'warning');
    const preliminary = await buildVictoryV3ReinvestTransaction(base); tagVictoryReinvest(preliminary.transaction);
    const preliminarySimulation = await simulateOnce(preliminary.transaction);
    const preliminaryAdded = extractAddLiquidityEvent(preliminarySimulation, quote.positionId || null);
    const preliminaryLock = sustainable ? extractVictoryLockEvent(preliminarySimulation, owner, { amountRaw: amounts.lockRaw, lockDays }) : null;
    if (!preliminaryAdded || extractVictoryLocked(preliminarySimulation, owner) !== amounts.totalRaw || (sustainable && !preliminaryLock)) throw new Error('The preliminary simulation did not verify the exact VICTORY allocation and V3 liquidity deposit.');
    const finalBuilt = await buildVictoryV3ReinvestTransaction({
      ...base,
      minSuiRaw: minimumAfterSlippage(preliminaryAdded.suiRaw, state.reinvest.slippageBps),
      minTreeRaw: minimumAfterSlippage(preliminaryAdded.treeRaw, state.reinvest.slippageBps),
    });
    tagVictoryReinvest(finalBuilt.transaction);
    setReinvestStatus('Running two final safety simulations of the exact V3 reinvest transaction…', 'warning');
    const simulation = await simulateTwice(finalBuilt.transaction); const simulatedAdded = extractAddLiquidityEvent(simulation, quote.positionId || null);
    const simulatedLock = sustainable ? extractVictoryLockEvent(simulation, owner, { amountRaw: amounts.lockRaw, lockDays }) : null;
    if (!simulatedAdded || extractVictoryLocked(simulation, owner) !== amounts.totalRaw || (sustainable && !simulatedLock)) throw new Error('The final simulations did not verify the exact VICTORY allocation, lock, and V3 liquidity output.');
    const readable = formatRaw(amounts.totalRaw, VICTORY_DECIMALS, VICTORY_DECIMALS); const reinvestReadable = formatRaw(amounts.reinvestRaw, VICTORY_DECIMALS, VICTORY_DECIMALS); const lockReadable = formatRaw(amounts.lockRaw, VICTORY_DECIMALS, VICTORY_DECIMALS);
    const splitCopy = sustainable ? `\nReinvest: ${reinvestReadable} VICTORY (${reinvestBps / 100}%)\nLock: ${lockReadable} VICTORY · ${TERM_LABELS[lockDays] || `${lockDays} days`} option\n${lockReviewDetails(simulatedLock, lockDays)}\n` : '';
    if (!(await confirmTransaction(`${sustainable ? `Process ${readable} VICTORY with Sustainable Reinvest?` : `Reinvest ${readable} VICTORY into SUI/TREE V3?`}\n${splitCopy}\nDestination: ${v3RangeText()}\nTicks: ${quote.tickLower} to ${quote.tickUpper}\nMinimum SUI from VICTORY: ${formatRaw(quote.victoryToSui.minAmountOut, 9, 9)} SUI\nMinimum TREE from V3 swap: ${formatRaw(quote.minSwapOutRaw, 6, 6)} TREE\nCombined quoted impact: ${formatImpactBps(BigInt(quote.victoryToSui.priceImpactBps) + BigInt(quote.v3PriceImpactBps))}\nWallet approvals: 1\n\nThe exact combined transaction passed two final Sui Mainnet simulations.`, { title: sustainable ? 'Sustainable V3 Reinvest' : 'Complete V3 Reinvest', confirmLabel: 'Continue to Wallet' }))) { setReinvestStatus('V3 reinvest cancelled before wallet approval.'); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    if (state.reinvest.destination !== 'v3' || state.reinvest.mode !== (sustainable ? 'sustainable' : 'complete') || state.reinvest.reinvestBps !== reinvestBps || state.reinvest.lockDays !== lockDays || state.reinvest.v3Target !== selectedTarget || state.reinvest.v3Range !== selectedRange) throw new Error('The V3 reinvest settings changed before approval. Review the updated route again.');
    setReinvestStatus('Review the verified VICTORY conversion and V3 position transaction in your wallet…', 'warning');
    const { txDigest, finalized } = await submitAndFinalize(finalBuilt.transaction); const finalizedAdded = extractAddLiquidityEvent(finalized, quote.positionId || null);
    const finalizedLock = sustainable ? extractVictoryLockEvent(finalized, owner, { amountRaw: amounts.lockRaw, lockDays }) : null;
    if (!finalizedAdded || extractVictoryLocked(finalized, owner) !== amounts.totalRaw || (sustainable && !finalizedLock)) throw new Error('The finalized transaction did not reconcile with the verified VICTORY allocation and V3 liquidity output.');
    showVictoryV3ReinvestReceipt({ digest: txDigest, sustainable, lock: finalizedLock, reinvestRaw: amounts.reinvestRaw, added: finalizedAdded, positionId: quote.positionId });
    state.reinvest.amount = ''; state.reinvest.quote = null; el.reinvestAmount.value = ''; setReinvestStatus(`${sustainable ? 'Sustainable' : 'Complete'} V3 reinvest confirmed on Sui Mainnet.`, 'success'); await load(); showVictoryView('reinvest');
  } catch (error) { const message = String(error?.message || error || 'VICTORY V3 reinvest failed.'); setReinvestStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled. Any confirmed lock or liquidity remains safely recorded on-chain.' : message, 'error'); }
  finally { state.reinvest.executing = false; render(); }
}

async function executeVictoryReinvest() {
  if (!(await connectIfNeeded()) || !EXECUTION_ENABLED || state.reinvest.executing) return;
  let amounts = reinvestAmounts(); if (!amounts.totalRaw || !amounts.reinvestRaw) return;
  if (amounts.totalRaw > state.victoryBalance) { setReinvestStatus('Insufficient wallet VICTORY. Claim rewards first or enter a smaller amount.', 'error'); return; }
  if (state.suiBalance < 100_000_000n) { setReinvestStatus('Keep at least 0.1 SUI available for the liquidity and staking transaction fees.', 'error'); return; }
  if (!state.reinvest.quote || Date.now() - Number(state.reinvest.quote.generatedAt || 0) > 15_000) { await requestReinvestQuote(); if (!state.reinvest.quote) return; }
  amounts = reinvestAmounts();
  if (state.reinvest.destination === 'v3') { await executeVictoryV3Reinvest(amounts); return; }
  state.reinvest.executing = true; el.reinvestSuccess.hidden = true; render();
  try {
    const owner = window.playerAddress; const quote = state.reinvest.quote; const beforeLp = await getV2LpBalance(client, owner);
    const sustainable = state.reinvest.mode === 'sustainable'; const reinvestBps = state.reinvest.reinvestBps; const lockDays = state.reinvest.lockDays;
    const built = sustainable
      ? await buildVictoryV2SustainableReinvestTransaction({ Transaction, client, owner, totalAmount: amounts.totalRaw, reinvestBps, lockDays, quote, slippageBps: state.reinvest.slippageBps })
      : await buildVictoryV2ReinvestTransaction({ Transaction, client, owner, amountIn: amounts.totalRaw, quote, slippageBps: state.reinvest.slippageBps });
    tagVictoryReinvest(built.transaction);
    setReinvestStatus(sustainable ? 'Simulating the exact split, xVICTORY lock, and V2 liquidity transaction twice on Sui Mainnet…' : 'Simulating the exact VICTORY conversion and V2 liquidity transaction twice on Sui Mainnet…', 'warning');
    const simulation = await simulateTwice(built.transaction); const simulatedLp = extractPositiveV2Lp(simulation, owner);
    const simulatedLock = sustainable ? extractVictoryLockEvent(simulation, owner, { amountRaw: amounts.lockRaw, lockDays }) : null;
    if (extractVictoryLocked(simulation, owner) !== amounts.totalRaw || simulatedLp <= 0n || (sustainable && !simulatedLock)) throw new Error('The simulation did not verify the exact VICTORY split, lock, and positive SUI/TREE LP output.');
    const readable = formatRaw(amounts.totalRaw, VICTORY_DECIMALS, VICTORY_DECIMALS); const reinvestReadable = formatRaw(amounts.reinvestRaw, VICTORY_DECIMALS, VICTORY_DECIMALS); const lockReadable = formatRaw(amounts.lockRaw, VICTORY_DECIMALS, VICTORY_DECIMALS);
    const headline = sustainable ? `Process ${readable} VICTORY with Sustainable Reinvest?` : `Reinvest ${readable} VICTORY into SUI/TREE V2 liquidity?`;
    const splitCopy = sustainable ? `\nReinvest: ${reinvestReadable} VICTORY (${reinvestBps / 100}%)\nLock: ${lockReadable} VICTORY · ${TERM_LABELS[lockDays] || `${lockDays} days`} option\n${lockReviewDetails(simulatedLock, lockDays)}\n` : '';
    if (!(await confirmTransaction(`${headline}\n${splitCopy}\nMinimum SUI from VICTORY: ${formatRaw(quote.victoryToSui.minAmountOut, 9, 9)} SUI\nMinimum TREE for liquidity: ${formatRaw(quote.suiToTree.minAmountOut, 6, 6)} TREE\nCombined quoted impact: ${formatImpactBps(quote.victoryToSui.priceImpactBps + quote.suiToTree.priceImpactBps)}\n\nStep 1 ${sustainable ? 'atomically locks the selected portion and creates liquidity' : 'creates liquidity'}. Step 2 offers to stake only the new LP. The exact transaction passed two Mainnet simulations.`, { title: sustainable ? 'Sustainable Reinvest' : 'Complete Reinvest', confirmLabel: 'Continue to Wallet' }))) { setReinvestStatus(`${sustainable ? 'Sustainable' : 'Complete'} reinvest cancelled before wallet approval.`); return; }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before approval.');
    if (state.reinvest.mode !== (sustainable ? 'sustainable' : 'complete') || state.reinvest.reinvestBps !== reinvestBps || state.reinvest.lockDays !== lockDays) throw new Error('The reinvest settings changed before approval. Review the updated route again.');
    setReinvestStatus(sustainable ? 'Review the verified VICTORY split, xVICTORY lock, and liquidity transaction in your wallet…' : 'Review the verified VICTORY conversion and liquidity transaction in your wallet…', 'warning');
    const { txDigest: liquidityDigest, finalized } = await submitAndFinalize(built.transaction);
    const finalizedLock = sustainable ? extractVictoryLockEvent(finalized, owner, { amountRaw: amounts.lockRaw, lockDays }) : null;
    if (extractVictoryLocked(finalized, owner) !== amounts.totalRaw || extractPositiveV2Lp(finalized, owner) <= 0n || (sustainable && !finalizedLock)) throw new Error('The transaction finalized without the verified VICTORY split, lock, and positive LP output.');
    const afterLp = await getV2LpBalance(client, owner); const newLp = afterLp - beforeLp;
    if (newLp <= 0n) throw new Error('Liquidity was created, but the new LP balance could not be isolated for staking. The LP remains safely in your wallet.');
    const stakeTransaction = await buildV2StakeTransaction({ Transaction, client, owner, amount: newLp });
    setReinvestStatus('Liquidity confirmed. Simulating the new-LP farm stake twice on Sui Mainnet…', 'warning'); await simulateTwice(stakeTransaction);
    if (!(await confirmTransaction(`Stake the ${newLp.toLocaleString()} newly created raw SUI/TREE LP units in the verified V2 farm?\n\nThis is the second and final wallet approval. Cancelling leaves the LP safely in your wallet.`, { title: 'Stake New V2 Liquidity', confirmLabel: 'Continue to Wallet' }))) {
      el.reinvestSuccess.hidden = false; el.reinvestSuccess.innerHTML = `<strong>${sustainable ? `${lockReadable} VICTORY was locked and ${reinvestReadable} VICTORY created SUI/TREE V2 liquidity.` : 'VICTORY was reinvested into SUI/TREE V2 liquidity.'} The new LP remains unstaked in your wallet.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(liquidityDigest)}" target="_blank" rel="noopener noreferrer">View ${liquidityDigest.slice(0, 12)}… ↗</a>`;
      setReinvestStatus(`${sustainable ? 'The xVICTORY lock and liquidity were' : 'Liquidity was'} created successfully; staking was cancelled.`, 'success'); await load(); return;
    }
    if (window.playerAddress !== owner) throw new Error('The connected wallet changed before staking approval.');
    setReinvestStatus('Review the verified SUI/TREE LP stake in your wallet…', 'warning'); const { txDigest: stakeDigest } = await submitAndFinalize(stakeTransaction);
    el.reinvestSuccess.hidden = false; el.reinvestSuccess.innerHTML = `<strong>${sustainable ? `${lockReadable} VICTORY locked; ${reinvestReadable} VICTORY reinvested into SUI/TREE V2` : `${readable} VICTORY reinvested into SUI/TREE V2`} and the new LP was staked.</strong><a href="https://suiscan.xyz/mainnet/tx/${encodeURIComponent(stakeDigest)}" target="_blank" rel="noopener noreferrer">View stake ${stakeDigest.slice(0, 12)}… ↗</a><small>Liquidity transaction: ${liquidityDigest.slice(0, 12)}…</small>`;
    state.reinvest.amount = ''; state.reinvest.quote = null; el.reinvestAmount.value = ''; setReinvestStatus(`${sustainable ? 'Sustainable' : 'Complete'} V2 reinvest and staking confirmed on Sui Mainnet.`, 'success'); await load(); showVictoryView('reinvest');
  } catch (error) { const message = String(error?.message || error || 'VICTORY reinvest failed.'); setReinvestStatus(/reject|cancel|denied/i.test(message) ? 'Wallet approval was cancelled. Any confirmed lock or liquidity remains safely recorded on-chain.' : message, 'error'); }
  finally { state.reinvest.executing = false; render(); }
}

function init() {
  window.TREE_VICTORY_READ_STATE = victoryReadSnapshot;
  Object.assign(el, {
    walletBalance: document.getElementById('victoryWalletBalance'), totalLocked: document.getElementById('victoryTotalLocked'), activeLocks: document.getElementById('victoryActiveLocks'), rewardVault: document.getElementById('victoryRewardVault'), suiVault: document.getElementById('victorySuiVault'), refresh: document.getElementById('victoryRefresh'),
    amount: document.getElementById('victoryLockAmount'), max: document.getElementById('victoryLockMax'), balance: document.getElementById('victoryLockBalance'), term: document.getElementById('victoryLockTerm'), unlockDate: document.getElementById('victoryUnlockDate'), action: document.getElementById('victoryLockAction'), status: document.getElementById('victoryStatus'), success: document.getElementById('victorySuccess'), emissionRate: document.getElementById('victoryEmissionRate'),
    centerCard: document.getElementById('victoryCenterCard'), lockerTab: document.getElementById('victoryLockerTab'), locksTab: document.getElementById('victoryLocksTab'), reinvestTab: document.getElementById('victoryReinvestTab'), lockerView: document.getElementById('victoryLockerView'), locksView: document.getElementById('victoryLocksView'), reinvestView: document.getElementById('victoryReinvestView'), myLockCount: document.getElementById('victoryMyLockCount'), claimableVictory: document.getElementById('victoryClaimableTotal'), claimableSui: document.getElementById('victorySuiClaimableTotal'), claimRewards: document.getElementById('victoryClaimRewards'), claimSui: document.getElementById('victoryClaimSui'), lockList: document.getElementById('victoryLockList'), backToTop: document.getElementById('victoryBackToTop'),
    reinvestAmount: document.getElementById('victoryReinvestAmount'), reinvestAmountLabel: document.getElementById('victoryReinvestAmountLabel'), reinvestBalance: document.getElementById('victoryReinvestBalance'), reinvestMax: document.getElementById('victoryReinvestMax'), reinvestSuiMin: document.getElementById('victoryReinvestSuiMin'), reinvestTreeMin: document.getElementById('victoryReinvestTreeMin'), reinvestImpact: document.getElementById('victoryReinvestImpact'), reinvestAction: document.getElementById('victoryReinvestAction'), reinvestStatus: document.getElementById('victoryReinvestStatus'), reinvestSuccess: document.getElementById('victoryReinvestSuccess'),
    sustainableControls: document.getElementById('victorySustainableControls'), reinvestPercent: document.getElementById('victoryReinvestPercent'), lockPercent: document.getElementById('victoryLockPercent'), reinvestSplit: document.getElementById('victoryReinvestSplit'), sustainableLockTerm: document.getElementById('victorySustainableLockTerm'), sustainableUnlockDate: document.getElementById('victorySustainableUnlockDate'), reinvestAllocation: document.getElementById('victoryReinvestAllocation'), lockAllocation: document.getElementById('victoryLockAllocation'), reinvestApprovals: document.getElementById('victoryReinvestApprovals'),
    reinvestDestination: document.getElementById('victoryReinvestDestination'), reinvestHeading: document.getElementById('victoryReinvestHeading'), reinvestRouteCopy: document.getElementById('victoryReinvestRouteCopy'), v3Controls: document.getElementById('victoryV3Controls'), v3Target: document.getElementById('victoryV3Target'), v3RangeControls: document.getElementById('victoryV3RangeControls'), v3Range: document.getElementById('victoryV3Range'), v3RouteSummary: document.getElementById('victoryV3RouteSummary'),
  });
  el.unlockLabel = document.getElementById('victoryUnlockLabel'); el.lockTermNote = document.getElementById('victoryLockTermNote');
  el.sustainableUnlockLabel = document.getElementById('victorySustainableUnlockLabel'); el.sustainableTermNote = document.getElementById('victorySustainableTermNote');
  if (!el.action) return;
  el.amount.addEventListener('input', () => { state.amount = el.amount.value; render(); });
  el.max.addEventListener('click', () => { state.amount = formatRaw(state.victoryBalance, VICTORY_DECIMALS, VICTORY_DECIMALS, false); el.amount.value = state.amount; render(); });
  el.term.addEventListener('change', () => { state.lockDays = Number(el.term.value); render(); });
  document.querySelectorAll('[data-victory-term]').forEach((button) => button.addEventListener('click', () => { state.lockDays = Number(button.dataset.victoryTerm); el.term.value = String(state.lockDays); render(); }));
  el.lockerTab.addEventListener('click', () => showVictoryView('locker')); el.locksTab.addEventListener('click', () => showVictoryView('locks')); el.reinvestTab.addEventListener('click', () => showVictoryView('reinvest'));
  el.reinvestAmount.addEventListener('input', () => { state.reinvest.amount = el.reinvestAmount.value; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  el.reinvestMax.addEventListener('click', () => { state.reinvest.amount = formatRaw(state.victoryBalance, VICTORY_DECIMALS, VICTORY_DECIMALS, false); el.reinvestAmount.value = state.reinvest.amount; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  document.querySelectorAll('[data-victory-reinvest-mode]').forEach((button) => button.addEventListener('click', () => { state.reinvest.mode = button.dataset.victoryReinvestMode === 'sustainable' ? 'sustainable' : 'complete'; state.reinvest.quote = null; render(); scheduleReinvestQuote(); }));
  el.reinvestDestination.addEventListener('change', () => { state.reinvest.destination = el.reinvestDestination.value === 'v3' ? 'v3' : 'v2'; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  el.v3Target.addEventListener('change', () => { state.reinvest.v3Target = el.v3Target.value; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  el.v3Range.addEventListener('change', () => { state.reinvest.v3Range = el.v3Range.value; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  el.reinvestSplit.addEventListener('input', () => { state.reinvest.reinvestBps = Number(el.reinvestSplit.value) * 100; state.reinvest.quote = null; render(); scheduleReinvestQuote(); });
  document.querySelectorAll('[data-victory-reinvest-split]').forEach((button) => button.addEventListener('click', () => { state.reinvest.reinvestBps = Number(button.dataset.victoryReinvestSplit) * 100; state.reinvest.quote = null; render(); scheduleReinvestQuote(); }));
  el.sustainableLockTerm.addEventListener('change', () => { state.reinvest.lockDays = Number(el.sustainableLockTerm.value); render(); });
  document.querySelectorAll('[data-victory-reinvest-slippage]').forEach((button) => button.addEventListener('click', () => { state.reinvest.slippageBps = Number(button.dataset.victoryReinvestSlippage); state.reinvest.quote = null; render(); scheduleReinvestQuote(); }));
  el.action.addEventListener('click', executeLock); el.claimRewards.addEventListener('click', claimVictoryRewards); el.claimSui.addEventListener('click', claimWeeklySui); el.reinvestAction.addEventListener('click', executeVictoryReinvest); el.refresh.addEventListener('click', load);
  el.backToTop.addEventListener('click', scrollLocksToTop); window.addEventListener('scroll', updateLocksBackToTop, { passive: true }); window.addEventListener('resize', updateLocksBackToTop);
  el.lockList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-victory-unlock]'); if (!button) return;
    const lock = state.locks.find((item) => item.id.toString() === button.dataset.victoryUnlock); if (lock) unlockVictoryLock(lock);
  });
  document.querySelectorAll('[data-victory-source]').forEach((button) => button.addEventListener('click', () => {
    const v3 = button.dataset.victorySource === 'v3'; const panelId = v3 ? 'v3' : 'v2';
    history.pushState({ panelId }, '', `#${panelId}`); window.TREE_PANEL_ROUTER?.showPanel?.(panelId);
    requestAnimationFrame(() => {
      const tab = v3 ? document.querySelector('[data-v3-tab="positions"]') : document.getElementById('earnPositionsTab');
      if (tab?.getAttribute('aria-selected') !== 'true') tab?.click();
    });
  }));
  window.TREE_OPEN_V3_COMPOUND = openVictoryV3Compound;
  window.addEventListener('tree:panel-shown', (event) => {
    if (event.detail?.panelId === 'victory') { if (LOCAL_LOCKS_PREVIEW) openLocalLocksPreview(); else load(); }
  });
  window.addEventListener('tree:wallet-changed', () => { state.victoryBalance = 0n; state.suiBalance = 0n; state.locks = []; state.claimableVictoryRaw = null; state.claimableSuiRaw = null; state.unlockingLockId = ''; state.reinvest.quote = null; load(); if (state.reinvest.destination === 'v3') scheduleReinvestQuote(); });
  showVictoryView('locker'); render(); if (!openLocalLocksPreview()) load();
  window.TREE_VICTORY_WORKSPACE_READY = true;
  document.dispatchEvent(new CustomEvent('tree:victory-workspace-ready'));
}
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init, { once: true }) : init();

export { EXECUTION_ENABLED };
