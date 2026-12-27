import * as T from 'three';
import {world, flat, base, height, sun, box, oval, tube, part, mat, plain, light, black, stone, batch, canvasMap, shadow, surface} from './model.js';

import {model} from './library.js';
import {glazing,windows} from './glazing.js';
const glass=glazing();
const champagne=plain(0xffca80);
const podium = new T.Group();
const structure = new T.Group();
world.add(podium,structure);
const ivory = mat(0xfff7ea);
const trim = mat(0x96785c);
const frame = mat(0x3e4246);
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
const pool=new T.MeshBasicMaterial({opacity:.35,map:poolMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
function uplight(group,x,y,z,w,h,rotation=0) {
  const glow=part(group,new T.PlaneGeometry(w,h),pool,x,y,z);
  glow.rotation.y=rotation;
}
function groundLight(x,y,z,w,d) {
  const glow=part(podium,new T.PlaneGeometry(w,d),pool,x,y,z);
  glow.rotation.x=-Math.PI/2;
}
const hedge = mat(0x54682d);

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
const finishes={
  Porcelain:mat(0xfff8eb,null,.33),
  Bronze:trim,
  Cove:champagne,
  Soffit:mat(0xc9a788)
};
function slabMatrix(n) {
  const wave=(1+Math.cos(n*.91))*.5;
  const matrix=new T.Matrix4().makeScale(1+.044*wave,1,1+.065*wave);
  return matrix.setPosition(.36*Math.sin(n*.91),base(n),0);
}
balcony.updateMatrixWorld(true);
balcony.traverse(piece=>{
  if(!piece.isMesh) return;
  const geometry=piece.geometry.clone().applyMatrix4(piece.matrixWorld);
  const stack=new T.InstancedMesh(geometry,finishes[piece.material.name],14);
  for(let n=1;n<=14;n++) stack.setMatrixAt(n-1,slabMatrix(n));
  world.add(stack);
});
const skins = [];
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
      box(structure,champagne,j*2.44,y+2.956,dir*6.12,.115,.035,.115);
      if(dir>0) uplight(structure,j*2.44,y+2.876,6.12,.86,.26);
    }
    box(structure,trim,0,y+.046,dir*7.32,15.5,.084,.075);
    box(structure,trim,dir*9.57,y+.046,0,.074,.084,10.8);
    for(let j=0;j<7;j++) box(skin,trim,dir*7.65,1.5,dir*(3.31+j*.124),.17,2.98,.058);
  }
  batch(skin);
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
      box(structure,ivory,side*7.65,y+1.5,dir*4.7,.36,3,.36);
    }
    const x = dir*(8.4+.4*Math.sin(n));
    const z = dir*Math.cos(n)*4;
    box(structure,ivory,x,y+.25,z,.8,.5,2.4);
    if((n+dir)%3!==0) {
      const px=dir*7.89, pz=dir*5.95;
      box(structure,ivory,px,y+.235,pz,1.32,.47,.72);
      for(let j=0;j<9;j++) {
        const offset=j*.134;
        const h=.27+.19*Math.sin(j*7+n);
        oval(structure,j%2?hedge:0x71813b,px+offset-.54,y+.52,pz,.188,h,.274);
      }
    }
    for(let j=0;j<6;j++) oval(structure,hedge,x,y+.59,z+j*.39-1,.39,.29+.16*Math.cos(j),.42);
  }
}
plate(structure,ivory,20,15.6,base(15)-.37,.47,2.2);
plate(structure,frame,12,9,base(15),1.25,1.6);
plate(structure,ivory,14,10,base(15)+1.25,.22,1.6);
plate(structure,champagne,13.6,9.7,base(15)+1.19,.06,1.6);
for(let i=0;i<24;i++) box(structure,trim,i*.45-5.2,base(15)+.61,4.53,.115,1.19,.15);
batch(structure);

