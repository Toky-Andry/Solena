import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
// Start GLB downloads independently of the texture module’s top-level await.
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
