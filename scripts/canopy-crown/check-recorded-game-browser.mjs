// Local browser + persisted SQL rehearsal. No deploys or real wallet sessions.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const database=fs.mkdtempSync(path.join(os.tmpdir(),'canopy-winner-review-')),origin='http://127.0.0.1:4333';
const server=spawn(process.execPath,['scripts/canopy-crown/preview-server.mjs'],{env:{...process.env,CROWN_PORT:'4333',CROWN_DATABASE:database,CROWN_RECORDED_GAME:'1'},stdio:['ignore','pipe','pipe']});
let browser;
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Preview startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('Fixture preview')){clearTimeout(timer);resolve();}});server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});server.stderr.on('data',d=>process.stderr.write(d));});
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 console.log('Opening preview');await page.goto(origin);await page.getByText('Review preview ready.',{exact:false}).waitFor();
 const receipts=[];await page.route('**/api/canopy-crown?action=evidence',async route=>{receipts.push(route.request().postDataJSON());if(receipts.length===1)return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'test-save-unavailable'})});return route.continue();});
 await page.locator('#play-actual').click();
 console.log('Starting embedded game');
 const gameFrame=page.frameLocator('#actual-game');
 await gameFrame.locator('canvas').waitFor().catch(async e=>{console.error(await page.locator('#actual-game-status').innerText());console.error(await gameFrame.locator('body').innerText());console.error(errors);throw e;});
 await gameFrame.locator('canvas').click({position:{x:240,y:300}});await page.keyboard.down('z');
 await page.screenshot({path:'/tmp/recorded-game-start.png'});
 console.log('Waiting for completed attempt');
 await page.getByRole('button',{name:'Retry saving attempt',exact:true}).waitFor({timeout:130000}).catch(async e=>{await page.screenshot({path:'/tmp/recorded-game-timeout.png'});console.error(await gameFrame.locator('body').innerText());console.error(errors);throw e;});await page.getByRole('button',{name:'Retry saving attempt',exact:true}).click();
 await page.locator('#actual-game-status').filter({hasText:'Attempt saved'}).waitFor({timeout:130000});
 assert.equal(receipts.length,2);assert.deepEqual(receipts[0],receipts[1]);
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
 const report={date:'2026-12-07',scope:'Normal event page and embedded game with persisted PGlite SQL fixture',organizerOnlyButton:true,retriedSameEvidence:true,requestFields:Object.keys(body).sort(),savedText,matchedText:await page.getByText(/^Score matched:/).innerText(),persistedAcrossReload:true,approvalRemainsDisabled:true,errors};
 fs.writeFileSync('docs/canopy-crown/recorded-game-browser-20261207.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>server.exitCode!==null?resolve():server.once('exit',resolve));fs.rmSync(database,{recursive:true,force:true});}
