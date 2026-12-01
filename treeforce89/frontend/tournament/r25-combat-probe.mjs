// Attach actual update/combat to a freshly created diagnostic wave probe.
// This is not an input recorder, complete game bootstrap, or trusted-score boundary.
import {createCombatMethods,createCombatState} from './r25-combat-methods.mjs';
const installed=new WeakSet();
const callbackNames=['updateShield','updateCapture','updatePickups','drawMeters','updateHud','beginRootSnare','scheduleCaptorRaid','rescueCapturedWing','corruptCapturedWing','maybeDropGrowthSeed','maybeDropWeaponCore','maybeDropVictoryTurbo','maybeDropBoom','touchWindfall','collectPickup','endRun','updateBonusIntro','updateWindfall','updateChallenge','togglePause','prune'];
export function attachR25Combat(driver,{effects,services,callbacks={}}={}){
 const scene=driver.scene;
 if(driver.tick!==0||installed.has(scene))throw Error('Combat requires a fresh unbound wave probe');
 for(const field of ['add','cameras','input','game','stageText','powerText','turboText','fpsText','coordText','fireText'])if(!services?.[field])throw Error('Combat service required: '+field);
 for(const [name,callback] of Object.entries(callbacks))if(!callbackNames.includes(name)||typeof callback!=='function')throw Error('Invalid combat callback: '+name);
 const methods=createCombatMethods({Vector2:driver.Vector2,CubicBezier:driver.CubicBezier,...effects});
 for(const [key,value] of Object.entries(createCombatState()))if(!(key in scene))scene[key]=value;
 for(const field of ['add','cameras','input','game','stageText','powerText','turboText','fpsText','coordText','fireText'])scene[field]=services[field];
 for(const name of callbackNames)scene[name]=callbacks[name]||function(){throw Error('Unintegrated gameplay callback: '+name);};
 Object.assign(scene,methods);Object.assign(scene.run,{shotsFired:0,shotsHit:0,perfect:0,maxStage:0});
 scene.bindCollisions();scene.sys.sceneUpdate=scene.update;installed.add(scene);
 return driver;
}
