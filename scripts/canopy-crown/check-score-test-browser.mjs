// Local browser + SQL test. Mock wallet sessions; no live service requests.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import {PGlite} from '../../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {createOrganizerScoreRehearsal} from './organizer-score-rehearsal.mjs';
import {organizerScoreStores} from './organizer-score-storage.mjs';
import {BUILD} from './domain.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const db=new PGlite();await db.exec('create schema private;create role anon;create role authenticated;create role service_role bypassrls;');await db.exec(fs.readFileSync('docs/canopy-crown/organizer-score-ledger.sql','utf8'));await db.exec(fs.readFileSync('docs/canopy-crown/organizer-test-review.sql','utf8'));
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='b'.repeat(64),opensAt=Date.now()-1000,expiresAt=Date.now()+3600000;
const rpc=async(name,a)=>{
 if(name==='arcade_growth_read_session_v1')return {wallet,origin,revoked:false,expiresAt:new Date(expiresAt).toISOString()};if(name==='canopy_crown_organizer_v1')return true;
 return (await db.query(name.endsWith('read_v1')?'select public.canopy_crown_owner_rehearsal_read_v1($1,$2) as value':'select public.canopy_crown_owner_rehearsal_commit_v2($1,$2,$3,$4,$5) as value',name.endsWith('read_v1')?[a.p_owner,a.p_expires_at]:[a.p_owner,a.p_expires_at,a.p_expected_version,JSON.stringify(a.p_state),a.p_action])).rows[0].value;
};
const service=createOrganizerScoreRehearsal({rpc,storeForOwner:organizerScoreStores(rpc,expiresAt),opensAt,expiresAt,profile:{protocol:'canopy-ordered-input-candidate-1',engineSha256:BUILD.engine,packageSha256:'a'.repeat(64)}});
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>console.error('Request failed',r.url(),r.failure()));page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 await page.addInitScript(({wallet,token,expiresAt})=>{if(window!==top)return;localStorage.setItem('treeforce89_mobile_visual_guide_v2','1');localStorage.setItem('tree-arcade:daily-growth:session:v1',JSON.stringify({version:1,wallet,token,expiresAt:new Date(expiresAt).toISOString(),walletId:'test',walletName:'Test Wallet'}));},{wallet,token,expiresAt});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.pathname==='/assets/arcade/arcade-growth-wallet.js')return route.fulfill({contentType:'text/javascript',body:`export function getWalletState(){return {connected:true,address:'${wallet}',walletId:'test',walletName:'Test Wallet'}}export function getAvailableWallets(){return []}export function getAvailableAccounts(){return []}export function subscribeWalletState(){}export function subscribeWallets(){}`});
  if(url.pathname==='/.netlify/functions/canopy-score-test'){const response=await service(new Request(req.url(),{method:req.method(),headers:req.headers(),...(req.method()==='POST'?{body:req.postData()}: {})}));return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});}
  if(url.pathname==='/api/arcade-growth'&&url.searchParams.get('action')==='logout')return route.fulfill({json:{status:'ok'}});
  if(!url.pathname.startsWith('/canopy-score-test/'))return route.abort();
  const rel=url.pathname.slice('/canopy-score-test/'.length)||'index.html',file=path.resolve('release/canopy-score-test',rel);
  if(!file.startsWith(path.resolve('release/canopy-score-test')+'/')||!fs.existsSync(file))return route.fulfill({status:404,body:'Missing '+rel});
  const ext=path.extname(file),type={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml'}[ext]||'application/octet-stream';return route.fulfill({body:fs.readFileSync(file),contentType:type});
 });
 await page.goto(origin+'/canopy-score-test/');await page.getByText('Organizer access verified.',{exact:false}).waitFor();await page.locator('#play').click();await page.frameLocator('#game').locator('canvas').waitFor({timeout:15000}).catch(async error=>{console.error(await page.locator('#game-status').innerText(),await page.frameLocator('#game').locator('body').innerText(),errors);throw error;});
 console.log('Playing fresh recorded attempt');await page.frameLocator('#game').locator('canvas').click({position:{x:240,y:300}});await page.keyboard.down('z');
 await page.locator('#game-status').filter({hasText:'Attempt saved'}).waitFor({timeout:150000});await page.keyboard.up('z');
 await page.getByRole('button',{name:'Verify score',exact:true}).click();await page.getByText(/^Score matched:/).waitFor({timeout:30000});
 const matched=await page.getByText(/^Score matched:/).innerText();await page.reload();await page.getByText(/^Score matched:/).waitFor();
 for(const width of [1440,390]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/tmp/canopy-score-test-'+width+'.png',fullPage:true});}
 await page.locator('#wallet-menu').click();assert(await page.locator('#crown-wallet-signout').isVisible());assert(await page.locator('#crown-wallet-confirm').isHidden());await page.locator('#crown-wallet-signout').click();await page.locator('#crown-wallet-close').click();assert(await page.locator('#play').isDisabled());assert.equal(await page.locator('#runs').textContent(),'Test records unavailable.');
 assert.deepEqual(errors,[]);
 const saved=await organizerScoreStores(rpc,expiresAt)(wallet).read();assert.equal(saved.runs[0].winnerCheck.status,'matched');assert.equal(saved.grants.length,0);assert.equal(saved.settlements.length,0);
 const report={scope:'Local browser and SQL with mocked real-session responses; no physical wallet signature or live writes',matched,persistedAcrossReload:true,desktopAndMobileLayout:true,signOutClearsRecords:true,awards:0,payouts:0,errors};fs.writeFileSync('docs/canopy-crown/organizer-score-browser-20261210.json',JSON.stringify(report,null,2)+'\n');console.log(report);
}finally{await browser.close();await db.close();}
