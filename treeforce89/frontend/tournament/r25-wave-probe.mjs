// Diagnostic wave integration only. No player input, combat resolution or trusted score.
import {createR25GeometryScene} from './r25-geometry-scene.mjs';
import {createWaveMethods,createWaveState,worldBoundsHandler} from './r25-wave-methods.mjs';
import {SeededRandom,waves} from './r25-rules.mjs';
export function createR25WaveProbe({seed,wave=0,presentation,onWaveCleared,faceFlightPath,artMode,applyInput}={}){
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error('Unsigned 32-bit seed required');
 if(!Number.isInteger(wave)||wave<0||wave>=waves.length)throw Error('Invalid diagnostic wave');
 if(typeof onWaveCleared!=='function'||typeof faceFlightPath!=='function')throw Error('Explicit wave callbacks required');
 const fields=['lessonText','waveText','badgeText','bossHpText','bossHpFill','notice','children'];
 for(const field of fields)if(!presentation?.[field])throw Error('Presentation dependency required: '+field);
 for(const field of ['banner','setLesson','clearTouchState','sound','tone'])if(typeof presentation[field]!=='function')throw Error('Presentation callback required: '+field);
 const driver=createR25GeometryScene({artMode,applyInput,update(now,delta){this.updateHostileBullets(now,delta);this.updateWaves(now);}});
 const scene=driver.scene;
 Object.assign(scene,createWaveState(),createWaveMethods({Vector2:driver.Vector2,CubicBezier:driver.CubicBezier,faceFlightPath,sound:presentation.sound,tone:presentation.tone}));
 for(const field of [...fields,'banner','setLesson','clearTouchState'])scene[field]=presentation[field];
 scene.events=scene.sys.events;scene.rng=new SeededRandom(seed);
 scene.run={seed,wave:0,kills:0,score:0};
 // Keep completion explicit: no fake round, bonus, or final-score behavior.
 scene.roundSequence=function(){return onWaveCleared.call(scene);};
 scene.physics.world.on('worldbounds',worldBoundsHandler);
 try{scene.startWave(wave);}catch(error){driver.close();throw error;}
 return driver;
}
