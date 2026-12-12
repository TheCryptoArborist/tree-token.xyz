// Local diagnostic capture only. Uses installed Playwright/Chromium; never publishes.
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.resolve('release/canopy-crown-fixed-probe'),out=path.resolve('release/canopy-fixed-probe');
fs.cpSync('release/canopy-crown-playable',root,{recursive:true});
const recording=process.env.CROWN_RECORD_ATTEMPT==='1'?await (await import('./recording-rehearsal.mjs')).recordingRehearsal():null;
const mode=process.argv[2]||'idle';if(mode==='background'&&(process.env.CANOPY_HEADED!=='1'||process.env.CANOPY_NATIVE_FOCUS!=='1'))throw Error('Use capture-background-probe.mjs with an isolated X display for native focus');if(!['idle','fire','keyboard','focus','background','touch','touchbar','controller','mixed','guide','wave-2','wave-10','clear-regular','clear-challenge','clear-windfall','clear-victory','earned-run','campaign'].includes(mode))throw Error('Expected idle, fire, keyboard, focus, background or touch');
if(recording&&!['earned-run','keyboard','focus','background','touch','controller','guide','idle'].includes(mode))throw Error('Recording rehearsal requires a fresh unmodified gameplay mode');
fs.mkdirSync(out,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync('docs/canopy-crown/playable-candidate.json'));
for(const [file,record] of Object.entries(manifest.payload))if(sha(fs.readFileSync(root+file))!==record.sha256)throw Error('Review payload hash mismatch: '+file);
const asset=root+'/play/treeforce89/assets/';
for(const name of ['attempt-recorder.mjs','browser-controller-probe.mjs','touchbar-action-probe.mjs','browser-pointer-probe.mjs','browser-keyboard-probe.mjs','browser-fixed-probe.mjs','fixed-scheduler.mjs','phaser-motion.mjs'])fs.copyFileSync('treeforce89/frontend/tournament/'+name,asset+name);
const engineFile=asset+'arcade-review-r25.js';let engine=fs.readFileSync(engineFile,'utf8');
const before='init(e){initTournamentScene(this,e)}';if(engine.split(before).length!==2)throw Error('Fixed probe patch anchor mismatch');
engine='import {createBrowserControllerProbe} from "./browser-controller-probe.mjs";\nimport {createTouchbarActionProbe} from "./touchbar-action-probe.mjs";\nimport {installBrowserPointerProbe} from "./browser-pointer-probe.mjs";\nimport {installBrowserKeyboardProbe} from "./browser-keyboard-probe.mjs";\nimport {installBrowserFixedProbe} from "./browser-fixed-probe.mjs";\n'+engine.replace(before,'init(e){initTournamentScene(this,e);this.sys.events.once("create",()=>{if(window.probeMode.startsWith("clear-")){this.startWave({"clear-regular":0,"clear-challenge":1,"clear-windfall":3,"clear-victory":9}[window.probeMode]);this.waveSpawned=this.waveData(this.run.wave).spawns.length;this.roundSequence();}if(window.probeMode.startsWith("wave-"))this.startWave(Number(window.probeMode.slice(5))-1);window.scheduler=installBrowserFixedProbe(this,{beforeRender:()=>this.controllerProbe?.poll(),beforeTick:frame=>{window.keyboardBridge?.flush(frame.tick);window.pointerBridge?.flush(frame.tick);this.mobileActionProbe?.flush(frame.tick);this.controllerProbe?.flush(frame.tick);if(window.probeMode==="campaign"){for(const event of window.campaignInputs.get(frame.tick)||[]){const pointer={id:event.id,x:event.x,y:event.y,button:event.button,isDown:event.action!=="up",event:event.device==="mouse"?new MouseEvent("pointer"+event.action):{preventDefault(){}}};this.input.emit("pointer"+event.action,pointer);window.appliedInputs.push({tick:frame.tick,event});}}if(window.probeMode==="earned-run"){const tick=frame.tick,events=[];if(tick%30===3)events.push({type:"key",key:"Z",down:true});if(tick%30===2)events.push({type:"key",key:"Z",down:false});if((tick-1)%90===0){const right=Math.floor((tick-1)/90)%2===0;if(tick>1)events.push({type:"key",key:right?"LEFT":"RIGHT",down:false});events.push({type:"key",key:right?"RIGHT":"LEFT",down:true});}for(const event of events){const key=this.input.keyboard.addKey(event.key);key.isDown=event.down;key.isUp=!event.down;key.emit(event.down?"down":"up");window.appliedInputs.push({tick,event});}}if((window.probeMode==="fire"||window.probeMode.startsWith("wave-"))&&frame.tick===3){this.input.keyboard.addKey("Z").isDown=true;this.input.keyboard.addKey("Z").emit("down");}},afterTick:frame=>window.captureTick(this,frame),isTerminal:()=>!!window.result});if(["keyboard","focus","background","touch","touchbar","controller","mixed","guide"].includes(window.probeMode))window.keyboardBridge=installBrowserKeyboardProbe(this,window.scheduler,{onPause:()=>{window.pointerBridge?.cancel();this.mobileActionProbe?.cancel();this.controllerProbe?.cancel();},onApplied:e=>window.appliedInputs.push(e)});if(["controller","mixed"].includes(window.probeMode))this.controllerProbe=createBrowserControllerProbe(this,{readGamepads:()=>window.padSource?[window.padSource]:[],onApplied:e=>window.appliedInputs.push(e)});if(["touchbar","mixed"].includes(window.probeMode)){this.stage=2;this.pruneCharge=100;this.applyStage(false);this.mobileActionProbe=createTouchbarActionProbe(this,{onApplied:e=>window.appliedInputs.push(e)});}if(["touch","mixed","guide"].includes(window.probeMode))window.pointerBridge=installBrowserPointerProbe(this,window.scheduler,{onApplied:e=>window.appliedInputs.push(e)});})}');
if(['controller','mixed'].includes(mode)){
 const before='update(e,t){let r=typeof navigator<`u`?Array.from(navigator.getGamepads?.()||[]).find(e=>!!e):void 0';
 if(engine.split(before).length!==2)throw Error('Controller patch anchor mismatch');
 engine=engine.replace(before,'update(e,t){let r=(this.controllerProbe?.getGamepads()||[]).find(e=>!!e)');
}
if(['touchbar','mixed'].includes(mode)){
 const replacements=[
  ['s.firePointerId=-2;s.fireHeld=true;s.fire(true)','s.mobileActionProbe?.enqueue("down")'],
  ['const release=()=>{const s=scene();if(s){s.fireHeld=false;s.firePointerId=-1}pointer=null}', 'const release=()=>{scene()?.mobileActionProbe?.enqueue("up");pointer=null}'],
  ['usable()?.toggleAutoFire()', 'usable()?.mobileActionProbe?.enqueue("auto")'],
  ['usable()?.prune()', 'usable()?.mobileActionProbe?.enqueue("shield")'],
  ['if(s?.firePointerId===0){s.fireHeld=false;s.firePointerId=-1}', 'if(s?.firePointerId===0){s.mobileActionProbe?.enqueue("up")}']
 ];
 for(const [before,after]of replacements){if(engine.split(before).length!==2)throw Error('Touchbar patch anchor mismatch: '+before);engine=engine.replace(before,after);}
}
fs.writeFileSync(engineFile,engine);
const campaignInputs=mode==='campaign'?JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/campaign-inputs.json.gz'))):[];
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}#game{width:480px;height:${['touchbar','mixed'].includes(mode)?640:720}px}.mobile-touchbar{display:flex;height:64px}.mobile-touchbar[hidden]{display:none}.mobile-action{flex:1}</style></head><body>${['touchbar','mixed'].includes(mode)?'<div class="game-frame"><div class="nftree-game-shell"><div class="game-viewport"><div id="game"></div></div></div></div>':'<div id="game"></div>'}<script type="module">
import {createAttemptRecorder} from '/play/treeforce89/assets/attempt-recorder.mjs';
import {createCanopyGame} from '/play/treeforce89/assets/arcade-review-r25.js';
window.probeMode=${JSON.stringify(mode)};window.lifecycle=[];for(const type of ['blur','focus'])window.addEventListener(type,e=>lifecycle.push({type,trusted:e.isTrusted,hidden:document.hidden,tick:window.scheduler?.tick??0}));document.addEventListener('visibilitychange',e=>lifecycle.push({type:'visibilitychange',trusted:e.isTrusted,hidden:document.hidden,tick:window.scheduler?.tick??0}));window.appliedInputs=[];window.inputs=[];window.trace=[];window.result=null;window.journal=null;window.terminalTime=null;
window.recordingTicket=${JSON.stringify(recording?.ticket||null)};window.recorder=recordingTicket?createAttemptRecorder(recordingTicket):null;if(recorder){const push=appliedInputs.push.bind(appliedInputs);appliedInputs.push=row=>{recorder.record(row);return push(row);};}
window.campaignInputs=new Map();for(const {tick,event} of ${JSON.stringify(campaignInputs)}){if(!window.campaignInputs.has(tick))window.campaignInputs.set(tick,[]);window.campaignInputs.get(tick).push(event);}
window.game=createCanopyGame(document.getElementById('game'),{initialScene:'game',tournamentTicket:window.recordingTicket||{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:'50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a',seed:123},requestNewRun(){},onTournamentEnd(r,j){window.result=r;window.journal=j;window.terminalTime=game.scene.getScene("game").time.now;}});
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{if(['z','Escape'].includes(e.key))inputs.push({frame:trace.length,event:{type:'key',key:e.key==='z'?'Z':'ESC',down:type==='keydown'}});});
window.captureTick=(s,frame)=>{trace.push({introState:s.bonusIntro?{elapsed:s.bonusIntro.elapsed,phase:s.bonusIntro.phase,repeat:s.bonusIntro.repeat}:null,phase:s.bonusIntro?'intro':s.challenge?'challenge':s.windfall?'windfall':s.waveClearing?'clear':'combat',bonusObjects:s.bonusObjects.getChildren().map(o=>[o.x,o.y,o.getData('bonusKind')]),bonusState:Object.fromEntries(Object.entries(s.challenge||s.windfall||{}).filter(([k,v])=>['number','boolean','string'].includes(typeof v))),clearedWaves:s.run.clearedWaves||0,bossCount:s.enemies.getChildren().filter(e=>e.getData('boss')).length,stage:s.stage,pruneCharge:s.pruneCharge,shieldUntil:s.shieldUntil||0,paused:!!s.paused,now:s.time.now,elapsed:s.time.now-s.waveStart,delta:frame.delta,tweenNow:s.tweens.prevTime,tweenStart:s.tweens.startTime,score:s.run.score,wave:s.run.wave,lives:s.lives,spawned:s.waveSpawned,player:[s.player.x,s.player.y],enemies:s.enemies.getChildren().map(e=>[e.formationIndex,e.x,e.y,e.hp,e.diving,e.returning]),bullets:s.bullets.getChildren().map(e=>[e.x,e.y])});};
</script></body></html>`;
const errors=[],missing=[];
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/crown/game.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const file=path.resolve(root,'.'+url.pathname);if(!file.startsWith(root+'/')||!fs.existsSync(file)){missing.push(url.pathname);res.statusCode=404;return res.end();}res.setHeader('Content-Type',/\.(js|mjs)$/.test(file)?'text/javascript':file.endsWith('.png')?'image/png':'image/jpeg');fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const launchOptions={executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:process.env.CANOPY_HEADED!=='1',env:{...process.env,DISPLAY:process.env.DISPLAY||':0'},ignoreDefaultArgs:mode==='background'?['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']:[],args:['--no-sandbox']};
const browser=mode==='background'?await chromium.launchPersistentContext(fs.mkdtempSync('/tmp/canopy-background-'),{...launchOptions,viewport:{width:480,height:720}}):await chromium.launch(launchOptions);try{
const context=mode==='background'?browser:await browser.newContext({viewport:{width:480,height:720},hasTouch:['touch','touchbar','mixed','guide'].includes(mode)});const page=mode==='background'?context.pages()[0]:await context.newPage();if(mode==='background'){const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});}page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());if(['touch','touchbar','mixed'].includes(mode))await page.addInitScript(()=>localStorage.setItem('treeforce89_mobile_visual_guide_v2','1'));await page.goto(origin+'/crown/game.html');
let guideCheck=null;
if(mode==='guide'){
 await page.waitForFunction(()=>window.scheduler&&game.scene.getScene('game').paused);
 const before=await page.evaluate(()=>{const s=game.scene.getScene('game');return {tick:scheduler.tick,paused:scheduler.paused,now:s.time.now,spawned:s.waveSpawned,shots:s.run.shotsFired};});
 await page.waitForTimeout(1500);
 const after=await page.evaluate(()=>{const s=game.scene.getScene('game');return {tick:scheduler.tick,paused:scheduler.paused,now:s.time.now,spawned:s.waveSpawned,shots:s.run.shotsFired};});
 if(JSON.stringify(before)!==JSON.stringify(after)||after.tick!==0||!after.paused||after.shots!==0||after.spawned!==0)throw Error('Guide advanced gameplay before Start Mission');
 const canvas=await page.locator('canvas').boundingBox();await page.touchscreen.tap(canvas.x+canvas.width/2,canvas.y+canvas.height*550/720);
 await page.waitForFunction(()=>!scheduler.paused&&scheduler.tick>=3);
 const seen=await page.evaluate(()=>localStorage.getItem('treeforce89_mobile_visual_guide_v2'));
 if(seen!=='1')throw Error('Guide completion was not persisted');
 guideCheck={before,after,waitMs:1500,startMissionTapped:true,seen};
}
if(mode==='mixed'){
 await page.waitForFunction(()=>window.scheduler?.tick>=3);
 // Same task deliberately queues two control types before the next frame.
 // The browser flush policy is keyboard, canvas, DOM actions, controller.
 await page.evaluate(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyZ',key:'z',bubbles:true}));document.querySelector('.mobile-auto').click();});
 const cdp=await context.newCDPSession(page),canvas=await page.locator('canvas').boundingBox();
 const point=(x,y)=>({id:1,x:canvas.x+x*canvas.width/480,y:canvas.y+y*canvas.height/720});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(240,400)]});
 await page.waitForFunction(()=>scheduler.tick>=45);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(120,400)]});
 await page.evaluate(()=>{window.padSource={axes:[1,0],buttons:Array.from({length:16},(_,i)=>({pressed:i===0}))};});
 await page.waitForFunction(()=>scheduler.tick>=70);await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await page.evaluate(()=>{window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyZ',key:'z',bubbles:true}));document.querySelector('.mobile-shield').click();});
 await page.waitForFunction(()=>scheduler.tick>=90);await page.keyboard.press('Escape');await page.waitForFunction(()=>scheduler.paused);
 const tick=await page.evaluate(()=>scheduler.tick);await page.waitForTimeout(500);if(await page.evaluate(()=>scheduler.tick)!==tick)throw Error('Mixed pause advanced');
 await page.evaluate(()=>{window.padSource=null;});await page.keyboard.press('Escape');await page.waitForFunction(()=>!scheduler.paused);
 await page.waitForFunction(t=>scheduler.tick>=t+5,tick);await page.getByRole('button',{name:'Auto Fire',exact:true}).tap();
}
if(mode==='controller'){
 const pad=async(axis,buttons)=>page.evaluate(({axis,buttons})=>{window.padSource={connected:true,axes:[axis,0,0,0],buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))};},{axis,buttons});
 await page.waitForFunction(()=>window.scheduler?.tick>=3);await pad(-1,[0]);
 await page.waitForFunction(()=>scheduler.tick>=45);await pad(1,[0,1]);
 await page.waitForFunction(()=>scheduler.tick>=90);await pad(0,[9]);await page.waitForFunction(()=>scheduler.paused);
 const tick=await page.evaluate(()=>scheduler.tick);await pad(0,[]);await page.waitForTimeout(500);
 if(await page.evaluate(()=>scheduler.tick)!==tick)throw Error('Controller pause advanced gameplay');
 await pad(0,[9]);await page.waitForFunction(()=>!scheduler.paused);await pad(0,[]);
 await page.waitForFunction(t=>scheduler.tick>t+3,tick);await pad(0,[0]);
 await page.waitForFunction(()=>scheduler.tick>=160);await page.evaluate(()=>{window.padSource=null;});
 await page.waitForFunction(()=>scheduler.tick>=170);if(await page.evaluate(()=>game.scene.getScene('game').controllerFireHeld))throw Error('Disconnected controller kept firing');
 await pad(0,[0]);
}
if(mode==='touchbar'){
 await page.waitForFunction(()=>window.scheduler?.tick>=3);
 await page.getByRole('button',{name:'Auto Fire',exact:true}).tap();
 const fire=page.getByRole('button',{name:'Fire',exact:true}),bounds=await fire.boundingBox(),cdp=await context.newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}]});
 await page.waitForFunction(()=>scheduler.tick>=60);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await page.waitForFunction(()=>scheduler.tick>=70);
 if(await page.evaluate(()=>game.scene.getScene('game').fireHeld))throw Error('Touchbar fire stuck after cancel');
 await page.waitForFunction(()=>{const s=game.scene.getScene('game');return s.time.now>=s.invulnUntil;});
 await page.getByRole('button',{name:'Shield',exact:true}).tap();
 await page.waitForFunction(()=>game.scene.getScene('game').stage===1,null,{timeout:5000}).catch(async e=>{console.error(JSON.stringify(await page.evaluate(()=>{const s=game.scene.getScene('game');return {stage:s.stage,charge:s.pruneCharge,invuln:s.invulnUntil,now:s.time.now,paused:s.paused,tick:scheduler.tick,stopped:scheduler.stopped,appliedInputs};})));throw e;});
 await page.getByRole('button',{name:'Auto Fire',exact:true}).tap();
}
if(mode==='touch'){
 await page.waitForFunction(()=>window.scheduler?.tick>=3);
 const cdp=await context.newCDPSession(page),box=await page.locator('canvas').boundingBox();
 const point=(x,y)=>({x:box.x+x*box.width/480,y:box.y+y*box.height/720,id:1});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(240,400)]});
 await page.waitForFunction(()=>scheduler.tick>=40);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(100,400)]});
 await page.waitForFunction(()=>scheduler.tick>=70);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(320,420)]});
 await page.waitForFunction(()=>scheduler.tick>=100);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
 await page.waitForFunction(()=>scheduler.tick>=110);
 if(await page.evaluate(()=>game.scene.getScene('game').dragging))throw Error('Touch remained active after cancellation');
}
let backgroundCheck=null;
if(mode==='background'){
 await page.bringToFront();await page.waitForFunction(()=>window.scheduler?.tick>=3);await page.keyboard.down('z');await page.keyboard.down('ArrowRight');
 await page.waitForFunction(()=>scheduler.tick>=90);
 const gameCDP=await context.newCDPSession(page);const {windowId}=await gameCDP.send('Browser.getWindowForTarget');const other=await context.newPage();const otherCDP=await context.newCDPSession(other);await otherCDP.send('Emulation.setFocusEmulationEnabled',{enabled:false});await other.goto('about:blank');await other.bringToFront();await gameCDP.send('Emulation.setFocusEmulationEnabled',{enabled:false});await gameCDP.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'minimized'}});
 await page.waitForFunction(()=>document.hidden&&scheduler.paused,null,{polling:50,timeout:10000}).catch(async e=>{console.error(await page.evaluate(()=>({hidden:document.hidden,focused:document.hasFocus(),lifecycle,tick:scheduler.tick,paused:scheduler.paused})));throw e;});
 const hiddenTick=await page.evaluate(()=>scheduler.tick);await other.keyboard.up('z');await other.keyboard.up('ArrowRight');await other.waitForTimeout(1500);
 const afterHidden=await page.evaluate(()=>({tick:scheduler.tick,hidden:document.hidden,paused:scheduler.paused}));
 if(!afterHidden.hidden||!afterHidden.paused||afterHidden.tick!==hiddenTick)throw Error('Background simulation did not stay paused');
 await gameCDP.send('Browser.setWindowBounds',{windowId,bounds:{windowState:'normal'}});await page.bringToFront();await page.waitForFunction(()=>!document.hidden,null,{polling:50});await page.waitForTimeout(300);
 if(!await page.evaluate(()=>scheduler.paused)||await page.evaluate(()=>scheduler.tick)!==hiddenTick)throw Error('Returning tab auto-resumed');
 const canvas=await page.locator('canvas').boundingBox();await page.mouse.click(canvas.x+canvas.width/2,canvas.y+canvas.height*438/720);
 await page.waitForFunction(t=>scheduler.tick>=t+10,hiddenTick);
 const released=await page.evaluate(()=>{const s=game.scene.getScene('game');return !s.fireHeld&&!s.input.keyboard.addKey('Z').isDown&&!s.input.keyboard.addKey('RIGHT').isDown;});
 if(!released)throw Error('Held inputs survived tab switch');
 backgroundCheck={mechanism:'Native Chromium window minimize/restore on isolated X display',hiddenTick,afterHidden,hiddenWaitMs:1500,visibleWaitMs:300,released,explicitResume:true};
 await other.close();await page.keyboard.down('z');
}
if(mode==='focus'){
 await page.waitForFunction(()=>window.scheduler?.tick>=3);await page.keyboard.down('z');await page.keyboard.down('ArrowLeft');
 await page.waitForFunction(()=>window.scheduler.tick>=45);await page.keyboard.press('Space');await page.keyboard.up('ArrowLeft');await page.keyboard.down('ArrowRight');
 await page.waitForFunction(()=>window.scheduler.tick>=90);
 // Explicitly injected focus-loss event: this is not an OS/tab-switch test.
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
 const tick=await page.evaluate(()=>scheduler.tick);await page.waitForTimeout(1200);
 if(await page.evaluate(()=>scheduler.tick)!==tick)throw Error('Gameplay advanced after focus loss');
 await page.keyboard.up('z');await page.keyboard.up('ArrowRight');
 const canvas=await page.locator('canvas').boundingBox();await page.mouse.click(canvas.x+canvas.width/2,canvas.y+canvas.height*438/720);
 await page.waitForFunction(t=>scheduler.tick>=t+10,tick);
 const state=await page.evaluate(()=>{const s=game.scene.getScene('game');return {fire:s.fireHeld,right:s.input.keyboard.addKey('RIGHT').isDown,z:s.input.keyboard.addKey('Z').isDown};});
 if(state.fire||state.right||state.z)throw Error('Input remained held after focus recovery');
 await page.keyboard.down('z');
}
if(mode==='keyboard'){
 await page.waitForFunction(()=>window.scheduler?.tick>=3);await page.keyboard.down('z');
 await page.waitForFunction(()=>window.scheduler.tick>=180);await page.keyboard.press('Escape');
 const tick=await page.evaluate(()=>scheduler.tick);
 await page.waitForTimeout(1200);
 if(await page.evaluate(()=>scheduler.tick)!==tick)throw Error('Gameplay advanced during pause');
 await page.keyboard.up('z');
 const canvas=await page.locator('canvas').boundingBox();await page.mouse.click(canvas.x+canvas.width/2,canvas.y+canvas.height*438/720);
 await page.keyboard.down('z');
}
await page.waitForFunction(()=>window.result||window.trace?.length>(window.probeMode==="campaign"?22000:(window.probeMode.startsWith("clear-")||window.probeMode==="earned-run")?6500:3000),{},{timeout:mode==='campaign'?400000:130000}).catch(async e=>{console.error(await page.evaluate(()=>({frames:trace.length,last:trace.at(-1),scheduler:window.scheduler?{tick:scheduler.tick,stopped:scheduler.stopped}:null,scene:game.scene.getScene('game').sys.settings.status})));throw e;});
if(recording){const evidence=await page.evaluate(()=>recorder.finish({ticks:scheduler.tick,score:result.score}));const report=await recording.check(evidence);fs.writeFileSync('docs/canopy-crown/recording-rehearsal-'+mode+'-20261207.json',JSON.stringify({date:'2026-12-07',scope:'Fresh Chromium gameplay, browser compression, local service receipt and organizer verification; in-memory storage',mode,...report},null,2)+'\n');console.log(report);}
const data=await page.evaluate(()=>({trace,inputs,appliedInputs,lifecycle,result,journal,terminalTime,renderer:game.renderer.type}));if(!data.result)throw Error('Capture ended without a terminal result');const artifact={...data,mode,diagnosticWave:mode.startsWith('wave-')?Number(mode.slice(5)):null,guideCheck,backgroundCheck,browser:mode==='background'?browser.browser().version():browser.version(),engineSha256:sha(engine),schedulerVersion:'canopy-fixed60-prototype-1',errors,missing};fs.writeFileSync(path.join(out,mode+'-browser.json'),JSON.stringify(artifact));if(errors.length||missing.length)throw Error('Browser capture had page/asset errors: '+JSON.stringify({errors,missing}));console.log({frames:data.trace.length,result:data.result,renderer:data.renderer,errors,missing});
}finally{await browser.close();server.close();}
