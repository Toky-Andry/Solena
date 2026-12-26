import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {surface} from './model.js';

// Poly Haven CC0 models retain their original diffuse, normal and material maps.
const loader=new GLTFLoader();
const cache=new Map();
export function model(name) {
  if(!cache.has(name)) {
    const path='assets/'+name+'.glb';
    const source=window.embedded?.[path] || path;
    cache.set(name,loader.loadAsync(source).then(result=>result.scene));
  }
  return cache.get(name);
}

export async function finish(name,color,repeatX,repeatY,roughness=1) {
  const [map,normalMap,roughnessMap]=await Promise.all(['','normal','rough'].map(suffix=>surface(name+suffix)));
  for(const texture of [map,normalMap,roughnessMap]) {
    texture.repeat.set(repeatX,repeatY);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
  }
  normalMap.colorSpace=roughnessMap.colorSpace=T.NoColorSpace;
  return new T.MeshStandardMaterial({map,color,normalMap,roughnessMap,roughness});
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
