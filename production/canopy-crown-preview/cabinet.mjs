import { createCrownSelectionStore } from '/scripts/canopy-crown/profile-selection.mjs';
import { drawCrownProfile } from '/scripts/arcade-events/profile-cosmetics.mjs';
export function mountCrownCabinet(root) {
  let storage;
  try { storage = localStorage; } catch { storage = {getItem:()=>null,setItem:()=>{throw Error('Storage unavailable');}}; }
  const preferences = createCrownSelectionStore(storage);
  let current, sequence = 0;
  root.innerHTML = `<h3>Your earned-rewards cabinet</h3>
    <p>Equip a frame and badge independently. These are simulated rewards for the selected demo identity.</p>
    <div class="cabinet-layout"><div class="cabinet-card"><canvas width="1024" height="1024" aria-label="Equipped avatar frame"></canvas><img class="cabinet-badge" alt="" hidden/><p class="cabinet-title"></p></div>
    <div><label>Earned frame<select data-slot="frame"></select></label><label>Earned badge<select data-slot="badge"></select></label><button type="button" class="cabinet-save">Save equipped rewards</button><p class="cabinet-status" role="status"></p></div></div>`;
  const status = root.querySelector('.cabinet-status');
  const selects = [...root.querySelectorAll('select')];
  const canvas = root.querySelector('canvas'), badge = root.querySelector('.cabinet-badge');
  function clear() {
    sequence++;
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
    badge.hidden = true; badge.removeAttribute('src');
    root.querySelector('.cabinet-title').textContent = '';
  }
  function paint(selection) {
    clear(); const request = sequence;
    root.querySelector('.cabinet-title').textContent = selection.badge?.label || 'No badge equipped';
    if (selection.badge) { badge.src = selection.badge.asset; badge.alt = selection.badge.label; badge.hidden = false; }
    if (selection.frame) {
      const image = new Image();
      image.onload = () => { if (sequence === request) drawCrownProfile(canvas, {overlay:image}); };
      image.onerror = () => { if (sequence === request) status.textContent = 'Frame could not load. Refresh to retry.'; };
      image.src = selection.frame.asset;
    }
  }
  root.querySelector('.cabinet-save').onclick = () => {
    if (!current) return;
    const selection = preferences.save(current, current.me.wallet, Object.fromEntries(selects.map(s=>[s.dataset.slot,s.value])));
    paint(selection);
    status.textContent = selection.saved ? 'Equipment saved for this demo identity in this browser.' : 'Equipment previewed; browser storage is unavailable.';
  };
  return {
    clear() { current = null; clear(); selects.forEach(s=>s.replaceChildren()); root.querySelector('button').disabled = true; status.textContent = 'Loading this identity’s rewards…'; },
    update(view) {
      if(!view.me){current=null;clear();selects.forEach(s=>s.replaceChildren());root.querySelector("button").disabled=true;status.textContent="Sign in to see your earned rewards.";return;}
      current = view;
      const selection = preferences.read(view, view.me.wallet);
      for (const select of selects) {
        select.replaceChildren(new Option('None', ''));
        for (const c of selection.choices.filter(c=>c.kind===select.dataset.slot)) select.add(new Option(c.label, c.id));
        select.value = selection[select.dataset.slot]?.id || '';
      }
      root.querySelector('button').disabled = selection.choices.length === 0;
      status.textContent = selection.choices.length ? 'Saved selections restored from this identity’s earned rewards. Selection preferences stay in this browser.' : 'No earned rewards yet. A verified demo entry earns the Contender set; first place earns the Champion set after review.';
      paint(selection);
    },
  };
}
