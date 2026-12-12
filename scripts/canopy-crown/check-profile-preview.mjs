import fs from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from '/tmp/npm-cache/_npx/d537ee5ee2a13f03/node_modules/playwright/index.mjs';
import {REWARDS} from './domain.mjs';
const root=process.cwd(),wallet='0x'+'a'.repeat(64),id='canopy-crown-89-2026-12';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const results=[];
try{for(const width of [1440,390]){
 const context=await browser.newContext({viewport:{width,height:1000},acceptDownloads:true});
 await context.addInitScript(({wallet})=>localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet,token:'synthetic',expiresAt:Date.now()+3600000})),{wallet});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));let fail=false;
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.pathname==='/.netlify/functions/canopy-crown-rewards')return route.fulfill({status:fail?503:200,contentType:'application/json',body:JSON.stringify({id,me:{wallet,rewards:Object.entries(REWARDS).map(([key,r])=>({...r,id:id+':'+key+':'+wallet,key,eventId:id,wallet,status:'granted'}))}})});
  if(url.pathname==='/scripts/profile-studio-access-v4.js')return route.fulfill({contentType:'text/javascript',body:`export function createStudioAccess({onChange}){let state={wallet:'${wallet}',signedIn:true,nfts:[],monthly:new Set()};window.testSignOut=()=>{localStorage.clear();state={...state,wallet:null,signedIn:false};onChange(state);};return {get state(){return state;},allowed:()=>true,refresh:async()=>onChange(state),signIn:async()=>{},destroy(){},wallets:async()=>[]};}`});
  if(url.pathname==='/scripts/profile-site-nav.js')return route.fulfill({contentType:'text/javascript',body:''});
  let file=path.join(root,url.pathname.startsWith('/canopy-profile-review/')?'production'+url.pathname:url.pathname);
  if(url.pathname==='/canopy-profile-review/')file+='index.html';
  if(url.pathname.startsWith('/crown/'))file=path.join(root,'production/canopy-crown-preview',path.basename(url.pathname));
  try{const body=await fs.readFile(file);const ext=path.extname(file);await route.fulfill({body,contentType:({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'})[ext]||'application/octet-stream'});}catch{try{const body=execFileSync('curl',['-fsSL','--max-time','15','https://tree-token.xyz'+url.pathname],{maxBuffer:20*1024*1024});await route.fulfill({body,contentType:({'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'})[path.extname(url.pathname)]||'application/octet-stream'});}catch{await route.fulfill({status:404,body:'Unavailable fixture asset'});}}
 });
 await page.goto('http://crown.test/canopy-profile-review/');
 await page.getByText('Your earned Canopy Crown rewards are ready.').waitFor();
 assert.equal(await page.locator('#studio-crown-rewards button').count(),2);
 await page.locator('#studio-crown-rewards button').last().click();
 await page.waitForFunction(()=>!document.querySelector('#download-frame').disabled);
 const frameId=id+':championFrame:'+wallet;
 await page.selectOption('#border-theme',frameId);
 await page.waitForFunction(()=>!document.querySelector('#download-frame').disabled);
 const download=page.waitForEvent('download');await page.click('#download-frame');await download;
 assert.equal(await page.locator('#border-theme').inputValue(),frameId);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await page.screenshot({path:'/tmp/crown-profile-'+width+'.png',fullPage:true});
 fail=true;
 await page.click('#studio-nft-refresh');
 await page.getByText('Tournament rewards are unavailable. Refresh to try again.').waitFor();
 assert.equal(await page.locator('#studio-crown-rewards button').count(),0);
 assert.equal(await page.locator('#border-theme').inputValue(),'gold');
 await page.evaluate(()=>window.testSignOut());
 await page.getByText('Sign in to check tournament rewards.').waitFor();
 assert.deepEqual(errors,[]);
 results.push({width,earnedChoices:true,frameAndBadgeExport:true,failureCleared:true,signOutCleared:true,noOverflow:true});await context.close();
}}finally{await browser.close();}
console.log(JSON.stringify({fixtureWallet:true,liveDelivery:false,results},null,2));
