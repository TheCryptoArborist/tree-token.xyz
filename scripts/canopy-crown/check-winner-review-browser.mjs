// Local browser + persisted SQL rehearsal. No deploys or real wallet sessions.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const database=fs.mkdtempSync(path.join(os.tmpdir(),'canopy-winner-review-')),origin='http://127.0.0.1:4331';
const server=spawn(process.execPath,['scripts/canopy-crown/preview-server.mjs'],{env:{...process.env,CROWN_PORT:'4331',CROWN_DATABASE:database,CROWN_WINNER_REVIEW:'1'},stdio:['ignore','pipe','pipe']});
let browser;
try{
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Preview startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('Fixture preview')){clearTimeout(timer);resolve();}});server.once('exit',code=>{clearTimeout(timer);reject(Error('Preview exited '+code));});server.stderr.on('data',d=>process.stderr.write(d));});
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
 console.log('Opening preview');await page.goto(origin);await page.getByText('Review preview ready.',{exact:false}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Verify score',exact:true}).count(),0);
 await page.locator('#identity').selectOption('organizer');const button=page.getByRole('button',{name:'Verify score',exact:true});await button.waitFor();
 const sent=page.waitForRequest(r=>r.url().includes('action=verify-score'));
 console.log('Checking saved score');await button.click();const body=(await sent).postDataJSON();assert.deepEqual(Object.keys(body).sort(),['expectedVersion','runId']);
 await page.getByText('Score matched: 11,945 points. Approval is separate.',{exact:true}).waitFor();
 assert(await page.getByRole('button',{name:'Approve run',exact:true}).isDisabled());
 console.log('Reloading result');await page.reload();await page.getByText('Review preview ready.',{exact:false}).waitFor();await page.locator('#identity').selectOption('organizer');
 await page.getByText('Score matched: 11,945 points. Approval is separate.',{exact:true}).waitFor();
 assert(await page.getByRole('button',{name:'Verify score',exact:true}).isDisabled());assert.deepEqual(errors,[]);
 const report={date:'2026-12-07',scope:'Local Chromium with persisted PGlite SQL fixture',organizerOnlyButton:true,requestFields:Object.keys(body).sort(),matchedScore:11945,persistedAcrossReload:true,approvalRemainsDisabled:true,errors};
 fs.writeFileSync('docs/canopy-crown/winner-review-browser-20261207.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}finally{await browser?.close();server.kill('SIGTERM');await new Promise(resolve=>server.exitCode!==null?resolve():server.once('exit',resolve));fs.rmSync(database,{recursive:true,force:true});}
