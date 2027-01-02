import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {microfinish} from './microfinish.js';
import {surface} from './model.js';

// Poly Haven CC0 models retain their original diffuse, normal and material maps.
import {models,loaded} from './startup.js';
const loader=new GLTFLoader();
const cache=new Map();
async function readModel(path){
  const compact=window.phoneFiles?.[path];
  if(!compact)return loader.loadAsync(window.embedded?.[path] || path);
  const response=await fetch(compact);
  if(!response.ok)throw Error('Model unavailable: '+response.status);
  const stream=response.body.pipeThrough(new DecompressionStream('gzip'));
  return loader.parseAsync(await new Response(stream).arrayBuffer(),'assets/');
}
export function model(name) {
  if(!cache.has(name)) {
    const path='assets/'+name+'.glb';
    cache.set(name,readModel(path).then(result=>{loaded();return result.scene}));
  }
  return cache.get(name);
}

for(const name of models)model(name).catch(()=>{});

const finishes=new Map();
function finishMap(key){
  if(!finishes.has(key)) finishes.set(key,surface(key));
  return finishes.get(key);
}
export async function finish(name,color,repeatX,repeatY,roughness=1) {
  const images=await Promise.all(['','normal','rough'].map(suffix=>finishMap(name+suffix)));
  const [map,normalMap,roughnessMap]=images.map(texture=>texture.clone());
  for(const texture of [map,normalMap,roughnessMap]) {
    texture.repeat.set(repeatX,repeatY);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
  }
  normalMap.colorSpace=roughnessMap.colorSpace=T.NoColorSpace;
  const material=new T.MeshStandardMaterial({map,color,normalMap,roughnessMap,roughness});
  material.userData.finish=name;
  material.customProgramCacheKey=()=>name;
  material.onBeforeCompile=shader=>microfinish(shader,material);
  const strength={deck:.73,pavers:.8,sward:.66,olive:.81,flax:.49}[name];
  if(strength){
    // Packed ARM uses red for occlusion and green for roughness, UV0 for both.
    material.aoMap=roughnessMap;
    material.aoMapIntensity=strength;
  }
  return material;
}

// Flatten the glTF transforms so imported furniture is included in the same
// shadow atlas and collision coordinates as the apartment.
export function furnish(group,source,x,y,z,yaw,scale) {
  const instance=source.clone();
  instance.rotation.y=yaw;
  instance.scale.set(...scale);
  instance.position.set(x,y,z);
  instance.updateMatrixWorld(true);
  instance.traverse(child=>{
    if(!child.isMesh) return;
    const geometry=child.geometry.clone().applyMatrix4(child.matrixWorld);
    const mesh=new T.Mesh(geometry,child.material);
    group.add(mesh);
  });
}
