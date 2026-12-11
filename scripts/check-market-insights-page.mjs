// CI-only layout check. Launches its own installed Chromium; never connects to
// the managed cloud browser. Fixtures below are not production market data.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { shareCharts } from '../market-insights/chart-share-catalog.mjs';

const baseURL = new URL(process.env.MARKET_INSIGHTS_TEST_BASE || 'http://127.0.0.1:8765').origin;
const targetURL = new URL('/market-insights/', baseURL).href;
const output = path.resolve('.netlify');
const widths = [320, 390, 768, 1363];
const tabs = ['sentiment', 'prices', 'rainbow', 'market', 'cbbi', 'onchain', 'cycles'];
const tabLabels = ['Fear & Greed', 'Price Charts', 'Rainbow', 'Market Overview', 'CBBI', 'On-Chain', 'Cycle Tools'];
const quoteUSD = 100000;
const fixtureTime = Math.floor(Date.now() / 1000);
const report = {
  baseURL, targetURL, sourceCommit: process.env.SOURCE_COMMIT || process.env.GITHUB_SHA || null,
  source: 'scripts/check-market-insights-page.mjs', startedAt: new Date().toISOString(),
  testOnly: true,
  fixtures: { BTCUSD: { USD: quoteUSD, time: fixtureTime }, sentimentScore: 50, cbbiScore: 0.5 },
  networkPolicy: 'Only first-party GET/HEAD requests are sent. All provider data is mocked and other third-party requests are blocked.',
  limitations: ['External chart interiors and real provider availability are not tested.'],
  results: []
};
await fs.mkdir(output, { recursive: true });

function sentimentFixture(coin, days=31) {
  return {
    coin, value: 50, label: 'Neutral', band: 'neutral', status: 'open',
    asOf: new Date(fixtureTime * 1000).toISOString(), testOnly: true,
    history: Array.from({ length: days }, (_, i) => ({
      date: new Date((fixtureTime - (days - 1 - i) * 86400) * 1000).toISOString().slice(0, 10),
      value: coin === 'XMR' ? 28 + i % 11 : 50, label: coin === 'XMR' ? 'Fear' : 'Neutral',
      band: coin === 'XMR' ? 'fear' : 'neutral', status: i === days - 1 ? 'open' : 'closed'
    })),
    components: ['Price momentum', 'Volatility', 'Funding rates', 'Open interest', 'Taker flow', 'Long/short ratio']
      .map((name, i) => ({ name, score: 50, weight: [25, 15, 15, 10, 10, 5][i] }))
  };
}
const cbbiFixture = Object.fromEntries(
  ['Confidence', 'PiCycle', 'RUPL', 'RHODL', 'Puell', '2YMA', 'Trolololo', 'MVRV', 'ReserveRisk', 'Woobull', 'Price']
    .map(key => [key, Object.fromEntries([30, 15, 0].map(days => [fixtureTime - days * 86400, key === 'Price' ? quoteUSD : 0.5]))])
);

async function configureNetwork(context, result) {
  let moneroRequests = 0;
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (!['GET', 'HEAD'].includes(request.method())) {
      result.networkViolations.push(request.method() + ' ' + url.origin + url.pathname);
      return route.abort('blockedbyclient');
    }
    if (url.origin === baseURL) return route.continue();
    result.interceptedRequests[url.origin + url.pathname] = (result.interceptedRequests[url.origin + url.pathname] || 0) + 1;
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (url.href === 'https://mempool.space/api/v1/prices') return json({ USD: quoteUSD, time: fixtureTime, testOnly: true });
    if (url.origin === 'https://cryptokeyhole.com' && url.pathname === '/api/v1/fear-and-greed') {
      const coin = url.searchParams.get('coin');
      if (coin === 'xmr') {
        const days = Number(url.searchParams.get('limit'));
        const fixture = sentimentFixture('XMR', days);
        if (++moneroRequests === 3) fixture.coin = 'BTC';
        else if (moneroRequests === 4) {
          fixture.delayed = true;
          fixture.history.splice(-4, 1);
        }
        return json({ ...fixture, value: 34, label: 'Fear', band: 'fear' });
      }
      return json(sentimentFixture(coin));
    }
    if (url.href === 'https://colintalkscrypto.com/cbbi/data/latest.json') return json(cbbiFixture);
    if (request.resourceType() === 'document') {
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width"><style>body{background:#081820;color:#a0b9bf;font:14px system-ui;padding:16px;overflow-wrap:anywhere}</style><p>CI TEST PLACEHOLDER · External chart content is intentionally blocked.</p>' });
    }
    if (request.resourceType() === 'script') return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* CI ONLY: external script blocked; no provider request was sent. */' });
    return route.abort('blockedbyclient');
  });
}

