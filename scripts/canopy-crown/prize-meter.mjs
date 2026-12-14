import { economics } from '../arcade-events/core.mjs';
const milestones = [7, 25, 50, 100, 150, 250, 500, 1000];
export function prizeProgress(entries) {
  if (!Number.isSafeInteger(entries) || entries < 0) throw new RangeError('Invalid entry count');
  const target = milestones.find(n => n > entries) || (Math.floor(entries / 1000) + 1) * 1000;
  const points = [...milestones, ...(target > 1000 ? [target] : [])].map(n => {
    const result = economics(n);
    return { entries: n, pool: Number(result.prizePoolUnits) / 1e6, places: result.paidPlaces, prizes: [result.firstPrizeUnits, result.secondPrizeUnits, result.thirdPrizeUnits].map(units => Number(units) / 1e6), reached: entries >= n };
  });
  return { entries, target, remaining: target - entries, targetPool: Number(economics(target).prizePoolUnits) / 1e6, points };
}
export function renderPrizeMeter(root, view) {
  const p = prizeProgress(view.economics.entries);
  const closed = view.status === 'cancelled' || view.status === 'finalized' || Date.parse(view.serverNow) >= Date.parse(view.registrationEnds);
  root.querySelector('progress').max = p.target;
  root.querySelector('progress').value = p.entries;
  root.querySelector('progress').setAttribute('aria-valuetext', `${p.entries} verified paid entries; next milestone ${p.target} entries, ${p.targetPool} USDC pool`);
  root.querySelector('.meter-count').textContent = `${p.entries.toLocaleString()} verified paid ${p.entries === 1 ? 'entry' : 'entries'}`;
  root.querySelector('.meter-goal').textContent = closed ? 'Entry milestones' : `Next milestone: ${p.target.toLocaleString()} entries`;
  root.querySelector('.meter-next').textContent = closed
    ? view.status === 'cancelled' ? 'Event cancelled. Entry totals do not imply a prize payout.' : 'Registration closed. Totals reflect verified entries; pending qualifying payments may still reconcile before finalization.'
    : `${p.remaining.toLocaleString()} more paid ${p.remaining === 1 ? 'entry' : 'entries'} to reach a ${p.targetPool.toLocaleString()} USDC pool.`;
  const list = root.querySelector('.meter-milestones');
  list.replaceChildren();
  for (const m of p.points) {
    const item = document.createElement('li');
    item.className = [m.reached ? 'reached' : '', m.entries === 250 ? 'major-goal' : ''].filter(Boolean).join(' ');
    const heading = document.createElement('b'); heading.textContent = `${m.entries.toLocaleString()} entries · ${m.pool.toLocaleString()} USDC`;
    const caption = document.createElement('span');
    caption.textContent = `${m.reached ? 'Reached · ' : ''}${m.entries === 7 ? 'Pool exceeds the minimum' : m.entries === 25 ? '2 paid places unlock' : m.entries === 50 ? '3 paid places unlock' : m.entries === 250 ? 'Major goal · 1,000 USDC pool' : 'Pool keeps growing'}`;
    const payouts = document.createElement('span');
    payouts.className = 'milestone-payouts';
    payouts.setAttribute('aria-label', 'Prize breakdown at this entry milestone');
    payouts.textContent = m.prizes.map((amount, index) => `${['1st', '2nd', '3rd'][index]}: ${index < m.places ? amount.toLocaleString('en-US', {maximumFractionDigits: 6}) + ' USDC' : 'not paid'}`).join(' · ');
    item.append(heading, caption, payouts); list.append(item);
  }
}
