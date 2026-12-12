import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await chromium.launch({headless:true});
try{
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='c'.repeat(64),dateKey=new Date().toISOString().slice(0,10),monthKey=dateKey.slice(0,7);
const paths=JSON.parse(fs.readFileSync('scripts/release-tree-dashboard.mjs','utf8').split('const DELIVERY_SOURCES = ')[1].split(';')[0]);
for(const from of ['community','arcade']){
 const context=await b.newContext({viewport:{width:390,height:855}});
 const pages=await Promise.all([context.newPage(),context.newPage()]);
 for(const p of pages){p.setDefaultTimeout(18000);p.on('pageerror',e=>console.log('pageerror',e.message.slice(0,115)))}
 const [c,a]=pages;
 let saved=false,writes=0;
 await context.addInitScript(({wallet,token})=>{
 if(location.origin==='https://tree-token.xyz'&&!localStorage.getItem('tree-arcade:daily-growth:session:v1'))localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({wallet,token,version:1,walletId:'test',walletName:'Test',expiresAt:new Date(Date.now()+300000).toISOString()}));
 },{wallet,token});
 await context.route('**/*',r=>{
 let u=new URL(r.request().url()),path=u.pathname;
 if(path.endsWith('/'))path+='index.html';
 if(path==='/assets/arcade/arcade-growth-wallet.js')return r.fulfill({contentType:'application/javascript',body:`export const getWalletState=()=>({connected:true,address:'${wallet}',walletId:'test',walletName:'Test'}),restoreWallet=async()=>{},subscribeWalletState=()=>()=>{},subscribeWallets=()=>()=>{},getAvailableWallets=()=>[{id:'test',name:'Test'}]`});
 if(path==='/api/arcade-growth'){
 const action=u.searchParams.get('action'),authenticated=r.request().headers().authorization==='Bearer '+token;
 if(action==='check-in'){assert(authenticated);writes++;saved=true}
 const today={checkedIn:saved,questCompleted:false,gameIds:[]};
 const calendar=Array.from({length:new Date(Date.UTC(Number(monthKey.slice(0,4)),Number(monthKey.slice(5)),0)).getUTCDate()},(_,i)=>{const d=monthKey+'-'+String(i+1).padStart(2,'0');return {...today,dateKey:d,checkedIn:saved&&dateKey===d}});
 const progress={wallet,dateKey,monthKey,calendar,today,checkedInDays:+saved,questDays:0,passport:{monthKey,enabledGames:[],completedGameIds:[],complete:false},milestones:[],badges:[]};
 return r.fulfill({json:{status:'ok',dateKey,monthKey,authenticated,configuration:{enabledGames:[],eligibleGames:[]},progress:authenticated?progress:null}});
 }
 if(r.request().headers().authorization||r.request().method()==='POST')return r.abort();
 if(!process.env.LIVE&&paths[path])return r.fulfill({path:paths[path],...(/mjs$/.test(path)?{contentType:'application/javascript'}:{})});
 return r.continue();
 });
 await Promise.all([c.goto(origin+'/community/#dashboard',{waitUntil:'domcontentloaded'}),a.goto(origin+'/play/',{waitUntil:'domcontentloaded'})]);
 await c.waitForFunction(()=>document.getElementById('daily').textContent==='Check in today');
 await a.waitForFunction(()=>!document.getElementById('growth-check-in').disabled);
 await (from==='community'?c:a).evaluate(id=>document.getElementById(id).click(),from==='community'?'daily':'growth-check-in');
 await Promise.all([c.waitForFunction(()=>document.getElementById('daily').textContent.includes('Checked in')),a.waitForFunction(()=>document.getElementById('growth-check-in').textContent.includes('Checked in'))]);
 assert.equal(writes,1);console.log('PASS',from,'both tabs updated with one check-in');
 console.log(await a.locator('.access-actions').first().innerText());
 await context.close();
}
}finally{await b.close()}
