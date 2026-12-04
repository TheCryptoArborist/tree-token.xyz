// Headless scene services around exact released Sprite, Group and Frame classes.
// Texture metadata must be explicitly supplied; no missing-texture fallback.
import {createObjectRuntime} from './phaser-objects.mjs';
export function createSimulationObjects(catalog){
 const {Sprite,Group,Frame,EventEmitter,UpdateList,Events,sceneStep}=createObjectRuntime();
 const textures=new Map();
 for(const [key,definition] of Object.entries(catalog)){
  const {width,height,frames=1}=definition;
  if(!Number.isInteger(width)||width<=0||!Number.isInteger(height)||height<=0||!Number.isInteger(frames)||frames<=0)throw Error('Invalid texture metadata: '+key);
  const texture={key,source:[{width:width*frames,height,resolution:1}]},entries=new Map();
  for(let i=0;i<frames;i++)entries.set(i,new Frame(texture,i,0,i*width,0,width,height));
  texture.get=(frame)=>{const result=entries.get(frame==null||frame==='__BASE'?0:frame);if(!result)throw Error('Unknown frame: '+key+'/'+frame);return result;};
  textures.set(key,texture);
 }
 const textureManager={get(key){if(!textures.has(key))throw Error('Unknown simulation texture: '+key);return textures.get(key);}};
 const list=()=>{const members=new Set();return {add(o){members.add(o);return o;},remove(o){members.delete(o);},exists:o=>members.has(o),get list(){return [...members];},queueDepthSort(){},events:new EventEmitter()};};
 const anims=new EventEmitter();anims.textureManager=textureManager;
 const scene={sys:{textures:textureManager,anims,displayList:list(),events:new EventEmitter(),queueDepthSort(){}}};
 scene.sys.updateList=new UpdateList(scene);
 scene.sys.events.emit(Events.BOOT);scene.sys.events.emit(Events.START);
 return {scene,Events,sceneStep,
  displaySprite(x,y,key,frame){const object=new Sprite(scene,x,y,key,frame);object.addToDisplayList();object.addToUpdateList();return object;},
  close(){scene.sys.events.emit(Events.DESTROY);scene.sys.events.removeAllListeners();},
  sprite(world,x,y,key,frame){const object=new Sprite(scene,x,y,key,frame);object.addToDisplayList();object.addToUpdateList();world.enableBody(object,0);return object;},
  group(world,config){return new Group(world,scene,config);},
 };
}
