// Separate local candidate overlay. Never replaces the approved playable payload.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const source='release/canopy-crown-playable',out='release/canopy-crown-recorded';
const manifest=JSON.parse(fs.readFileSync(source+'/manifest.json'));
for(const [file,r] of Object.entries(manifest.payload))assert.equal(createHash('sha256').update(fs.readFileSync(source+file)).digest('hex'),r.sha256,file);
fs.cpSync(source,out,{recursive:true});const asset=out+'/play/treeforce89/assets/';
let engine=fs.readFileSync(asset+'arcade-review-r25.js','utf8');
function replace(a,b){assert.equal(engine.split(a).length,2,a);engine=engine.replace(a,b);}
replace('init(e){initTournamentScene(this,e)}','init(e){initTournamentScene(this,e);this.sys.events.once("create",()=>installRecordedGameplay(this))}');
replace('this.controllerState=w(typeof navigator<`u`?Array.from(navigator.getGamepads?.()||[]).find(e=>!!e):void 0)','this.controllerState=w(void 0)');
replace('update(e,t){let r=typeof navigator<`u`?Array.from(navigator.getGamepads?.()||[]).find(e=>!!e):void 0','update(e,t){let r=(this.controllerProbe?.getGamepads()||[]).find(e=>!!e)');
for(const [a,b] of [
 ['s.firePointerId=-2;s.fireHeld=true;s.fire(true)','s.mobileActionProbe?.enqueue("down")'],
 ['const release=()=>{const s=scene();if(s){s.fireHeld=false;s.firePointerId=-1}pointer=null}','const release=()=>{scene()?.mobileActionProbe?.enqueue("up");pointer=null}'],
 ['usable()?.toggleAutoFire()','usable()?.mobileActionProbe?.enqueue("auto")'],['usable()?.prune()','usable()?.mobileActionProbe?.enqueue("shield")'],
 ['if(s?.firePointerId===0){s.fireHeld=false;s.firePointerId=-1}','if(s?.firePointerId===0){s.mobileActionProbe?.enqueue("up")}']])replace(a,b);
engine='import {installRecordedGameplay} from "./recorded-gameplay.mjs";\n'+engine;
fs.writeFileSync(asset+'arcade-recorded-r25.js',engine);
for(const name of ['recorded-gameplay','recorded-hud-controls','attempt-recorder','browser-fixed-probe','fixed-scheduler','phaser-motion','browser-keyboard-probe','browser-pointer-probe','touchbar-action-probe','browser-controller-probe'])fs.copyFileSync('treeforce89/frontend/tournament/'+name+'.mjs',asset+name+'.mjs');
console.log('Prepared isolated recorded gameplay candidate');
