import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const state = JSON.parse(await fs.readFile('.netlify/market-insights-share-card-v2/state.json', 'utf8'));
const origin = process.env.MARKET_CARD_CHECK_ORIGIN || `https://${state.id}--tree-token.netlify.app`;
const browser = await chromium.launch();
const widths = [390, 1280];
try {
  for (const width of widths) {
    const page = await browser.newPage({viewport:{width,height:800}});
    const response = await page.goto(origin + '/market-insights/', {waitUntil:'domcontentloaded'});
    assert.equal(response.status(), 200);
    assert(await page.getByRole('heading', {name:'Crypto Market Insights', exact:true}).isVisible());
    const tag = (attr, name) => page.locator(`head meta[${attr}="${name}"]`).getAttribute('content');
    assert.equal(await tag('name','twitter:card'),'summary_large_image');
    const imagePath = '/market-insights/share-card-v2.jpg';
    const expected = 'https://tree-token.xyz' + imagePath;
    assert.equal(await tag('name','twitter:image'),expected);
    assert.equal(await tag('property','og:image'),expected);
    assert.equal(await tag('property','og:image:width'),'1200');
    assert.equal(await tag('property','og:image:height'),'600');
    const img = await page.goto(origin + imagePath,{waitUntil:'domcontentloaded'});
    assert.equal(img.status(),200);
    assert.match(img.headers()['content-type'],/^image\/jpeg/);
    await page.locator('img').evaluate(el=>el.decode());
    assert.deepEqual(await page.locator('img').evaluate(el=>[el.naturalWidth,el.naturalHeight]),[1200,600]);
    await page.close();
  }
} finally { await browser.close(); }
const review = {validated:true, candidateId:state.id,sourceCommit:state.sourceCommit,origin,checkedAt:new Date().toISOString(),viewportWidths:widths,checks:{dashboard:true,largeCard:true,imageTags:true,imageDecoded:true,imageSize:true}};
await fs.writeFile('.netlify/market-insights-share-card-v2/' + (process.env.MARKET_CARD_CHECK_ORIGIN ? 'canonical-review' : 'browser-review') + '.json', JSON.stringify(review,null,2)+'\n');
console.log(JSON.stringify(review));
