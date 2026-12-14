// Partial r25 bootstrap: real groups, player, art geometry and simulation phases.
// Wave/run initialization, input, HUD, callbacks and terminal lifecycle remain separate.
import metadata from './r25-geometry.json' with {type:'json'};
import {geometryMethods,geometryDefaults,initializePlayer} from './r25-scene-geometry.mjs';
import {tournamentMount} from '../../../scripts/canopy-crown/tournament-mounts.mjs';
import {createSimulationScene} from './simulation-scene.mjs';
export function createR25GeometryScene({artMode='reviewed-webgl',update,applyInput}={}){
 if(!['reviewed-webgl','original-canvas'].includes(artMode))throw Error('Unsupported r25 art mode');
 const driver=createSimulationScene({catalog:metadata.catalog,update,applyInput});
 const registry=new Map(Object.entries(artMode==='reviewed-webgl'?structuredClone(metadata.reviewedRegistry):{}));
 const scene=driver.scene;
 scene.registry={get:key=>registry.get(key),set(key,value){registry.set(key,value);return this;}};
 Object.assign(scene,geometryDefaults,geometryMethods);
 // Preserve the already-approved tournament override across both art profiles.
 scene.branchMount=function(){return tournamentMount(this);};
 scene.makeGroups();initializePlayer.call(scene);
 return driver;
}
