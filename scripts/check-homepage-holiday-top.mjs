import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const directory = '.netlify/homepage-holiday-top';
const state = JSON.parse(await fs.readFile(directory + '/state.json', 'utf8'));
const override = process.env.HOLIDAY_CHECK_ORIGIN;
const origin = override || `https://${state.id}--tree-token.netlify.app`;
const viewportWidths = [320, 390, 1280];
const browser = await chromium.launch({ headless: true });
try {
  for (const width of viewportWidths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    const hero = page.locator('main .simple-hero');
    const frame = hero.locator(':scope > .home-holiday-frame');
    const rail = frame.locator(':scope > .home-holiday-top');
    const holly = frame.locator(':scope > .home-holiday-holly');
    await rail.waitFor({ state: 'attached' });
    await holly.waitFor({ state: 'visible' });
    assert.equal(await page.locator('.home-holiday-frame').count(), 1);
    assert.equal(await page.locator('.home-holiday-rail').count(), 1);
    assert.equal(await page.locator('.home-holiday-holly').count(), 1);
    assert.equal(await frame.getAttribute('aria-hidden'), 'true');
    assert.equal(await rail.locator('.home-holiday-bulb:visible').count(), width <= 480 ? 8 : 24);
    const [h, f] = await Promise.all([holly.boundingBox(), hero.boundingBox()]);
    assert(h && f && Math.abs((h.x + h.width / 2) - (f.x + f.width / 2)) < 2);
    assert(Math.abs(h.y - f.y) < 18);
    assert.equal(await frame.evaluate(el => getComputedStyle(el).pointerEvents), 'none');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    for (const [text, href] of [['Buy / Swap TREE', '/dapp/#swap'], ['Earn Rewards', '/dapp/#earn']]) {
      const link = hero.getByRole('link', { name: new RegExp(text) });
      assert.equal(new URL(await link.getAttribute('href'), origin).pathname + new URL(await link.getAttribute('href'), origin).hash, href);
      await link.click({ trial: true });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(await rail.locator('.home-holiday-bulb').first().evaluate(el => getComputedStyle(el).animationName), 'none');
    await page.screenshot({ path: `${directory}/${override ? 'canonical' : 'candidate'}-${width}.png` });
    await page.close();
  }
} finally {
  await browser.close();
}
const checks = { heroOnly: true, centeredHolly: true, accessibleDecoration: true, reducedMotion: true, preservedLinks: true };
const report = { validated: true, candidateId: state.id, sourceCommit: state.sourceCommit, origin, checkedAt: new Date().toISOString(), viewportWidths, checks };
await fs.writeFile(directory + (override ? '/canonical-review.json' : '/browser-review.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
