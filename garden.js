import {estate} from './estate.js';
import {lawnFinish,groundShade,centreZ,islandRadius} from './court.js';
import * as T from 'three';
import {world,carpet,shadow,box,tube,part,mat,plain,black,brass,wood,stone,light,batch,canvasMap} from './model.js';
import {beams} from './optics.js';
import {pool,seconds} from './fountain.js';
import {grove,ornamentalGrass} from './trees.js';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
import {model,finish} from './library.js';

const [pot,grass,paving,deck,fern,shrub,anthurium,cafe,sofa,flower,bush]=await Promise.all([
  model('potted_plant_04'),finish('sward',0xffffff,1,1),finish('pavers',0xffffff,1,1),
  finish('deck',0xfcebdc,1,1),model('fern_02'),model('shrub_03'),
  model('anthurium_botany_01'),model('outdoor_table_chair_set_01'),model('sofa_03'),model('flower_empodium'),model('shrub_02')
]);
sofa.traverse(piece=>{
  if(piece.isMesh) piece.material.color.multiplyScalar(1.42);
});
paving.color.multiplyScalar(2.22);
paving.normalScale.setScalar(1.3);
paving.roughness=.89;
lawnFinish(grass);
groundShade(paving);
groundShade(deck);
deck.normalScale.setScalar(1.12);
deck.roughness=.83;
const grounds=new T.Group();
export const planting=new T.Group();
const shadeStructure=new T.Group();
export const gardens=new T.Group();
gardens.add(grounds,planting,shadeStructure);
world.add(estate);
world.add(gardens);
export const groundLevel=.79;
export const gardenObstacles=[];
function block(x,z,w,d) {
  gardenObstacles.push([x-w/2,x+w/2,z-d/2,z+d/2]);
}
// The main portico has a clear opening between columns 0 and 1.
block(0,-4.26,22.8,8.7);
for(const side of [-1,1]){
  if(side>0)block(side*9.1,3.6,4.6,7.3);
  if(side>0)for(const z of [2.3,4.4]) block(side*5.5,z,1.16,1.25);
  block(side*3.96,1,.87,.87);
}
block(-11.42,2.55,2.76,7.18);
block(-8.6,6.61,3.12,1.25);
block(-3.15,4.08,2.66,.96);
block(-5.63,7.83,11.64,1.57);
block(6.55,7.83,9.9,1.57);

