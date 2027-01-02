import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
import {model} from './library.js';
import {createCourt} from './court.js';
import {behindSlab} from './plant-detail.js';
import {wind} from './wind.js';
import * as T from 'three';
import {solar,night,sunset,surface,box,part,mat,shadow,batch,canvasMap,black} from './model.js';

// Distances in metres. Keep the location of every tree stable across loads.
let seed=327;
function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
const [grass,top,grove,woodland,taiga,needles,orchard,bark]=await Promise.all([
  ...['grass','crown','grove','woodland','taiga','needles'].map(surface),model('orchard'),surface('bark')
]);
const site=new T.Group(),built=new T.Group();
site.add(built);
export const estate=site;
const courtDetail=createCourt(site);
const height=(x,z)=>{
  const r=Math.hypot(x,z);
  const t=T.MathUtils.smoothstep(r,62,185);
  return .68+t*(6+5*Math.sin(x*.056)+4*Math.sin(z*.051)+2*Math.cos((x+z)*.077)-28*T.MathUtils.smoothstep(r,174,228));
};
const terrain=new T.PlaneGeometry(560,560,132,132);
terrain.rotateX(-Math.PI/2);
const field=terrain.attributes.position;
const colors=[];
for(let i=0;i<field.count;i++){
  const x=field.getX(i),z=field.getZ(i);
  field.setY(i,height(x,z));
  terrain.attributes.uv.setXY(i,x/5,z/5);
  // Patches of dry grass break up the tiled grass texture, especially
  // between stands seen from the upper terraces.
  const dry=.5+.27*Math.cos(.21*x-.15*z)+.23*Math.sin(.31*x+.26*z);
  const pool=Math.sin(.19*x-.34*z+.47*Math.sin(.26*z));
  const value=.76+.12*Math.sin(.13*x+.22*z)+.12*random()+.065*pool;
  colors.push((.69+.36*dry)*value,value,(.85-.20*dry)*value);
}
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
terrain.computeVertexNormals();
const meadow=new T.MeshLambertMaterial({map:grass,vertexColors:true,color:0xbdd68e});
part(built,terrain,meadow,0,0,0);
const asphalt=mat(0x5b5a57,canvasMap(256,(ctx,n)=>{
  ctx.fillStyle='#b5b4ae';ctx.fillRect(0,0,n,n);
  for(let i=0;i<25000;i++){
    ctx.fillStyle=random()<.5?'#29242138':'#ffffff44';
    ctx.fillRect(random()*n,random()*n,1,1);
  }
}),.89);
const stripe=mat(0xfff6dc),curb=mat(0xd5caba),paver=mat(0xb2a795);
const road=x=>37+Math.max(0,Math.abs(x)-19)**2*.006+1.4*Math.sin(x*.079);
function ribbon(material,offset,width,y){
  const shape=new T.PlaneGeometry(260,width,130,1);
  const p=shape.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=road(x)+offset-p.getY(i);
    p.setXYZ(i,x,Math.max(height(x,z),height(x,road(x)+5))+y,z);
    shape.attributes.uv.setXY(i,x/4,z/4);
  }
  shape.computeVertexNormals();
  part(built,shape,material,0,0,0);
}
ribbon(curb,0,9.8,.027);
ribbon(asphalt,0,8.4,.048);
for(const sign of [-1,1]) ribbon(stripe,sign*3.85,.094,.063);
for(let x=-54;x<55;x+=6) {
  box(built,stripe,x,.754,road(x),2.9,.012,.094).rotation.y=-Math.atan((road(x+1)-road(x-1))/2);
}
// Entrance court, wide crossing and two landscaped parking bays.
box(built,paver,0,.72,31.43,8.52,.085,2.7);
for(const s of [-1,1]){
  box(built,curb,s*4.29,.784,31.67,.16,.19,2.14);
}
for(let i=-3;i<=3;i++) box(built,stripe,i*.91,.753,37,.47,.012,7.1);
box(built,paver,0,.695,46.8,48,.074,8.65);
box(built,asphalt,0,.694,54.1,56,.075,6.25);
for(const s of [-1,1]){
  box(built,asphalt,s*25.4,.702,46.5,4.95,.061,15);
  box(built,curb,s*12.6,.80,44.95,21.25,.15,.22);
  // A continuous planted strip links the tree pits. Keep sight lines
  // at the two corners clear for drivers entering from the curved road.
  box(built,0x463c2b,s*12.25,.754,43.88,21,.045,1.82);
  box(built,curb,s*12.25,.788,42.93,21,.125,.14);
  box(built,curb,s*27.96,.765,49.91,.18,.14,14.5);
  box(built,curb,s*14,.77,57.28,28,.145,.17);
  for(let j=0;j<=7;j++){
    const x=s*(2.4+j*2.93);
    box(built,stripe,x,.743,48.18,.075,.012,5.5);
    if(j%4===0) {
      box(built,curb,x,.81,43.68,1.75,.18,2.18);
      box(built,0x4a3826,x,.905,43.68,1.54,.05,2.02);
    }
  }
}
// Low polygon cars with separate cabin glass, window pillars and wheel rims.
const paint=[0x283845,0xe8e3d7,0x444849,0x6a3324,0x171e28].map(c=>mat(c,null,.24,.32));
const glazing=mat(0x1e3039,null,.14,.45),tyre=mat(0x1e1d1c),alloy=mat(0xc3c1b9,null,.34,.57);
function car(x,z,index){
  const body=paint[index%paint.length];
  box(built,body,x,1.345,z,1.83,.66,4.49,.216);
  box(built,body,x,1.57,z-.28,1.79,.38,3.64,.175);
  const cabin=box(built,glazing,x,1.955,z-.21,1.68,.66,2.94,.15);
  const p=cabin.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const t=Math.max(0,p.getY(i)+.33);
    p.setX(i,p.getX(i)*(1-.24*t));
    p.setZ(i,p.getZ(i)*(1-.54*t)-t*.17);
  }
  cabin.geometry.computeVertexNormals();
  box(built,body,x,2.27,z-.33,1.41,.112,1.88,.055);
  for(const s of [-1,1]){
    box(built,body,x+s*.768,1.973,z-.36,.062,.634,.112).rotation.z=s*.18;
    box(built,body,x+s*.936,1.78,z+.62,.204,.137,.199,.057);
    for(const e of [-1,1]){
      const px=x+s*.855,pz=z+e*1.42;
      part(built,new T.CylinderGeometry(.349,.349,.214,16),tyre,px,1.088,pz).rotation.z=Math.PI/2;
      part(built,new T.CylinderGeometry(.218,.218,.016,12),alloy,px+s*.114,1.088,pz).rotation.z=Math.PI/2;
      box(built,e===1?alloy:0x9f1d16,x+s*.565,1.467,z+e*2.233,.46,.135,.051,.024);
    }
  }
  box(built,black,x,1.239,z+2.242,.91,.16,.045);
  shadow(built,x,z,3.7,6.45,.759);
}
for(const [i,j] of [0,2,3,5,-1,-3,-4,-7].entries()) car(Math.sign(j+.5)*(2.4+Math.abs(j+.5)*2.93),48.22,i);
const trees=[];
function tree(x,z,h,y=height(x,z)){
  trees.push({x,z,h,y,angle:random()*Math.PI,hue:random()});
  if(Math.hypot(x,z)<62){
    shadow(built,x+h*.19,z-h*.18,h*.93,h*.87,y+.019);
    shadow(built,x,z,h*.48,h*.54,y+.014);
  }
}
for(const s of [-1,1]){
  for(let j=0;j<9;j++) {
    // Group the trees off-axis, leaving a lawn either side of the drive.
    const x=6.9+j*3.36,z=26.8+random()*2,h=4.4+random()*3.3;
    if(j>1)tree(s*x,z,h,.74);
    else {
      // Preserve the orientation and hue sequence of the surrounding trees.
      random();
      random();
    }
    if(j<8)tree(s*(2.4+j*2.93),43.68,j%4===0?4.8:3.6+.34*Math.sin(j*3.7+s),j%4===0?.91:.78);
    else {random();random()} // no trunk in the entry lane
  }
  for(let j=-5;j<=5;j++) tree(s*(36+random()*2.1),j*5.7,6+random()*6);
}
for(let i=0;i<1820;i++){
  const a=random()*Math.PI*2,r=33+Math.pow(random(),.72)*174;
  const x=r*Math.sin(a),z=r*Math.cos(a);
  if(Math.abs(x)<41 && z>-29 && z<60) continue;
  if(z>57 && z<112 && Math.abs(x+.5*z+3*Math.sin(.2*z))<3.2) continue;
  if(Math.abs(z-road(x))<7.5 && Math.abs(x)<130) continue;
  const h=8.8+random()*7.6+2.45*Math.cos(x*.22);
  tree(x,z,h);
}
// Scatter an irregular understory beyond the paths, leaving the driveway clear.
const thicket=new T.Group();
const understory=new T.MeshBasicMaterial({map:top,side:T.DoubleSide,alphaTest:.41,vertexColors:true});
const spray=new T.PlaneGeometry(1,1);
spray.setAttribute('color',new T.Float32BufferAttribute([
  .95,1.19,.79, .82,1.11,.7, .21,.34,.16, .26,.39,.16
],3));
for(const {x,z,h} of trees){
  if(h<6 || Math.hypot(x,z)>78) continue;
  for(let j=0;j<6;j++){
    const px=x+random()*7-3.5,pz=z+random()*7-3.5;
    if(Math.abs(px)<35 && Math.abs(pz)<25 || Math.abs(road(px)-pz)<6 ||
       (Math.abs(px)<36 && pz>23 && pz<57)) continue;
    const size=.85+random()**2*3.4, angle=random()*Math.PI;
    for(const a of [angle,angle+Math.PI/2]){
      const bush=part(thicket,spray,understory,px,height(px,pz)+size*.24,pz);
      bush.scale.set(size*1.4,size,1);
      bush.rotation.set(-.26,a,0,'YXZ');
    }
  }
}
// Varied low foliage softens the transition from the arrival court
// to mature woodland. Reuse the existing two vegetation batches.
function plantingPocket(x,z,size,base){
  const phase=x*.75+z;
  for(let i=0;i<3;i++){
    const shrub=part(thicket,spray,understory,x,base+size*.34,z);
    shrub.scale.set(size*1.88,size,1);
    shrub.rotation.set(-.23-.21*i,phase+i*2.1,.16*Math.cos(phase+i),'YXZ');
  }
  shadow(built,x,z,1.62*size,1.48*size,base+.012);
}
for(const s of [-1,1]){
  for(let i=0;i<30;i++){
    const x=s*(2.03+i*.69);
    plantingPocket(x,43.95+.32*Math.sin(x*4),.72+.28*Math.cos(3.28*x),.781);
  }
  for(let i=0;i<40;i++){
    const z=42.6+.45*i,x=s*(30.4+1.13*Math.cos(i*2.43)+.62*Math.sin(i));
    plantingPocket(x,z,1.25+.67*Math.cos(i*.62+s)+.36*Math.sin(i*2.21),height(x,z));
  }
}
for(let i=0;i<74;i++){
  const x=-29+.79*i,z=59.4+.94*Math.sin(i*2.4)+.46*Math.cos(i);
  plantingPocket(x,z,1.72+.68*Math.cos(i*.41)+.39*Math.sin(3*x),height(x,z));
}
batch(thicket);
site.add(thicket);
// Front-to-back coverage reduces fragment shading behind the nearest trees.
trees.sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);
// Each stand is one oblique Cycles render. Face the eye in world space so
// neither orbiting nor looking down a steep slope exposes a horizontal card.
const layers=[],midRange=[];
const frustum=new T.Frustum(),clip=new T.Matrix4();
// Copy only the slots whose instance changed. A mirror or a shadow pass
// must see its own frustum, not the subset visible through the front glass.
export function forestView(camera,all=false,floor=0){
  if(!all){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  for(const {batches,matrices,tints,volumes} of midRange){
    for(const b of batches){b.row.count=0;b.dirty=false;}
    for(let i=0;i<volumes.length;i++){
      const sphere=volumes[i];
      if(!all && (!frustum.intersectsSphere(sphere) ||
        (floor && behindSlab(camera.position,sphere,floor))))continue;
      // Each tree, not the centre of the site, determines the LOD. Both
      // tiers are 3D meshes and share the same wind, pivot and silhouette.
      const range=34+1.75*sphere.radius;
      const batch=batches[Number(sphere.center.distanceToSquared(camera.position)>range*range)];
      const {row,slots}=batch;
      const j=row.count++;
      if(slots[j]===i)continue;
      row.instanceMatrix.copyAt(j,matrices,i);
      if(tints)row.instanceColor.copyAt(j,tints,i);
      slots[j]=i;
      batch.dirty=true;
    }
    for(const {row,dirty} of batches){
      row.visible=row.count>0;
      if(!dirty)continue;
      row.instanceMatrix.needsUpdate=true;
      if(tints)row.instanceColor.needsUpdate=true;
    }
  }
}
export function setEstateDetail(y,x=0,z=0){
  courtDetail(y,x,z);
  const t=T.MathUtils.smoothstep(y,3,24);
  for(const layer of layers)layer.count=Math.round(T.MathUtils.lerp(layer.userData.nearCount,layer.instanceMatrix.count,t));
}
const groups=[[],[],[]],groves=[[],[],[],[]];
// Soil and exposure vary across the hillside. Keep related conifers in
// small stands with occasional isolated specimens on the woodland edge.
function firRatio(x,z){
  return .31+.16*Math.sin(.064*x+.033*z)+.14*Math.cos(.091*z-.041*x);
}
const stands=new Set();
for(const tree of trees){
  const r=Math.hypot(tree.x,tree.z);
  const cluster=r>68;
  if(cluster){
    // Thin overlapping stands before uploading. Each contains 10–13 trees.
    const cell=Math.round(tree.x/12)+','+Math.round(tree.z/12);
    if(stands.has(cell))continue;
    stands.add(cell);
  }
  const {x,z,angle}=tree;
  const variant=angle>Math.PI*.5?1:0;
  const pines=firRatio(x,z);
  if(cluster){
    const ridge=.5+.5*Math.sin(.083*x-.054*z);
    tree.h*=.88+.27*ridge+.15*Math.cos(x*.24+z*.08);
    groups[random()<pines*.8?2:variant].push(tree);
  }else{
    const slender=Math.sin(x*.13+z*.31)+.7*Math.cos(z*.45)>.63;
    const fir=tree.h>7 && r>38 && random()<pines;
    if(fir)tree.h*=1.18;
    groves[fir?3:slender?2:variant].push(tree);
  }
  // Darken the terrain under the entire root zone, including distant slopes
  // beyond the dynamic shadow camera. Vertex colors cost no extra draw pass.
  const shade=terrain.attributes.color,step=560/132;
  const radius=tree.h*(cluster?1.12:.55);
  const cx=66+tree.x/step,cz=66+tree.z/step;
  for(let iz=Math.floor(cz-radius/step);iz<=cz+radius/step;iz++){
    for(let ix=Math.floor(cx-radius/step);ix<=cx+radius/step;ix++){
      const k=iz*133+ix;
      const ao=.31+.69*T.MathUtils.smoothstep(Math.hypot(ix-cx,iz-cz)*step/radius,0,1);
      shade.setXYZ(k,Math.max(.097,shade.getX(k)*ao),Math.max(.15,shade.getY(k)*ao),Math.max(.09,shade.getZ(k)*ao));
    }
  }
}
// Branches and folded sprays are genuine 3D geometry. The eight instance
// buffers share the same tree transforms and never turn to face the viewer.
const canopy=new T.MeshBasicMaterial({map:top,alphaTest:.41,side:T.DoubleSide,vertexColors:true});
// glTF UVs run from top to bottom. Keep the needle stem at the trunk.
needles.flipY=false;
const sprays=new T.MeshBasicMaterial({map:needles,alphaTest:.33,side:T.DoubleSide,vertexColors:true});
const trunks=new T.MeshBasicMaterial({map:bark,color:0xad967d});
if(MeshoptSimplifier.supported)await MeshoptSimplifier.ready;
function distantGeometry(g,leaves){
  const light=new T.BufferGeometry();
  light.attributes={...g.attributes};
  if(leaves){
    // Each five-vertex spray has a raised centre. At tower-view distances
    // retain its outline and orientation, dropping the inner crease.
    const indices=[];
    for(let k=0;k<g.attributes.position.count;k+=5){
      if(k%20===15)continue;
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    light.setIndex(indices);
  }else if(MeshoptSimplifier.supported){
    const [index]=MeshoptSimplifier.simplify(g.index.array,g.attributes.position.array,3,
      342,.018,['Prune','Permissive']);
    light.setIndex(new T.BufferAttribute(index,1));
  }else return g;
  return light;
}
function treeMatrix(obj,form,{x,z,h,y,angle,hue}){
  const spread=(form===3?.76+.35*hue:.79+.48*hue)*h/10;
  obj.scale.set(spread,h/10,spread*(.87+.23*Math.sin(z)**2));
  obj.rotation.y=angle*2;
  obj.position.set(x,y-.045,z);
  obj.updateMatrix();
  return obj.matrix;
}
for(const [form,group] of groves.entries()){
  for(const leaves of [true,false]){
    const g=orchard.getObjectByName((leaves?'crown':'timber')+form).geometry;
    if(leaves){
      const p=g.attributes.position,skyAccess=g.attributes.color,colors=[];
      for(let k=0;k<p.count;k++){
        const t=T.MathUtils.smoothstep(p.getY(k),3,10);
        const tips=Math.min(1,Math.hypot(p.getX(k),p.getZ(k))*.31);
        // Each folded bough shades its own base. Young tips pick up more
        // yellow light, independently of the per-tree tint and sun angle.
        const flush=.5+.5*Math.sin(Math.floor(k/5)*2.39+form*2);
        const bud=k%5===2 || k%5===3;
        const open=skyAccess.getX(k);
        const shade=(.58+.38*t+.23*tips)*(bud?1.18:.93)*open;
        colors.push(shade*(.94+.15*flush),shade,shade*(.98-.17*flush));
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    }
    const row=new T.InstancedMesh(g,leaves?(form===3?sprays:canopy):trunks,group.length);
    const obj=new T.Object3D();
    group.forEach((tree,j)=>{
      const {hue}=tree;
      row.setMatrixAt(j,treeMatrix(obj,form,tree));
      if(leaves){
        const tint=form===3?new T.Color(.64+.24*hue,.79+.14*hue,.97-.2*hue):
          form===2?new T.Color(.69+.22*hue,.89+.15*hue,1.21-.24*hue):
          new T.Color(.66+.48*hue,.83+.23*hue,1.27-.48*hue);
        row.setColorAt(j,tint);
      }
    });
    // The same padded bound is used for both bark and foliage.
    const volumes=group.map(({x,y,z,h})=>new T.Sphere(new T.Vector3(x,y+h*.5,z),.79*h+.45));
    row.frustumCulled=false;
    row.instanceMatrix.setUsage(T.DynamicDrawUsage);
    row.instanceColor?.setUsage(T.DynamicDrawUsage);
    row.renderOrder=leaves?76:75;
    row.castShadow=true;
    const far=row.clone();
    far.geometry=distantGeometry(g,leaves);
    // Before the first view cull the landscape probe sees all distant trees.
    row.count=0;
    midRange.push({batches:[row,far].map(mesh=>({row:mesh,slots:Int32Array.from(group.keys()),dirty:false})),
      matrices:row.instanceMatrix.clone(),tints:row.instanceColor?.clone(),volumes});
    site.add(row,far);
  }
}
for(const material of [canopy,sprays,trunks]){
  const kind=material===trunks?'timber':'leaves';
  material.customProgramCacheKey=()=>'orchard-'+kind;
  material.onBeforeCompile=shader=>{
    wind(shader,kind);
    shader.uniforms.sunVector=solar;
    shader.uniforms.evening=sunset;
    shader.vertexShader='uniform vec3 sunVector; varying float exposure;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vec3 lightNormal=normalize(mat3(instanceMatrix)*vec3(position.x,position.y-5.,position.z));
      // Soft skylight between branches and warm light on the outer tips.
      float sky=smoothstep(1.8,9.8,position.y);
      float facing=dot(lightNormal,sunVector);
      exposure=.62+.39*sky+.55*max(-.45,facing);
      ${kind==='leaves'?`
        vec3 toEye=normalize(cameraPosition-(instanceMatrix*vec4(transformed,1.)).xyz);
        float through=max(0.,-dot(toEye,sunVector));
        exposure+=.27*through*through*sky*(1.-abs(facing));`:''}`);
    shader.fragmentShader='uniform float evening; varying float exposure;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        outgoingLight*=exposure*mix(vec3(1.),vec3(.85,.88,.99),evening);
        float air=.23*smoothstep(43.,187.,gl_FragCoord.z/gl_FragCoord.w);
        outgoingLight=mix(outgoingLight,vec3(.083,.124,.16)*diffuse.r,air);
        #include <opaque_fragment>`);
  };
}
for(const [i,map] of [grove,woodland,taiga].entries()){
  map.anisotropy=1;
  const material=new T.MeshBasicMaterial({map,alphaTest:.36,side:T.DoubleSide});
  const group=groups[i];
  // Crop empty margins before rasterization. The UVs retain the original
  // scale and the ground contact of the Cycles renders.
  const shape=new T.PlaneGeometry(1,1);
  const pos=shape.attributes.position,uv=shape.attributes.uv;
  const halfHeight=[.26,.30,.27][i];
  const halfWidth=.35;
  for(let k=0;k<4;k++){
    const x=pos.getX(k)*2*halfWidth,y=pos.getY(k)*2*halfHeight;
    pos.setXY(k,x,y);
    uv.setXY(k,x+.5,y+.5);
  }
  const mesh=new T.InstancedMesh(shape,material,group.length);
  mesh.userData.nearCount=group.filter(t=>Math.hypot(t.x,t.z)<82).length;
  const obj=new T.Object3D();
  group.forEach(({x,z,h,y,angle,hue},j)=>{
    const size=h*2.58;
    obj.scale.set(size*(.88+.19*hue)*(angle<.8 || angle>2.35?-1:1),size,1);
    obj.position.set(x,y+h*.49,z);
    obj.updateMatrix();
    mesh.setMatrixAt(j,obj.matrix);
    const tint=1.04+.17*Math.cos(x*.072+z*.046)+.09*Math.sin(z);
    mesh.setColorAt(j,new T.Color(.67+hue*.47,.86+hue*.17,.87+.34*(1-hue)).multiplyScalar(tint));
  });
  mesh.renderOrder=80+i;

  layers.push(mesh);
  site.add(mesh);
}
// Only used during the Blender export. Cycles handles actual trees
// instead of the view-dependent stands and WebGL's per-camera LOD slots.
export function prepareForestExport(){
  site.remove(...layers,...midRange.flatMap(g=>g.batches.map(b=>b.row)));
  const plants=groves.map(group=>group.slice());
  for(const tree of trees){
    const {x,z,hue,angle}=tree;
    if(Math.hypot(x,z)<=68)continue;
    plants[hue<firRatio(x,z)?3:Math.floor(angle*3/Math.PI)].push(tree);
  }
  const obj=new T.Object3D();
  for(const [form,group] of plants.entries()){
    for(const stem of [true,false]){
      const source=stem?trunks:form===3?sprays:canopy;
      const material=new T.MeshStandardMaterial({map:source.map,color:source.color,
        roughness:.88,side:source.side,alphaTest:source.alphaTest,vertexColors:!stem});
      const name=(stem?'timber':'crown')+form;
      const row=new T.InstancedMesh(orchard.getObjectByName(name).geometry,material,group.length);
      row.name=name;
      group.forEach((tree,j)=>row.setMatrixAt(j,treeMatrix(obj,form,tree)));
      site.add(row);
    }
  }
}
batch(built);
for(const mesh of built.children){
  mesh.receiveShadow=true;
  // Early depth testing skips terrain hidden by branches and buildings.
  mesh.renderOrder=mesh.material===meadow?90:70;
}
for(const piece of [...layers,built.children.find(m=>m.material===meadow)]) {
  const kind=piece.isInstancedMesh?'forest':'meadow';
  piece.material.customProgramCacheKey=()=>kind;
  piece.material.onBeforeCompile=shader=>{
    if(kind==='forest'){
      wind(shader,kind);
      // A broad sky gradient grounds the oblique Cycles renders. It stays
      // attached to the crown when the viewer orbits the building.
      shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
        #include <color_vertex>
        float crownLight=smoothstep(-.15,.20,position.y);
        vColor.rgb*=mix(vec3(.59,.66,.71),vec3(1.18,1.12,1.),crownLight);
      `);
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 eye=cameraPosition-instanceMatrix[3].xyz;
        vec3 right=normalize(vec3(eye.z,0.,-eye.x)+vec3(.0001,0.,0.));
        // Avoid tipping a stand up as the visitor passes under the branches.
        vec3 vertical=normalize(cross(normalize(vec3(eye.x,max(0.,eye.y),eye.z)),right));
        vec3 transformed=(right*position.x*instanceMatrix[0].x+
          vertical*position.y*instanceMatrix[1].y)/vec3(instanceMatrix[0].x,instanceMatrix[1].y,1.);
      `);
    }
    shader.uniforms.forestNight=night;
    shader.uniforms.goldenHour=sunset;
    shader.fragmentShader='uniform float forestNight,goldenHour;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float haze=smoothstep(64.,270.,gl_FragCoord.z/gl_FragCoord.w);
      vec3 mist=mix(vec3(.103,.142,.176),vec3(.004,.009,.021),forestNight);
      mist=mix(mist,vec3(.087,.104,.141),goldenHour);
      outgoingLight*=mix(vec3(1.),vec3(.83,.86,.99),goldenHour);
      outgoingLight=mix(outgoingLight,mist,haze*.63);
      #include <opaque_fragment>`);
  };
}
