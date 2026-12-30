import skyLight from './architecture/skylight.json';
import {switchLightmaps} from './lighting.js';
import * as T from 'three';
import {world,solar,night,sunset,ambient,sun,flat,base,canvasMap,part,batch} from './model.js';
import {estate} from './estate.js';
import {gardens} from './garden.js';

// A single static light pass per area, without individual WebGL point lights.
const radial=canvasMap(128,(ctx,s)=>{
  const g=ctx.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);
  for(const [d,c] of [[0,'#fff9c9'],[.1,'#ffe49abb'],[.32,'#ffb25367'],[.65,'#ff9a2522'],[1,'#f87d1600']])
    g.addColorStop(d,c);
  ctx.fillStyle=g;
  ctx.fillRect(0,0,s,s);
});
const makeGlow=(opacity)=>new T.MeshBasicMaterial({map:radial,opacity,blending:T.AdditiveBlending,
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
const beam=makeGlow(.61),wash=makeGlow(.43);
function pool(group,x,y,z,w,h,ground=false,angle=0){
  const plane=part(group,new T.PlaneGeometry(w,h),ground?wash:beam,x,y,z);
  if(ground) plane.rotation.x=-Math.PI/2;
  else plane.rotation.y=angle;
}
const path=new T.Group(),balconies=new T.Group();
const aura=makeGlow(.25);
const exterior=new T.Group();
export function showFacadeGlow(outside){
  exterior.visible=outside && night.value+sunset.value>0;
}
for(const sign of [-1,1]){
  for(let j=-4;j<=4;j++){
    const x=sign*23.16,z=j*4;
    pool(path,x,.805,z,3.65,3.65,true);
    pool(path,x,1.41,z,.97,.97);
    pool(path,x,1.41,z,.97,.97,false,Math.PI/2);
  }
  for(const x of [-21.5,21.5]){
    for(const z of [10,18]) pool(path,x,.799,z*sign,4.6,3.6,true);
  }
  for(let j=-7;j<=7;j++){
    if(sign<0 || Math.abs(j)>=3)pool(path,j*2,.77,23.56*sign,2.2,2.4,true);
  }
  for(const x of [5.22,12.08]){
    const y=x===5.22?2.98:2.63;
    pool(path,x*sign,y,30.14,1.06,1.06);
    pool(path,x*sign,y,30.14,1.06,1.06,false,Math.PI/2);
    pool(path,x*sign,.765,30.14,3.7,3.4,true);
    for(const side of [-1,1])pool(path,x*sign,1.31,30.14+side*.365,.98,1.97);
  }
  pool(path,sign*1.13,1.038,26.95,2.4,2.4,true);
  pool(path,sign*.18,1.48,26.95,1.39,2.8);
  for(let n=1;n<=14;n++){
    const y=base(n);
    for(const x of [-5.9,-1.7,2.2,6.5]){
      if(Math.sin(x*17+n*21)<-.27) continue;
      part(exterior,new T.PlaneGeometry(6.7,5.6),aura,x,y+1.53,sign*7.41);
    }
    for(const z of [-3,2]){
      if(Math.cos(z*7+n*13)<-.31) continue;
      part(exterior,new T.PlaneGeometry(6.5,5.6),aura,sign*9.68,y+1.4,z).rotation.y=Math.PI/2;
    }
    for(let j=-3;j<=3;j++){
      pool(balconies,j*2.44,y+.026,6.12*sign,3.6,2.54,true);
      pool(balconies,j*2.44,y+2.89,6.12*sign,1.47,.37);
    }
    for(let j=-2;j<=2;j++){
      pool(balconies,sign*8.58,y+.026,j*2.12,2.7,3.32,true);
      pool(balconies,sign*7.8,y+1.52,j*2.12,.9,3.32,false,Math.PI/2);
    }
  }
}
batch(path);
batch(exterior);
world.add(exterior);
batch(balconies);
gardens.add(path);
world.add(balconies);
const stars=[];
let seed=21;
function random(){seed=seed*16807%2147483647;return seed/2147483647;}
for(let i=0;i<2300;i++){
  const a=random()*2*Math.PI,y=.32+random()*.67,r=Math.sqrt(1-y*y);
  stars.push(350*r*Math.cos(a),350*y,350*r*Math.sin(a));
}
const skyPoints=new T.BufferGeometry();
skyPoints.setAttribute('position',new T.Float32BufferAttribute(stars,3));
const sky=new T.Points(skyPoints,new T.PointsMaterial({color:0xabc5f0,size:1.25,sizeAttenuation:false,
  transparent:true,opacity:.66,depthWrite:false}));
world.add(sky);
const original=new Map();
estate.traverse(m=>{
  if(m.material?.isMeshBasicMaterial && m.material.alphaTest>0)
    original.set(m.material,m.material.color.clone());
});
const zenith=new T.Color(0xfff5ed).lerp(new T.Color().fromArray(skyLight[0]),.39);
const ground=new T.Color(0xf6d4bb).lerp(new T.Color().fromArray(skyLight[1]),.25);
const gold=new T.Color(0xffc08a),moon=new T.Color(0x91b8fc);
const duskSky=new T.Color(0xc6d6f8),blue=new T.Color(0x819fdc);
const sand=new T.Color(0xe6bea7),stone=new T.Color(0x716660);
export function setNight(enabled,golden=false){
  illuminate(enabled?2:golden?1:0);
}
export function illuminate(time){
  const d=Math.min(time,1),n=Math.max(0,time-1),g=d-n;
  sunset.value=g;
  night.value=n;
  // Short arc across the western horizon, followed by the rising moon.
  const az=T.MathUtils.lerp(-2.223,.178,g),alt=T.MathUtils.lerp(.846,.103,g);
  solar.value.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt));
  switchLightmaps(n>=.5);
  sky.visible=n>0;
  path.visible=time>0;
  balconies.visible=time>0;
  sky.material.opacity=.66*n;
  aura.opacity=.25*n+.096*g;
  beam.opacity=.61*n+.37*g;
  wash.opacity=.43*n+.26*g;
  sun.color.setHex(0xffe3bd).lerp(gold,d).lerp(moon,n);
  sun.intensity=2.25-.86*g-1.96*n;
  ambient.color.copy(zenith).lerp(duskSky,d).lerp(blue,n);
  ambient.groundColor.copy(ground).lerp(sand,d).lerp(stone,n);
  ambient.intensity=1.33-.47*d-.44*n;
  for(const [m,color] of original) m.color.copy(color).multiplyScalar(1-.42*d-.516*n);
  flat.traverse(obj=>{
    if(obj.isSprite){
      obj.userData.daylight??=obj.material.opacity;
      obj.material.opacity=obj.userData.daylight*(1+.65*n);
    }
  });
}
setNight(false);
