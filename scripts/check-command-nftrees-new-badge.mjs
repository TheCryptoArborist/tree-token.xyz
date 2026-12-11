import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const directory='.netlify/command-nftrees-new-badge';
const state=JSON.parse(await fs.readFile(`${directory}/state.json`,'utf8'));
const origin=process.env.GROVE_CHECK_ORIGIN || `https://${state.id}--tree-token.netlify.app`;
const browser=await chromium.launch({headless:true});
const checks={homepageLink:false,commandLink:false,besideProfileStudio:false,mobileLayout:false,destination:false,newBadge:false,reducedMotion:false};
try {
 for(const width of [320,390,1280]) {
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  const home=page.locator('.home-nftree-actions a').filter({hasText:'View My NFTrees'});
  await home.waitFor({state:'visible'});assert.equal(await home.count(),1);assert.equal(await home.getAttribute('href'),'https://nftree.net/grove');
  await home.scrollIntoViewIfNeeded();assert(await home.isVisible());
  const badge=home.locator('.home-nftrees-new');assert.equal(await badge.innerText(),'NEW');
  assert.equal(await badge.locator('svg').count(),1);
  assert.equal(await badge.evaluate(el=>getComputedStyle(el).animationName),'nftrees-new-glow');
  const badgeBox=await badge.boundingBox();const labelBox=await home.locator(':scope > span:last-child').boundingBox();
  assert(badgeBox.x+badgeBox.width<=labelBox.x);checks.newBadge=true;
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await badge.evaluate(el=>getComputedStyle(el).animationName),'none');checks.reducedMotion=true;
  await page.emulateMedia({reducedMotion:'no-preference'});
  const box=await home.boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);
  await page.screenshot({path:`${directory}/home-${width}.png`});checks.homepageLink=true;
  await page.goto(origin+'/dapp/',{waitUntil:'domcontentloaded'});
  const link=page.locator('.command-nftrees-link');
  assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),'https://nftree.net/grove');
  assert(await link.evaluate(el=>el.previousElementSibling.textContent.includes('Profile Studio')));
  await link.scrollIntoViewIfNeeded();assert(await link.isVisible());
  const commandBadge=link.locator('.command-nftrees-new');assert.equal(await commandBadge.innerText(),'NEW');
  assert.equal(await commandBadge.evaluate(el=>getComputedStyle(el).animationName),'nftrees-new-glow');
  const cb=await commandBadge.boundingBox(),lb=await link.locator('b').boundingBox();assert(cb.x+cb.width<=lb.x);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await commandBadge.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const pos=await link.boundingBox();assert(pos.x>=0&&pos.x+pos.width<=width+1);
  await page.screenshot({path:`${directory}/command-${width}.png`});
  checks.commandLink=true;checks.besideProfileStudio=true;checks.mobileLayout=true;
  await page.close();
 }
 const response=await fetch('https://nftree.net/grove');assert(response.ok);assert((await response.text()).includes('grove-title-art'));checks.destination=true;
 const review={validated:true,candidateId:state.id,sourceCommit:state.sourceCommit,origin,checkedAt:new Date().toISOString(),viewportWidths:[320,390,1280],checks};
 await fs.writeFile(`${directory}/${process.env.GROVE_CHECK_ORIGIN ? 'canonical-review' : 'browser-review'}.json`,JSON.stringify(review,null,2));console.log(JSON.stringify(review));
} finally {await browser.close();}