const bark=mat(0xcdb599,await surface('bark'));
const leaves=[0x536c2c,0x364f19,0x829533].map(color=>{
  const material=mat(color);
  material.side=T.DoubleSide;
  return material;
});
function palm(x,y,z) {
  for(let i=0;i<17;i++) {
    const angle=i*2.4+x;
    const frond=new T.PlaneGeometry(1,1,44,2);
    const {position,uv}=frond.attributes;
    for(let j=0;j<position.count;j++) {
      const u=uv.getX(j), v=uv.getY(j)*2-1;
      const width=Math.sin(Math.PI*u)**.6*(j%2?.37:.19);
      const rise=(1.52+i%5*.64)*u-2.7*u*u;
      position.setXYZ(j,(2.34-i%5*.22)*u+Math.abs(v)*width*.44,rise-width*Math.abs(v)*.72,v*width);
    }
    frond.computeVertexNormals();
    part(podium,frond,leaves[i%3],x,y,z).rotation.y=angle;
  }
}
plate(podium,stone,68,48,.08,.66,3);
plate(podium,champagne,68.12,48.12,.59,.06,3);
plate(podium,trim,68.2,48.2,-.5,.65,3);
plate(podium,ivory,27,22,4.03,.44,2.8);
plate(podium,light,26.9,21.9,3.95,.08,2.7);
for(const side of [-1,1]) {
  for(let j=-4;j<=4;j++) box(podium,windows[j%2?1:3],j*2.1,2.35,side*7.1,2.1,3.29,.08);
  for(let j=-3;j<=3;j++) box(podium,windows[j%2?1:3],side*9.46,2.35,j*2.04,.09,3.29,2.04);
  box(podium,champagne,0,.79,side*7.41,19,.085,.17);
  box(podium,champagne,side*9.6,.79,0,.17,.085,14.3);
  for(let j=-7;j<=7;j++) {
    box(podium,trim,j*2,.86,side*23.56,.103,.248,.112);
    box(podium,light,j*2,1.05,side*23.56,.102,.135,.111);
  }
}
for (let i=-6;i<=6;i++) {
  groundLight(i*1.85,.763,8.44,4.4,7.6);
  uplight(podium,i*1.85,1.41,8.33,3,3.2);
  uplight(podium,i*1.85,3.53,8.33,2.9,1.5);
  box(podium,trim,i*1.85,2.36,8,.34,3.4,.46);
  box(podium,light,i*1.85,2.36,8.24,.045,3.4,.03);
}
for (const dir of [-1,1]) {
  for(let i=-4;i<=4;i++) {
    box(podium,trim,dir*10.5,2.36,i*1.9,.42,3.4,.33);
    box(podium,light,dir*10.725,2.36,i*1.9,.045,3.4,.07);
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
for(let i=0;i<5;i++) {
  const x = (i-2)*11;
  box(podium,trim,x,.16,32,1,.38,17);
  box(podium,ivory,x,.37,32,1.1,.09,17);
  for(let j=0;j<5;j++) {
    const pz=24.45+j*3.89;
    box(podium,frame,x,.69,pz,.17,.59,.17);
    box(podium,light,x,1,pz,.164,.15,.164);
    groundLight(x,.436,pz,1.3,3);
    uplight(podium,x,1,pz+.1,1.3,1.3);
  }
  const center = x+4.8;
  const z = 32+Math.sin(i*7)*2;
  shadow(podium,center,z,8.7,20,.012);
  oval(podium,ivory,center,.25,z,2.6,1.2,7.8);
  oval(podium,black,center,.95,z,2.45,.5,6.4);
  oval(podium,ivory,center,1.38,z,2.5,.44,6.4);
  for(const side of [-1,1]) {
    box(podium,light,center+side*1.84,2.438,z-.65,.048,.063,5.42);
    for(let k=0;k<3;k++) box(podium,light,center+side*2.5,.84,z-1.5+k*1.2,.09,.13,.41);
  }
  box(podium,frame,center,1.98,z-.65,3.7,1.2,6,.38);
  box(podium,ivory,center,2.58,z-.65,4.1,.22,7,.1);
  tube(podium,ivory,center,3.15,z-.8,.09,1.2);
  oval(podium,ivory,center,3.75,z-.8,.3);
  for(const side of [-1,1]) {
    for(let j=-2;j<=2;j++) {
      box(podium,ivory,center+side*1.86,1.98,z-.65+j*1.07,.07,1.05,.075);
      box(podium,black,center+side*2.45,.57,z+j*1.26,.08,.22,.73);
    }
    box(podium,trim,center+side*2.19,1.82,z,.05,.04,6.8);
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
  part.castShadow=!part.material.transparent && part.material.isMeshStandardMaterial;
}
const glow = plain(0xffdf80);
export const band = new T.Group();
world.add(band);
plate(band,glow,20.13,15.64,-.238,.125,2.4);
export function setFloor(level) {
  skins.forEach((skin,i)=>skin.visible = i+1 !== level);
  flat.position.y=base(level);
  slabMatrix(level).decompose(band.position,band.quaternion,band.scale);
  focusLight(level,false);
}
export function focusLight(level,outdoor) {
  const width=outdoor?38:12;
  Object.assign(sun.shadow.camera,{left:-width,right:width,bottom:-width,top:width,far:outdoor?140:55});
  sun.shadow.camera.updateProjectionMatrix();
  sun.target.position.set(0,outdoor?0:base(level),0);
  if(outdoor) sun.position.set(33,50,41);
  else sun.position.set(10,base(level)+7,20);
  sun.shadow.needsUpdate = true;
}
