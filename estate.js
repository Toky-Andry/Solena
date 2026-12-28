import {wind} from './wind.js';
import * as T from 'three';
import {night,sunset,surface,box,part,mat,shadow,batch,canvasMap,black,light} from './model.js';

// Distances in metres. Keep the location of every tree stable across loads.
let seed=327;
function random(){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return seed/4294967296;
}
const [grass,front,side,top]=await Promise.all(['grass','birch','aspen','crown'].map(surface));
const site=new T.Group(),built=new T.Group();
site.add(built);
export const estate=site;
const height=(x,z)=>{
  const r=Math.hypot(x,z);
  const t=T.MathUtils.smoothstep(r,62,185);
  return .68+t*(12+9*Math.sin(x*.056)+6*Math.sin(z*.051)+4*Math.cos((x+z)*.077));
};
const terrain=new T.PlaneGeometry(560,560,132,132);
terrain.rotateX(-Math.PI/2);
const field=terrain.attributes.position;
const colors=[];
for(let i=0;i<field.count;i++){
  const x=field.getX(i),z=field.getZ(i);
  field.setY(i,height(x,z));
  terrain.attributes.uv.setXY(i,x/5,z/5);
  const value=.78+.12*Math.sin(.13*x+.22*z)+.1*random();
  colors.push(.84*value,value,.65*value);
}
terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
terrain.computeVertexNormals();
const meadow=new T.MeshStandardMaterial({map:grass,vertexColors:true,color:0xd5eda4});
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
box(built,paver,0,.711,28.4,9,.081,10);
for(const s of [-1,1]){
  box(built,curb,s*4.56,.77,28.25,.16,.21,8.55);
  for(let i=0;i<3;i++){
    const x=s*4.56,z=25+i*3.3;
    box(built,black,x,1.15,z,.18,.93,.18);
    box(built,light,x,1.55,z,.19,.116,.19);
    box(built,black,x,1.65,z,.214,.061,.214);
  }
}
for(let i=-3;i<=3;i++) box(built,stripe,i*.91,.753,37,.47,.012,7.1);
box(built,paver,0,.695,46.8,48,.074,8.65);
box(built,asphalt,0,.694,54.1,56,.075,6.25);
for(const s of [-1,1]){
  box(built,asphalt,s*25.4,.702,46.5,4.95,.061,15);
  box(built,curb,s*12.6,.80,44.95,21.25,.15,.22);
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
  if(Math.hypot(x,z)<62) shadow(built,x-h*.22,z-h*.31,h*.82,h*1.02,y+.025);
}
for(const s of [-1,1]){
  for(let j=0;j<9;j++) {
    tree(s*(6.9+j*3.36),26.8+random()*2,4.4+random()*3.3);
    tree(s*(2.4+j*2.93),43.68,j%4===0?4.8:3.6,.88);
  }
  for(let j=-5;j<=5;j++) tree(s*(36+random()*2.1),j*5.7,6+random()*6);
}
for(let i=0;i<2100;i++){
  const a=random()*Math.PI*2,r=33+Math.pow(random(),.72)*174;
  const x=r*Math.sin(a),z=r*Math.cos(a);
  if(Math.abs(x)<41 && z>-29 && z<60) continue;
  if(z>57 && z<112 && Math.abs(x+.5*z)<10) continue;
  if(Math.abs(z-road(x))<7.5 && Math.abs(x)<130) continue;
  const h=7+random()*11+4*Math.cos(x*.22);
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
batch(thicket);
site.add(thicket);
// Front-to-back coverage reduces fragment shading behind the nearest trees.
trees.sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);
const layers=[];
const lowCount=trees.findIndex(t=>Math.hypot(t.x,t.z)>108);
export function setEstateDetail(y){
  const t=T.MathUtils.smoothstep(y,4,23);
  layers[0].count=Math.round(T.MathUtils.lerp(lowCount,trees.length,t));
  layers[1].count=Math.round(T.MathUtils.lerp(lowCount,trees.length*.65,t));
  layers[2].count=Math.round(t*trees.length*.54);
  layers[2].visible=layers[2].count>0;
}
for(const [i,map] of [front,side,top].entries()){
  map.anisotropy=1;
  const material=new T.MeshBasicMaterial({map,alphaTest:.31,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,trees.length);
  const obj=new T.Object3D();
  trees.forEach(({x,z,h,y,angle,hue},j)=>{
    obj.rotation.set(i===2?-Math.PI/2:0,angle+(i===1?Math.PI/2:0),0,'YXZ');
    const width=h*(1.07+.57*hue);
    obj.scale.set(width,i===2?width:h*1.36,1);
    obj.position.set(x,y+h*(i===2?.703:.482),z);
    obj.updateMatrix();
    mesh.setMatrixAt(j,obj.matrix);
    mesh.setColorAt(j,new T.Color(.54+hue*.75,.76+hue*.54,.51+.28*(1-hue)));
  });
  mesh.renderOrder=80+i;
  mesh.castShadow=i===0;
  layers.push(mesh);
  site.add(mesh);
}
batch(built);
for(const mesh of built.children){
  mesh.receiveShadow=true;
  mesh.renderOrder=70;
}
for(const piece of [...layers,built.children.find(m=>m.material===meadow)]) {
  const kind=piece===layers[2]?'top':piece.isInstancedMesh?'forest':'meadow';
  piece.material.customProgramCacheKey=()=>kind;
  piece.material.onBeforeCompile=shader=>{
    if(kind!=='meadow') wind(shader,kind);
    shader.uniforms.solenaNight=night;
    shader.uniforms.goldenHour=sunset;
    shader.fragmentShader='uniform float solenaNight,goldenHour;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float haze=smoothstep(72.,310.,gl_FragCoord.z/gl_FragCoord.w);
      vec3 mist=mix(vec3(.111,.17,.215),vec3(.004,.009,.021),solenaNight);
      mist=mix(mist,vec3(.23,.099,.05),goldenHour);
      outgoingLight*=mix(vec3(1.),vec3(1.1,.81,.63),goldenHour);
      outgoingLight=mix(outgoingLight,mist,haze*.69);
      #include <opaque_fragment>`);
  };
}
