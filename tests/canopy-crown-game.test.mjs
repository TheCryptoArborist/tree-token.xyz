import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {validateTournamentOptions,initTournamentScene,endTournamentRun,BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
const runId='12345678-abcd-4abc-8abc-123456789abc';
const options=()=>({initialScene:'game',tournamentTicket:{runId,eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123},requestNewRun:()=>{},onTournamentEnd:()=>{}});
const engine=fs.readFileSync('release/canopy-crown-playable/play/treeforce89/assets/arcade-review-r25.js','utf8');
const base=fs.readFileSync('production/canopy-crown-game-source/play/treeforce89/assets/arcade-review-r25.js','utf8');
test('actual emitted factory requires a pinned fresh ticket and cannot accept paid continues/test entry',()=>{
 const source=engine.slice(engine.indexOf('function ae(e,t){'),engine.indexOf('export{ae as createCanopyGame}'));
 let config;
 const make=vm.runInNewContext(source+';ae',{validateTournamentOptions,location:{search:''},n:{Game:class{constructor(c){config=c;}},AUTO:0,Scale:{FIT:1,CENTER_BOTH:2}},I:{bg:0},te:class{},ne:class{},re:class{},ie:class{},J:{},installDesktopRenderReview:()=>{},installMobileTouchbar:()=>{},audioLifecycle:{bind:()=>{}}});
 make({},options());const registry=new Map();config.callbacks.preBoot({registry});assert.equal(registry.get('tournamentTicket').runId,runId);assert(Object.isFrozen(registry.get('tournamentTicket')));
 assert.throws(()=>make({},{}),/ticket/);
 for(const extra of [{resumeRun:{score:50}},{requestCheckout:()=>{}},{initialScene:'title'},{homeOnly:true}])assert.throws(()=>make({},{...options(),...extra}),/fresh/);
 for(const query of ['?wave=5','?debug=0','?lab=1','?walletDiagnostics=passive'])assert.throws(()=>validateTournamentOptions(options(),query),/disabled/);
 const bad=options();bad.tournamentTicket.build='older';assert.throws(()=>make({},bad),/ticket/);
});
test('scene initialization rejects resumes and reuse; game-end reports remain untrusted and fire once',()=>{
 const registry=new Map([['tournamentTicket',options().tournamentTicket]]),reports=[],transitions=[];
 registry.set('onTournamentEnd',r=>reports.push(r));
 const scene={game:{registry},run:{score:123.6,wave:2,kills:8,shotsFired:30,shotsHit:10},clearTouchState(){},scene:{start:(...args)=>transitions.push(args)}};
 assert.throws(()=>initTournamentScene(scene,{resume:{}}),/continues/);initTournamentScene(scene,{});assert.throws(()=>initTournamentScene(scene,{}),/fresh ticket/);
 endTournamentRun(scene,false);endTournamentRun(scene,false);assert.equal(reports.length,1);assert.equal(reports[0].trusted,false);assert.equal(reports[0].reviewOnly,true);assert.equal(reports[0].score,124);assert.equal(reports[0].runId,runId);assert.equal(reports[0].continues,0);assert.equal(transitions[0][0],'gameover');
});
test('candidate retains actual combat and score logic; removed debug/continue paths cannot appear',()=>{
 for(const [start,end] of [['bindCollisions(){','update(e,t){'],['damagePlayer(){','spawn('],['hitEnemy(e,t,n){','waveData(e=']]){
  const a=base.indexOf(start,base.indexOf('re=class')),b=base.indexOf(end,a+start.length);
  const c=engine.indexOf(start,engine.indexOf('re=class')),d=engine.indexOf(end,c+start.length);
  assert(a>0&&b>a&&c>0&&d>c);assert.equal(engine.slice(c,d),base.slice(a,b),start);
 }
 for(const text of ['`TREE FORCE LAB`','CONTINUE YOUR RUN','20,000 TREE','KEEP YOUR SCORE + CURRENT WAVE','from"./index-review-r25.js"'])assert(!engine.includes(text),text);
 assert(engine.includes('let r=0;this.startWave(r)'));assert(engine.includes('this.lives=3'));
});
test('bundler-only extraction preserves Phaser module interop without loading the wallet entry',async()=>{
 const {N,j}=await import('../production/canopy-crown-game-source/bundle-interop.mjs');
 let count=0;const factory=j((exports,module)=>{count++;module.exports={value:7};});
 assert.equal(N(factory()).default.value,7);factory();assert.equal(count,1);
});
