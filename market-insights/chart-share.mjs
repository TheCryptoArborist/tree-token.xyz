import { chartShare } from './chart-share-catalog.mjs';

const byId = id => document.getElementById(id);
const sheet = byId('mi-chart-share-sheet');
const field = byId('mi-chart-share-url');
const status = byId('mi-chart-share-feedback');
const native = byId('mi-chart-share-native');
let current = null, opener = null;

function openSheet(button) {
  const kind = button.dataset.chartShare;
  const kindSelector = kind === 'price' ? 'priceAsset' : 'sentimentAsset';
  const selected = document.querySelector(
    kind === 'price' ? '[data-price-asset][aria-pressed="true"]' : '[data-sentiment-asset][aria-pressed="true"]'
  );
  const chart = chartShare(kind, selected?.dataset[kindSelector]?.toLowerCase());
  if (!chart || sheet.open) return;
  current = chart;
  opener = button;
  byId('mi-chart-share-title').textContent = chart.title;
  const image = byId('mi-chart-share-image');
  image.src = chart.image;
  byId('mi-chart-share-description').textContent = chart.description;
  sheet.style.setProperty('--share-accent', chart.accent);
  field.value = chart.url;
  status.textContent = '';
  const url = encodeURIComponent(chart.url);
  const text = encodeURIComponent(chart.title + ' on TREE Market Insights');
  byId('mi-chart-share-x').href = 'https://twitter.com/intent/tweet?text=' + text + '&url=' + url;
  byId('mi-chart-share-telegram').href = 'https://t.me/share/url?url=' + url + '&text=' + text;
  byId('mi-chart-share-facebook').href = 'https://www.facebook.com/sharer/sharer.php?u=' + url;
  native.hidden = typeof navigator.share !== 'function';
  sheet.showModal();
}

document.querySelectorAll('[data-chart-share]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => openSheet(button));
});
sheet.addEventListener('close', () => {
  current = null;
  opener?.focus({ preventScroll: true });
  opener = null;
});
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return;
  const rect = sheet.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) sheet.close();
});
field.addEventListener('focus', () => field.select());
byId('mi-chart-share-copy').addEventListener('click', async () => {
  const chart = current;
  if (!chart) return;
  try {
    await navigator.clipboard.writeText(chart.url);
    if (current === chart) status.textContent = 'Chart link copied.';
  } catch {
    if (current !== chart) return;
    field.focus();
    field.select();
    status.textContent = 'The link is selected. Copy it from the field above.';
  }
});
native.addEventListener('click', async () => {
  const chart = current;
  if (!chart) return;
  try {
    await navigator.share({ title: chart.title + ' | TREE Market Insights', text: chart.description, url: chart.url });
  } catch (error) {
    if (current === chart && error?.name !== 'AbortError') status.textContent = 'Use a social button or Copy link to share this chart.';
  }
});
