import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const directory='.netlify/my-grove-links';
const state=JSON.parse(await fs.readFile(`${directory}/state.json`,'utf8'));
const origin=process.env.GROVE_CHECK_ORIGIN || `https://${state.id}--tree-token.netlify.app`;
const browser=await chromium.launch({headless:true});
const checks={homepageLink:false,commandLink:false,besideProfileStudio:false,mobileLayout:false,destination:false};
try {
 for(const width of [390,1280]) {
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
  const home=page.locator('.home-nftree-actions a').filter({hasText:'View My NFTrees'});
  await home.waitFor({state:'visible'});assert.equal(await home.count(),1);assert.equal(await home.getAttribute('href'),'https://nftree.net/grove');
  await home.scrollIntoViewIfNeeded();assert(await home.isVisible());
  const box=await home.boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);
  await page.screenshot({path:`${directory}/home-${width}.png`});checks.homepageLink=true;
  await page.goto(origin+'/dapp/',{waitUntil:'domcontentloaded'});
  const link=page.locator('a').filter({hasText:/^♧My NFTrees$|^My NFTrees$/});
  assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),'https://nftree.net/grove');
  assert(await link.evaluate(el=>el.previousElementSibling.textContent.includes('Profile Studio')));
  await link.scrollIntoViewIfNeeded();assert(await link.isVisible());
  const pos=await link.boundingBox();assert(pos.x>=0&&pos.x+pos.width<=width+1);
  await page.screenshot({path:`${directory}/command-${width}.png`});
  checks.commandLink=true;checks.besideProfileStudio=true;checks.mobileLayout=true;
  await page.close();
 }
 const response=await fetch('https://nftree.net/grove');assert(response.ok);assert((await response.text()).includes('My <em>NFTrees</em>'));checks.destination=true;
 const review={validated:true,candidateId:state.id,sourceCommit:state.sourceCommit,origin,checkedAt:new Date().toISOString(),viewportWidths:[390,1280],checks};
 await fs.writeFile(`${directory}/${process.env.GROVE_CHECK_ORIGIN ? 'canonical-review' : 'browser-review'}.json`,JSON.stringify(review,null,2));console.log(JSON.stringify(review));
} finally {await browser.close();}
