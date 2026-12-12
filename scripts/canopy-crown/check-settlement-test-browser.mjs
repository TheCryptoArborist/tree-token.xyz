import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
import {chromium} from '/tmp/npm-cache/_npx/d537ee5ee2a13f03/node_modules/playwright/index.mjs';
import {PGlite} from '../../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {createSettlementTest} from './settlement-test.mjs';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']}),results=[];
try{for(const width of [1440,390]){
 const owner='0x'+'c'.repeat(64),db=new PGlite();await db.exec('create role anon; create role authenticated; create role service_role bypassrls;create schema private;create table private.arcade_event_organizers(wallet text,enabled boolean default true);');await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[owner]);await db.exec(await fs.readFile('docs/canopy-crown/settlement-test-schema.sql','utf8'));
 const rpc=async(name,args)=>{if(name==='arcade_growth_read_session_v1')return {wallet:owner,origin:'https://tree-token.xyz',revoked:false,expiresAt:new Date(Date.now()+60000).toISOString()};if(name==='canopy_crown_organizer_v1')return true;return (await db.query(`select public.${name}(${Object.keys(args).map((_,i)=>'$'+(i+1)).join(',')}) as data`,Object.values(args).map(x=>typeof x==='object'?JSON.stringify(x):x))).rows[0].data;};
 const handler=createSettlementTest({rpc}),context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await context.addInitScript(({owner})=>localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet:owner,token:'a'.repeat(64),expiresAt:new Date(Date.now()+60000).toISOString()})),{owner});
 await page.route('**/*',async route=>{const req=route.request(),p=new URL(req.url()).pathname;
 if(p==='/.netlify/functions/canopy-settlement-test'){const r=await handler(new Request(req.url(),{method:req.method(),headers:req.headers(),...(req.postData()?{body:req.postData()}:{})}));return route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'});}
 if(p==='/assets/arcade/arcade-growth-wallet.js')return route.fulfill({contentType:'text/javascript',body:`export const getWalletState=()=>({connected:true,address:'${owner}'});export const subscribeWalletState=()=>{};export const subscribeWallets=()=>{};`});
 if(p.endsWith('/wallet-signin.mjs'))return route.fulfill({contentType:'text/javascript',body:"export function mountWalletSignIn({button}){button.textContent='Test organizer';}"});
 let file=p.startsWith('/canopy-')?'production'+p:p.slice(1);if(file.endsWith('/'))file+='index.html';await route.fulfill({body:await fs.readFile(file),contentType:({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});
 });
 await page.goto('https://tree-token.xyz/canopy-settlement-test/');await page.getByText('Organizer access verified.',{exact:false}).waitFor();
 await page.click('#finalize');await page.getByText('Review every sample run before finalizing.',{exact:true}).waitFor();
 for(const n of ['Avery','Birch','Cedar']){await page.getByLabel(n+' review reason').fill('Sample evidence reviewed');await page.getByRole('button',{name:(n==='Cedar'?'Reject ':'Approve ')+n,exact:true}).click();await page.getByText('Saved to the test database. No funds moved.',{exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('#finalize').disabled);}
 await page.click('#finalize');await page.getByText('Sample results locked: 1. Avery · 2. Birch',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Check Avery sample transfer'}).click();await page.getByText('Blocked: the sample transfer amount does not match this obligation.',{exact:true}).waitFor();
 for(const n of ['Avery','Birch']){await page.getByLabel(n+' transfer scenario').selectOption('valid');await page.getByRole('button',{name:'Check '+n+' sample transfer'}).click();await page.getByRole('heading',{name:n+' · '+(n==='Avery'?75:25)+' USDC · paid'}).waitFor();}
 await page.reload();await page.getByRole('heading',{name:'Birch · 25 USDC · paid'}).waitFor();assert.equal(await page.locator('#history li').count(),6);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);await page.screenshot({path:'/tmp/crown-db-test-'+width+'.png',fullPage:true});results.push({width,paidRecordsReloaded:true,history:6,noOverflow:true,noErrors:true});await context.close();await db.close();
}}finally{await browser.close();}
console.log(JSON.stringify(results));await fs.writeFile('docs/canopy-crown/settlement-test-browser-20261211.json',JSON.stringify({scope:'Actual UI/service and local SQL; wallet bridge mocked',results},null,2));
