import * as T from 'three';
import {model} from '../library.js';
import {surface,mat,wood,brass,black,light,onyx,limestone,elm} from '../model.js';

// Blender bakes the physical mapping scale into UV0. One shared finish per
// material lets the viewer batch all the individual architectural parts.
const [vein,normal,roughness]=await Promise.all(
  ['calacatta','calacattanormal','calacattarough'].map(surface)
);
normal.colorSpace=roughness.colorSpace=T.NoColorSpace;
const finishes={
  Chalk:mat(0xfff7ec,null,.88),
  Limestone:mat(0xfff4e3,limestone,.62),
  Vein:new T.MeshStandardMaterial({map:vein,normalMap:normal,normalScale:new T.Vector2(.28,.28),
    roughnessMap:roughness,roughness:.61,color:0xfff7ed}),
  Travertine:mat(0xfff7ed,onyx,.29),
  Parquet:mat(0xe8c7a1,elm,.43),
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
