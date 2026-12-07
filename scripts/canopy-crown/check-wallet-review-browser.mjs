// UI rehearsal with mocked wallet provider/session RPC. Does not sign for a user.
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import assert from 'node:assert/strict';
import {createService} from './service.mjs';import {createSessionAccess} from './session-access.mjs';import {initialState} from './domain.mjs';import {createHash} from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve('.'),origin='http://127.0.0.1:4345',wallet='0x'+'a'.repeat(64),organizer='0x'+'c'.repeat(64),token='b'.repeat(64),now=Date.parse('2026-12-07T18:00:00Z');let role=wallet;
const sessionAccess=createSessionAccess({clock:()=>now,rpc:async(name,args)=>{assert.equal(args.p_origin,origin);assert.equal(args.p_token_sha256,createHash('sha256').update(token).digest('hex'));return name==='arcade_growth_read_session_v1'?{wallet:role,origin,revoked:false,expiresAt:'2099-01-01T00:00:00Z'}:role===organizer;}});
const service=createService({origins:[origin],clock:()=>now,store:{read:async()=>initialState()},capabilities:{payments:false,scoring:false,awards:false},...sessionAccess});
const server=http.createServer((req,res)=>{let file=req.url==='/'?'release/canopy-wallet-review/index.html':req.url.startsWith('/crown/')?'production/canopy-crown-preview/'+req.url.slice(7):req.url.slice(1);file=path.resolve(root,file.split('?')[0]);if(!file.startsWith(root+'/')||!fs.existsSync(file)){res.writeHead(404);return res.end();}res.setHeader('Content-Type',/\.(mjs|js)$/.test(file)?'text/javascript':file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/octet-stream');fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(4345,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});const page=await browser.newPage(),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/assets/arcade/arcade-growth-wallet.js',r=>r.fulfill({contentType:'text/javascript',body:'let state={connected:false};let listener;export function getWalletState(){return state}export function subscribeWalletState(fn){listener=fn;window.testWallet=s=>{state=s;listener()};return ()=>{}}'}));
 await page.route('**/api/canopy-crown?*',async route=>{const r=route.request();const response=await service(new Request(r.url(),{headers:r.headers()}));await route.fulfill({status:response.status,body:await response.text(),headers:Object.fromEntries(response.headers)});});
 await page.goto(origin);await page.getByText('Wallet review ready.',{exact:false}).waitFor();assert(await page.locator('#identity').isHidden());assert(await page.locator('#admin').isHidden());assert(await page.locator('#register').isHidden());
 const signIn=async address=>page.evaluate(({address,token})=>{localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet:address,token,expiresAt:'2099-01-01T00:00:00Z'}));window.testWallet({connected:true,address});},{address,token});
 await signIn(wallet);await page.locator('#wallet').filter({hasText:wallet}).waitFor();assert(await page.locator('#admin').isHidden());
 role=organizer;await signIn(organizer);await page.locator('#admin').waitFor({state:'visible'});
 await page.evaluate(()=>window.testWallet({connected:false}));await page.locator('#admin').waitFor({state:'hidden'});assert(await page.evaluate(()=>!!localStorage.getItem('tree-arcade:daily-growth:session:v1')));
 await signIn(organizer);await page.locator('#admin').waitFor({state:'visible'});assert.deepEqual(errors,[]);
 const report={date:'2026-12-07',scope:'Chromium review UI with mocked wallet provider and session RPC; not real wallet signing',signedOutSafe:true,identitySelectorHidden:true,playerCannotSeeOrganizer:true,organizerVisibleAfterServerCheck:true,disconnectHidesPrivateView:true,sharedSessionPreserved:true,sameWalletRestores:true,errors};fs.writeFileSync('docs/canopy-crown/wallet-review-browser-20261207.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser?.close();await new Promise(r=>server.close(r));}
