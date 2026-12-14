// Local diagnostic capture only. Uses installed Playwright/Chromium; never publishes.
import crypto from 'node:crypto';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=path.resolve('release/canopy-crown-playable'),out=path.resolve('release/canopy-browser-probe');
const mode=process.argv[2]||'idle';if(!['idle','fire','pause'].includes(mode))throw Error('Expected idle, fire or pause');
fs.mkdirSync(out,{recursive:true});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync('docs/canopy-crown/playable-candidate.json'));
for(const [file,record] of Object.entries(manifest.payload))if(sha(fs.readFileSync(root+file))!==record.sha256)throw Error('Review payload hash mismatch: '+file);
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}#game{width:480px;height:720px}</style></head><body><div id="game"></div><script type="module">
import {createCanopyGame} from '/play/treeforce89/assets/arcade-review-r25.js';
window.inputs=[];window.trace=[];window.result=null;window.terminalTime=null;
window.game=createCanopyGame(document.getElementById('game'),{initialScene:'game',tournamentTicket:{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:'50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a',seed:123},requestNewRun(){},onTournamentEnd(r,j){window.result=r;window.journal=j;window.terminalTime=game.scene.getScene("game").time.now;}});
for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{if(['z','Escape'].includes(e.key))inputs.push({frame:trace.length,event:{type:'key',key:e.key==='z'?'Z':'ESC',down:type==='keydown'}});});
game.events.on('poststep',()=>{const s=game.scene.getScene('game');if(!s?.run||!s.sys.isActive())return;trace.push({paused:!!s.paused,now:s.time.now,elapsed:s.time.now-s.waveStart,delta:game.loop.delta,tweenNow:s.tweens.prevTime,tweenStart:s.tweens.startTime,score:s.run.score,wave:s.run.wave,lives:s.lives,spawned:s.waveSpawned,player:[s.player.x,s.player.y],enemies:s.enemies.getChildren().map(e=>[e.formationIndex,e.x,e.y,e.hp,e.diving,e.returning]),bullets:s.bullets.getChildren().map(e=>[e.x,e.y])});});
</script></body></html>`;
const errors=[],missing=[];
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');if(url.pathname==='/crown/game.html'){res.setHeader('Content-Type','text/html');return res.end(html);}const file=path.resolve(root,'.'+url.pathname);if(!file.startsWith(root+'/')||!fs.existsSync(file)){missing.push(url.pathname);res.statusCode=404;return res.end();}res.setHeader('Content-Type',/\.(js|mjs)$/.test(file)?'text/javascript':file.endsWith('.png')?'image/png':'image/jpeg');fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});try{
const page=await browser.newPage({viewport:{width:480,height:720}});page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());await page.goto(origin+'/crown/game.html');
if(mode==='fire'||mode==='pause'){await page.waitForFunction(()=>window.trace?.length>=2);await page.keyboard.down('z');}
if(mode==='pause'){
 await page.waitForFunction(()=>window.trace.at(-1)?.now>=4000);await page.keyboard.press('Escape');
 await page.waitForFunction(()=>window.trace.filter(r=>r.paused).length>=90);await page.keyboard.press('Escape');
 await page.keyboard.up('z');await page.keyboard.down('z');
}
await page.waitForFunction(()=>window.result||window.trace?.length>3000,{},{timeout:60000});
const data=await page.evaluate(()=>({trace,inputs,result,journal,terminalTime,renderer:game.renderer.type}));const artifact={...data,mode,browser:browser.version(),engineSha256:manifest.payload['/play/treeforce89/assets/arcade-review-r25.js'].sha256,errors,missing};fs.writeFileSync(path.join(out,mode+'-browser.json'),JSON.stringify(artifact));if(errors.length||missing.length)throw Error('Browser capture had page/asset errors: '+JSON.stringify({errors,missing}));console.log({frames:data.trace.length,result:data.result,renderer:data.renderer,errors,missing});
}finally{await browser.close();server.close();}