async function checkChartSheet(page, result, kind, title, slug) {
  const trigger = page.locator('[data-chart-share="' + kind + '"]');
  await trigger.click();
  const dialog = page.getByRole('dialog', {name:title});
  assert(await dialog.isVisible());
  const expected = 'https://tree-token.xyz/market-insights/share/' + slug + '.html';
  assert.equal(await dialog.locator('#mi-chart-share-title').textContent(), title);
  assert.equal(await dialog.getByLabel('Chart link').inputValue(), expected);
  assert.equal(await dialog.locator('img').getAttribute('src'), '/market-insights/share/' + slug + '.jpg');
  await dialog.locator('img').evaluate(img => img.decode());
  assert.deepEqual(await dialog.locator('img').evaluate(img => [img.naturalWidth,img.naturalHeight]), [1200,630]);
  const telegram = new URL(await dialog.getByRole('link',{name:'Telegram'}).getAttribute('href'));
  const x = new URL(await dialog.getByRole('link',{name:'X',exact:true}).getAttribute('href'));
  const facebook = new URL(await dialog.getByRole('link',{name:'Facebook'}).getAttribute('href'));
  assert.equal(telegram.searchParams.get('url'), expected);
  assert.equal(x.searchParams.get('url'), expected);
  assert.equal(facebook.searchParams.get('u'), expected);
  assert.equal(x.searchParams.get('text'), title + ' on TREE Market Insights');
  assert(!x.search.includes('+'));
  await dialog.getByRole('button',{name:'Copy link'}).click();
  assert.equal(await page.evaluate(() => window.lastChartCopy), expected);
  await dialog.getByRole('button',{name:'More apps'}).click();
  assert.equal(await page.evaluate(() => window.lastNativeChartShare.title), title + ' | TREE Market Insights');
  assert.equal(await page.evaluate(() => window.lastNativeChartShare.url), expected);
  const dimensions = await dialog.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { left:r.left, right:r.right, viewport:innerWidth, scroll:el.scrollWidth, inner:el.clientWidth };
  });
  assert(dimensions.left >= 0 && dimensions.right <= dimensions.viewport && dimensions.scroll <= dimensions.inner + 1);
  if (slug === 'sentiment-xmr' && result.width === 390) {
    await dialog.screenshot({path:path.join(output,'market-insights-390-share-sheet.png'),animations:'disabled'});
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(kind => document.activeElement?.dataset.chartShare === kind, kind);
}

async function check(result, name, action) {
  await action();
  result.cases.push(name);
}

async function checkLayout(page, result, view) {
  const measured = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth, failures = [];
    for (const el of document.querySelectorAll('.site-header, .site-header *, main, main *, .site-footer, .site-footer *')) {
      const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
      if (!rect.width || !rect.height || !el.getClientRects().length || style.visibility === 'hidden') continue;
      if (el.matches('.skip') && el !== document.activeElement) continue;
      if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') continue;
      // The 768px tab strip intentionally scrolls horizontally. Inspect its own
      // box, but not offscreen tab children. Body clipping is never an exemption.
      const strip = el.closest('.mi-tabbar');
      if (strip && strip !== el && ['auto', 'scroll'].includes(getComputedStyle(strip).overflowX)) continue;
      const name = el.id ? '#' + el.id : el.tagName.toLowerCase() + '.' + Array.from(el.classList).join('.');
      if (rect.left < -1 || rect.right > viewport + 1) failures.push({ element: name, left: rect.left, right: rect.right, reason: 'outside viewport' });
      const scrollableTabs = el.matches('.mi-tabbar') && ['auto', 'scroll'].includes(style.overflowX);
      if (el instanceof HTMLElement && el.clientWidth && !el.matches('input,textarea') && !scrollableTabs && el.scrollWidth > el.clientWidth + 1) {
        failures.push({ element: name, width: el.clientWidth, scrollWidth: el.scrollWidth, reason: 'component overflow' });
      }
    }
    return { viewportWidth: viewport, viewportHeight: innerHeight, documentWidth: document.documentElement.scrollWidth, failures };
  });
  result.layouts.push({ view, ...measured });
  assert(measured.documentWidth <= measured.viewportWidth + 1, view + ': horizontal document overflow');
  assert.deepEqual(measured.failures, [], view + ': horizontal component overflow');
  result.cases.push(view + ': no document or component horizontal overflow');
}

