import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const directory='.netlify/tree-suins-art';
const state=JSON.parse(await fs.readFile(`${directory}/state.json`,'utf8'));
const origin=process.env.GROVE_CHECK_ORIGIN || `https://${state.id}--tree-token.netlify.app`;
const browser=await chromium.launch({headless:true});
const checks={homepageLink:false,commandLink:false,directory:false,arcade:false,mobileLayout:false,destination:false,newBadge:false,reducedMotion:false};
try {
 for(const width of [320,390,1280]) {
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('a[data-tree-community-link]',{state:'attached'});
  assert.equal(await page.locator('a[data-tree-community-link]').getAttribute('href'),'/community/');
  assert.equal(await page.locator('#home-profile-studio').count(),0);
  checks.homepageLink=true;
  await page.goto(origin+'/dapp/',{waitUntil:'domcontentloaded'});
  const link=page.locator('.app-nav a[href="/community/"]');
  await link.waitFor({state:'visible'});
  await link.scrollIntoViewIfNeeded();const box=await link.boundingBox();assert(box.x>=0 && box.x+box.width<=width+1);
  assert.equal(await link.locator('.command-nftrees-new').innerText(),'NEW');
  assert.equal(await link.evaluate(e=>e.previousElementSibling.href),'https://nftree.net/grove');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await link.locator('.command-nftrees-new').evaluate(e=>getComputedStyle(e).animationName),'none');
  await page.screenshot({path:directory+'/command-'+width+'.png'});
  checks.commandLink=checks.newBadge=checks.reducedMotion=true;
  await page.goto(origin+'/play/',{waitUntil:'domcontentloaded'});
  await page.locator('#arcade-signin-entry a[href="/community/"]').waitFor({state:'attached'});
  checks.arcade=true;
  await page.goto(origin+'/community/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#stats').textContent.includes('listed'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  assert.equal(await page.locator('.cover').getAttribute('src'),'/community/tree-cover.jpg');
  assert.equal(await page.locator('.brand img').getAttribute('src'),'/assets/tree-token-logo-official.webp');
  assert.equal(await page.locator('.avatar').getAttribute('src'),'/community/tree-avatar.jpg');
  assert(await page.locator('header nav').isVisible());
  checks.branding=true;
  await page.fill('#search','missing-name-no-match');
  assert.equal(await page.locator('#people > *').count(),0);
  await page.fill('#search','');
  await page.screenshot({path:directory+'/community-'+width+'.png',fullPage:true});
  checks.directory=checks.mobileLayout=true;
  await page.close();
 }
 const response=await fetch('https://nftree.net/grove');assert(response.ok);assert((await response.text()).includes('grove-title-art'));checks.destination=true;
 const review={validated:true,candidateId:state.id,sourceCommit:state.sourceCommit,origin,checkedAt:new Date().toISOString(),viewportWidths:[320,390,1280],checks};
 await fs.writeFile(`${directory}/${process.env.GROVE_CHECK_ORIGIN ? 'canonical-review' : 'browser-review'}.json`,JSON.stringify(review,null,2));console.log(JSON.stringify(review));
} finally {await browser.close();}
