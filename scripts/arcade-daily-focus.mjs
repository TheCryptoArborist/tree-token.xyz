// Keep the existing server clock, rollover refresh and signed-out states.
const panel = document.querySelector('#growth-today-panel');
function mountClock() {
  const source = panel.querySelector('.forest-clock');
  const copy = panel.querySelector('#growth-check-in-task .growth-task-copy');
  if (!source || !copy) return false;
  const label = source.querySelector('[data-forest-timer-label]');
  const time = source.querySelector('[data-forest-timer]');
  if (!label || !time) return false;
  const clock = document.createElement('div');
  clock.className = 'daily-reset';
  clock.setAttribute('role', 'timer');
  const caption = document.createElement('span');
  const value = document.createElement('strong');
  clock.append(caption, value);
  copy.append(clock);
  function sync() {
    clock.hidden = !/^\d{2}:\d{2}:\d{2}$/.test(time.textContent);
    caption.textContent = label.textContent;
    value.textContent = time.textContent;
  }
  new MutationObserver(sync).observe(source, {childList:true, characterData:true, subtree:true});
  sync();
  return true;
}
if (panel && !mountClock()) {
  const waiting = new MutationObserver(() => { if (mountClock()) waiting.disconnect(); });
  waiting.observe(panel, {childList:true, subtree:true});
}
