const {chromium}=require(process.env.TREEFORCE_PLAYWRIGHT_MODULE||'playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
const [origin='http://127.0.0.1:4207',out='docs/treeforce89-title-polish/release-checks.json']=process.argv.slice(2);assert(origin==='http://127.0.0.1:4207'||origin==='https://tree-token.xyz'||/^https:\/\/[a-f0-9]{24}--tree-token\.netlify\.app$/.test(origin));
(async()=>{const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});const results=[];try{
for(const [width,height,reducedMotion]of [[1440,900,'no-preference'],[390,844,'no-preference'],[320,568,'reduce'],[844,390,'reduce']]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{if(!['GET','HEAD'].includes(r.request().method()))return r.abort();if(r.request().url().endsWith('/arcade-review-r25.js')){const res=await r.fetch();return r.fulfill({response:res,body:(await res.text()).replace('installDesktopRenderReview(game);','window.__titleGame=game;installDesktopRenderReview(game);')})}return r.continue()});
 await page.goto(origin+'/play/treeforce89/',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Connect Sui wallet'}).waitFor();
 await page.waitForFunction(()=>window.__titleGame?.scene.getScene('title')?.children.list.some(x=>x.scaleX===2.4));
 const state=await page.evaluate(()=>{const g=window.__titleGame,s=g.scene.getScene('title'),hero=s.children.list.find(x=>x.texture?.key==='playerSheet'&&x.scaleX===2.4),canvas=g.canvas.getBoundingClientRect(),panel=document.querySelector('.nftree-home-access');return {ratio:canvas.width/canvas.height,scale:[hero.scaleX,hero.scaleY],moving:s.tweens.isTweening(hero),overflow:document.documentElement.scrollWidth>innerWidth,clipped:panel.scrollHeight>panel.clientHeight+1}});
 assert(Math.abs(state.ratio-2/3)<.002);assert.deepEqual(state.scale,[2.4,2.4]);assert.equal(state.moving,reducedMotion!=='reduce');assert.equal(state.overflow,false);assert.equal(state.clipped,false);
 await page.getByRole('button',{name:'Connect Sui wallet'}).click();await page.locator('.home-wallet-picker').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.locator('.home-wallet-picker').waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);results.push({width,height,reducedMotion,...state,walletPicker:true,errors});await page.close();
}
fs.writeFileSync(out,JSON.stringify({origin,localOnly:origin.startsWith('http:'),payments:false,results},null,2)+'\n');console.log(results);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
