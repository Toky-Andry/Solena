import * as T from 'three';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';

// Keep UVs, normals and the original vertices. Only the triangle list changes.
const variants=new Map();
const beds=[];
export async function preparePlants(group){
  if(!MeshoptSimplifier.supported) return;
  await MeshoptSimplifier.ready;
  for(const mesh of group.children){
    const g=mesh.geometry;
    if(!mesh.isInstancedMesh || !g.index || g.index.count<900) continue;
    if(!variants.has(g)){
      const pos=g.attributes.position;
      const coords=pos.isInterleavedBufferAttribute ? pos.clone().array : pos.array;
      const indices=g.index.array;
      const simplify=(ratio,error)=>{
        const target=3*Math.floor(indices.length*ratio/3);
        const [reduced]=MeshoptSimplifier.simplify(indices,coords,3,target,error,['Prune','Permissive']);
        if(reduced.length<36) return g;
        const geo=new T.BufferGeometry();
        geo.attributes={...g.attributes};
        geo.setIndex(new T.BufferAttribute(reduced,1));
        return geo;
      };
      variants.set(g,[g,simplify(.21,.035),simplify(.048,.115)]);
    }
    mesh.computeBoundingBox();
    beds.push({mesh,bounds:mesh.boundingBox,levels:variants.get(g)});
  }
}
export function updatePlants(camera,distant){
  for(const {mesh,bounds,levels} of beds){
    mesh.visible=!distant;
    if(distant) continue;
    const distance=bounds.distanceToPoint(camera.position);
    mesh.geometry=levels[distance<4?0:distance<12?1:2];
  }
}
