import * as T from 'three';
import {seconds} from './fountain.js';
import {surface,shadow} from './model.js';
import {model} from './library.js';

const [specimen,bark,twig,barkNormal,twigNormal]=await Promise.all([
  model('canopy'),...['bark','twig','barknormal','twignormal'].map(surface)
]);
for(const map of [bark,twig,barkNormal,twigNormal]){
  map.flipY=false;
  map.wrapS=map.wrapT=T.RepeatWrapping;
}
barkNormal.colorSpace=twigNormal.colorSpace=T.NoColorSpace;
const timber=(map,normalMap)=>new T.MeshStandardMaterial({map,normalMap,
  normalScale:new T.Vector2(.64,.64),roughness:.89});
const foliage=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
foliage.onBeforeCompile=shader=>{
  shader.uniforms.treeTime=seconds;
  shader.vertexShader='uniform float treeTime;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=treeTime*1.25+modelMatrix[3].x;
    transformed.x+=.009*max(position.y-1.6,0.)*sin(phase+position.z*2.);
    transformed.z+=.006*sin(1.5*phase+position.x*4.);`);
};
const finishes={trunk:timber(bark,barkNormal),branches:timber(twig,twigNormal),foliage};
specimen.traverse(m=>{
  if(!m.isMesh) return;
  m.material=finishes[m.name];
  m.castShadow=m.receiveShadow=true;
});
// The distant crown shares the same scattering pattern with larger leaves.
const full=specimen.getObjectByName('foliage').geometry;
const sparse=new T.BufferGeometry();
const count=2000,positions=full.attributes.position.array.slice(0,count*15);
for(let i=0;i<positions.length;i+=15){
  for(let k=0;k<15;k++){
    const mid=full.attributes.position.array[i+6+k%3];
    positions[i+k]=mid+(positions[i+k]-mid)*1.77;
  }
}
sparse.setAttribute('position',new T.BufferAttribute(positions,3));
sparse.setAttribute('color',full.attributes.color);
sparse.setAttribute('normal',full.attributes.normal);
sparse.setIndex(new T.BufferAttribute(full.index.array.slice(0,count*12),1));
const crowns=[];
export function treeDetail(camera){
  for(const [tree,leaves] of crowns){
    const d=camera.position.distanceTo(tree.position);
    if(d<14) leaves.geometry=full;
    if(d>17) leaves.geometry=sparse;
  }
}
export function grove(group,sites){
  const garden=new T.Group();
  for(const [x,z] of sites){
    const tree=specimen.clone();
    tree.position.set(x,.74,z);
    tree.rotation.y=x*1.33+z;
    const size=1.18+.21*Math.sin(x+z);
    tree.scale.set(size,1.19+.19*Math.cos(z),size);
    crowns.push([tree,tree.getObjectByName('foliage')]);
    garden.add(tree);
    shadow(group,x,z,4.9,4.8,.78);
  }
  return garden;
}
function breeze(material,strength) {
  material.customProgramCacheKey=()=>`breeze-${strength}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=seconds;
    shader.vertexShader='uniform float gardenTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float phase=dot(root,vec2(.84,.56))+gardenTime*1.45;
      transformed.x+=uv.x*${strength}*(sin(phase)+.38*sin(phase*2.8));
      `);
  };
}

// One shared tuft. Each blade bends along a quadratic arc, tapering to
// a sunlit tip. Vary height, angle and colour across the planting beds.
export function ornamentalGrass(sites) {
  const vertices=[],colors=[],uv=[],indices=[];
  for(let i=0;i<26;i++){
    const a=i*2.39996, dx=Math.cos(a),dz=Math.sin(a);
    const reach=.07+.18*(i/26);
    const height=.48-.22*i/26+.095*Math.sin(7*i);
    const offset=vertices.length/3;
    for(let j=0;j<=4;j++){
      const t=j/4,r=reach*(.24+t*t);
      const width=.012*(1-t)+.001;
      for(const side of [-1,1]){
        vertices.push(dx*r-side*dz*width,height*t*(1.48-.48*t),dz*r+side*dx*width);
        colors.push(.032+t*t*.37,.072+t*.41,.016+t*t*.107);
        uv.push(t,(side+1)/2);
      }
      if(j){
        const n=offset+j*2;
        indices.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
  }
  const shape=new T.BufferGeometry();
  for(const [name,values,size] of [['position',vertices,3],['color',colors,3],['uv',uv,2]])
    shape.setAttribute(name,new T.Float32BufferAttribute(values,size));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
  breeze(material,.033);
  const tufts=new T.InstancedMesh(shape,material,sites.length);
  sites.forEach(([x,z,y=.862],i)=>{
    const s=.79+.27*Math.sin(i*2.81+x);
    const m=new T.Matrix4().makeRotationY(i*1.33);
    m.scale(new T.Vector3(1.1,s,1.1)).setPosition(x,y,z);
    tufts.setMatrixAt(i,m);
  });
  tufts.receiveShadow=true;
  return tufts;
}
