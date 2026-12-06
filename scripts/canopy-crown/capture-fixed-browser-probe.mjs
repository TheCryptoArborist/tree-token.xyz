// Local diagnostic capture only. Uses installed Playwright/Chromium; never publishes.
import crypto from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.resolve('release/canopy-crown-fixed-probe'),out=path.resolve('release/canopy-fixed-probe');
fs.cpSync('release/canopy-crown-playable',root,{recursive:true});
const mode=process.argv[2]||'idle';if(!['idle','fire','keyboard','focus'].includes(mode))throw Error('Expected idle, fire, keyboard or focus');
fs.mkdirSync(out,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync('docs/canopy-crown/playable-candidate.json'));
for(const [file,record] of Object.entries(manifest.payload))if(sha(fs.readFileSync(root+file))!==record.sha256)throw Error('Review payload hash mismatch: '+file);
const asset=root+'/play/treeforce89/assets/';
for(const name of ['browser-keyboard-probe.mjs','browser-fixed-probe.mjs','fixed-scheduler.mjs','phaser-motion.mjs'])fs.copyFileSync('treeforce89/frontend/tournament/'+name,asset+name);
const engineFile=asset+'arcade-review-r25.js';let engine=fs.readFileSync(engineFile,'utf8');
const before='init(e){initTournamentScene(this,e)}';if(engine.split(before).length!==2)throw Error('Fixed probe patch anchor mismatch');
engine='import {installBrowserKeyboardProbe} from "./browser-keyboard-probe.mjs";\nimport {installBrowserFixedProbe} from "./browser-fixed-probe.mjs";\n'+engine.replace(before,'init(e){initTournamentScene(this,e);this.sys.events.once("create",()=>{window.scheduler=installBrowserFixedProbe(this,{beforeTick:frame=>{window.keyboardBridge?.flush(frame.tick);if(window.probeMode==="fire"&&frame.tick===3){this.input.keyboard.addKey("Z").isDown=true;this.input.keyboard.addKey("Z").emit("down");}},afterTick:frame=>window.captureTick(this,frame),isTerminal:()=>!!window.result});if(["keyboard","focus"].includes(window.probeMode))window.keyboardBridge=installBrowserKeyboardProbe(this,window.scheduler,{onApplied:e=>window.appliedInputs.push(e)});})}');
fs.writeFileSync(engineFile,engine);
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}#game{width:480px;height:720px}</style></head><body><div id="game"></div><script type="module">
import {createCanopyGame} from '/play/treeforce89/assets/arcade-review-r25.js';
window.probeMode=${JSON.stringify(mode)};window.appliedInputs=[];window.inputs=[];window.trace=[];window.result=null;window.terminalTime=null;
window.game=createCanopyGame(document.getElementById('game'),{initialScene:'game',tournamentTicket:{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:'50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a',seed:123},requestNewRun(){},onTournamentEnd(r,j){window.result=r;window.journal=j;window.terminalTime=game.scene.getScene("game").time.now;}});
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{if(['z','Escape'].includes(e.key))inputs.push({frame:trace.length,event:{type:'key',key:e.key==='z'?'Z':'ESC',down:type==='keydown'}});});
window.captureTick=(s,frame)=>{trace.push({stage:s.stage,pruneCharge:s.pruneCharge,shieldUntil:s.shieldUntil||0,paused:!!s.paused,now:s.time.now,elapsed:s.time.now-s.waveStart,delta:frame.delta,tweenNow:s.tweens.prevTime,tweenStart:s.tweens.startTime,score:s.run.score,wave:s.run.wave,lives:s.lives,spawned:s.waveSpawned,player:[s.player.x,s.player.y],enemies:s.enemies.getChildren().map(e=>[e.formationIndex,e.x,e.y,e.hp,e.diving,e.returning]),bullets:s.bullets.getChildren().map(e=>[e.x,e.y])});};
</script></body></html>`;
const errors=[],missing=[];
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/crown/game.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const file=path.resolve(root,'.'+url.pathname);if(!file.startsWith(root+'/')||!fs.existsSync(file)){missing.push(url.pathname);res.statusCode=404;return res.end();}res.setHeader('Content-Type',/\.(js|mjs)$/.test(file)?'text/javascript':file.endsWith('.png')?'image/png':'image/jpeg');fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
const page=await browser.newPage({viewport:{width:480,height:720}});page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());await page.goto(origin+'/crown/game.html');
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
await page.waitForFunction(()=>window.result||window.trace?.length>3000,{},{timeout:60000}).catch(async e=>{console.error(await page.evaluate(()=>({frames:trace.length,last:trace.at(-1),scheduler:window.scheduler?{tick:scheduler.tick,stopped:scheduler.stopped}:null,scene:game.scene.getScene('game').sys.settings.status})));throw e;});
const data=await page.evaluate(()=>({trace,inputs,appliedInputs,result,journal,terminalTime,renderer:game.renderer.type}));const artifact={...data,mode,browser:browser.version(),engineSha256:sha(engine),schedulerVersion:'canopy-fixed60-prototype-1',errors,missing};fs.writeFileSync(path.join(out,mode+'-browser.json'),JSON.stringify(artifact));if(errors.length||missing.length)throw Error('Browser capture had page/asset errors: '+JSON.stringify({errors,missing}));console.log({frames:data.trace.length,result:data.result,renderer:data.renderer,errors,missing});
}finally{await browser.close();server.close();}
