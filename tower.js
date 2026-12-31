import {architecture} from './architecture/materials.js';
import * as T from 'three';
import {solar,night,sunset,world, flat, base, height, sun, box, tube, part, mat, plain, light, black, stone, batch, canvasMap, shadow, surface} from './model.js';

import {model,finish} from './library.js';
import {glazing,windows} from './glazing.js';
const glass=glazing();
const champagne=plain(0xffca80);
export const podium = new T.Group();
const structure = new T.Group();
world.add(podium,structure);
const ivory = mat(0xfff7ea,await surface('stone'),.56);
const trim = mat(0xb58757,null,.31,.45);
const frame = mat(0x394347,null,.34,.42);
const poolMap=canvasMap(128,(ctx,size)=>{
  const radius=size/2;
  const gradient=ctx.createRadialGradient(radius,radius,1,radius,radius,radius);
  gradient.addColorStop(0,'#ffebac');
  gradient.addColorStop(.21,'#ffad4699');
  gradient.addColorStop(.64,'#ff810d25');
  gradient.addColorStop(1,'#ff950000');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,size,size);
});
const pool=new T.MeshBasicMaterial({opacity:.22,map:poolMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
function uplight(group,x,y,z,w,h,rotation=0) {
  const glow=part(group,new T.PlaneGeometry(w,h),pool,x,y,z);
  glow.rotation.y=rotation;
}
function groundLight(x,y,z,w,d) {
  const glow=part(podium,new T.PlaneGeometry(w,d),pool,x,y,z);
  glow.rotation.x=-Math.PI/2;
}
// Layer tilted sprays around each planter, sharing a single cutout material.
const foliage=new T.MeshBasicMaterial({map:await surface('crown'),color:0xbed981,alphaTest:.34,side:T.DoubleSide});
function shrub(x,y,z,size,phase){
  for(let i=0;i<5;i++){
    const angle=i*2.4+phase;
    const spray=part(structure,new T.PlaneGeometry(size,size),
      foliage,x+.14*Math.cos(angle),y+size*(.31+.09*Math.sin(angle)),z+.14*Math.sin(angle));
    spray.rotation.set(-.28-i*.26,angle,phase,'YXZ');
  }
}

// Horizontal plates have rounded corners and a thin contrasting fascia.
function plate(group,m,w,d,y,h,r) {
  const shape = new T.Shape();
  const x = w/2, z = d/2;
  shape.moveTo(-x+r,-z);
  shape.lineTo(x-r,-z);
  shape.absarc(x-r,-z+r,r,-Math.PI/2,0);
  shape.lineTo(x,z-r);
  shape.absarc(x-r,z-r,r,0,Math.PI/2);
  shape.lineTo(-x+r,z);
  shape.absarc(-x+r,z-r,r,Math.PI/2,Math.PI);
  shape.lineTo(-x,-z+r);
  shape.absarc(-x+r,-z+r,r,Math.PI,Math.PI*1.5);
  const geometry = new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:8});
  part(group,geometry,m,0,y,0).rotation.x = -Math.PI/2;
}
function panel(n,i,dir) {
  const seed=Math.sin(n*72.17+i*137.1+dir*38.64)*43758.5;
  const value=seed-Math.floor(seed);
  return windows[value<.42?0:value<.6?1:value<.85?2:3];
}
// One Blender profile, repeated across floors with a gentle variation in depth.
const balcony=await model('balcony');
// Linear timber boards under the overhang, with filtered seams at a distance.
const [soffit,porcelain]=await Promise.all([
  finish('walnut',0xfad6a5,1,1,.76),finish('calacatta',0xfffefa,1,1,.57)
]);
soffit.normalScale.setScalar(.43);
porcelain.normalScale.setScalar(.24);
soffit.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 slab;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nslab=position;');
  shader.fragmentShader='varying vec3 slab;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float plank=slab.x*6.;
    float aa=max(.009,fwidth(plank));
    float gap=1.-smoothstep(.012,.021+aa,abs(fract(plank)-.5));
    float grain=sin(slab.z*3.+sin(plank*19.))*sin(plank*79.);
    float board=fract(sin(floor(plank+.5)*71.12)*435.2);
    diffuseColor.rgb*=1.-(.38*gap+.11*board+.062*grain)*(1.-smoothstep(.12,.65,aa));`);
};
const finishes={
  Porcelain:porcelain,
  Bronze:trim,
  Cove:champagne,
  Soffit:soffit
};
function slabMatrix(n) {
  const wave=(1+Math.cos(n*.91))*.5;
  const matrix=new T.Matrix4().makeScale(1+.044*wave,1,1+.065*wave);
  return matrix.setPosition(.36*Math.sin(n*.91),base(n),0);
}
const sunScreens=[];
const slabParts=[];
let partner=0;
// Mounting the visit again can reuse the last duplex's clipping planes.
// Warm the uncut concrete and porcelain programs before applying a plan.
export function prepareSlabs(renderer,camera){
  stairOpening(0,null);
  for(const slab of slabParts)renderer.compileAsync(slab,camera,world);
}
export function stairOpening(other,planes){
  partner=other;
  for(const mesh of slabParts){
    const m=mesh.material;
    m.clippingPlanes=planes;
    m.clipIntersection=true;
  }
}
balcony.updateMatrixWorld(true);
balcony.traverse(piece=>{
  if(!piece.isMesh) return;
  const geometry=piece.geometry.clone().applyMatrix4(piece.matrixWorld);
  // The original rolled section has no UVs. Project horizontal faces in
  // metres and unwrap the vertical lip by arc length around the corners.
  const uv=[],p=geometry.attributes.position,n=geometry.attributes.normal;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    if(Math.abs(n.getY(i))>.64)uv.push(x*.34,z*.34);
    else uv.push(3.05*Math.atan2(z,x),p.getY(i)*.34);
  }
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const stack=new T.InstancedMesh(geometry,finishes[piece.material.name],14);
  for(let n=1;n<=14;n++) stack.setMatrixAt(n-1,slabMatrix(n));
  if(piece.material.name==='Porcelain') sunScreens.push(stack);
  stack.receiveShadow=true;
  const original=stack.material;
  stack.material=original.clone();
  stack.material.onBeforeCompile=original.onBeforeCompile;
  if(piece.material.name==='Bronze'){
    // Bright rolled edge above the deep bronze recess, even at low sun.
    stack.material.onBeforeCompile=shader=>{
      shader.vertexShader='varying float groove;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\ngroove=position.y;');
      shader.fragmentShader='varying float groove;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
          #include <color_fragment>
          float cavity=1.-smoothstep(.011,.021,abs(groove+.179));
          diffuseColor.rgb*=1.-.53*cavity;`);
    };
  }
  if(piece.material.name==='Porcelain'){
    // Spill from the concealed strip onto the rounded porcelain fascia.
    stack.material.onBeforeCompile=shader=>{
      shader.uniforms.evening=night;
      shader.uniforms.lowSun=sunset;
      shader.vertexShader='varying float fasciaY;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nfasciaY=position.y;');
      shader.fragmentShader='uniform float evening,lowSun; varying float fasciaY;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`
          #include <color_fragment>
          // Neutral porcelain, retaining the luminance pattern of the slab.
          float mineral=dot(diffuseColor.rgb,vec3(.25,.62,.13));
          vec3 ivory=vec3(1.,.985,.956)*(.22+.77*sqrt(max(mineral,0.)));
          diffuseColor.rgb=mix(diffuseColor.rgb,ivory,.94);`).replace(
        '#include <opaque_fragment>',`
          float edge=smoothstep(.04,.268,-fasciaY);
          // Sky reflected by the convex upper lip, fading under the drip edge.
          float rim=1.-smoothstep(.12,.29,-fasciaY);
          outgoingLight+=diffuseColor.rgb*mix(vec3(.13,.18,.25),vec3(.18,.083,.034),lowSun)
            *rim*(1.-evening);
          // The stone below the drip groove receives less skylight.
          outgoingLight*=1.-.19*smoothstep(.191,.27,-fasciaY);
          outgoingLight+=vec3(.67,.31,.084)*evening*edge*edge;
          #include <opaque_fragment>`);
    };
  }
  slabParts.push(stack);
  world.add(stack);
});
const facade=new T.Group();
await architecture(facade,'facade');
batch(facade);
for(const {geometry,material} of facade.children) {
  const repeated=new T.InstancedMesh(geometry,material,14);
  for(let n=1;n<=14;n++) repeated.setMatrixAt(n-1,new T.Matrix4().makeTranslation(0,base(n),0));
  sunScreens.push(repeated);
  repeated.receiveShadow=true;
  world.add(repeated);
}
await architecture(podium,'portico');
// Preserve floor boundaries when merging facade details. In the apartment
// the two bounding slabs conceal the same details on all other floors.
const stops=new Map();
function markFloor(n){
  for(const mesh of structure.children){
    if(mesh.userData.marked) continue;
    mesh.userData.marked=true;
    const m=mesh.material;
    if(!stops.has(m)) stops.set(m,new Uint32Array(16));
    stops.get(m)[n]+=mesh.geometry.index?.count??mesh.geometry.attributes.position.count;
  }
}
// Bronze-edged stone troughs and spilling vines. Each floor contributes
// one strip of leaf geometry to the same batched vertex-colour material.
const vineMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
function gardenBox(x,y,z,n,dir){
  const width=2.32;
  box(structure,ivory,x,y+.266,z,width,.45,.41);
  box(structure,trim,x,y+.493,z,width+.035,.027,.438);
  box(structure,frame,x,y+.51,z,width-.06,.022,.377);
  const verts=[],colors=[];
  const green=new T.Color();
  function leaf(px,py,pz,a,len,rise,tint){
    const dx=len*Math.cos(a),dz=len*Math.sin(a);
    const sx=dz*.26,sz=-dx*.26;
    const root=[px,py,pz],tip=[px+dx,py+rise,pz+dz];
    const l=[px+.48*dx+sx,py+.6*rise+.025,pz+.48*dz+sz];
    const r=[px+.48*dx-sx,py+.6*rise+.025,pz+.48*dz-sz];
    const mid=[px+.52*dx,py+.6*rise+.041,pz+.52*dz];
    verts.push(...root,...l,...mid,...l,...tip,...mid,...mid,...tip,...r,...mid,...r,...root);
    green.setHex(tint);
    for(const k of [.6,.94,.9,.94,1.12,.9,.9,1.12,.76,.9,.76,.6])
      colors.push(green.r*k,green.g*k,green.b*k);
  }
  for(let i=-3;i<=3;i++){
    const px=x+i*.323,a=n*7+i*1.74+x;
    const size=.68+.19*Math.sin(a);
    shrub(px,y+.48,z,size,a);
    for(let j=0;j<18;j++){
      const angle=a+2.4*j;
      leaf(px,y+.52,z,angle,size*(.47-.016*j),size*(.11+.039*j),
        [0x527338,0x789645,0xa3af62,0x3e6634][j%4]);
    }
    // Pendants cascade outside the handrail, with alternating leaf pairs.
    if((i+n)%3===0) continue;
    const reach=.45+.29*Math.cos(a);
    for(let j=0;j<11;j++){
      const t=j/10;
      leaf(px+.052*Math.sin(4*t+a),y+.55-t*reach,z+dir*(.19+.125*Math.sin(t*2.6)),
        .29+Math.PI*(j%2),.176-.071*t,-.094,j%3?0x629346:0x90a861);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  structure.add(new T.Mesh(geo,vineMaterial));
}
// Use one shared unit cube per finish in the distant view. Keep the
// floor batches for transitions where individual apartments open up.
const skins=[],skinParts=new Map(),outerShell=new T.Group();
world.add(outerShell);
for (let n=1;n<=14;n++) {
  const y = base(n);
  const skin = new T.Group();
  skins.push(skin);
  world.add(skin);
  skin.position.y = y;
  for (const dir of [-1,1]) {
    for(let i=-5;i<=5;i++) {
      box(skin,frame,1.5*i,1.49,dir*5.07,.053,2.99,.085);
    }
    for(let i=-4;i<=4;i++) box(skin,frame,dir*7.58,1.5,i*1.25,.076,3,.048);
    for(let i=0;i<5;i++) {
      box(skin,panel(n,i,dir),(i-2)*3,1.53,dir*5,3,3.1,.08);
    }
    for(let i=0;i<4;i++) {
      box(skin,panel(n,i+5,dir),dir*7.5,1.53,(i-1.5)*2.5,.08,3.1,2.5);
    }
  }
  box(skin,frame,0,1.5,0,14.8,3,9.9);

  for(const dir of [-1,1]) {
    for(let j=-3;j<=3;j++) {
      box(structure,champagne,j*2.44,y+2.898,dir*6.12,.115,.011,.115);
      if(dir>0) uplight(structure,j*2.44,y+2.876,6.12,.86,.26);
    }
    box(structure,trim,0,y+.046,dir*7.32,15.5,.084,.075);
    box(structure,trim,dir*9.57,y+.046,0,.074,.084,10.8);

  }
  // Staggered timber privacy screens outside the unoccupied units.
  for(const dir of [-1,1]){
    const x=dir*(n%3===0?-5.94:5.94);
    for(let j=-4;j<=4;j++){
      const fin=box(skin,soffit,x+j*.164,1.49,dir*5.51,.064,2.98,.32);
      fin.rotation.y=dir*.49;
    }
    for(const h of [.095,2.88]) box(skin,trim,x,h,dir*5.51,1.55,.056,.36);
  }
  for(const mesh of skin.children){
    if(!skinParts.has(mesh.material))skinParts.set(mesh.material,[]);
    mesh.updateMatrix();
    const matrix=mesh.matrix.clone();
    matrix.elements[13]+=y;
    skinParts.get(mesh.material).push(matrix);
  }
  batch(skin);
  sunScreens.push(...skin.children.filter(m=>m.material===frame || m.material===soffit));
  for (const dir of [-1,1]) {
    box(structure,glass,0,y+.55,dir*7.32,15.5,1.08,.02);
    box(structure,frame,0,y+1.1,dir*7.32,15.5,.045,.04);
    box(structure,glass,dir*9.56,y+.55,0,.02,1.08,10.8);
    box(structure,frame,dir*9.56,y+1.1,0,.045,.045,10.8);
    for(let i=-4;i<=4;i++) box(structure,frame,i*1.92,y+.55,dir*7.32,.027,1.1,.03);
    for(let i=-3;i<=3;i++) box(structure,frame,dir*9.56,y+.55,i*1.8,.03,1.1,.03);
    for(const side of [-1,1]) {
      const x = side*7.65, z = dir*5.4;
      {
        const rail = part(structure,new T.TorusGeometry(1.9,.025,5,12,Math.PI/2),frame,x,y+1.1,z);
        rail.rotation.x = Math.PI/2;
        rail.rotation.z = Math.atan2(dir,side)-Math.PI/4;
      }
      const corner = new T.CylinderGeometry(1.9,1.9,1.08,12,1,true,Math.atan2(side,dir)-Math.PI/4,Math.PI/2);
      part(structure,corner,glass,x,y+.55,z);

    }
    const side=n%2?1:-1;
    gardenBox(5.92*dir*side,y,dir*7.066,n,dir);
    if(n%3===0 || n===14) gardenBox(-5.92*dir*side,y,dir*7.066,n+1,dir);
    // Recessed bronze reveals cast a fine shadow line below the sill.
    box(structure,trim,dir*7.65,y+2.84,0,.082,.064,9.92);
    for(const edge of [-1,1]){
      box(structure,trim,dir*7.63,y+1.49,edge*4.97,.115,2.94,.112);
      box(structure,frame,dir*7.69,y+1.49,edge*4.97,.021,2.94,.036);
    }
    const x = dir*(8.4+.4*Math.sin(n));
    const z = dir*Math.cos(n)*4;
    box(structure,ivory,x,y+.25,z,.8,.5,2.4);
    if((n+dir)%3!==0) {
      const px=dir*7.89, pz=dir*5.95;
      box(structure,ivory,px,y+.235,pz,1.32,.47,.72);
      for(let j=-1;j<=1;j++) shrub(px+j*.41,y+.47,pz,.79+.18*Math.cos(n+j),n+j);
    }
    for(let j=-2;j<=2;j++) shrub(x,y+.5,z+j*.437,1.12+.26*Math.cos(n+j),n-j);
  }
  markFloor(n);
}
plate(structure,ivory,20,15.6,base(15)-.37,.47,2.2);
plate(structure,frame,12,9,base(15),1.25,1.6);
plate(structure,ivory,14,10,base(15)+1.25,.22,1.6);
plate(structure,champagne,13.6,9.7,base(15)+1.19,.06,1.6);

markFloor(15);
batch(structure);
for(const ranges of stops.values()) for(let i=1;i<ranges.length;i++) ranges[i]+=ranges[i-1];
let lastRange='';
function clipFacade(level,inside,top){
  const key=inside?level+'-'+partner:top;
  if(key===lastRange) return;
  lastRange=key;
  const lo=inside?Math.min(level,partner||level):1;
  const hi=inside?Math.max(level,partner):top;
  for(const mesh of structure.children){
    const ranges=stops.get(mesh.material);
    mesh.geometry.setDrawRange(ranges[lo-1],ranges[hi]-ranges[lo-1]);
    mesh.visible=mesh.geometry.drawRange.count>0;
  }
}

const bark=mat(0xcdb599,await surface('bark'));
// Curved feather palms. Each pinna tapers and droops independently of the rachis.
const leaf=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
const palms=new T.Group();
function palm(x,y,z){
  const points=[],colors=[],indices=[];
  for(let i=0;i<16;i++){
    const angle=i*2.39996+x+.14*Math.sin(i+z);
    const crown=i/15, length=2.18-.94*crown+.19*Math.cos(i*7+x);
    const rise=1.42+2.49*crown;
    function vertex(u,offset,drop,tint){
      const r=length*u;
      points.push(r*Math.cos(angle)-offset*Math.sin(angle),
        rise*u-2.62*u*u-drop,r*Math.sin(angle)+offset*Math.cos(angle));
      colors.push(.14*tint,.214*tint,.059*tint);
      return points.length/3-1;
    }
    const shade=.56+.32*crown+.16*Math.cos(i+x);
    for(let j=0;j<18;j++){
      const u=j/18;
      const a=vertex(u,-.022,0,shade), b=vertex(u,.022,0,shade);
      const c=vertex(u+1/18,-.022,0,shade), d=vertex(u+1/18,.022,0,shade);
      indices.push(a,b,c,c,b,d);
      for(const sign of [-1,1]){
        const width=.43*Math.sin(Math.PI*(u+.022))**.57;
        const h=.21+.06*Math.sin(j*5+sign+i);
        const mid=vertex(u+.094,sign*width*.61,width*.13,shade*1.22);
        const tip=vertex(u+h,sign*width,width*.69,shade*1.63);
        const edge=vertex(u+.151,sign*width*.59,width*.17,shade);
        indices.push(a,mid,c,mid,edge,c,mid,tip,edge);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Retain the indexed crowns and cull them individually. A single
  // site-wide batch used to draw every palm even from inside the lobby.
  const fronds=part(palms,g,leaf,x,y,z);
  fronds.castShadow=fronds.receiveShadow=true;
}
plate(podium,stone,68,48,.08,.66,3);
plate(podium,champagne,68.12,48.12,.59,.06,3);
plate(podium,trim,68.2,48.2,-.5,.65,3);
plate(podium,ivory,27,22,4.03,.44,2.8);
plate(podium,soffit,26.9,21.9,3.95,.08,2.7);
for(const side of [-1,1]){
  for(let j=-6;j<=6;j++){
    const x=j*1.85;
    box(podium,champagne,x,3.899,side*9.12,.105,.022,.105);
    if(side<0 || j!==0) box(podium,trim,x,2.34,side*7.19,.075,3.18,.126);
  }
  for(let j=-4;j<=4;j++){
    if(side<0 && j>=0 && j<=3)continue;
    box(podium,champagne,side*11.44,3.899,j*1.87,.12,.022,.12);
    box(podium,frame,side*9.55,2.32,j*2.04,.11,3.19,.084);
  }
  if(side>0)box(podium,trim,side*9.57,3.39,0,.1,.072,14.28);
  box(podium,trim,0,3.39,side*7.22,18.92,.072,.098);
}
for(const side of [-1,1]) {
  for(let j=-4;j<=4;j++) if(side<0 || (j!==0 && j!==1)) box(podium,windows[(j+4+(side>0?1:0))%4],j*2.1,2.35,side*7.1,2.1,3.29,.08);
  for(let j=-3;j<=3;j++) if(side>0 || j<0)box(podium,windows[(j+4+(side>0?1:0))%4],side*9.46,2.35,j*2.04,.09,3.29,2.04);
  if(side<0) box(podium,champagne,0,.79,side*7.41,19,.085,.17);
  else box(podium,glass,2.5,2.35,7.1,1.31,3.2,.042);
  box(podium,champagne,side*9.6,.79,0,.17,.085,14.3);
  for(let j=-7;j<=7;j++) {
    if(side>0 && Math.abs(j)<3)continue;
    box(podium,frame,j*2,.875,side*23.56,.119,.283,.119);
    if(side>0)shadow(podium,j*2,23.56,.42,.39,.758);
    box(podium,trim,j*2,1.023,side*23.56,.127,.028,.127);
    box(podium,light,j*2,1.098,side*23.56,.092,.129,.092);
    box(podium,frame,j*2,1.17,side*23.56,.127,.031,.127);
  }
}
for (let i=-6;i<=6;i++) {
  groundLight(i*1.85,.763,8.44,4.4,7.6);
  uplight(podium,i*1.85,1.41,8.33,3,3.2);
  uplight(podium,i*1.85,3.53,8.33,2.9,1.5);


}
for (const dir of [-1,1]) {
  for(let i=-4;i<=4;i++) {


    if(dir<0 && i>=0 && i<=3)continue;
    groundLight(dir*10.8,.77,i*1.9,7.4,5);
    uplight(podium,dir*10.9,1.68,i*1.9,3.9,3.3,dir*Math.PI/2);
  }
  for (let i=-3;i<=3;i++) {
    if(!i) continue;
    const x = i*5.2, z = dir*13;
    const h = 3.7+.9*Math.cos(i*31);
    tube(podium,bark,x,.74+h/2,z,.15,h,.092);
    shadow(podium,x,z,5,4,.79);
    tube(podium,light,x,.85,z,.28,.15);
    groundLight(x,.78,z,4.1,4.1);
    uplight(podium,x,1.14,z+.23,1.68,2.9);
    palm(x,h+.74,z);
  }
}
for(const dir of [-1,1]) {
  for(const [px,pz] of [[25.9,13.4],[27,-14.65],[15.7,5],[18,21.3],[8.5,21.3],[30,20.9]]) {
    const x=dir*px,z=dir*pz;
    const h=5.1+Math.sin(px*8);
    tube(podium,bark,x,.74+h/2,z,.204,h,.103);
    palm(x,h+.74,z);
    shadow(podium,x,z,6.5,5,.794);
    uplight(podium,x,1.31,z+.31,1.63,3.2);
  }
}
batch(podium);
for(const part of podium.children) {
  part.castShadow=!part.material.transparent && (part.material.isMeshStandardMaterial || part.material===leaf);
  part.receiveShadow=part.castShadow;
}
podium.add(palms);
const glow = plain(0xffdf80);
export const band = new T.Group();
world.add(band);
plate(band,glow,20.13,15.64,-.238,.125,2.4);
// At eye level most upper balconies lie above the frustum. Truncate
// repeated geometry as well as the merged facade, preserving shadow and
// reflection passes that need to see beyond the visitor's field of view.
const repeatedFloors=[...new Set([...slabParts,...sunScreens.filter(m=>m.isInstancedMesh)])];
const matrix=new T.Matrix4(),frustum=new T.Frustum();
const transforms=repeatedFloors.map(mesh=>mesh.instanceMatrix.array.slice());
const unit=new T.BoxGeometry();
for(const [material,transforms] of skinParts){
  const row=new T.InstancedMesh(unit,material,transforms.length);
  transforms.forEach((m,i)=>row.setMatrixAt(i,m));
  if(material===frame || material===soffit)sunScreens.push(row);
  outerShell.add(row);
}
skinParts.clear();
outerShell.visible=false;
let firstFloor=0;
const floorBoxes=Array.from({length:15},(_,i)=>new T.Box3(
  new T.Vector3(-13.3,base(i+1)-.65,-8.5),new T.Vector3(11,base(i+1)+height,8.5)));
function lastVisible(camera){
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(let i=14;i>=0;i--)if(frustum.intersectsBox(floorBoxes[i]))return i+1;
  return 0;
}
export function apartmentDetail(level,visible,inside,groundCamera){
  const top=groundCamera?lastVisible(groundCamera):15;
  clipFacade(level,inside,top);
  // Slabs conceal the rest of the stack. Keep one neighbour above and
  // below, including both levels of a duplex. Retain the full bound.
  const start=inside?Math.max(0,Math.min(level,partner||level)-2):0;
  const end=inside?Math.min(14,Math.max(level,partner)+1):Math.min(14,top);
  for(let i=0;i<repeatedFloors.length;i++){
    const mesh=repeatedFloors[i];
    if(!mesh.boundingSphere)mesh.computeBoundingSphere();
    if(firstFloor!==start){
      mesh.instanceMatrix.array.set(transforms[i].subarray(start*16));
      mesh.instanceMatrix.needsUpdate=true;
    }
    mesh.count=end-start;
  }
  firstFloor=start;
  flat.visible=visible;
  outerShell.visible=!visible && !inside && top>=14;
  for(let i=0;i<skins.length;i++) skins[i].visible=!outerShell.visible && i<top && !inside && ((i!==level-1 && i!==partner-1) || !visible);
}
export function setFloor(level) {
  skins.forEach((skin,i)=>skin.visible = i+1 !== level);
  flat.position.y=base(level);
  slabMatrix(level).decompose(band.position,band.quaternion,band.scale);
  focusLight(level,false);
}
export function focusLight(level,outdoor) {
  for(const mesh of sunScreens) mesh.castShadow=outdoor;
  sun.shadow.radius=(outdoor?1.58:1.25)*(1+.55*sunset.value);
  sun.shadow.intensity=(outdoor?.86:1)*(1-.32*night.value);
  const width=outdoor?42:12;
  Object.assign(sun.shadow.camera,{left:-width,right:width,bottom:-width,top:width,far:outdoor?140:55});
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(0,outdoor?0:base(level),0);
  sun.position.copy(sun.target.position).addScaledVector(solar.value,outdoor?78:23);
  sun.shadow.needsUpdate = true;
}