function surface(m,x,z,w,d,y,repeat) {
  const g=new T.PlaneGeometry(w,d);
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++) {
    uv.setXY(i,(x+(uv.getX(i)-.5)*w)/repeat,(-z+(uv.getY(i)-.5)*d)/repeat);
  }
  part(grounds,g,m,x,y,z).rotation.x=-Math.PI/2;
}
// One continuous lawn across the former site boundary. The far edge
// finishes short of the lowest point of the road at the left-hand bend.
surface(grass,0,3.75,66,53.5,.755,1.86);
surface(paving,0,0,25,22,.766,3);
for(const side of [-1,1]) {
  surface(paving,0,side*18,64,2.6,.782,3);
  surface(paving,0,side*10,61.8,2.65,.782,3);
  surface(paving,side*21.5,0,2.65,40,.786,3);
  surface(paving,side*30.8,0,2.65,36,.786,3);
  surface(paving,side*21,0,20,1.8,.781,3);
  surface(paving,0,side*16,3,14,.787,3);
}
const curb=mat(0xe6d8bf);
const jet=mat(0xc2e8ec,null,.09);
jet.transparent=true;
jet.opacity=.55;
jet.depthWrite=false;
const steelJet=mat(0x585852,null,.21,.67);
const droplet=new T.SphereGeometry(1,6,5);
function basin(x,z) {
  block(x,z,5.44,6.68);
  box(grounds,stone,x,.845,z,5.44,.19,6.68);
  part(grounds,new T.PlaneGeometry(5.22,6.44),pool,x,.966,z).rotation.x=-Math.PI/2;
  for(const sign of [-1,1]) {
    box(grounds,curb,x+sign*2.64,.96,z,.18,.11,6.7);
    box(grounds,curb,x,.96,z+sign*3.26,5.45,.11,.18);
    box(grounds,light,x+sign*2.52,.988,z,.023,.026,6.29);
  }
  for(let i=-1;i<=1;i++) {
    const center=z+i*1.9;
    tube(grounds,brass,x,1.014,center,.14,.095);
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6;
      const r=.39+.15*Math.sin(k*6.4);
      const path=new T.QuadraticBezierCurve3(
        new T.Vector3(0,0,0),new T.Vector3(0,1.24+.34*Math.sin(k*7),0),
        new T.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));
      part(grounds,new T.TubeGeometry(path,16,.012,5,false),jet,x,.986,center);
    }
    tube(grounds,steelJet,x,1.089,center,.06,.08,.048);
    // A broken plume at the crown softens the ends of the jets.
    tube(grounds,jet,x,1.43,center,.037,.67,.018);
    for(let k=0;k<14;k++){
      const a=2.4*k,h=1.69+.13*Math.sin(k*6.91);
      const r=.03+.064*k/14;
      part(grounds,droplet,jet,x+r*Math.cos(a),h,center+r*Math.sin(a)).scale.set(.014,.044,.014);
    }
  }
}
basin(-26.1,4.9);
basin(26.1,-4.9);
const woven=mat(0xd8ad7a,carpet);
// Instance the original indexed furniture instead of flattening a fresh
// copy of every cushion, chair and pot into the two pergolas.
const placements=new Map(),propLevels=[];
function placeFurniture(source,x,y,z,yaw,scale){
  const root=new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(...scale)).setPosition(x,y,z);
  source.updateMatrixWorld(true);
  source.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(!placements.has(mesh))placements.set(mesh,[]);
    placements.get(mesh).push(root.clone().multiply(mesh.matrixWorld));
  });
}
export function pergolaDetail(distant){
  for(const {row,near,far} of propLevels)row.geometry=distant?far:near;
}
function pergola(x,z) {
  surface(deck,x,z,7.1,6.8,.807,3.7);
  for(const sign of [-1,1]) {
    for(const edge of [-1,1]) {
      const px=x+sign*3.24,pz=z+edge*2.98;
      box(shadeStructure,wood,px,2.27,pz,.22,3,.22);
      box(shadeStructure,black,px,1.02,pz,.25,.44,.25);
      box(shadeStructure,light,px,1.28,pz,.227,.06,.227);
      shadow(grounds,px,pz,.82,.82,.814);
      block(px,pz,.26,.26);
    }
    box(shadeStructure,wood,x,3.74,z+sign*3,7.1,.23,.21);
    box(shadeStructure,light,x,3.62,z+sign*3,6.39,.018,.03);
    box(shadeStructure,wood,x+sign*3.24,3.74,z,.21,.23,6.8);
  }
  for(let i=-14;i<=14;i++) box(shadeStructure,wood,x+i*.24,3.95,z,.116,.23,6.79);
  for(let i=0;i<12;i++) box(shadeStructure,wood,x+2.96,2.22,z-2.66+i*.215,.063,2.84,.125);
  placeFurniture(sofa,x+2.12,.817,z-1.22,-Math.PI/2,[.93,.96,1.01]);
  block(x+2.15,z-1.22,1.33,2.55);
  tube(shadeStructure,stone,x+.83,1.03,z-1.2,.38,.47,.34);
  tube(shadeStructure,wood,x+.83,1.29,z-1.2,.58,.065);
  block(x+.83,z-1.2,1.16,1.16);
  placeFurniture(cafe,x-1.82,.817,z+1.27,.18,[1,1,1]);
  block(x-1.82,z+1.27,1.26,2.13);
  placeFurniture(pot,x+.83,1.326,z-1.2,0,[.81,.81,.81]);
  for(const sign of [-1,1]) {
    const px=x+sign*2.72, pz=z-sign*2.49;
    placeFurniture(pot,px,.811,pz,0,[2.8,3.4,2.8]);
    block(px,pz,.68,.68);
  }
  // A low woven mat and warm table lanterns under the pergola.
  surface(woven,x+1.04,z-1.18,2.92,3.18,.816,1.5);
  for(const offset of [-.28,.28]){
    const px=x+.79,pz=z-1.2+offset;
    tube(shadeStructure,black,px,1.343,pz,.074,.027);
    tube(shadeStructure,light,px,1.42,pz,.051,.133);
    tube(shadeStructure,brass,px,1.51,pz,.076,.024);
    for(let i=0;i<8;i++) tube(shadeStructure,brass,px+.069*Math.cos(i*.7854),1.423,pz+.069*Math.sin(i*.7854),.004,.164);
  }
  shadow(grounds,x+2.12,z-1.22,2,3.9,.818);
  shadow(grounds,x+.83,z-1.2,1.76,1.76,.818);
  shadow(grounds,x-1.82,z+1.27,2,3.4,.818);
  for(const px of [x-1.82,x+.83]) {
    tube(shadeStructure,black,px,3.44,z,.009,.85);
    tube(shadeStructure,wood,px,2.99,z,.34,.36,.13);
    tube(shadeStructure,light,px,2.81,z,.312,.022);
  }
}
pergola(-16.27,4.65);
pergola(16.27,-4.65);
const collections=new Map();
function plant(source,i,x,z,size,angle,y=.856) {
  const mesh=source.children[i%source.children.length];
  if(!collections.has(mesh)) collections.set(mesh,[]);
  const patch=Math.sin(.87*x+.49*z);
  const seed=Math.cos(24.38*x-43.21*z+i);
  const transform=new T.Matrix4().makeRotationY(angle+.84*seed);
  const spread=size*(.96+.12*seed);
  transform.scale(new T.Vector3(spread,size*(.98+.14*patch+.09*seed),size*(.97-.12*seed)));
  transform.setPosition(x,y,z);
  collections.get(mesh).push(transform);
}
const clumps=[];
function border(x,z,width,depth) {
  const side=width>depth;
  const n=Math.floor(Math.max(width,depth)/.51);
  block(x,z,width,depth);
  shadow(grounds,x,z,width+.96,depth+.96,.761);
  box(grounds,curb,x,.795,z,width+.18,.115,depth+.18);
  box(grounds,0x48352a,x,.852,z,width,.04,depth);
  for(let i=0;i<n;i++) {
    const offset=(i+.5-n*.5)*.51+.087*Math.sin(47*i+.37*x+z);
    const shift=.18*Math.sin(i*9+x);
    const px=x+(side?offset:shift),pz=z+(side?shift:offset);
    for(const direction of [-1,1]){
      const edge=direction*(.39+.044*Math.sin(i*7.3));
      clumps.push([x+(side?offset:edge),z+(side?edge:offset)]);
    }
    const patch=Math.sin(px*1.52+pz*.81);
    plant(patch>.41?anthurium:fern,i,px,pz,1.36+.28*Math.sin(i+x),i*2.4+z);
    for(let j=-1;j<=1;j+=2) {
      if(patch>-.34 || j===1)plant(flower,i+(j+1),px+(side?.1:j*.38),pz+(side?j*.38:.1),1.38+.53*Math.sin(x+i),i+j);
    }
    plant(fern,i+1,px+(side?.23:.16),pz+(side?.15:.23),1.72+.41*Math.cos(z+i),i*3.67);
    if(i%3===1) plant(bush,i%3,px-.19,pz-.12,1.32+.21*Math.sin(i),i*1.12);
    if(i%4===1) plant(bush,i%3,px,pz,.82+.23*Math.cos(i),i*2.12);
    if(i%2===0) plant(shrub,i+1,px+.09,pz-.12,2.1+.62*Math.cos(x+i),i*1.41);
  }
}
for(const side of [-1,1]) {
  for(const x of [-26,-14,-7,7,14,26]) border(x,side*20.25,5.9,1.1);
  for(const x of [-15,-7,7,15]) border(x,side*15.63,5.64,1.14);
  for(const z of [-13.6,-5.4,5.4,13.6]) border(side*28.95,z,1,5.65);
  for(const z of [-13.6,13.6]) border(side*19.29,z,1.09,4.16);
  border(side*16.24,side*7.72,6.3,1.14);
  border(side*16.24,side*2.16,6.3,1.14);
  for(const x of [-15.6,-10.4,-5.2,5.2,10.4,15.6]) {
    block(x,side*13,.57,.57);
    for(let i=0;i<6;i++) plant(fern,i,x+.6*Math.sin(i),side*13+.6*Math.cos(i),.91,i);
  }
}
for(const dir of [-1,1]) for(const [x,z] of [[25.9,13.4],[27,-14.65],[15.7,5],[18,21.3],[8.5,21.3],[30,20.9]]) block(dir*x,dir*z,.43,.43);
const trees=[];
for(const sign of [-1,1]) {
  for(const [x,z] of [[25.5,14.4],[28.85,5.35],[16.8,4.85],[14,20.6],[28.4,-15.6]]) {
    trees.push([sign*x,sign*z]);
    block(sign*x,sign*z,.6,.6);
    for(let i=0;i<7;i++) {
      plant(fern,i,sign*x+.7*Math.cos(i*.9),sign*z+.7*Math.sin(i*.9),1.6,i);
    }
  }
  border(sign*24.12,sign*13.73,1.07,4.7);
  border(sign*23.72,-sign*13.62,1.1,4.6);
  border(sign*14.17,sign*5.4,1.1,4.9);
}
// Frame the promenade with groups of flowering shrubs between the palms.
for(const sign of [-1,1]) {
  for(const x of [-21.5,21.5]) {
    for(const side of [-1,1]) {
      const px=x+side*1.85;
      for(const z of [12.08,14.59]) {
        const pz=z*sign;
        tube(grounds,stone,px,1.11,pz,.28,.69,.432);
        tube(grounds,brass,px,1.446,pz,.439,.034);
        tube(grounds,0x493126,px,1.469,pz,.407,.016);
        block(px,pz,.82,.82);
        shadow(grounds,px,pz,1.75,1.75,.772);
        shadow(grounds,px,pz,.92,.92,.775);
        for(let i=0;i<7;i++){
          const source=i%2?fern:anthurium;
          plant(source,i,px+.22*Math.cos(i*2.4),pz+.22*Math.sin(i*2.4),1.17+.28*Math.cos(i),i*2.4,1.452);
        }
      }
    }
  }
}
// Stagger the grasses around the pots without narrowing the paved paths.
for(const side of [-1,1]) for(const x of [-21.5,21.5]) {
  for(const dir of [-1,1]) for(let j=0;j<18;j++){
    const t=j/17;
    const px=x+dir*(1.68+.37*Math.sin(t*Math.PI)+.11*Math.cos(j*2.4));
    const pz=side*(11.54+4.92*t);
    if(Math.min(Math.abs(Math.abs(pz)-12.08),Math.abs(Math.abs(pz)-14.59))<.31) continue;
    clumps.push([px,pz,.76]);
    if(j%3===0) plant(flower,j,px,pz,1.72+.33*Math.cos(j),j*.91,.764);
  }
}
// Stagger the crowns above the walk, keeping the paving and pergolas clear.
for(const s of [-1,1]){
  for(const [x,z] of [[-23.96,13.25],[-18.34,11.96],[-24.77,-2.68],[-17.96,-5.76],[-28.24,-9.06]]){
    const px=x*s,pz=z*s;
    trees.push([px,pz]);
    block(px,pz,.62,.62);
    for(let j=0;j<9;j++){
      const a=j*2.4,r=.39+.29*Math.sin(j*2.4+x)**2;
      clumps.push([px+Math.cos(a)*r,pz+Math.sin(a)*r,.76]);
    }
  }
}
// Low, irregular planting around the central olive and the lanterns.
for(let i=0;i<25;i++){
  const a=i*2.4,r=.59+.83*Math.abs(Math.cos(4.3*i));
  const x=r*Math.sin(a),z=centreZ+r*Math.cos(a);
  clumps.push([x,z,1.01]);
  if(i%3===0)plant(fern,i,x,z,1.12+.29*Math.sin(i),a,1.01);
}
for(const s of [-1,1]){
  for(const x of [5.22,12.08]){
    for(let i=0;i<10;i++){
      const a=i*2.4,px=s*x+.64*Math.cos(a),pz=30.14+.59*Math.sin(a);
      clumps.push([px,pz,.748]);
      if(i%2)plant(fern,i,px,pz,1.46+.34*Math.sin(a),a,.748);
    }
  }
  for(let i=0;i<10;i++){
    const x=s*(5.93+.59*i);
    plant(bush,i,x,29.67,1.33+.25*Math.sin(i),2.4*i,.748);
    clumps.push([x,29.28,.75]);
  }
  block(s*11.09,8,.842,.818);
  block(s*11.09,-8,.842,.818);
  for(let j=3;j<=6;j++)block(s*j*2,23.56,.14,.13);
}
grove(planting,grounds,trees);
planting.add(ornamentalGrass(clumps));
const lampShell=plain(0xffdfa5);
for(const side of [-1,1]) {
  for(let i=-4;i<=4;i++) {
    const x=side*23.16,z=i*4;
    box(grounds,black,x,1.08,z,.155,.62,.155);
    box(grounds,lampShell,x,1.403,z,.139,.085,.139);
    box(grounds,black,x,1.46,z,.16,.028,.16);
    shadow(grounds,x,z,.51,.53,.789);
    block(x,z,.17,.17);
  }
}
for(const [mesh,transforms] of collections) {
  const material=mesh.material.clone();
  material.side=T.DoubleSide;
  material.transparent=false;
  material.alphaTest=.34;
  // Indirect ground tint and contact shading along each stem. Avoid
  // self-illumination at night and share the wind clock with the canopy.
  material.emissive.setRGB(0,0,0);
  material.color.multiplyScalar(1.27);
  material.onBeforeCompile=shader=>{
    shader.uniforms.gust=seconds;
    shader.vertexShader='uniform float gust;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        float h=max(position.y*length(instanceMatrix[1].xyz),0.);
        float lift=smoothstep(.015,.53,h);
        float phase=dot(instanceMatrix[3].xz,vec2(.29,.15));
        transformed.x+=lift*.017*sin(gust*1.48-phase+position.z);
        vColor.rgb*=mix(vec3(.59,.61,.47),vec3(1.13,1.11,1.05),lift);
      `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*vec3(.036,.044,.021);
    `);
  };
  {
    const patch=transforms;
    const row=new T.InstancedMesh(mesh.geometry,material,patch.length);
    patch.forEach((matrix,i)=>{
      row.setMatrixAt(i,matrix);
      const x=matrix.elements[12],z=matrix.elements[14];
      const tint=.5+.32*Math.cos(x*.97+z*.68)+.18*Math.cos(x*5+z*7);
      row.setColorAt(i,new T.Color(.61+.55*tint,.79+.28*tint,1.01-.32*tint));
    });
    row.castShadow=row.receiveShadow=true;
    planting.add(row);
  }
}
beams(gardens,[-1,1].flatMap(s=>[-1.82,.83].map(dx=>[s*16.27+dx,2.81,-s*4.65,2.1,1.9])),true);
batch(grounds);
for(const mesh of grounds.children) mesh.receiveShadow=true;
batch(shadeStructure,true);
if(MeshoptSimplifier.supported)await MeshoptSimplifier.ready;
for(const [mesh,transforms] of placements){
  const near=mesh.geometry;
  let far=near;
  if(near.index && MeshoptSimplifier.supported){
    const p=near.attributes.position;
    const [index]=MeshoptSimplifier.simplify(near.index.array,
      p.isInterleavedBufferAttribute?p.clone().array:p.array,3,
      3*Math.floor(near.index.count*.06),.023,['Prune','Permissive']);
    if(index.length>=72){
      far=new T.BufferGeometry();
      far.attributes={...near.attributes};
      far.setIndex(new T.BufferAttribute(index,1));
    }
  }
  const row=new T.InstancedMesh(near,mesh.material,transforms.length);
  transforms.forEach((m,i)=>row.setMatrixAt(i,m));
  row.castShadow=row.receiveShadow=true;
  row.computeBoundingSphere();
  shadeStructure.add(row);
  propLevels.push({row,near,far});
}
placements.clear();
export function gardenWalkable(x,z,pad=.2) {
  const court=z>21.3 && z<29.06-pad && Math.abs(x)<11.38-pad;
  if(court && Math.hypot(x,z-centreZ)<islandRadius+.06+pad)return false;
  if(court && z>24 && Math.abs(x)>10.65-pad)return false;
  return (court || Math.abs(x)<32.56-pad && Math.abs(z)<22.2-pad) &&
    !gardenObstacles.some(([a,b,c,d])=>x>a-pad && x<b+pad && z>c-pad && z<d+pad);
}
