import * as T from 'three';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';

const beds=[];
const matrix=new T.Matrix4(),view=new T.Frustum();

// Reuse the vertex buffers and change only the triangle list between levels.
function simplify(g,ratio,error){
  if(!MeshoptSimplifier.supported || !g.index)return g;
  const pos=g.attributes.position,indices=g.index.array;
  const coords=pos.isInterleavedBufferAttribute?pos.clone().array:pos.array;
  const target=3*Math.floor(indices.length*ratio/3);
  const [reduced]=MeshoptSimplifier.simplify(indices,coords,3,target,error,['Prune','Permissive']);
  if(reduced.length<36)return g;
  const geo=new T.BufferGeometry();
  geo.attributes={...g.attributes};
  geo.setIndex(new T.BufferAttribute(reduced,1));
  return geo;
}

// One compact list per species and detail level. Only upload changed slots.
// Root transforms are fixed in garden coordinates throughout the visit.
export async function preparePlants(group){
  if(beds.length)return;
  if(MeshoptSimplifier.supported)await MeshoptSimplifier.ready;
  for(const source of [...group.children]){
    if(!source.isInstancedMesh)continue;
    const g=source.geometry,tree=source.userData.tree;
    const levels=source.userData.crowns || [
      !tree && g.index?.count>16000?simplify(g,.47,.012):g,
      simplify(g,tree?.25:.145,.044),simplify(g,tree?.052:.032,.15)
    ];
    const rows=levels.map(geo=>{
      const mesh=new T.InstancedMesh(geo,source.material,source.count);
      mesh.castShadow=source.castShadow;
      mesh.receiveShadow=source.receiveShadow;
      mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if(source.instanceColor)mesh.instanceColor=source.instanceColor.clone().setUsage(T.DynamicDrawUsage);
      group.add(mesh);
      return {mesh,slots:new Int32Array(source.count).fill(-1),used:0,dirty:false};
    });
    if(!g.boundingSphere)g.computeBoundingSphere();
    const plants=[];
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,matrix);
      const sphere=g.boundingSphere.clone().applyMatrix4(matrix);
      sphere.radius+=tree?.98:.08;
      plants.push({sphere,level:-1});
    }
    group.remove(source);
    beds.push({source,plants,rows,tree});
  }
}

// Conservatively project a plant's bounding box through the eye onto the
// slab. Reject it only when all extreme projections fall inside the slab.
export function behindSlab(eye,sphere,floor){
  const r=sphere.radius,c=sphere.center;
  if(eye.y<=floor || c.y+r>=floor || Math.abs(eye.x)>8 || Math.abs(eye.z)>7.1)return false;
  const t=(eye.y-floor)/(eye.y-c.y-r);
  return Math.abs(eye.x+(c.x-eye.x)*t)+r*t<8 &&
         Math.abs(eye.z+(c.z-eye.z)*t)+r*t<7.1;
}
export function updatePlants(camera,distant,fast,allViews,floor=0){
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const {source,plants,rows,tree} of beds){
    for(const row of rows){row.used=0;row.dirty=false;}
    if(tree || !distant){
      for(let i=0;i<plants.length;i++){
        const p=plants[i],sphere=p.sphere;
        if(!allViews && (!view.intersectsSphere(sphere) ||
           (floor && behindSlab(camera.position,sphere,floor))))continue;
        const d=sphere.distanceToPoint(camera.position);
        if(!tree && d>(fast?20:32))continue;
        const close=tree?(fast?1.25:3.2):fast?.64:2.25;
        const mid=tree?(fast?6.5:12):fast?3:8.5;
        // Hysteresis avoids repeated swaps on the boundary while walking.
        p.level=d<close+(p.level===0?.52:0)?0:d<mid+(p.level===1?1:0)?1:2;
        const row=rows[p.level],slot=row.used++;
        if(row.slots[slot]===i)continue;
        row.slots[slot]=i;
        row.dirty=true;
        source.getMatrixAt(i,matrix);
        row.mesh.setMatrixAt(slot,matrix);
        if(source.instanceColor)row.mesh.instanceColor.copyAt(slot,source.instanceColor,i);
      }
    }
    for(const {mesh,used,dirty} of rows){
      mesh.visible=used>0;
      mesh.count=used;
      if(dirty){
        mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    }
  }
}
