/**
 * Static receipt layout acceptance, isolated from the deployed application.
 * Exact candidate render functions generate labeled HTML from recorded evidence.
 * Chromium receives only that static HTML and unchanged CSS over loopback HTTP.
 * No app/controller JavaScript executes in the page, and no wallet, RPC,
 * reconciliation, signature, simulation, or submission is performed here.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SOURCE = '059f0f06a16d2010179d661cb9c8569de7433e20';
const BRANCH = 'refs/heads/verify/tree-receipt-layout';
const PLAYWRIGHT_VERSION = '1.65.2';
const CI_FILES = ['.github/workflows/tree-receipt-layout.yml', 'scripts/verify-tree-receipt-layout.mjs'];
const SOURCE_HASHES = Object.freeze({
  'dapp/swap-preview/app.js': '1b625ee15820024bac8afb6777e03272bea50113e99a565ff907a1606b3ed43c',
  'dapp/swap-preview/index.html': 'd0fff4720c1bbd38a5652958526625f383eba3de5ff424f256b188e23752f4ea',
  'dapp/swap-preview/styles.css': 'd334a5da707d3750f7b2e79f1d364d7a986375422f8c27db7c86707a88046f54',
  'dapp/tree-swap-test.js': 'cf2d3c90279b27f473406ba82c4890bdcfedf8c64a5e4a52d839871f92bacf23',
  'dapp/tree-swap-receipt.js': 'c128e6cf4ffe8e487ae4b8b7e1d9849e88e18d299792e9ec71c01bf8dd1bbf83',
  'dapp/tree-split-transaction.js': '502be60184de75ebfa9e2a433244d72773ceb12e807df28716fe8c236012b0b7',
  'dapp/tree-gas-routing.js': '84b41a76d7e563a77f700f1514780a27a2c6445c942a20234734af0169fc4ff2',
  'tests/tree-swap-preview-ui.test.mjs': 'fbbd43bc708757bc08938a20560a1c9abf0393bb7f8cff30ad8baf6380c8a5f7',
  'docs/tree-live-buy-mainnet-receipt-20261206.json': '14edec3f485e65f15ed608cf65bb92db68394e68ebe717623663708fb10d1b26',
  'docs/tree-live-buy-onchain-audit-20261206.json': '014b55286ab03886e35aa44d2e0bb36e230a37874041deb2109c184e3d03341d',
  'docs/tree-buy-wallet-test-validation-ci-20261206.json': 'a44236648c56765495423e3896206c250ab843ab93c75757019b4cb376a1e371',
});
const args = process.argv.slice(2);
const fixtureOnly = args.includes('--fixture-only');
const outIndex = args.indexOf('--out');
assert(outIndex < 0 || (args[outIndex + 1] && !args[outIndex + 1].startsWith('--')), 'Missing --out directory.');
const OUTPUT = path.resolve(outIndex < 0 ? path.join(ROOT, '.netlify/tree-receipt-layout') : args[outIndex + 1]);
const allowedArgs = new Set(['--fixture-only', '--out', ...(outIndex < 0 ? [] : [args[outIndex + 1]])]);
assert(args.every(arg => allowedArgs.has(arg)), 'Unsupported layout argument.');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (...options) => execFileSync('git', options, { cwd: ROOT, encoding: 'utf8' }).trim();
const sourceBytes = new Map();
const report = {
  schemaVersion: 1, classification: 'STATIC_RECEIPT_LAYOUT_FIXTURE',
  candidateSourceCommit: SOURCE, verificationCommit: git('rev-parse', 'HEAD'),
  collectedAt: new Date().toISOString(), sourceHashes: SOURCE_HASHES,
  testScriptSHA256: sha256(await readFile(fileURLToPath(import.meta.url))),
  fixtureGenerationPassed: false, layoutAssertionsRun: false, success: false,
  browser: null, cases: [], networkRequests: [],
  walletConnected: false, signed: false, submitted: false, liveReconciliationPerformed: false,
  limitations: [
    'This is a static layout fixture, not a deployed-page or new-transaction confirmation.',
    'Receipt markup comes from the exact candidate renderTestState function and recorded finalized buy evidence.',
    'The original swap-card nesting and CSS are retained. Fixture labels and disabled receipt controls are test-only.',
    'No application script executes in Chromium. Actual refresh behavior is covered by automated UI/controller tests.',
    'DEX Screener indexing is not tested or asserted here. Links are checked as text and destinations only.',
  ],
};
await mkdir(OUTPUT, { recursive: true });
let browser, server;
try {
  assert.equal(process.env.TREE_RECEIPT_LAYOUT_SOURCE || SOURCE, SOURCE, 'Unexpected candidate source pin.');
  if (process.env.GITHUB_ACTIONS === 'true') assert.equal(process.env.GITHUB_REF, BRANCH, 'Wrong verification branch.');
  execFileSync('git', ['merge-base', '--is-ancestor', SOURCE, 'HEAD'], { cwd: ROOT });
  const changed = git('diff', '--name-only', SOURCE, 'HEAD').split('\n').filter(Boolean);
  const working = git('diff', '--name-only', 'HEAD').split('\n').filter(Boolean);
  for (const file of [...changed, ...working]) assert(CI_FILES.includes(file), `Candidate source changed: ${file}`);
  for (const [file, expected] of Object.entries(SOURCE_HASHES)) {
    const bytes = await readFile(path.join(ROOT, file));
    assert.equal(sha256(bytes), expected, `Source hash mismatch: ${file}`);
    assert(bytes.equals(execFileSync('git', ['show', `${SOURCE}:${file}`], { cwd: ROOT })), `Candidate byte mismatch: ${file}`);
    sourceBytes.set(file, bytes);
  }
  report.sourceBindingPassed = true;

  const { verifyTreeSwapReceiptPools } = await import(new URL('../dapp/tree-swap-receipt.js', import.meta.url));
  const { readPending, TREE_WALLET_TEST_BUY_EXECUTION, TREE_WALLET_TEST_POLICY } =
    await import(new URL('../dapp/tree-swap-test.js', import.meta.url));
  const parsed = file => JSON.parse(sourceBytes.get(file).toString('utf8'));
  const live = parsed('docs/tree-live-buy-mainnet-receipt-20261206.json');
  const audit = parsed('docs/tree-live-buy-onchain-audit-20261206.json');
  const reference = parsed('docs/tree-buy-wallet-test-validation-ci-20261206.json');
  const proof = verifyTreeSwapReceiptPools({ core: live.transaction.Transaction, owner: audit.owner, plan: reference.review.plan });
  const cetus = proof.pools.find(pool => pool.venue === 'cetus');
  const legacyReceipt = { status: 'confirmed', digest: audit.digest, owner: audit.owner,
    amountIn: audit.amountIn, amountOut: audit.amountOut, minAmountOut: audit.minimumOut, gasCost: audit.gas.net,
    checkpoint: audit.checkpoint, timestamp: audit.timestamp,
    cetus: { poolId: cetus.poolId, eventCount: 1, amountIn: cetus.amountIn, amountOut: cetus.amountOut } };
  const legacyRecord = { schemaVersion: 1, kind: TREE_WALLET_TEST_BUY_EXECUTION.id,
    origin: 'https://tree-token.xyz', chain: 'sui:mainnet', owner: audit.owner, digest: audit.digest,
    bytesSHA256: sha256(Buffer.from(live.transaction.Transaction.bcs.base64, 'base64')),
    plan: reference.review.plan, baselineAmountOut: reference.quote.baselineAmountOut,
    policy: TREE_WALLET_TEST_POLICY, execution: TREE_WALLET_TEST_BUY_EXECUTION,
    createdAt: audit.timestamp, submittedAt: audit.timestamp, status: 'confirmed', receipt: legacyReceipt };
  const completeRecord = structuredClone(legacyRecord);
  completeRecord.receipt.poolVerification = proof;
  for (const record of [legacyRecord, completeRecord]) readPending({ getItem: () => JSON.stringify(record) });
  report.recordedBuyDigest = audit.digest;
  report.recordedEvidenceVerificationPassed = true;

  // This DOM executes presentation code only. Promises/timers are inert and
  // import-capable wallet/controller initialization is unavailable at this origin.
  class Element {
    constructor(tag) { this.tagName = tag; this.children = []; this.attributes = {}; this.dataset = {}; this.style = {};
      this.hidden = false; this.disabled = false; this.className = ''; this.value = ''; this.text = ''; }
    set textContent(value) { this.text = String(value); this.children = []; }
    get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = children; this.text = ''; }
    setAttribute(key, value) { this.attributes[key] = value; }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener() {}
    querySelectorAll() { return []; }
  }
  const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  function serialize(element) {
    const attributes = { ...element.attributes };
    delete attributes.hidden; delete attributes.disabled;
    if (element.hidden) attributes.hidden = '';
    if (element.disabled) attributes.disabled = '';
    if (element.className) attributes.class = element.className;
    for (const key of ['href', 'target', 'rel']) if (element[key]) attributes[key] = element[key];
    return `<${element.tagName}${Object.entries(attributes).map(([key, value]) => ` ${key}="${escape(value)}"`).join('')}>${escape(element.text)}${element.children.map(serialize).join('')}</${element.tagName}>`;
  }
  const html = sourceBytes.get('dapp/swap-preview/index.html').toString('utf8');
  const app = sourceBytes.get('dapp/swap-preview/app.js').toString('utf8');
  const css = sourceBytes.get('dapp/swap-preview/styles.css').toString('utf8');
  const documents = new Map();
  for (const [name, record] of [['complete', completeRecord], ['legacy', legacyRecord]]) {
    const nodes = Object.fromEntries([...html.matchAll(/<(\w+)([^<>]*\bid="([^"]+)"[^<>]*)>/g)].map(match => {
      const element = new Element(match[1]);
      for (const attr of match[2].matchAll(/([\w-]+)="([^"]*)"/g)) element.attributes[attr[1]] = attr[2];
      element.className = element.attributes.class || ''; element.value = element.attributes.value || '';
      element.hidden = /\bhidden\b/.test(match[2]); element.disabled = /\bdisabled\b/.test(match[2]);
      return [match[3], element];
    }));
    const context = vm.createContext({ document: { createElement: tag => new Element(tag), getElementById: id => nodes[id] },
      window: { location: { origin: 'http://127.0.0.1', search: '?test=buy-1-sui' },
        setTimeout() {}, clearTimeout() {}, setInterval() {}, addEventListener() {} },
      fetch: () => new Promise(() => {}), AbortController, URLSearchParams, structuredClone, console, Date, BigInt, Number, Set, Map });
    vm.runInContext(app, context, { timeout: 1000 });
    context.fixtureRecord = structuredClone(record);
    vm.runInContext(`state.loading = false; state.testPending = fixtureRecord; state.testReceipt = fixtureRecord.receipt;
      state.testPhase = 'confirmed'; renderTestState();`, context, { timeout: 1000 });
    assert.equal(nodes.checkSwapButton.hidden, name === 'complete');
    assert.equal(nodes.checkSwapButton.disabled, true, 'The local fixture must not enable reconciliation.');
    assert.equal(nodes.testDigest.textContent, audit.digest);
    nodes.copyDigestButton.disabled = true; nodes.copyDigestButton.textContent = 'Copy digest';
    let receipt = html.match(/<section id="testAttempt"[\s\S]*?<\/section>/)?.[0];
    assert(receipt, 'Missing original receipt wrapper.');
    receipt = receipt.replace(/(<section id="testAttempt"[^>]*?)\s+hidden(?=>)/, '$1')
      .replace('<div id="receiptDetails"></div>', `<div id="receiptDetails">${nodes.receiptDetails.children.map(serialize).join('')}</div>`)
      .replace(/<code id="testDigest"[^>]*><\/code>/, serialize(nodes.testDigest))
      .replace(/<button id="copyDigestButton"[\s\S]*?<\/button>/, serialize(nodes.copyDigestButton))
      .replace(/<button id="checkSwapButton"[\s\S]*?<\/button>/, serialize(nodes.checkSwapButton))
      .replace(/<a id="transactionLink"[^>]*>[\s\S]*?<\/a>/, serialize(Object.assign(nodes.transactionLink, { text: 'View transaction ↗' })))
      .replace(/(<p id="indexingNote"[^>]*?)\s+hidden(?=>)/, '$1');
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'"><title>Controlled fixture — ${name} receipt layout</title><style id="candidate-css">${css}</style></head><body><main><p class="eyebrow">TREE receipt layout · ${name}</p><section class="swap-card" id="fixtureCapture"><aside class="warnings" id="fixtureLabel"><strong>Controlled fixture — not a new transaction</strong><br>Recorded 1 SUI buy. Layout only; no live network, wallet, signing, or submission.</aside><p class="status" id="fixtureStatus" data-tone="${escape(nodes.testStatus.dataset.tone)}">${escape(nodes.testStatus.textContent)}</p>${receipt}<p class="preview-note">Receipt controls are disabled in this static fixture. Read-only refresh behavior is covered by automated UI/controller tests.</p></section><p class="preview-note">Candidate source ${SOURCE}. This is a labeled layout fixture, not the deployed page.</p></main></body></html>`;
    assert(!/<script\b/i.test(document));
    documents.set(`/${name}.html`, document);
    await writeFile(path.join(OUTPUT, `${name}.html`), document);
  }
  report.fixtureGenerationPassed = true;
  report.fixtureSHA256 = Object.fromEntries([...documents].map(([route, document]) => [route, sha256(document)]));
  if (fixtureOnly) {
    report.fixtureOnly = true;
    report.success = null;
    console.log('Source binding and static fixture generation passed. Browser layout checks were not run.');
  } else {
    assert(process.env.TREE_RECEIPT_PLAYWRIGHT_MODULE, 'Provide the isolated Playwright index.mjs path.');
    const modulePath = path.resolve(process.env.TREE_RECEIPT_PLAYWRIGHT_MODULE);
    const packageInfo = JSON.parse(await readFile(path.join(path.dirname(modulePath), 'package.json'), 'utf8'));
    assert.equal(packageInfo.name, 'playwright'); assert.equal(packageInfo.version, PLAYWRIGHT_VERSION);
    const { chromium } = await import(pathToFileURL(modulePath));
    server = createServer((request, response) => {
      if (request.method !== 'GET' || !documents.has(request.url)) { response.writeHead(404); response.end(); return; }
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(documents.get(request.url));
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ headless: true });
    report.browser = { playwright: packageInfo.version, chromium: browser.version() };
    report.layoutAssertionsRun = true;
    for (const width of [375, 1200]) {
      for (const name of ['complete', 'legacy']) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
        const denied = [], pageErrors = [], consoleErrors = [];
        await context.route('**/*', async route => {
          const request = route.request(), url = new URL(request.url());
          const allowed = request.method() === 'GET' && url.origin === origin && url.pathname === `/${name}.html`
            && !url.search && request.resourceType() === 'document';
          report.networkRequests.push({ case: `${name}-${width}`, method: request.method(), url: request.url(), allowed });
          if (!allowed) { denied.push(request.url()); await route.abort('blockedbyclient'); }
          else await route.continue();
        });
        const page = await context.newPage();
        page.on('pageerror', error => pageErrors.push(error.message));
        page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
        await page.goto(`${origin}/${name}.html`, { waitUntil: 'networkidle' });
        const measured = await page.evaluate(() => {
          const width = window.innerWidth;
          const visible = [...document.querySelectorAll('body *')].filter(element => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
          });
          const overflowing = visible.filter(element => {
            const rect = element.getBoundingClientRect(); return rect.left < -1 || rect.right > width + 1;
          }).map(element => ({ tag: element.tagName, id: element.id, class: element.className }));
          const textOverflow = [...document.querySelectorAll('.receipt-pool-amount,.summary-grid dd,.transaction-digest,.receipt-actions,.indexing-links')]
            .filter(element => element.scrollWidth > element.clientWidth + 1).map(element => ({ class: element.className, text: element.textContent }));
          const check = document.getElementById('checkSwapButton');
          return { viewportWidth: width, documentWidth: document.documentElement.scrollWidth,
            horizontalOverflow: document.documentElement.scrollWidth - width, overflowing, textOverflow,
            originalNesting: Boolean(document.querySelector('main > .swap-card > .test-attempt > #receiptDetails')),
            candidateCSS: document.getElementById('candidate-css').textContent,
            label: document.getElementById('fixtureLabel').textContent,
            status: document.getElementById('fixtureStatus').textContent,
            receiptText: document.getElementById('receiptDetails').textContent,
            digest: document.getElementById('testDigest').textContent,
            pools: [...document.querySelectorAll('.receipt-pool')].map(element => ({
              name: element.querySelector('.receipt-pool-heading a').textContent,
              href: element.querySelector('.receipt-pool-heading a').href,
              amount: element.querySelector('.receipt-pool-amount').textContent,
              verified: element.querySelector('.receipt-pool-state').textContent,
            })),
            refresh: { text: check.textContent, hidden: check.hidden, disabled: check.disabled },
            indexingText: document.getElementById('indexingNote').textContent,
            dexLinks: [...document.querySelectorAll('.indexing-links a')].map(element => ({ label: element.textContent, href: element.href, rel: element.rel })),
            transactionLink: document.getElementById('transactionLink').href,
            scripts: document.scripts.length,
            enabledButtons: [...document.querySelectorAll('button')].filter(element => !element.disabled).length,
            forbiddenControls: document.querySelectorAll('#walletButton,#approveSwapButton,#simulateButton,#testReview').length,
            walletPresent: Boolean(window.currentWallet || window.currentAccount || window.openWalletManager),
          };
        });
        const cssHash = sha256(measured.candidateCSS); delete measured.candidateCSS;
        const screenshots = [`${name}-${width}-page.png`, `${name}-${width}-receipt.png`];
        await page.screenshot({ path: path.join(OUTPUT, screenshots[0]), fullPage: true });
        await page.locator('#fixtureCapture').screenshot({ path: path.join(OUTPUT, screenshots[1]) });
        const result = { scenario: name, width, ...measured, cssSHA256: cssHash, deniedRequests: denied,
          pageErrors, consoleErrors, screenshots, passed: false };
        report.cases.push(result);
        assert.equal(cssHash, SOURCE_HASHES['dapp/swap-preview/styles.css']);
        assert.equal(measured.originalNesting, true);
        assert.match(measured.label, /Controlled fixture — not a new transaction/);
        assert(measured.horizontalOverflow <= 0, 'The receipt page exceeds the viewport width.');
        assert.deepEqual(measured.overflowing, []); assert.deepEqual(measured.textOverflow, []);
        assert.equal(measured.scripts, 0); assert.equal(measured.enabledButtons, 0); assert.equal(measured.forbiddenControls, 0);
        assert.equal(measured.walletPresent, false); assert.deepEqual(denied, []); assert.deepEqual(pageErrors, []); assert.deepEqual(consoleErrors, []);
        assert.equal(measured.digest, audit.digest);
        assert.equal(measured.transactionLink, `https://suiscan.xyz/mainnet/tx/${audit.digest}`);
        assert.match(measured.indexingText, /DEX Screener indexing is not checked automatically/);
        assert.deepEqual(measured.dexLinks.map(link => link.href), [proof.pools[0], proof.pools[3]].map(pool => `https://dexscreener.com/sui/${pool.poolId}`));
        assert(measured.dexLinks.every(link => link.rel.includes('noopener') && link.rel.includes('noreferrer')));
        if (name === 'complete') {
          assert.equal(measured.pools.length, 4); assert.equal(measured.refresh.hidden, true);
          assert.deepEqual(measured.pools.map(pool => pool.name), ['Cetus ↗', 'SuiDEX V2 ↗', 'SuiDEX V3 ↗', 'Turbos ↗']);
          assert.deepEqual(measured.pools.map(pool => pool.amount), ['0.05 SUI → 1,854.089305 TREE', '0.85 SUI → 31,704.951027 TREE',
            '0.05 SUI → 1,863.294806 TREE', '0.05 SUI → 1,828.601165 TREE']);
          assert.deepEqual(measured.pools.map(pool => pool.href), proof.pools.map(pool => `https://suiscan.xyz/mainnet/object/${pool.poolId}`));
          assert(measured.pools.every(pool => pool.verified === 'Verified on-chain'));
          assert.match(measured.receiptText, /4 of 4 verified/);
        } else {
          assert.equal(measured.pools.length, 0); assert.equal(measured.refresh.hidden, false); assert.equal(measured.refresh.disabled, true);
          assert.equal(measured.refresh.text, 'Check all pool activity');
          assert.match(measured.receiptText, /This saved receipt checked Cetus activity/);
          assert.match(measured.receiptText, /This only reads the existing transaction; no wallet approval or new swap is needed/);
          assert.doesNotMatch(measured.receiptText, /4 of 4 verified/);
          assert.doesNotMatch(measured.status, /all four required pools were verified/);
        }
        result.passed = true;
        await context.close();
        console.log(`${name} at ${width}px: receipt content, containment, honest links and disabled controls passed.`);
      }
    }
    report.success = true;
  }
} catch (error) {
  report.success = false; report.error = error.stack || String(error);
  throw error;
} finally {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  report.completedAt = new Date().toISOString();
  await writeFile(path.join(OUTPUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
