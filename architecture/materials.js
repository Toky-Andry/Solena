import * as T from 'three';
import {model,finish} from '../library.js';
import {mat,wood,brass,black,light,onyx,limestone} from '../model.js';

// Blender bakes the physical mapping scale into UV0. One shared finish per
// material lets the viewer batch all the individual architectural parts.
const vein=await finish('calacatta',0xfff7ed,1,1,.61);
vein.normalScale.setScalar(.28);
const parquet=await finish('walnut',0xffd2a5,1,1,.84);
parquet.normalScale.setScalar(.38);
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
    const material=finishes[piece.material.name];
    if(!material) throw Error('Finition inconnue '+piece.material.name);
    const geometry=piece.geometry.clone().applyMatrix4(piece.matrixWorld);
    geometry.userData.architecture=true;
    const mesh=new T.Mesh(geometry,material);
    mesh.name=piece.name;
    group.add(mesh);
  });
}
