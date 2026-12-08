import {
  CLOCK, SUI_TYPE, V2_FACTORY, V2_PACKAGE, V2_ROUTER, VICTORY_SUI_POOL,
  VICTORY_TYPE, minimumAfterSlippage, parseAmount,
} from './earn-transactions-core.js';
import { extractVictoryClaimed } from './victory-transaction-core.js';

const SLIPPAGE_BPS = 100;
const QUOTE_LIFETIME = 60_000;

function received(result, owner) {
  if (result?.Transaction?.status?.success !== true && result?.Transaction?.effects?.status?.success !== true) {
    throw Error(result?.FailedTransaction?.status?.error?.message || 'The SUI → VICTORY swap was unsuccessful.');
  }
  return extractVictoryClaimed(result, owner);
}

export async function prepareVictoryBuy({ Transaction, client, owner, amount }) {
  const spend = parseAmount(amount, 9, 'SUI');
  if (spend > 0xffffffffffffffffn) throw Error('The SUI amount is too large.');
  const expiresAt = Date.now() + QUOTE_LIFETIME;
  async function simulate(minimum) {
    const tx = new Transaction();
    tx.setSender(owner);
    const [input] = tx.splitCoins(tx.gas, [tx.pure.u64(spend)]);
    const output = tx.moveCall({
      target: V2_PACKAGE + '::router::swap_exact_tokens0_for_tokens1_composable',
      typeArguments: [SUI_TYPE, VICTORY_TYPE],
      arguments: [tx.object(V2_ROUTER), tx.object(V2_FACTORY), tx.object(VICTORY_SUI_POOL),
        input, tx.pure.u256(minimum), tx.object(CLOCK)],
    });
    tx.transferObjects([output], tx.pure.address(owner));
    const bytes = await tx.build({ client });
    const result = await client.core.simulateTransaction({ transaction: bytes, checksEnabled: true,
      include: { effects: true, balanceChanges: true } });
    const outputAmount = received(result, owner);
    if (outputAmount < minimum) throw Error('The simulation did not confirm the minimum VICTORY for this wallet.');
    return { bytes, outputAmount };
  }
  // Only the second simulation's protected transaction is eligible for wallet approval.
  const estimate = await simulate(1n);
  const minimum = minimumAfterSlippage(estimate.outputAmount, SLIPPAGE_BPS);
  if (minimum === 0n) throw Error('Enter a larger amount for an enforceable minimum.');
  const checked = await simulate(minimum);
  return { transaction: Transaction.from(checked.bytes), expected: checked.outputAmount, minimum, expiresAt };
}

const formatVictory = raw => {
  const fraction = (raw % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return (raw / 1_000_000n).toLocaleString('en-US') + (fraction ? '.' + fraction : '');
};

export function bindVictoryBuy(panel, { loadDependencies, wallet = window }) {
  const form = panel.querySelector('form');
  const amount = form.elements.amount;
  const button = form.querySelector('button');
  const status = form.querySelector('[role="status"]');
  const receipt = form.querySelector('[data-receipt]');
  let busy = false;
  let revision = 0;
  let pending = null;
  function render() {
    button.disabled = busy;
    amount.disabled = busy || Boolean(pending);
    button.textContent = pending ? 'Check receipt' : wallet.playerAddress ? 'Review purchase' : 'Connect wallet';
    amount.required = Boolean(wallet.playerAddress) && !pending;
  }
  function invalidate() {
    revision++;
    if (!busy && !pending) status.textContent = '';
    render();
  }
  panel.addEventListener('victory-buy-close', invalidate);
  wallet.addEventListener('tree:wallet-changed', invalidate);
  amount.addEventListener('input', () => { receipt.hidden = true; status.textContent = ''; });
  async function checkReceipt(client) {
    const { digest, owner, minimum } = pending;
    receipt.href = 'https://suiscan.xyz/mainnet/tx/' + encodeURIComponent(digest);
    receipt.hidden = false;
    status.textContent = 'Waiting for the purchase receipt…';
    const result = await client.core.waitForTransaction({ digest, timeout: 30_000,
      include: { effects: true, balanceChanges: true } });
    pending = null;
    const total = received(result, owner);
    if (total < minimum) throw Error('Transaction finalized. Check the receipt for the amount received.');
    amount.value = '';
    status.textContent = 'Received ' + formatVictory(total) + ' VICTORY.';
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    render();
    try {
      if (!pending && !wallet.playerAddress) {
        if (!wallet.openWalletManager) throw Error('The TREE wallet picker is still loading. Try again.');
        await wallet.openWalletManager({ mode: 'picker', slushWebPopup: true });
        status.textContent = wallet.playerAddress ? 'Wallet connected. Enter the SUI amount to review.' : 'Wallet connection cancelled.';
        return;
      }
      const owner = wallet.playerAddress;
      const version = revision;
      const value = amount.value.trim();
      if (!pending) parseAmount(value, 9, 'SUI');
      const { client, Transaction, confirmTransaction } = await loadDependencies();
      if (pending) { await checkReceipt(client); return; }
      receipt.hidden = true;
      status.textContent = 'Checking the swap on Sui Mainnet…';
      const quote = await prepareVictoryBuy({ client, Transaction, owner, amount: value });
      function assertCurrent() {
        if (panel.hidden || version !== revision || wallet.playerAddress !== owner || amount.value.trim() !== value)
          throw Error('The wallet or purchase changed. Review the purchase again.');
        if (Date.now() >= quote.expiresAt) throw Error('The quote expired. Review the purchase again.');
      }
      assertCurrent();
      const approved = await confirmTransaction(
        'Buy VICTORY from the SuiDex SUI/VICTORY pool?\n\nPay: ' + value + ' SUI plus network gas\nEstimated receipt: ' +
        formatVictory(quote.expected) + ' VICTORY\nMinimum receipt (1% slippage): ' + formatVictory(quote.minimum) + ' VICTORY',
        { title: 'Buy VICTORY with SUI', confirmLabel: 'Continue to wallet' });
      if (!approved) { status.textContent = 'Purchase cancelled.'; return; }
      assertCurrent();
      status.textContent = 'Approve the purchase in your wallet.';
      const expectedDigest = await quote.transaction.getDigest();
      assertCurrent();
      try {
        const result = await wallet.signAndExecuteTransactionBlock(quote.transaction);
        const digest = result?.digest || result?.Transaction?.digest || result?.FailedTransaction?.digest;
        pending = { digest: digest || expectedDigest, owner, minimum: quote.minimum };
      } catch (error) {
        if (/reject|denied|cancel/i.test(error?.message)) throw error;
        // A transport failure may happen after the wallet submits the checked bytes.
        pending = { digest: expectedDigest, owner, minimum: quote.minimum };
      }
      await checkReceipt(client);
    } catch (error) {
      status.textContent = pending ? 'Receipt pending. Check it again before making another purchase.' :
        /reject|denied|cancel/i.test(error?.message) ? 'Wallet request cancelled.' : String(error?.message || 'Purchase unavailable.');
    } finally { busy = false; render(); }
  });
  render();
}
