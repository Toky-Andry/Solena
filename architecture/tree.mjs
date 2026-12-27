// Build a compact botanical mesh from the Poly Haven Tree Small 02 glTF.
import fs from 'node:fs';
import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {MeshoptSimplifier as opt} from 'three/addons/libs/meshopt_simplifier.module.js';
await opt.ready;
const base='.tools/raw/tree_small_02';
const doc=JSON.parse(fs.readFileSync(base+'.gltf'));
const bin=fs.readFileSync(base+'.bin');
function read(id){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
  const type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  return new type(bin.buffer,bin.byteOffset+v.byteOffset,v.byteLength/type.BYTES_PER_ELEMENT);
}
const scene=new T.Group();
for(const start of [0,10]){
  const pos=read(start),normal=read(start+1),uv=read(start+2),idx=read(start+4);
  const [indices]=opt.simplify(idx,pos,3,start?14700:32400,.013,['Permissive','Prune']);
  const remap=new Map(),vertices=[],normals=[],coords=[];
  const compact=Array.from(indices,i=>{
    if(!remap.has(i)){
      remap.set(i,remap.size);
      vertices.push(...pos.subarray(i*3,i*3+3));
      normals.push(...normal.subarray(i*3,i*3+3));
      coords.push(...uv.subarray(i*2,i*2+2));
    }
    return remap.get(i);
  });
  const g=new T.BufferGeometry();
  g.setIndex(compact);
  for(const [name,data,size] of [['position',vertices,3],['normal',normals,3],['uv',coords,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial());
  mesh.name=start?'trunk':'branches';
  scene.add(mesh);
}
let seed=524;
const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
const centers=read(5),leaves=[],colors=[],index=[];
for(let j=0;j<7300;j++){
  const k=Math.floor(random()*centers.length/3)*3;
  const x=centers[k],y=centers[k+1],z=centers[k+2];
  const a=random()*Math.PI*2, r=.081+.084*random(), slope=random()-.44;
  const exposure=(.48+random()*.62)*(.5+.19*(y-1.4));
  const tint=.12+random()*.16;
  function point(u,v,h){
    leaves.push(x+r*(u*Math.cos(a)-v*Math.sin(a)),y+r*(h+u*slope),z+r*(u*Math.sin(a)+v*Math.cos(a)));
    const light=exposure*(.88+.25*u);
    colors.push(tint*light,.396*light,.059*light);
  }
  point(-.6,0,0); point(.02,-.41,.07); point(.09,0,.22); point(.02,.41,.07); point(.78,0,-.12);
  const i=j*5;
  index.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3);
}
const g=new T.BufferGeometry();
g.setAttribute('position',new T.Float32BufferAttribute(leaves,3));
g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
g.setIndex(index);
g.computeVertexNormals();
const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
mesh.name='foliage';
scene.add(mesh);
globalThis.FileReader=class {
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend();}
};
const file=await new GLTFExporter().parseAsync(scene,{binary:true});
fs.writeFileSync('assets/canopy.glb',Buffer.from(file));
console.log(scene.children.map(m=>[m.name,m.geometry.index.count/3]));
