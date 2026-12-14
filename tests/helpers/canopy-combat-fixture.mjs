import {EventEmitter} from 'node:events';
import {createR25WaveProbe} from '../../treeforce89/frontend/tournament/r25-wave-probe.mjs';
import {attachR25Combat} from '../../treeforce89/frontend/tournament/r25-combat-probe.mjs';
import {faceFlightPath,animateEnemy} from '../../production/canopy-crown-game-source/play/treeforce89/assets/enemy-animation-r14.js';
import {applyEnemyFeedback,setDiveWarning,flashEnemyHit} from '../../production/canopy-crown-game-source/play/treeforce89/assets/enemy-feedback-r7.js';
import {arborwingMount} from '../../treeforce89/frontend/tournament/r25-scene-geometry.mjs';
function visual(){const data=new Map();return Object.assign(new EventEmitter(),{active:true,x:0,y:0,alpha:1,scale:1,setText(){return this},setY(y){this.y=y;return this},setVisible(){return this},setSize(){return this},setDepth(){return this},setStrokeStyle(){return this},setAngle(){return this},setPosition(x,y){this.x=x;this.y=y;return this},setData(k,v){data.set(k,v);return this},getData:k=>data.get(k),setBlendMode(){return this},setAlpha(a){this.alpha=a;return this},setScale(s){this.scale=s;return this},setInteractive(){return this},setDisplaySize(){return this},setOrigin(){return this},setAlign(){return this},setLineSpacing(){return this},setLetterSpacing(){return this},setBackgroundColor(){return this},setPadding(){return this},setColor(){return this},destroy(){if(!this.active)return;this.active=false;this.emit("destroy");for(const child of this.children||[])child.destroy();}});}
function fixture({wave=0,seed=123,missing,inputHarness}={}){
 const log=[],presentation={lessonText:visual(),waveText:visual(),badgeText:visual(),bossHpText:visual(),bossHpFill:visual(),notice:visual(),children:{getByName(){}},banner(){},setLesson(){},clearTouchState(){},sound(){},tone(){}};
 const p=createR25WaveProbe({seed,wave,presentation,faceFlightPath,applyInput:inputHarness?events=>inputHarness.dispatch(events):undefined,onWaveCleared(){this.waveClearing=true;log.push(['clear',this.time.now]);}});
 const callbacks={};
 for(const name of ['drawMeters','pickupBanner','updateHud'])callbacks[name]=function(){log.push([name,this.time.now]);};
 callbacks.endRun=function(){log.push(['terminal',this.time.now]);this.player.setActive(false);this.waveClearing=true;};
 if(missing)delete callbacks[missing];
 const services={add:{sprite:p.objects.displaySprite,rectangle:visual,circle:visual,image:visual,text:visual,container(x,y,children){const o=visual();o.children=children;return o;}},cameras:{main:{shake(){},flash(){}}},input:{manager:{pointers:[]},keyboard:{createCursorKeys:()=>({left:{},right:{}}),addKeys:()=>({A:{},D:{}})}},game:{registry:new Map(),loop:{actualFps:60}},stageText:visual(),powerText:visual(),turboText:visual(),fpsText:visual(),coordText:visual(),fireText:visual(),pruneText:visual()};
 if(inputHarness)services.input=inputHarness.input;
 const effects={inputEnvironment:inputHarness?.environment,faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,arborwingMount,sound(){},tone(){},particles(){},enemyDeathFx(){}};
 attachR25Combat(p,{effects,services,callbacks});if(inputHarness)p.scene.bindInput();return {p,s:p.scene,log,effects,services,callbacks};
}

export {fixture,visual};