async function capture(page, result, view) {
  // Add an unmistakable watermark only after assertions; it cannot conceal a
  // tested layout failure and never changes a repository or deployed file.
  await page.evaluate(({ width, quoteUSD }) => {
    const banner = document.createElement('div'); banner.id = 'ci-test-watermark';
    banner.textContent = 'CI TEST ONLY · Synthetic data · BTC/USD $' + quoteUSD.toLocaleString('en-US') + ' · ' + width + ' CSS px · External charts blocked';
    banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;box-sizing:border-box;padding:6px 10px;background:#ffda70;color:#121212;font:700 11px/1.35 system-ui;overflow-wrap:anywhere;pointer-events:none';
    document.body.appendChild(banner);
  }, { width: result.width, quoteUSD });
  const file = 'market-insights-' + result.width + '-' + view + '.png';
  try {
    const bytes = await page.screenshot({ path: path.join(output, file), type: 'png', fullPage: true, animations: 'disabled' });
    result.screenshots.push({ file: '.netlify/' + file, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), testOnly: true });
  } finally {
    await page.locator('#ci-test-watermark').evaluate(el => el.remove()).catch(() => {});
  }
}

async function checkTabKeyboard(page, selector, attribute) {
  const buttons = page.locator(selector), count = await buttons.count();
  const assertSelected = async index => {
    for (let i = 0; i < count; i++) {
      assert.equal(await buttons.nth(i).getAttribute('aria-selected'), String(i === index));
      assert.equal(await buttons.nth(i).evaluate(el => el.tabIndex), i === index ? 0 : -1);
    }
    assert(await buttons.nth(index).evaluate(el => el === document.activeElement), attribute + ': selected tab must receive focus');
  };
  await buttons.first().click();
  for (const [from, key, to] of [[0, 'ArrowRight', 1], [1, 'ArrowLeft', 0], [0, 'ArrowLeft', count - 1], [count - 1, 'ArrowRight', 0], [0, 'End', count - 1], [count - 1, 'Home', 0]]) {
    await buttons.nth(from).press(key); await assertSelected(to);
  }
  // Synthetic modifier events test the actual handlers without invoking browser
  // history/Home shortcuts. Ordinary arrows above use real keyboard presses.
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey', 'shiftKey']) {
    const unconsumed = await buttons.first().evaluate((el, modifier) => {
      el.focus(); return el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', [modifier]: true, bubbles: true, cancelable: true }));
    }, modifier);
    assert.equal(unconsumed, true, attribute + ': modified key must remain unconsumed');
    await assertSelected(0);
  }
}

