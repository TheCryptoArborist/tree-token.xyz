// Disposable local SQL + real candidate UI/service. Synthetic chain facts only.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
import {chromium} from '/tmp/npm-cache/_npx/d537ee5ee2a13f03/node_modules/playwright/index.mjs';
const results=[];
for(const width of [1440,390]){
 const database=fs.mkdtempSync(path.join(os.tmpdir(),'crown-settlement-ui-')),origin='http://127.0.0.1:4338';
 const server=spawn(process.execPath,['scripts/canopy-crown/preview-server.mjs'],{env:{...process.env,CROWN_PORT:'4338',CROWN_DATABASE:database},stdio:['ignore','pipe','pipe']});let browser;
 try{
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Startup timeout')),15000);server.stdout.on('data',d=>{if(String(d).includes('Fixture preview')){clearTimeout(timeout);resolve();}});server.once('exit',()=>reject(Error('Server exited')));});
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const request=page.request;
 const api=async(name,action,body)=>{const headers={Origin:origin,Authorization:'Bearer fixture-'+name};const r=body?await request.post(origin+'/api/canopy-crown?action='+action,{headers,data:body}):await request.get(origin+'/api/canopy-crown?action='+action,{headers});const data=await r.json();assert(r.ok(),JSON.stringify(data));return data;};
 const act=(name,action,body)=>api(name,action,body);
 for(const name of ['alice','birch']){
  const {intent}=await act(name,'intent',{});const {digest}=await (await request.get(origin+'/fixture/digest?id='+intent.id)).json();await act(name,'confirm',{intentId:intent.id,digest});
  const v=await api(name,'status');const run=await act(name,'start',{build:v.build.engine});
  await act(name,'evidence',{runId:run.runId,capability:run.capability,evidence:{fixture:name==='alice'?'game-over':'fabricated'}});
 }
 await page.goto(origin);await page.getByText('Review preview ready.',{exact:false}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Approve run',exact:true}).count(),0);
 await page.locator('#identity').selectOption('organizer');await page.locator('#reviews .record').first().waitFor();
 const records=page.locator('#reviews .record');assert.equal(await records.count(),2);
 const valid=records.filter({hasText:'12500 points'}),invalid=records.filter({hasText:'Unverified points'});
 assert.equal(await invalid.getByRole('button',{name:'Approve run',exact:true}).isDisabled(),true);
 await valid.getByLabel('Review reason').fill('Controlled valid score rehearsal');
 await valid.getByRole('button',{name:'Approve run',exact:true}).click();await page.getByText('Review decision saved.',{exact:true}).waitFor();
 await request.post(origin+'/fixture/clock',{headers:{Origin:origin},data:{phase:'closed'}});await page.locator('#refresh').click();
 await page.locator('#finalize').click();await page.getByText('review-incomplete',{exact:true}).waitFor();
 await invalid.getByLabel('Review reason').fill('Rejected fabricated evidence rehearsal');
 await invalid.getByRole('button',{name:'Reject run',exact:true}).click();await page.getByText('Review decision saved.',{exact:true}).waitFor();
 const reviewed=await api('organizer','status');
 assert(reviewed.organizer.runs.some(r=>r.reviewReason==='Controlled valid score rehearsal'&&r.review==='verified'));
 assert(reviewed.organizer.runs.some(r=>r.reviewReason==='Rejected fabricated evidence rehearsal'&&r.review==='rejected'));
 await page.locator('#finalize').click();await page.getByText('Final standings preserved. Manual obligations and Champion rewards created.',{exact:true}).waitFor();
 assert.equal(await page.locator('#finalize').isDisabled(),true);
 await page.getByRole('button',{name:'Verify simulated manual transfer',exact:true}).click();
 await page.getByText('Manual settlement fixture verified and recorded. No funds moved.',{exact:true}).waitFor();
 assert.match(await page.locator('#settlements').innerText(),/25.*USDC.*paid/);
 await page.reload();await page.getByText('Review preview ready.',{exact:false}).waitFor();await page.locator('#identity').selectOption('organizer');
 await page.getByText(/prize · 25.*USDC · paid/).waitFor();
 assert.equal(await page.getByRole('button',{name:'Verify simulated manual transfer',exact:true}).count(),0);
 assert.equal(await page.locator('#finalize').isDisabled(),true);
 assert.deepEqual(errors,[]);
 results.push({width,organizerOnly:true,invalidApprovalDisabled:true,unfinishedReviewBlocksFinalization:true,reviewReasonsSaved:true,finalizationLocked:true,simulatedPayoutUnits:'25000000',paidRecordSurvivesReload:true,repeatPaymentButtonRemoved:true,pageErrors:errors});
 }finally{await browser?.close();server.kill('SIGTERM');await new Promise(r=>server.exitCode!==null?r():server.once('exit',r));fs.rmSync(database,{recursive:true,force:true});}
}
const report={date:'2026-12-10',scope:'Local candidate browser/service with disposable SQL and synthetic transfers',realFundsSent:false,hostedWrites:false,results};
fs.writeFileSync('docs/canopy-crown/organizer-settlement-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
