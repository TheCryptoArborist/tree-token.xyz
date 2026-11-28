// Build-only review payload from captured, hash-verified r25. Never publishes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {BASE_ENGINE} from './game-runtime.mjs';
const source='production/canopy-crown-game-source',out='release/canopy-crown-playable';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync(source+'/manifest.json'));
for(const [p,r] of Object.entries(manifest.records))assert.equal(sha(fs.readFileSync(source+p)),r.sha256,p);
fs.mkdirSync(out,{recursive:true});fs.cpSync(source,out,{recursive:true});
const enginePath='/play/treeforce89/assets/arcade-review-r25.js';
let engine=fs.readFileSync(source+enginePath,'utf8');assert.equal(sha(engine),BASE_ENGINE);
const patches=[];
function replace(before,after,label){assert.equal(engine.split(before).length,2,label);engine=engine.replace(before,after);patches.push(label);}
replace('import{N as e,j as t}from"./index-review-r25.js";', 'import{N as e,j as t}from"./bundle-interop.mjs";', 'Remove regular wallet-entry side effects; preserve exact bundler helpers');
replace('function ae(e,t){', 'function ae(e,t){const ticket=validateTournamentOptions(t,location.search);', 'Require fresh tournament options');
replace('preBoot:e=>{', 'preBoot:e=>{e.registry.set("tournamentTicket",ticket);e.registry.set("onTournamentEnd",t.onTournamentEnd);', 'Bind review ticket and diagnostic callback');
replace('init(e){this.resumeRun=e?.resume}', 'init(e){initTournamentScene(this,e)}', 'Reject resumes and ticket reuse');
replace('let e=this.resumeRun?.seed??Date.now()>>>0;', 'let e=this.game.registry.get("tournamentTicket").seed;', 'Ticket-bound random seed');
replace('this.game.registry.get(`serverRunId`)??`grove-${e.toString(16)}`','this.game.registry.get("tournamentTicket").runId','Ticket run identity');
replace('mode:`ARCADE`','mode:`CANOPY_CROWN_REVIEW`','Separate mode identifier');
replace('let t=Number(new URLSearchParams(window.location.search).get(`wave`)),r=this.resumeRun?Math.max(0,Math.min(this.resumeRun.wave,P.length-1)):Number.isInteger(t)&&t>=1&&t<=P.length?t-1:0;', 'let r=0;', 'Always start at wave one');
replace('e.addKey(`BACKTICK`).on(`down`,()=>{this.debug=!this.debug,this.debugPanel.setVisible(this.debug)})','e.addKey(`BACKTICK`).on(`down`,()=>{})','Disable debug shortcut');
const debug=engine.slice(engine.indexOf('makeDebug(){'),engine.indexOf('},ie=class'));
replace(debug,'makeDebug(){this.debugPanel=this.add.container(0,0,[]).setVisible(!1)}','Remove debug actions from candidate');
const over=engine.slice(engine.indexOf('ie=class'),engine.indexOf(';function X(e)',engine.indexOf('ie=class')));
replace(over,'ie=class extends n.Scene{constructor(){super(`gameover`)}create(e){renderTournamentReport(this,e)}}','Replace paid-continue report with tournament-only report');
const end=engine.slice(engine.indexOf('endRun(e=!1){'),engine.indexOf('updateHud(){',engine.indexOf('endRun(e=!1){')));
replace(end,'endRun(e=!1){endTournamentRun(this,e)}','Diagnostic completion only; no regular score events');
replace('if(!t?.homeOnly)installHolidaySelector(game,e,t);','', 'Freeze normal presentation; remove seasonal selector');
replace('branchMount(){const mount=arborwingMount(this);if(mount)return mount;return[{x:9,y:15},{x:14,y:13},{x:18,y:8},{x:21,y:1},{x:25,y:-8}][this.stage]}','branchMount(){return tournamentMount(this)}','Use reviewed renderer-independent firing origins');
replace('i=T(this,r);if(this.paused||i.pausePressed)return;', 'i=(observeFrame(this,e,t,r),T(this,r));if(this.paused||i.pausePressed)return;', 'Observe actual frame clock and keyboard/gamepad state without changing controls');
replace('this.player.x=n.Math.Clamp(this.player.x+t,35,445),this.dragLast=e.x', 'observeInput(this,"drag",[t]),this.player.x=n.Math.Clamp(this.player.x+t,35,445),this.dragLast=e.x', 'Record direct touch drag deltas before existing clamp');
engine='import {observeFrame,observeInput} from "./input-journal.mjs";\nimport {validateTournamentOptions,initTournamentScene,endTournamentRun,renderTournamentReport} from "./game-runtime.mjs";\nimport {tournamentMount} from "./tournament-mounts.mjs";\n'+engine;
fs.writeFileSync(out+enginePath,engine);
for(const name of ['game-runtime.mjs','tournament-mounts.mjs','input-journal.mjs'])fs.copyFileSync('scripts/canopy-crown/'+name,out+'/play/treeforce89/assets/'+name);
fs.copyFileSync(source+'/bundle-interop.mjs',out+'/play/treeforce89/assets/bundle-interop.mjs');
// Enable the approved render/art helpers at the isolated review route only.
for(const name of ['desktop-render-review-r24.mjs','arborwing-hd-review-r24.mjs']){
 const file=out+'/play/treeforce89/assets/'+name;let s=fs.readFileSync(file,'utf8');
 const old="location.pathname.startsWith('/play/treeforce89/review/arborwing/')";
 assert(s.includes(old));s=s.replaceAll(old,old+"||location.pathname==='/crown/game.html'");fs.writeFileSync(file,s);
}
const payload={};
function inventory(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())inventory(file);else if(entry.name!=='manifest.json'){const data=fs.readFileSync(file);payload['/'+path.relative(out,file)]={sha256:sha(data),bytes:data.length};}}}
inventory(out);
const report={payload,packageSha256:sha(JSON.stringify(payload)),reviewOnly:true,publishable:false,baseEngineSha256:BASE_ENGINE,candidateEngineSha256:sha(engine),patches,blocked:['Authoritative game-specific evidence validation','Real wallet bridge','WebGL/Canvas and mobile gameplay verification','Full production preservation release']};
fs.writeFileSync(out+'/manifest.json',JSON.stringify(report,null,2)+'\n');fs.writeFileSync('docs/canopy-crown/playable-candidate.json',JSON.stringify(report,null,2)+'\n');console.log(report);

fs.writeFileSync("production/canopy-crown-preview/game-package.json", JSON.stringify({baseEngineSha256:report.baseEngineSha256,candidateEngineSha256:report.candidateEngineSha256,packageSha256:report.packageSha256})+"\n");
