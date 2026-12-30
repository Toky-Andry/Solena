import * as T from 'three';
import {model,finish} from '../library.js';
import {mat,wood,brass,black,light,onyx,limestone} from '../model.js';

// Blender bakes the physical mapping scale into UV0. One shared finish per
// material lets the viewer batch all the individual architectural parts.
const [vein,parquet,cladding]=await Promise.all([
  finish('calacatta',0xfff7ed,1,1,.61),finish('walnut',0xffd2a5,1,1,.84),
  finish('walnut',0xf7c48a,1,1,.72)
]);
vein.normalScale.setScalar(.28);
parquet.normalScale.setScalar(.38);
cladding.normalScale.setScalar(.48);
const shellStone=mat(0xfff8ed,limestone,.57);
shellStone.bumpScale=.0023;
const finishes={
  Chalk:mat(0xfff7ec,null,.88),
  Limestone:mat(0xfff4e3,limestone,.62),
  Vein:vein,
  Travertine:mat(0xfff7ed,onyx,.29),
  Parquet:parquet,
  Oak:wood, Bronze:brass, Graphite:black, Reveal:mat(0x675548),
  Ribbon:light, Silk:mat(0xfff7ed,null,.45)
};
export async function architecture(group,name) {
  const source=await model(name);
  source.updateMatrixWorld(true);
  source.traverse(piece=>{
    if(!piece.isMesh) return;
    const material=piece.material.name==='Oak' && (name==='portico'||name==='facade')?
      cladding:piece.material.name==='Silk' && name==='facade'?shellStone:finishes[piece.material.name];
    if(!material) throw Error('Finition inconnue '+piece.material.name);
    const geometry=piece.geometry.clone().applyMatrix4(piece.matrixWorld);
    // The west core replaces four bays of the original colonnade.
    if(name==='portico'){
      const p=geometry.attributes.position,index=geometry.index;
      const keep=[];
      for(let i=0;i<(index?.count??p.count);i+=3){
        const a=index?index.getX(i):i;
        if(p.getX(a)<-10.2 && p.getY(a)<4.2 && p.getZ(a)>-.45 && p.getZ(a)<6.1)continue;
        keep.push(a,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2);
      }
      geometry.setIndex(keep);
    }
    geometry.userData.architecture=true;
    const mesh=new T.Mesh(geometry,material);
    mesh.name=piece.name;
    group.add(mesh);
  });
}
