// Experimental Arcade physics boundary. Renderer/game-object creation remains
// an explicit dependency; this is not a replacement sprite implementation.
import {createPhysicsRuntime} from './phaser-physics.mjs';
const bindings=new WeakMap();
export function simulationPhysicsFor(scene){return bindings.get(scene)||scene.physics;}
export function bindSimulationPhysics(scene,physics){
 if(bindings.has(scene))throw Error('Simulation physics already bound');
 if(!physics?.world||typeof physics.add?.overlap!=='function')throw Error('Invalid simulation physics');
 bindings.set(scene,physics);return ()=>bindings.delete(scene);
}
export function createSimulationPhysics({objectFactory,width=480,height=720}={}){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Invalid world size');
 const {World,Body}=createPhysicsRuntime();
 const scene={sys:{scale:{width,height}}};
 const world=new World(scene,{gravity:{x:0,y:0},debug:false});
 let closed=false,stepping=false,now=0;
 const requireOpen=()=>{if(closed)throw Error('Simulation physics closed');};
 const create=(kind,args)=>{requireOpen();if(typeof objectFactory?.[kind]!=='function')throw Error('Game-object factory required: '+kind);return objectFactory[kind](world,...args);};
 const physics={world,add:{
  overlap(...args){requireOpen();return world.addOverlap(...args);},
  sprite(...args){return create('sprite',args);},group(...args){return create('group',args);},
 }};
 return {physics,world,
  attachBody(object){requireOpen();if(object.body)throw Error('Body already attached');object.body=new Body(world,object);world.add(object.body);return object.body;},
  advance(deltaMs=1000/60){
   requireOpen();if(stepping)throw Error('Reentrant physics step');
   if(!Number.isFinite(deltaMs)||deltaMs<0||deltaMs>1000)throw Error('Invalid physics delta');
   now+=deltaMs;stepping=true;
   try{world.update(now,deltaMs);world.postUpdate();}finally{stepping=false;}
  },
  close(){if(!closed){closed=true;world.destroy();}},
 };
}
