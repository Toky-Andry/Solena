import * as T from 'three';
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js';

// The lightmap unwrap expands every triangle. Restore shared vertex indices
// after baking, without welding across UV seams or hard normal boundaries.
export function indexBakedMeshes(root){
  for(const {geometry:g} of root.children){
    if(!g || g.index || !g.attributes.uv1 || g.attributes.position.count<900) continue;
    const attrs=Object.entries(g.attributes);
    const n=g.attributes.position.count;
    const buckets=new Int32Array(2**Math.ceil(Math.log2(n)));
    const prev=new Int32Array(n),unique=new Int32Array(n),index=new Uint32Array(n);
    const positions=new Uint32Array(g.attributes.position.array.buffer);
    const columns=attrs.map(([,a])=>[a.array,a.itemSize]);
    let size=0;
    for(let i=0;i<n;i++){
      const j=i*3;
      const hash=(Math.imul(positions[j],73856093)^Math.imul(positions[j+1],19349663)^
        Math.imul(positions[j+2],83492791))>>>0;
      const k=(hash^(hash>>>16))&(buckets.length-1);
      let slot=buckets[k]-1;
      search:while(slot>=0){
        const u=unique[slot];
        for(let a=0;a<columns.length;a++){
          const data=columns[a][0],width=columns[a][1];
          for(let c=0;c<width;c++) if(data[u*width+c]!==data[i*width+c]){
            slot=prev[slot];continue search;
          }
        }
        break;
      }
      if(slot<0){
        slot=size++;
        unique[slot]=i;
        prev[slot]=buckets[k]-1;
        buckets[k]=slot+1;
      }
      index[i]=slot;
    }
    if(size>n*.9) continue;
    for(const [name,a] of attrs){
      const w=a.itemSize,data=new a.array.constructor(size*w);
      for(let i=0;i<size;i++) for(let c=0;c<w;c++) data[i*w+c]=a.array[unique[i]*w+c];
      g.setAttribute(name,new T.BufferAttribute(data,w,a.normalized));
    }
    g.setIndex(new T.BufferAttribute(size<65535?new Uint16Array(index):index,1));
  }
}

const furniture=[];
const boxes=[],hidden=[];
const projection=new T.Matrix4(),localFrame=new T.Matrix4(),view=new T.Frustum();

// Project all four horizontal corners onto a floor-to-ceiling partition.
// Reject a mesh only when the whole box lies in its shadow from this eye.
function screened(eye,min,max,axis,lateral,wall,left,right){
  const e=eye[axis],a=min[axis],b=max[axis];
  if(e<wall?a<=wall+.02:b>=wall-.02)return false;
  const origin=eye[lateral];
  const near=(wall-e)/((e<wall?a:b)-e),far=(wall-e)/((e<wall?b:a)-e);
  const start=min[lateral]-origin,end=max[lateral]-origin;
  return origin+Math.min(start*near,start*far)>left && origin+Math.max(end*near,end*far)<right;
}

export function cullFurniture(camera,flat,excluded){
  camera.updateMatrixWorld();
  localFrame.makeTranslation(flat.position.x,flat.position.y,flat.position.z);
  projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(localFrame);
  view.setFromProjectionMatrix(projection);
  const eye=camera.position;
  for(const {mesh,box} of boxes){
    if(!mesh.visible)continue;
    const {min,max}=box;
    if(!view.intersectsBox(box) ||
      screened(eye,min,max,'x','z',-1.93,-4.96,-.36) ||
      screened(eye,min,max,'x','z',2,-4.96,-.36) ||
      screened(eye,min,max,'z','x',-.27,-5.01,-.79) ||
      screened(eye,min,max,'z','x',-.27,.79,2.45) ||
      (!excluded.has('eastDoor') && screened(eye,min,max,'z','x',-.27,4.04,7.28))){
      hidden.push(mesh);
      mesh.visible=false;
    }
  }
}
export function restoreFurniture(){
  for(const mesh of hidden)mesh.visible=true;
  hidden.length=0;
}
const localEye=new T.Vector3();

// Distant props reuse their original normal, texture and Cycles chart buffers.
// Constrain the error in metres and preserve seams at chart boundaries.
export async function prepareFurniture(flat){
  if(!opt.supported || furniture.length)return;
  await opt.ready;
  for(const mesh of flat.children){
    const g=mesh.geometry;
    if(g?.attributes.uv1 && !mesh.material?.name?.includes('drape')){
      g.computeBoundingBox();
      boxes.push({mesh,box:g.boundingBox.clone().applyMatrix4(mesh.matrix)});
    }
    if(!g?.index || g.index.count<4500 || !g.attributes.uv1 || mesh.userData.zone==='slab')continue;
    const {position,normal,uv1}=g.attributes;
    if(!normal || !position || position.isInterleavedBufferAttribute)continue;
    const attrs=new Float32Array(position.count*5);
    for(let i=0;i<position.count;i++){
      attrs[i*5]=normal.getX(i);
      attrs[i*5+1]=normal.getY(i);
      attrs[i*5+2]=normal.getZ(i);
      attrs[i*5+3]=uv1.getX(i);
      attrs[i*5+4]=uv1.getY(i);
    }
    const [index]=opt.simplifyWithAttributes(g.index.array,position.array,3,
      attrs,5,[.012,.012,.012,.28,.28],null,3*Math.floor(g.index.count*.11),.008,['ErrorAbsolute']);
    if(index.length>g.index.count*.86 || !index.length)continue;
    g.computeBoundingBox();
    const low=new T.BufferGeometry();
    low.attributes={...g.attributes};
    low.setIndex(new T.BufferAttribute(index,1));
    furniture.push({mesh,g,low,box:g.boundingBox.clone().applyMatrix4(mesh.matrix)});
  }
}

export function furnitureDetail(pose,base){
  localEye.set(pose.x,pose.y-base,pose.z);
  for(const {mesh,g,low,box} of furniture){
    const d=box.distanceToPoint(localEye);
    if(d>3.1)mesh.geometry=low;
    if(d<2.55)mesh.geometry=g;
  }
}
