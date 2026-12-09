// Actual engine + real HTTP handler + caller-owned disposable database.
// Browser routes are intercepted; no external network or hosted storage access.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {build} from '../../vendor/continue-browser-test/node_modules/esbuild/lib/main.js';
import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';
export async function checkExpandedCommunityFullBrowser({handler,reset,revoke,expire,readState,token}){
 const r25=process.env.EXPANDED_R25==='1';let bundle,provenance,r25Assets;
 if(r25){const {loadExpandedR25Assets}=await import('./load-expanded-r25-assets.mjs');r25Assets=loadExpandedR25Assets();}
 else{
 const root='docs/multichain/generation-milestone/phaser-restoration/';provenance=JSON.parse(fs.readFileSync(root+'provenance.json'));
 for(const f of provenance.files)assert.equal(createHash('sha256').update(fs.readFileSync(root+f.snapshot)).digest('hex'),f.sha256);
 bundle=await build({entryPoints:[root+'upstream/arcade.ts'],bundle:true,format:'esm',platform:'browser',write:false,nodePaths:[path.resolve('vendor/continue-browser-test/node_modules')],logLevel:'silent'});
 }
 const base='https://tree-token.xyz/play/__expanded-full-test__/',api='https://tree-token.xyz/api/arcade-bnb-test/expanded-community';
 const checks=[],actions=[];let blocked=0,dropFinish=false,routeError;
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const context=await browser.newContext({viewport:{width:600,height:800}});
  await context.addCookies([{name:'__Secure-tree_bnb_test',value:token,domain:'tree-token.xyz',path:'/api/arcade-bnb-test',secure:true,httpOnly:true,sameSite:'Strict'}]);
  await context.route('**/*',async route=>{
   try{
    const request=route.request(),url=request.url();
    if(url===api){
     const headers=await request.allHeaders();assert.equal(headers.origin,'https://tree-token.xyz');assert(headers.cookie?.includes('__Secure-tree_bnb_test='));
     const body=request.postData(),action=JSON.parse(body).action;actions.push(action);
     const response=await handler(new Request(url,{method:request.method(),headers,body}));
     if(action==='finish'&&dropFinish){assert.equal(response.status,200);dropFinish=false;return route.abort('failed');}
     return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
    }
    if(r25&&r25Assets.files.has(new URL(url).pathname)&&new URL(url).origin==='https://tree-token.xyz')return route.fulfill({contentType:'application/javascript',body:r25Assets.files.get(new URL(url).pathname)});
    if(!r25&&url===base+'game.mjs')return route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text});
    for(const name of ['expanded-community-controller.mjs','expanded-community-game.mjs'])if(url===base+name)return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('scripts/multichain/browser/'+name,'utf8')});
    if(url.startsWith('https://tree-token.xyz/assets/'))return route.fulfill({status:404,body:''});
    if(url!==base){blocked++;return route.abort();}
    return route.fulfill({contentType:'text/html',body:`<!doctype html><button id="start">Start review</button><button id="renew">Renew review</button><button id="recover">Check receipt</button><p id="status"></p><div id="root" style="display:none"></div><div id="stage" style="width:480px;height:720px"></div><script type="module">
     import {createCanopyGame} from '${r25?'/play/treeforce89/assets/arcade-review-r25.js':'./game.mjs'}';import {createExpandedCommunityController} from './expanded-community-controller.mjs';import {createExpandedCommunityGame} from './expanded-community-game.mjs';
     window.controller=createExpandedCommunityController({storage:localStorage});
     window.mount=createExpandedCommunityGame({controller,isolatedReview:true,parent:document.getElementById('stage'),createGame:(p,o)=>{window.engine=createCanopyGame(p,o);return engine;},onStatus:s=>document.getElementById('status').textContent=s.phase});
     document.getElementById('start').onclick=()=>mount.start();document.getElementById('renew').onclick=()=>mount.renew();document.getElementById('recover').onclick=()=>mount.recover();window.ready=true;
    </script>`});
   }catch(error){routeError=error;await route.abort().catch(()=>{});}
  });
  const page=await context.newPage();
  const load=async()=>{await page.goto(base);await page.waitForFunction(()=>window.ready);};
  const start=async()=>{await page.click('#start');await page.waitForFunction(()=>window.engine?.scene?.getScene('game')?.player);assert.equal(await page.evaluate(()=>document.cookie),'');};
  await reset();await load();await start();let state=await readState();assert.equal(state.results.length,0);assert.equal(state.session.state,'open');assert.equal(await page.evaluate(()=>engine.scene.getScene('game').run.runId),'grove-'+state.session.id.replaceAll('-',''));
  await page.click('#renew');await page.waitForFunction(()=>!controller.status().busy&&mount.status().phase==='running');state=await readState();assert.equal(state.session.revision,2);checks.push('real browser cookie admits and renews persisted session with matching actual engine run ID');
  dropFinish=true;await page.evaluate(()=>engine.scene.getScene('game').endRun(false));await page.waitForFunction(()=>mount.status().phase==='uncertain');state=await readState();assert.equal(state.session.state,'completed');assert.equal(state.results.length,1);const saved=JSON.stringify(state.results);const finishes=actions.filter(x=>x==='finish').length;
  await load();assert.equal(await page.evaluate(()=>controller.status().phase),'uncertain');await page.click('#recover');await page.waitForFunction(()=>mount.status().phase==='finished');assert.equal(actions.filter(x=>x==='finish').length,finishes);assert.equal(JSON.stringify((await readState()).results),saved);assert.equal(await page.locator('#stage canvas').count(),0);checks.push('actual engine endRun commits once; lost HTTP response survives reload and recovers real database receipt without a game restart');
  await reset();await load();await start();await revoke();await page.click('#renew');await page.waitForFunction(()=>!controller.status().busy&&mount.status().phase==='paused');assert(await page.evaluate(()=>engine.scene.isPaused('game')));state=await readState();assert.equal(state.session.state,'closed');assert.equal(state.results.length,0);checks.push('real logout RPC blocks renewal, pauses engine and terminally closes persisted session');
  await reset();await load();await start();await expire();await page.click('#renew');await page.waitForFunction(()=>!controller.status().busy&&mount.status().phase==='paused');assert(await page.evaluate(()=>engine.scene.isPaused('game')));state=await readState();assert.equal(state.session.state,'closed');assert.equal(state.results.length,0);checks.push('expired PostgreSQL lease defeats locally unexpired client and pauses actual engine');
  const response=await page.evaluate(async session=>{const r=await fetch('/api/arcade-bnb-test/expanded-community',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({action:'finish',id:session.id,revision:session.revision,run:engine.scene.getScene('game').run})});return r.status;}, {id:state.session.id,revision:state.session.revision});assert.equal(response,403);assert.equal((await readState()).results.length,0);checks.push('direct browser finish after closure cannot bypass server result boundary');
  assert.equal(routeError,undefined);if(!r25)assert.equal(blocked,0);
  return {passed:checks.length,checks,browser:browser.version(),...(r25?{r25:r25Assets.evidence,blockedUnrelatedRequests:blocked}:{sourceCommit:provenance.commit}),localOnly:true,liveNetworkRequests:0,chainEvidence:'controlled normalized fixtures through real entitlement boundary',httpTransport:'Playwright interception invokes real Request/Response handler; no TCP hosting',database:'disposable PostgreSQL with actual auth RPCs'};
 }finally{await browser.close();}
}
