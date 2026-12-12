// Local browser + persisted SQL rehearsal. No deploys or real wallet sessions.
import {gunzipSync} from 'node:zlib';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const mode=process.argv[2]||'desktop';assert(['desktop','mobile','controller'].includes(mode));const port={desktop:4333,mobile:4340,controller:4341}[mode];
const database=fs.mkdtempSync(path.join(os.tmpdir(),'canopy-winner-review-')),origin='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['scripts/canopy-crown/preview-server.mjs'],{env:{...process.env,CROWN_PORT:String(port),CROWN_DATABASE:database,CROWN_RECORDED_GAME:'1'},stdio:['ignore','pipe','pipe']});
let browser;
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Preview startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('Fixture preview')){clearTimeout(timer);resolve();}});server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});server.stderr.on('data',d=>process.stderr.write(d));});
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:mode==='mobile'?{width:390,height:844}:{width:1440,height:1000},hasTouch:mode==='mobile'}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{localStorage.setItem('treeforce89_mobile_visual_guide_v2','1');window.testPad=null;Object.defineProperty(navigator,'getGamepads',{value:()=>window.testPad?[window.testPad]:[]});});
 console.log('Opening preview');await page.goto(origin);await page.getByText('Review preview ready.',{exact:false}).waitFor();
 const receipts=[];await page.route('**/api/canopy-crown?action=evidence',async route=>{receipts.push(route.request().postDataJSON());if(receipts.length===1)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'test-save-unavailable'})});return route.continue();});
 await page.locator('#play-actual').click();
 console.log('Starting embedded game');
 const gameFrame=page.frameLocator('#actual-game');
 await gameFrame.locator('canvas').waitFor().catch(async e=>{console.error(await page.locator('#actual-game-status').innerText());console.error(await gameFrame.locator('body').innerText());console.error(errors);throw e;});
 await page.waitForTimeout(1500);
 if(mode==='mobile'){
  await gameFrame.getByRole('button',{name:'Auto Fire',exact:true}).tap();
  const fire=gameFrame.getByRole('button',{name:'Fire',exact:true});await fire.scrollIntoViewIfNeeded();const box=await fire.boundingBox(),cdp=await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:box.x+box.width/2,y:box.y+box.height/2}]});await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
  await gameFrame.locator('canvas').scrollIntoViewIfNeeded();const canvas=await gameFrame.locator('canvas').boundingBox();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:canvas.x+canvas.width*.5,y:canvas.y+canvas.height*.5}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:canvas.x+canvas.width*.3,y:canvas.y+canvas.height*.5}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else if(mode==='controller'){
  const frame=await (await page.locator('#actual-game').elementHandle()).contentFrame();
  const pad=(axis,buttons)=>frame.evaluate(({axis,buttons})=>{window.testPad={connected:true,axes:[axis,0],buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))};},{axis,buttons});
  await pad(-1,[0]);await page.waitForTimeout(500);await pad(1,[0]);await page.waitForTimeout(500);await pad(0,[]);await page.waitForTimeout(100);await pad(0,[9]);await page.waitForTimeout(150);await pad(0,[]);await page.waitForTimeout(200);await pad(0,[9]);await page.waitForTimeout(150);await pad(0,[]);await page.waitForTimeout(150);await pad(0,[0]);await page.waitForTimeout(500);await frame.evaluate(()=>window.testPad=null);
 }else{await gameFrame.locator('canvas').click({position:{x:240,y:300}});await page.keyboard.down('z');}

 await page.screenshot({path:'/tmp/recorded-game-start.png'});
 console.log('Waiting for completed attempt');
 await page.getByRole('button',{name:'Retry saving attempt',exact:true}).waitFor({timeout:130000}).catch(async e=>{await page.screenshot({path:'/tmp/recorded-game-timeout.png'});console.error(await gameFrame.locator('body').innerText());console.error(errors);throw e;});await page.getByRole('button',{name:'Retry saving attempt',exact:true}).click();
 await page.locator('#actual-game-status').filter({hasText:'Attempt saved'}).waitFor({timeout:130000});
 assert.equal(receipts.length,2);assert.deepEqual(receipts[0],receipts[1]);
 const recorded=JSON.parse(gunzipSync(Buffer.from(receipts[0].evidence.payload,'base64')));const inputTypes=[...new Set(recorded.inputs.map(r=>r.event.type))];if(mode==='mobile'){assert(inputTypes.includes('touchbar'));assert(inputTypes.includes('pointer'));}if(mode==='controller'){assert(inputTypes.includes('pad'));assert(inputTypes.includes('pause'));assert(recorded.inputs.some(r=>r.event.type==='pad'&&r.event.axes===null));}
 const savedText=await page.locator('#actual-game-status').innerText();
 await page.locator('#identity').selectOption('organizer');
 const button=page.getByRole('button',{name:'Verify score',exact:true}).last();await button.waitFor();
 const sent=page.waitForRequest(r=>r.url().includes('action=verify-score'));
 console.log('Checking saved score');await button.click();const body=(await sent).postDataJSON();assert.deepEqual(Object.keys(body).sort(),['expectedVersion','runId']);
 await page.getByText(/^Score matched:/).waitFor();
 assert(await page.getByRole('button',{name:'Approve run',exact:true}).last().isDisabled());
 console.log('Reloading result');await page.reload();await page.getByText('Review preview ready.',{exact:false}).waitFor();await page.locator('#identity').selectOption('organizer');
 await page.getByText(/^Score matched:/).waitFor();
 assert(await page.getByRole('button',{name:'Verify score',exact:true}).last().isDisabled());assert.deepEqual(errors,[]);
 const report={date:'2026-12-07',mode,inputTypes,scope:'Normal event page and embedded game with persisted PGlite SQL fixture',organizerOnlyButton:true,retriedSameEvidence:true,requestFields:Object.keys(body).sort(),savedText,matchedText:await page.getByText(/^Score matched:/).innerText(),persistedAcrossReload:true,approvalRemainsDisabled:true,errors};
 fs.writeFileSync('docs/canopy-crown/recorded-game-'+mode+'-20261207.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>server.exitCode!==null?resolve():server.once('exit',resolve));fs.rmSync(database,{recursive:true,force:true});}
