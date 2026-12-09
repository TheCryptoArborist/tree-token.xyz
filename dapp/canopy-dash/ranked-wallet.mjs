import { TREE_TYPE, TREE_RAFFLE_PACKAGE_ID, TREE_RAFFLE_PRIZE_POOL_ID } from '../challenge-funding-core.js';
import { buildTreeRaffleBrowserClaim } from '../raffle-transaction-core.js';

const node = (id) => document.getElementById(id);
const address = () => window.playerAddress?.toLowerCase();
const success = (result) =>
  result?.Transaction?.status?.success === true || result?.effects?.status?.status === 'success';
let signedWallet;
let busy = false;
let scanPage;
let pending;

export function refreshEligibility(entries) {
  const wallet = address();
  if (pending && pending.wallet === wallet) return pending.promise;
  const task = async () => {
    const state = await request('status');
    if (!entries || !state.open || state.run || state.eligible) {
      scanPage = null;
      return state;
    }
    node('entryState').textContent = 'Checking this wallet for a qualifying TREE purchase…';
    const cursor = scanPage?.wallet === wallet && scanPage.day === state.day ? scanPage.cursor : null;
    try {
      const result = await request('scan', { cursor, day: state.day });
      scanPage = { wallet, day: result.day, cursor: result.nextCursor ?? null };
      return result;
    } catch (error) {
      if (!walletReady() || address() !== wallet) throw error;
      return { ...state, scanRetry: true };
    }
  };
  const job = { wallet, promise: task().finally(() => { if (pending === job) pending = null; }) };
  pending = job;
  return job.promise;
}

export function walletReady() {
  return Boolean(signedWallet && signedWallet === address());
}

export async function request(action, input = {}) {
  const wallet = address();
  if (!['login', 'challenge', 'status'].includes(action) && !walletReady())
    throw Error('Sign in with the connected wallet.');
  const response = await fetch('/api/canopy-dash?action=' + action, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, wallet }),
  });
  const state = await response.json();
  if (wallet !== address()) throw Error('Wallet changed. Sign in again.');
  if (!response.ok) {
    if (response.status === 401) signedWallet = null;
    throw Error(state.error || 'Challenge service unavailable.');
  }
  if (state.wallet && state.wallet !== wallet) throw Error('Sign in with the connected wallet.');
  return state;
}

export function mount({ config, refresh, display, reset, onError }) {
  async function restore() {
    const wallet = address();
    if (!wallet || busy || walletReady()) return;
    try {
      await request('status');
      if (address() !== wallet || busy) return;
      signedWallet = wallet;
      await refresh();
    } catch { /* A new or expired session requires the player's sign-in. */ }
  }
  import('/scripts/wallet.js').then(() => window.initializeWallet()).then(restore).catch(() => {});
  const perform = (fn) => async () => {
    if (busy) return;
    busy = true;
    try {
      await fn();
    } catch (error) {
      onError(error);
    } finally {
      busy = false;
    }
  };
  node('connectDash').onclick = perform(async () => {
    await import('/scripts/wallet.js');
    if (!address()) await window.connectWallet();
    const wallet = address();
    if (!wallet) throw Error('Choose a Sui wallet to continue.');
    // Reuse a matching unexpired cookie on reload before requesting a signature.
    try {
      await request('status');
    } catch {
      const challenge = await request('challenge');
      const signed = await window.signTreePersonalMessage(new TextEncoder().encode(challenge.message));
      if (address() !== wallet) throw Error('Wallet changed. Sign in again.');
      await request('login', { ...challenge, signature: signed.signature });
    }
    signedWallet = wallet;
    await refresh();
  });
  window.addEventListener('tree:wallet-changed', () => {
    if (signedWallet && !walletReady()) {
      signedWallet = null;
      scanPage = null;
      reset();
    }
    void restore();
  });
  return function drawWallet(state) {
    node('connectDash').textContent =
      state.wallet.slice(0, 8) + '…' + state.wallet.slice(-4) + ' · Connected';
    node('prizes').replaceChildren();
    for (const award of state.awards) {
      const row = document.createElement('div');
      const label = award.prize?.label ?? '50,000 TREE';
      row.textContent = award.day + ' UTC · ' + label + ' · ';
      node('prizes').append(row);
      if (award.state === 'claimed') {
        row.append('Claimed');
        continue;
      }
      if (!config.claims) {
        row.append('Claim temporarily unavailable');
        continue;
      }
      const key = 'canopy-dash-claim:' + state.wallet + ':' + award.day;
      const button = document.createElement('button');
      row.append(button);
      const digestInput = document.createElement('input');
      digestInput.placeholder = 'Existing claim digest';
      digestInput.setAttribute('aria-label', 'Existing claim transaction digest for ' + award.day);
      try {
        digestInput.value = localStorage.getItem(key) || '';
      } catch {}
      const details = document.createElement('details'),
        summary = document.createElement('summary');
      summary.textContent = 'Already claimed? Verify your receipt';
      details.append(summary, digestInput);
      const check = document.createElement('button');
      check.textContent = 'Verify claim';
      details.append(check);
      row.append(details);
      const record = async (digest) => {
        display(await request('claimed', { day: award.day, digest }));
        try {
          localStorage.removeItem(key);
        } catch {}
      };
      check.onclick = perform(() => record(digestInput.value.trim()));
      button.textContent = digestInput.value ? 'Verify submitted claim' : 'Claim ' + label;
      button.onclick = perform(async () => {
        if (digestInput.value) return record(digestInput.value.trim());
        if (!walletReady() || state.wallet !== address()) throw Error('Connect the winning wallet.');
        const [{ Transaction }, client] = await Promise.all([
          import('https://esm.run/@mysten/sui@2.23.1/transactions'),
          window.initSuiClient(),
        ]);
        const tx = buildTreeRaffleBrowserClaim(Transaction, {
          packageId: TREE_RAFFLE_PACKAGE_ID,
          poolId: TREE_RAFFLE_PRIZE_POOL_ID,
          tokenType: award.prize?.tokenType ?? TREE_TYPE,
          onchainDrawId: 'canopy-dash:' + award.day + ':award',
        });
        tx.setSender(state.wallet);
        const simulation = await client.core.simulateTransaction({
          transaction: tx,
          checksEnabled: true,
          include: { effects: true },
        });
        if (!success(simulation)) throw Error('Sui could not confirm this prize is available to claim.');
        if (!walletReady() || state.wallet !== address()) throw Error('Connect the winning wallet.');
        const submitted = await window.signAndExecuteTransactionBlock(tx);
        const digest =
          submitted?.Transaction?.digest ||
          submitted?.digest ||
          submitted?.transactionDigest ||
          submitted?.effects?.transactionDigest;
        if (!digest) throw Error('Check wallet activity for your claim digest.');
        digestInput.value = digest;
        try {
          localStorage.setItem(key, digest);
        } catch {}
        button.textContent = 'Verify submitted claim';
        const result = await client.core.waitForTransaction({
          digest,
          timeout: 60000,
          include: { effects: true },
        });
        if (!success(result)) {
          digestInput.value = '';
          try {
            localStorage.removeItem(key);
          } catch {}
          throw Error('Claim failed on Sui. You can retry.');
        }
        await record(digest);
      });
    }
  };
}
