import { readActivity, mainnetQuery } from './victory-activity-core.js';

let latest;
let pending;
let refreshedAt = 0;

export function formatVictory(raw) {
  const whole = raw / 1000000n;
  const fraction = String(raw % 1000000n)
    .padStart(6, '0')
    .replace(/0+$/, '');
  return whole.toLocaleString('en-US') + (fraction ? '.' + fraction : '');
}

export async function showVictoryActivity() {
  const host = document.getElementById('statsMarketPanel');
  if (!host || pending || Date.now() - refreshedAt < 5 * 60000) return;
  let card = document.getElementById('victoryActivity');
  if (!card) {
    card = document.createElement('section');
    card.id = 'victoryActivity';
    card.className = 'victory-activity';
    card.innerHTML =
      '<h3>VICTORY in the TREE ecosystem</h3><p>Last 30 days</p><dl><div><dt>VICTORY claimed from the SUI/TREE V2 farm</dt><dd data-claimed>—</dd></div><div><dt>VICTORY reinvested in SUI/TREE liquidity</dt><dd data-reinvested>—</dd></div></dl><p data-coverage></p><small role="status">Checking Sui Mainnet history…</small>';
    host.append(card);
  }
  const status = card.querySelector('[role="status"]');
  function render(snapshot) {
    let claimed = 0n,
      reinvested = 0n;
    for (const entry of snapshot.entries) {
      if (entry.kind === 'claim') claimed += BigInt(entry.raw);
      if (entry.kind === 'reinvest') reinvested += BigInt(entry.raw);
    }
    card.querySelector('[data-claimed]').textContent =
      formatVictory(claimed) + ' VICTORY';
    card.querySelector('[data-reinvested]').textContent =
      reinvested === 0n
        ? 'No tagged receipts in this period'
        : formatVictory(reinvested) + ' VICTORY';
    card.querySelector('[data-coverage]').textContent =
      'Reinvestment tracking began ' +
      new Date(snapshot.trackingSince).toLocaleDateString() +
      '. This counts VICTORY swapped into liquidity on tagged receipts. The portion sent to a lock is excluded.';
    status.textContent =
      '30 days ending ' + new Date(snapshot.asOf).toLocaleString() + '.';
  }
  pending = true;
  try {
    if (!latest) {
      const response = await fetch(
        new URL('./victory-activity.json', import.meta.url)
      );
      if (!response.ok) throw Error('Missing verified baseline');
      latest = await response.json();
      render(latest);
    }
    const updated = await readActivity(mainnetQuery, latest);
    render(updated);
    latest = updated;
    refreshedAt = Date.now();
  } catch {
    if (latest) {
      render(latest);
      status.append(' Live update unavailable.');
    } else status.textContent = 'Verified activity is temporarily unavailable.';
  } finally {
    pending = false;
  }
}
