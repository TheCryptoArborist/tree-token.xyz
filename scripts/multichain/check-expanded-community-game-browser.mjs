// All traffic intercepted; actual pinned Phaser game with synthetic community API.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {build} from '../../vendor/continue-browser-test/node_modules/esbuild/lib/main.js';
import {chromium} from '../../vendor/continue-browser-test/node_modules/playwright/index.mjs';
const root='docs/multichain/generation-milestone/phaser-restoration/';
const provenance=JSON.parse(fs.readFileSync(root+'provenance.json'));
for(const f of provenance.files)assert.equal(createHash('sha256').update(fs.readFileSync(root+f.snapshot)).digest('hex'),f.sha256);
const bundle=await build({entryPoints:[root+'upstream/arcade.ts'],bundle:true,format:'esm',platform:'browser',write:false,nodePaths:[path.resolve('vendor/continue-browser-test/node_modules')],logLevel:'silent'});
const base='https://tree-token.xyz/play/__expanded-game-test__/',checks=[];
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:600,height:800}});let external=0;
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url===base+'game.mjs')return route.fulfill({contentType:'application/javascript',body:bundle.outputFiles[0].text});
  for(const name of ['expanded-community-controller.mjs','expanded-community-game.mjs'])if(url===base+name)return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('scripts/multichain/browser/'+name,'utf8')});
  if(url.startsWith('https://tree-token.xyz/assets/'))return route.fulfill({status:404,body:''});
  if(url!==base){external++;return route.abort();}
  return route.fulfill({contentType:'text/html',body:`<!doctype html><button id="start">Start review</button><button id="renew">Renew review</button><button id="recover">Check receipt</button><p id="status"></p><div id="game" style="width:480px;height:720px"></div><script type="module">
 import {createCanopyGame} from './game.mjs';import {createExpandedCommunityController} from './expanded-community-controller.mjs';import {createExpandedCommunityGame} from './expanded-community-game.mjs';
 window.now=Date.now();window.calls=[];window.failRenew=false;window.loseFinish=false;window.waitRenew=false;window.waitStart=false;window.saved=null;window.hidden=false;
 const id='12345678-abcd-abcd-abcd-123456789abc',nativeRunId='grove-'+id.replaceAll('-','');let revision=1;
 const flags={reviewOnly:true,gameplayAuthorized:false,prizeEligible:false};
 const fetcher=async(path,o)=>{const b=JSON.parse(o.body);calls.push(b.action);if(b.action==='admit'&&waitStart)await new Promise(r=>window.releaseStart=r);if(b.action==='renew'&&waitRenew)await new Promise(r=>window.releaseRenew=r);if(b.action==='renew'&&failRenew)return Response.json(flags,{status:403});if(b.action==='receipt')return Response.json({...flags,available:true,recorded:!!saved,diagnosticOnly:true,...saved});if(b.action==='finish'){saved={id,revision:b.revision+1,nativeRunId,kind:'finish',score:b.run.score};if(loseFinish)throw Error('lost after commit');return Response.json({...flags,accepted:true,state:'completed',...saved});}if(b.action==='renew')revision++;return Response.json({...flags,accepted:true,state:'open',id,revision,nativeRunId,leaseUntil:new Date(now+15000).toISOString()});};
 const visibility=new EventTarget();Object.defineProperty(visibility,'hidden',{get:()=>hidden});window.setHidden=v=>{hidden=v;visibility.dispatchEvent(new Event('visibilitychange'));};
 const controller=createExpandedCommunityController({fetcher,storage:localStorage,clock:()=>now});
 window.mount=createExpandedCommunityGame({controller,isolatedReview:true,document:visibility,parent:document.getElementById('game'),createGame:(p,o)=>{window.game=createCanopyGame(p,o);return game;},onStatus:s=>{document.getElementById('status').textContent=s.phase;}});
 document.getElementById('start').onclick=()=>mount.start();document.getElementById('renew').onclick=()=>mount.renew();document.getElementById('recover').onclick=()=>mount.recover();window.ready=true;
 </script>`});
 });
 const load=async()=>{await page.goto(base);await page.waitForFunction(()=>window.ready);};
 const start=async()=>{await page.click('#start');await page.waitForFunction(()=>window.game?.scene?.getScene('game')?.player);};
 await load();await start();assert.equal(await page.evaluate(()=>game.scene.getScene('game').run.runId), 'grove-12345678abcdabcdabcd123456789abc');checks.push('real pinned Phaser game starts with expanded server run ID');
 await page.evaluate(()=>{waitRenew=true;});await page.click('#renew');await page.waitForFunction(()=>window.releaseRenew);assert(await page.evaluate(()=>game.scene.isPaused('game')));const t=await page.evaluate(()=>game.scene.getScene('game').time.now);await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>game.scene.getScene('game').time.now),t);await page.evaluate(()=>{waitRenew=false;releaseRenew();});await page.waitForFunction(()=>game.scene.isActive('game'));checks.push('renewal pauses actual scene clock and resumes only after positive response');
 await page.evaluate(()=>{now+=16000;});await page.waitForFunction(()=>game.scene.isPaused('game'));assert.equal(await page.evaluate(()=>mount.status().phase),'paused');await page.click('#renew');assert(await page.evaluate(()=>game.scene.isPaused('game')));checks.push('expired lease pauses actual scene and cannot be renewed into resumed gameplay');
 await load();await start();await page.evaluate(()=>setHidden(true));assert(await page.evaluate(()=>game.scene.isPaused('game')));await page.evaluate(()=>setHidden(false));assert(await page.evaluate(()=>game.scene.isPaused('game')));await page.click('#renew');await page.waitForFunction(()=>game.scene.isActive('game'));checks.push('visibility loss pauses; returning requires explicit fresh renewal');
 await page.evaluate(()=>{failRenew=true;});await page.click('#renew');await page.waitForFunction(()=>calls.filter(x=>x==='renew').length===2);assert(await page.evaluate(()=>game.scene.isPaused('game')));checks.push('denied renewal leaves engine paused');
 await load();await start();await page.evaluate(()=>{loseFinish=true;const s=game.scene.getScene('game');s.endRun(false);});await page.waitForFunction(()=>mount.status().phase==='uncertain');assert.equal(await page.evaluate(()=>calls.filter(x=>x==='finish').length),1);await page.click('#recover');await page.waitForFunction(()=>mount.status().phase==='finished');assert.equal(await page.evaluate(()=>calls.filter(x=>x==='finish').length),1);checks.push('actual native endRun event submits once and recovers lost response without resubmission');
 await page.evaluate(()=>mount.destroy());assert.equal(await page.locator('canvas').count(),0);checks.push('destroy removes actual game canvas and lifecycle subscriptions');
 await load();await page.evaluate(()=>{waitStart=true;});await page.click('#start');await page.waitForFunction(()=>window.releaseStart);await page.evaluate(()=>{mount.destroy();releaseStart();});await page.waitForTimeout(100);assert.equal(await page.locator('canvas').count(),0);checks.push('destroy during admission prevents late game creation');
 await load();await start();await page.evaluate(()=>window.dispatchEvent(new CustomEvent('treeforce-run-ended',{detail:{runId:'grove-'+'f'.repeat(32),score:100}})));assert.equal(await page.evaluate(()=>calls.filter(x=>x==='finish').length),0);assert(await page.evaluate(()=>game.scene.isActive('game')));checks.push('foreign native run-ended events cannot finish the expanded session');
 await page.evaluate(()=>{waitRenew=true;});await page.click('#renew');await page.waitForFunction(()=>window.releaseRenew);await page.evaluate(()=>{mount.destroy();releaseRenew();});await page.waitForTimeout(100);assert.equal(await page.locator('canvas').count(),0);assert.equal(await page.evaluate(()=>mount.status().phase),'destroyed');checks.push('late positive renewal cannot resurrect a destroyed scene');
 assert.equal(external,0);console.log(JSON.stringify({passed:checks.length,checks,sourceCommit:provenance.commit,browser:browser.version(),localOnly:true,liveRequests:external,evidence:'actual pinned Phaser engine; synthetic API and visibility; no wallet or deployment'},null,2));
}finally{await browser.close();}