let browser;
try {
  const modulePath = process.env.MARKET_INSIGHTS_BROWSER_MODULE;
  assert(modulePath, 'Set MARKET_INSIGHTS_BROWSER_MODULE to the isolated Playwright index module path');
  const { chromium } = await import(modulePath.startsWith('file:') ? modulePath : pathToFileURL(path.resolve(modulePath)).href);
  browser = await chromium.launch({ headless: true, ...(process.env.MARKET_INSIGHTS_CHROMIUM ?
    { executablePath: process.env.MARKET_INSIGHTS_CHROMIUM } : {}) });
  report.browserVersion = browser.version();
  for (const width of widths) {
    const result = { width, height: 900, passed: false, cases: [], layouts: [], screenshots: [], consoleErrors: [], networkViolations: [], interceptedRequests: {} };
    report.results.push(result);
    const context = await browser.newContext({ viewport: { width, height: result.height }, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block' });
    await configureNetwork(context, result);
    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { configurable:true, value: async payload => { window.lastNativeChartShare = payload; } });
      Object.defineProperty(navigator, 'clipboard', { configurable:true, value:{writeText:async value => { window.lastChartCopy = value; }} });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', error => result.consoleErrors.push({ type: 'pageerror', message: error.message }));
    page.on('console', message => {
      const url = message.location().url;
      if (message.type() === 'error' && (!url || url.startsWith(baseURL + '/market-insights/'))) result.consoleErrors.push({ type: 'console', message: message.text(), url });
    });
    try {
      const response = await page.goto(targetURL, { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert(response?.ok(), 'Page request failed');
      await page.waitForFunction(() => document.querySelector('#mi-sentiment-number')?.textContent === '50');
      await check(result, 'Production title, canonical route and seven labeled tool tabs', async () => {
        assert.equal(await page.title(), 'Crypto Market Insights | TREE');
        assert.equal(page.url(), targetURL);
        assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://tree-token.xyz/market-insights/');
        assert.deepEqual(await page.locator('[data-mi-tab]').evaluateAll(els => els.map(el => el.dataset.miTab)), tabs);
        assert.deepEqual((await page.locator('[data-mi-tab]').allTextContents()).map(x => x.trim()), tabLabels);
        assert.deepEqual(await page.locator('[data-sentiment-asset]').evaluateAll(els => els.map(el => el.dataset.sentimentAsset)), ['sui', 'eth', 'bnb', 'btc', 'xmr', 'market']);
        assert.deepEqual((await page.locator('.mi-sentiment-card-label').allTextContents()).map(x => x.replace(/\s+/g, ' ').trim()), ['SUI SUI sentiment', 'Ethereum ETH sentiment', 'BNB BNB sentiment', 'Bitcoin BTC sentiment', 'Monero XMR sentiment', 'Market Broad crypto']);
      });
      await check(result, 'All six sentiment icons display beside the name without competing with the scores', async () => {
        const cards = page.locator('[data-sentiment-asset]');
        assert.equal(await cards.count(), 6);
        for (const card of await cards.all()) {
          const id = await card.getAttribute('data-sentiment-asset');
          const icon = card.locator('.mi-sentiment-card-icon');
          await icon.evaluate(image => image.decode());
          assert.equal(await icon.getAttribute('src'), '/market-insights/sentiment-icons/' + id + (id === 'market' ? '.svg' : '.png'));
          assert.equal(await icon.getAttribute('alt'), '');
          assert.deepEqual(await icon.evaluate(image => [image.width,image.height]), [26,26]);
          assert(await card.evaluate(el => {
            const icon = el.querySelector('.mi-sentiment-card-icon').getBoundingClientRect();
            const name = el.querySelector('.mi-sentiment-card-name').getBoundingClientRect();
            return icon.right < name.left && parseFloat(getComputedStyle(el.querySelector(':scope > strong')).fontSize) > icon.width;
          }));
        }
        if (width === 390) await page.locator('.mi-sentiment-cards').screenshot({
          path: path.join(output, 'market-insights-390-token-logos.png'), animations:'disabled'
        });
      });
      await check(result, 'Monero in the main lineup opens its own 30 daily readings on the shared gauge', async () => {
        const monero = page.locator('#mi-sentiment-card-xmr');
        const sui = page.locator('#mi-sentiment-card-sui');
        assert.equal(await sui.getAttribute('aria-pressed'), 'true');
        assert(await monero.evaluate(el => el.parentElement.classList.contains('mi-sentiment-cards')));
        assert.equal(await page.locator('.mi-monero-card').count(), 0);
        await page.waitForFunction(() => document.querySelector('#mi-sentiment-card-score-xmr')?.textContent === '34');
        await page.locator('[data-sentiment-range="7"]').click();
        await monero.click();
        await page.waitForFunction(() => document.querySelector('#mi-sentiment-chart-meta')?.textContent.startsWith('30 provider observations'));
        assert.equal(await page.locator('[data-sentiment-range="30"]').getAttribute('aria-pressed'), 'true');
        assert.equal(await monero.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#mi-sentiment-number').textContent(), '34');
        assert.equal(await page.locator('#mi-sentiment-label').textContent(), 'Fear');
        assert.equal(await page.locator('#mi-sentiment-meter').evaluate(el => el.style.left), '34%');
        assert.equal(await page.locator('#mi-sentiment-source-link').getAttribute('href'), 'https://cryptokeyhole.com/fear-and-greed-index/xmr/');
        assert.match(await page.locator('#mi-sentiment-svg').getAttribute('aria-label'), /Monero/);
        assert.equal(await page.locator('#mi-sentiment-svg polyline').count(), 1);
        const timestamp = await page.locator('#mi-sentiment-asof').textContent();
        await page.locator('#mi-sentiment-refresh').click();
        await page.waitForFunction(() => document.querySelector('#mi-sentiment-status')?.textContent.includes('Could not refresh: Monero'));
        assert.equal(await page.locator('#mi-sentiment-asof').textContent(), timestamp);
        assert.equal(await page.locator('#mi-sentiment-number').textContent(), '34');
        await page.locator('#mi-sentiment-refresh').click();
        await page.waitForFunction(() => document.querySelector('#mi-sentiment-chart-meta')?.textContent.startsWith('29 provider observations'));
        assert.match(await page.locator('#mi-sentiment-asof').textContent(), /delayed input/);
        await page.locator('#mi-sentiment-refresh').click();
        await page.waitForFunction(() => document.querySelector('#mi-sentiment-status')?.textContent.startsWith('All six feeds loaded'));
        assert.match(await page.locator('#mi-sentiment-chart-meta').textContent(), /^30 provider observations/);
        await checkChartSheet(page, result, 'sentiment', 'Monero (XMR) Fear & Greed', 'sentiment-xmr');
        await sui.click();
        assert.equal(await page.locator('#mi-sentiment-selected-name').textContent(), 'SUI sentiment');
        assert.equal(await page.locator('#mi-sentiment-number').textContent(), '50');
      });
      await checkLayout(page, result, 'sentiment');
      await capture(page, result, 'sentiment-test');

      if (width < 1230) {
        await check(result, 'Mobile keyboard menu, Resources and Escape focus restoration', async () => {
          const toggle = page.locator('#nav-toggle'), menu = page.locator('#mobile-nav');
          await toggle.press('Enter');
          assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
          assert(await menu.locator('.site-nav > a').first().evaluate(el => el === document.activeElement));
          await menu.locator('.nav-resources summary').press('Enter');
          await menu.locator('.nav-resources-links a').first().focus();
          await checkLayout(page, result, 'mobile-menu');
          await capture(page, result, 'mobile-menu-test');
          await page.keyboard.press('Escape');
          assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
          assert.equal(await menu.isVisible(), false);
          assert.equal(await menu.locator('.nav-resources').evaluate(el => el.open), false);
          assert(await toggle.evaluate(el => el === document.activeElement));
        });
      }

      await check(result, 'Main tab arrow/Home/End/wrap keys and all modifier guards', () => checkTabKeyboard(page, '[data-mi-tab]', 'main tabs'));
      for (const id of tabs) {
        await page.locator('#mi-tab-' + id).click();
        assert.equal(await page.locator('[data-mi-tab][aria-selected="true"]').count(), 1);
        assert(await page.locator('#mi-pane-' + id).isVisible(), id + ': selected panel visible');
        assert.equal(await page.locator('.mi-pane:visible').count(), 1, id + ': only one main panel visible');
        if (id === 'cbbi') await page.waitForFunction(() => document.querySelector('#mi-cbbi-value')?.textContent === '50.0 / 100');
        await checkLayout(page, result, id);
      }
      await page.locator('#mi-tab-rainbow').click();
      await check(result, 'Rainbow guide arrow/Home/End/wrap keys and all modifier guards', () => checkTabKeyboard(page, '[data-rb-tab]', 'rainbow guide'));

      await page.locator('#mi-tab-prices').click();
      await check(result, 'Six price assets, pressed states, correct USD/USDT labels and source links', async () => {
        const assets = ['BTC', 'ETH', 'SUI', 'BNB', 'XMR', 'TREE'];
        assert.deepEqual((await page.locator('[data-price-asset]').allTextContents()).map(x => x.trim()), assets);
        for (const asset of assets) {
          await page.locator('[data-price-asset="' + asset + '"]').click();
          assert.equal(await page.locator('[data-price-asset][aria-pressed="true"]').count(), 1);
          assert.equal(await page.locator('[data-price-asset="' + asset + '"]').getAttribute('aria-pressed'), 'true');
          const description = await page.locator('#mi-price-description').innerText();
          const source = new URL(await page.locator('#mi-price-source').getAttribute('href'));
          if (asset === 'TREE') { assert.match(description, /TREE · USD · Noodles/); assert.equal(source.hostname, 'app.noodles.fi'); }
          else if (asset === 'XMR') {
            assert.equal(description, 'Monero · Kraken spot market · XMR/USD · TradingView');
            assert.match(await page.locator('#mi-price-reading').textContent(), /USD per XMR/);
            assert.equal(source.href, 'https://www.tradingview.com/symbols/XMRUSD/?exchange=KRAKEN');
            const options = JSON.parse(await page.locator('#mi-price-stage script').textContent());
            assert.equal(options.symbol, 'KRAKEN:XMRUSD');
            assert.equal(options.hide_volume, false);
          }
          else { assert(description.includes(asset + '/USDT')); assert.equal(source.hostname, 'www.tradingview.com'); assert.equal(source.pathname, '/symbols/' + asset + 'USDT/'); assert.equal(source.searchParams.get('exchange'), 'BINANCE'); }
          await checkLayout(page, result, 'price-' + asset);
        }
      });
      await check(result, 'Branded chart share sheets for all six price assets', async () => {
        for (const chart of shareCharts.filter(item => item.category === 'Price Chart')) {
          await page.locator('[data-price-asset="' + chart.ticker + '"]').click();
          await checkChartSheet(page, result, 'price', chart.title, 'price-' + chart.ticker.toLowerCase());
        }
      });
      await capture(page, result, 'price-tree-test');

      await page.locator('#mi-tab-cycles').click();
      await check(result, 'Four cycle choices and maximum 2009 calculation with mock BTC/USD', async () => {
        assert.deepEqual(await page.locator('[data-cycle]').evaluateAll(els => els.map(el => el.dataset.cycle)), ['2009', '2018', '2022', '2026']);
        await page.locator('[data-cycle="2009"]').click();
        await page.locator('#mi-calc-principal').fill('1000000000');
        await page.waitForFunction(() => document.querySelector('#mi-calc-price-status')?.dataset.state === 'ready');
        assert.equal((await page.locator('#mi-calc-btc').innerText()).trim(), '1,309,030,000,000 BTC');
        assert.equal((await page.locator('#mi-calc-value').innerText()).trim(), '$130,903,000,000,000,000.00');
        assert.equal(await page.locator('#mi-calc-quote').innerText(), '$100,000.00');
        assert(await page.locator('#mi-calc-first-note').isVisible());
        assert.match(await page.locator('#mi-calc-result').innerText(), /illustrative value/);
        for (const id of ['mi-calc-gain', 'mi-calc-return']) assert.match(await page.locator('#' + id).innerText(), /\d/);
      });
      await checkLayout(page, result, 'cycles-2009-maximum');
      await capture(page, result, 'cycles-2009-maximum-test');
      if (width === 1363) await check(result, 'Every chart preview has static social metadata and opens the exact chart', async () => {
        const otherTab = await context.newPage();
        try {
          for (const chart of shareCharts) {
            const markup = await (await context.request.get(new URL(chart.landing, baseURL).href)).text();
            const metadata = await page.evaluate(html => {
              const doc = new DOMParser().parseFromString(html, 'text/html');
              const meta = prop => doc.querySelector('meta[property="' + prop + '"]')?.content;
              return { title:meta('og:title'), image:meta('og:image'), url:meta('og:url'), twitter:doc.querySelector('meta[name="twitter:card"]')?.content,
                imageAlt:meta('og:image:alt'), destination:doc.getElementById('open-chart')?.getAttribute('href') };
            }, markup);
            assert.equal(metadata.title, chart.title + ' | TREE Market Insights');
            assert.equal(metadata.image, chart.imageUrl);
            assert.equal(metadata.url, chart.url);
            assert.equal(metadata.destination, chart.chart);
            assert(metadata.imageAlt.includes(chart.title));
            assert.equal(metadata.twitter, 'summary_large_image');
            await otherTab.goto(new URL(chart.landing, baseURL).href, { waitUntil:'commit' });
            await otherTab.waitForURL(new URL(chart.chart, baseURL).href);
            if (chart.category === 'Price Chart') {
              await otherTab.waitForSelector('[data-price-asset="' + chart.ticker + '"][aria-pressed="true"]');
            } else {
              const key = new URLSearchParams(chart.chart.split('?')[1].split('#')[0]).get('sentiment');
              await otherTab.waitForSelector('[data-sentiment-asset="' + key + '"][aria-pressed="true"]');
            }
          }
        } finally { await otherTab.close(); }
      });
      assert.deepEqual(result.consoleErrors, [], 'Owned JavaScript emitted errors');
      assert.deepEqual(result.networkViolations, [], 'Unexpected non-read-only network request');
      result.cases.push('No owned JavaScript errors or non-read-only requests');
      result.passed = true;
    } catch (error) {
      result.error = error.stack || String(error);
      await capture(page, result, 'failure-test').catch(captureError => { result.screenshotError = captureError.message; });
    } finally {
      await context.close();
    }
  }
} catch (error) {
  report.error = error.stack || String(error);
} finally {
  await browser?.close();
  report.completedAt = new Date().toISOString();
  report.passed = !report.error && report.results.length === widths.length && report.results.every(result => result.passed);
  await fs.writeFile(path.join(output, 'market-insights-browser-checks.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ baseURL, passed: report.passed, results: report.results.map(({ width, passed, cases, error }) => ({ width, passed, cases: cases.length, error })), report: '.netlify/market-insights-browser-checks.json' }, null, 2));
  if (!report.passed) process.exitCode = 1;
}
