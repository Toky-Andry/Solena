import * as T from 'three';
import {world,base,surface,mat,box,part,batch,canvasMap,light,wood,brass,black,stone,painting,shadow} from './model.js';
import {liftX,depth,placeBank} from './lift-layout.js';
import {beams} from './optics.js';
import {finish,model,furnish} from './library.js';

export const lobby=10, landing=11;
export const hallHeight=.79;
const [floor,walnut,armchair,foliage,runner,bounce]=await Promise.all([
  finish('calacatta',0xf1e4d7,2,1,.7),finish('walnut',0xffcc99,1,1,.81),model('mid_century_lounge_chair'),
  model('potted_plant_02'),finish('flax',0x385149,3,7,.95),surface('liftbounce')
]);
function planter(group,x,z,scale){
  furnish(group,foliage,x,.024,z,x,[scale,scale,scale]);
  part(group,new T.CylinderGeometry(.185*scale,.185*scale,.01,24),black,x,.024+.307*scale,z);
}
const bronze=mat(0x977352,null,.34,.38);
bounce.wrapS=bounce.wrapT=T.ClampToEdgeWrapping;
// Static cabin shell coordinates survive both the merge and the moving lift
// transform. Each chart uses the same inset and axes as the Cycles bake.
function cabinFinish(source){
  const material=source.clone();
  material.customProgramCacheKey=()=>'cabin-'+source.uuid;
  material.onBeforeCompile=shader=>{
    source.onBeforeCompile(shader);
    shader.uniforms.bounceMap={value:bounce};
    shader.vertexShader='varying vec2 cabinChart;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vec3 q=vec3(position.x-sign(position.x)*1.68,position.y-1.27,position.z+1.22);
      vec3 unit=q/vec3(2.14,2.54,2.4)+.5;
      vec3 axis=abs(normal);
      vec2 chart,coord;
      if(axis.y>max(axis.x,axis.z)){
        chart=vec2(q.y>0.?2.:1.,1.);
        coord=unit.xz;
      }else if(axis.x>axis.z){
        chart=vec2(q.x>0.?1.:0.,0.);
        coord=unit.zy;
      }else{
        chart=q.z>0.?vec2(0.,1.):vec2(2.,0.);
        coord=unit.xy;
      }
      cabinChart=(chart+.02+.96*clamp(coord,0.,1.))/vec2(3.,2.);`);
    shader.fragmentShader='varying vec2 cabinChart; uniform sampler2D bounceMap;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        vec3 bounce=texture2D(bounceMap,cabinChart,1.45).rgb;
        outgoingLight=diffuseColor.rgb*bounce*2.56+reflectedLight.directSpecular*.44;
        #include <opaque_fragment>`);
  };
  return material;
}
const cabinOak=cabinFinish(walnut),cabinStone=cabinFinish(floor),ceiling=cabinFinish(mat(0xd7cdbc,null,.76));
cabinStone.color.setHex(0xbcb8ad);
cabinStone.roughness=.41;
const inlay=cabinFinish(mat(0x243e39,null,.39,.26));
const cove=new T.MeshBasicMaterial({color:0xffefcf});
const ribMaterial=mat(0x68442c,null,.47,.18);
const ribs=[],spots=[];

// Brushed lift steel with a soft vertical reflection across each panel.
const brushed=canvasMap(256,(ctx,w)=>{
  const gradient=ctx.createLinearGradient(0,0,w,0);
  for(const [offset,color] of [[0,'#64554a'],[.07,'#ac9f90'],[.31,'#ebdfce'],[.8,'#908879'],[1,'#746756']])
    gradient.addColorStop(offset,color);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,w);
  for(let i=0;i<w;i++){
    ctx.fillStyle=i%3?'#fff1':'#21150817';
    ctx.fillRect(i,0,1,w);
  }
});
export const steel=mat(0xfff7ef,brushed,.33,.27);
steel.bumpScale=.00014;
steel.roughness=.42;
steel.metalness=.44;
const grain=canvasMap(256,(ctx,w)=>{
  for(let x=0;x<w;x++){
    const v=Math.round(159+38*Math.sin(x*17.38)+17*Math.cos(x*8.17));
    ctx.fillStyle=`rgb(${v},${v},${v})`;
    ctx.fillRect(x,0,1,w);
  }
});
grain.colorSpace=T.NoColorSpace;
steel.roughnessMap=grain;
export const doorReflection={image:{value:null},strength:{value:0},projection:{value:new T.Matrix4()}};
steel.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,doorReflection);
  shader.vertexShader='varying vec4 mirrorUV; uniform mat4 projection;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`#include <project_vertex>
      mirrorUV=projection*modelMatrix*vec4(transformed,1.);`);
  shader.fragmentShader='varying vec4 mirrorUV; uniform sampler2D image; uniform float strength;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
      if(strength>0.){
        vec2 uv=mirrorUV.xy/mirrorUV.w*.5+.5;
        vec2 spread=vec2(.0007,.008);
        vec3 reflected=textureLod(image,uv,1.65).rgb*.44;
        reflected+=.28*(textureLod(image,uv+spread,1.85).rgb+textureLod(image,uv-spread,1.85).rgb);
        float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float rim=smoothstep(.01,.14,min(uv.x,1.-uv.x));
        outgoingLight=mix(outgoingLight,reflected*vec3(1.,.94,.86),rim*(strength+.21*grazing*grazing));
      }
      #include <opaque_fragment>`);
};
const panel=mat(0x37423e,null,.47,.17);
const wall=mat(0xe5d6be,null,.87);
const glass=new T.MeshPhongMaterial({color:0x9eb8b8,transparent:true,opacity:.19,depthWrite:false});
const signMap=canvasMap(512,()=>{});
const label=new T.MeshBasicMaterial({map:signMap,transparent:true});
let display='';
export function indicator(text){
  if(display===text) return;
  display=text;
  const ctx=signMap.image.getContext('2d');
  ctx.clearRect(0,0,512,512);
  ctx.fillStyle='#ffe5a6';
  ctx.font='500 128px Georgia';
  ctx.textAlign='center';
  ctx.fillText(text,256,306);
  signMap.needsUpdate=true;
}
indicator('RDC');
function plaque(g,x,y,z,size,reverse=false){
  const mesh=part(g,new T.PlaneGeometry(size,size),label,x,y,z);
  if(reverse) mesh.rotation.y=Math.PI;
}
function downlights(g,depth,width){
  box(g,wall,0,3,depth/2,width,.12,depth);
  for(const s of [-1,1]){
    box(g,light,s*(width*.5-.18),2.923,depth/2,.044,.022,depth);
    for(let k=0;k<4;k++){
      const z=.77+k*depth*.244;
      box(g,black,s*1.58,2.92,z,.158,.03,.158);
      box(g,light,s*1.58,2.896,z,.125,.022,.125);
    }
    box(g,bronze,s*(width*.5-.17),.018,depth/2,.022,.008,depth);
  }
}
function pair(parent,x,z,w,h,material){
  const leaves=[-1,1].map(s=>{
    const leaf=new T.Group();
    box(leaf,material,0,h/2,0,w/2,h,.04);
    for(const dir of [-1,1]) box(leaf,bronze,dir*(w*.25-.017),h/2,0,.034,h,.055);
    if(material===steel){
      box(leaf,black,-s*(w*.25-.008),h/2,0,.018,h,.062);
      for(const dir of [-1,1]) box(leaf,brass,0,.12,dir*.024,w*.5,.025,.008);
    }
    if(material===glass) box(leaf,brass,-s*.29,1.18,.052,.033,.73,.038);
    batch(leaf);
    parent.add(leaf);
    return leaf;
  });
  return t=>leaves.forEach((leaf,i)=>leaf.position.set(x+(i?1:-1)*w*(.25+t*.5),0,z));
}
// The shaft and gallery use the same transform as the ground-floor doors.
const core=new T.Group();
placeBank(core);
world.add(core);
const roof=base(15)+.39;
const facade=await finish('calacatta',0xdbc5a6,2,16,.81);
const fins=mat(0x564531,null,.44,.46);
box(core,facade,0,roof/2,-2.61,7.09,roof,.19);
for(const s of [-1,1]){
  box(core,facade,s*3.49,roof/2,.02,.15,roof,5.28);
  box(core,panel,s*3.58,roof/2,.35,.07,roof-1.45,2.69);
  for(let i=0;i<9;i++)box(core,fins,s*3.67,roof/2,-.92+i*.32,.21,roof-1.42,.086);
}
for(let i=-10;i<=10;i++)box(core,fins,i*.33,roof/2,-2.74,.064,roof-1.46,.14);
for(let n=1;n<=15;n++){
  const y=base(n);
  box(core,bronze,0,y,-2.77,7.47,.145,.22);
  for(const s of [-1,1]){
    box(core,bronze,s*3.68,y,-.03,.21,.145,5.56);
    box(core,light,s*3.606,y+.19,.36,.032,.036,2.63);
  }
}
box(core,stone,0,roof,0,7.58,.27,5.86);
batch(core,true);
const lobbyShell=new T.Group();
lobbyShell.position.y=hallHeight;
world.add(lobbyShell);
const fixtures=new T.Group();
box(fixtures,floor,0,-.014,3.54,18.8,.046,7.15);
downlights(fixtures,7.1,18.8);
for(const s of [-1,1]){
  box(fixtures,walnut,s*6.32,1.5,0,6.36,3,.15);
  if(s>0)box(fixtures,wall,s*7.16,1.5,3.5,.14,3,7);
  for(let i=0;i<17;i++) box(fixtures,wood,s*(3.36+.11*i),1.48,.113,.047,2.93,.084);
  box(fixtures,light,s*3.34,1.5,.124,.025,2.76,.028);
  box(fixtures,bronze,s*5.95,1.69,.107,1.84,1.51,.05);
  box(fixtures,mat(0xffffff,painting),s*5.95,1.69,.14,1.74,1.4,.04);
  planter(fixtures,s*3.96,1,1.89);
  shadow(fixtures,s*3.96,1,1.64,1.63,.015);
  if(s>0)for(const z of [2.3,4.4]){
    furnish(fixtures,armchair,s*5.5,.022,z,-s*1.42,[1,1,1]);
    shadow(fixtures,s*5.5,z,1.7,1.5,.018);
  }
}
// Side gallery connecting reception to the west lift bank.
box(fixtures,walnut,0,1.49,0,6.4,3,.12);
box(fixtures,brass,0,1.62,.077,2.37,1.37,.04);
box(fixtures,mat(0xffffff,painting),0,1.62,.107,2.31,1.31,.034);
box(fixtures,floor,-9.75,-.014,3.08,.72,.046,6.18);
box(fixtures,walnut,-8.57,1.49,6.07,3,3,.14);
box(fixtures,walnut,-7.13,1.49,6.57,.14,3,1.15);
for(const z of [.17,5.87])box(fixtures,light,-7.92,2.92,z,4.15,.023,.024);
box(fixtures,runner,-7.64,.024,2.67,4.27,.022,3.83);
for(const s of [-1,1]){
  for(const margin of [.077,.11]){
    box(fixtures,brass,-7.64,.036,2.67+s*(1.915-margin),4.27-margin*2,.002,.009);
    box(fixtures,brass,-7.64+s*(2.135-margin),.036,2.67,.009,.002,3.83-margin*2);
  }
}
box(fixtures,walnut,-3.15,.51,4.08,2.5,1,.84,.043);
box(fixtures,stone,-3.15,1.036,4.08,2.63,.074,.92,.026);
box(fixtures,light,-3.15,.895,4.51,2.43,.022,.02);
box(fixtures,black,-3.25,1.28,4,.58,.36,.045,.018);
box(fixtures,brass,-3.25,1.114,4,.07,.14,.047);
const logo=canvasMap(1024,(c)=>{
  c.fillStyle='#ffe3a1';c.textAlign='center';c.font='138px Georgia';
  c.fillText('ClickHouse',512,530);
  c.font='500 25px Arial';c.fillText('R  É  S  I  D  E  N  C  E  S',512,601);
});
part(fixtures,new T.PlaneGeometry(1.6,1.6),new T.MeshBasicMaterial({map:logo,transparent:true}),-3.15,.55,4.513);
box(fixtures,bronze,.92,2.69,7.1,2.03,.47,.13);
part(fixtures,new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:logo,transparent:true}),.92,2.69,7.18);
box(fixtures,glass,0,1.48,7.08,.27,2.95,.04);
part(fixtures,new T.PlaneGeometry(2.1,2.1),new T.MeshBasicMaterial({map:logo,transparent:true}),-8.65,1.68,.12);
for(const x of [-8.96,-6.72])for(const z of [.96,4.18]){
  box(fixtures,bronze,x,2.934,z,.29,.034,.29);
  box(fixtures,light,x,2.911,z,.217,.019,.217);
}
beams(lobbyShell,[-8.96,-6.72].flatMap(x=>[.96,4.18].map(z=>[x,2.9,z,1.92,2.71])));
batch(fixtures);
lobbyShell.add(fixtures);
export const frontDoors=pair(lobbyShell,.92,7.1,1.5,2.47,glass);
frontDoors(0);
const doorWall=new T.Group();
for(const x of [-.01,1.78])box(doorWall,bronze,x,1.23,7.09,.32,2.46,.085);
batch(doorWall);lobbyShell.add(doorWall);

export const corridor=new T.Scene();
corridor.background=new T.Color(0x39291c);
const fill=new T.HemisphereLight(0xffeddc,0xf3c995,1.62);
const key=new T.DirectionalLight(0xffdfab,1.36);
key.position.set(2,6,3);
corridor.add(fill,key);
const upper=new T.Group();
corridor.add(upper);
const shell=new T.Group();
const pool=canvasMap(128,(ctx,w)=>{
  const grad=ctx.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);
  grad.addColorStop(0,'#ffdb9888');grad.addColorStop(1,'#ffca7700');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,w);
});
const wash=new T.MeshBasicMaterial({map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
const spill=wash.clone();
spill.opacity=.42;
for(const s of [-1,1]){
  part(shell,new T.PlaneGeometry(1.62,2.8),wash,s*1.51,1.37,2.70).rotation.y=Math.PI;
  part(shell,new T.PlaneGeometry(2.4,3),wash,s*1.16,.05,2.17).rotation.x=-Math.PI/2;
}
box(shell,floor,0,-.014,1.41,7,.046,2.82);
downlights(shell,2.82,7);
box(shell,runner,0,.021,1.43,1.72,.019,2.19);
for(const s of [-1,1]){
  box(shell,bronze,s*3.35,.074,1.41,.045,.148,2.82);
  box(shell,brass,s*1.35,.066,2.73,1.22,.132,.036);
  if(s>0)for(const z of [.4,2.46])box(shell,brass,0,.035,z,1.54,.007,.012);
  box(shell,wall,s*3.43,1.48,1.41,.14,3,2.82);
  box(shell,walnut,s*2.07,1.48,2.85,2.85,3,.18);
  box(shell,bronze,s*.675,1.25,2.74,.073,2.5,.12);
  box(shell,light,s*.78,1.59,2.736,.022,2.18,.025);
  box(shell,brass,s*.77,.035,1.43,.016,.008,2.17);
  for(let i=0;i<11;i++) box(shell,wood,s*(1.99+i*.113),1.49,2.71,.054,3,.13);
  planter(shell,s*2.54,2.04,1.69);
  shadow(shell,s*2.54,2.04,1.7,1.7,.017);
  for(const z of [.64,2.18]){
    part(shell,new T.PlaneGeometry(1.68,2.9),wash,s*3.345,1.57,z).rotation.y=-s*Math.PI/2;
    box(shell,brass,s*3.33,1.6,z,.1,.93,.12);
    box(shell,light,s*3.26,1.6,z,.044,.76,.07);
  }
}
box(shell,walnut,0,2.75,2.86,1.4,.52,.18);
box(shell,brass,0,.023,2.79,1.32,.024,.15);
beams(upper,[-1.58,1.58].map(x=>[x,2.89,2.14,1.66,2.62]));
batch(shell);upper.add(shell);
const door=new T.Group();
box(door,wood,-.65,1.24,0,1.3,2.48,.086);
for(const x of [-1.16,-.14])box(door,brass,x,1.24,-.046,.014,2.44,.014);
box(door,bronze,-1.16,1.03,-.049,.09,.23,.019,.009);
box(door,black,-1.16,.98,-.064,.029,.047,.01,.004);
box(door,brass,-1.16,1.08,-.078,.046,.046,.06);
box(door,brass,-1.07,1.08,-.095,.23,.04,.074);
plaque(door,-.65,1.59,-.055,.84,true);
batch(door);door.position.set(.65,0,depth);upper.add(door);
export function suiteDoor(t){door.rotation.y=t*1.56;}

// One label atlas shared by both keypads. Only the selected stop lights up.
const keys=canvasMap(512,()=>{});
const legends=new T.MeshBasicMaterial({map:keys,transparent:true,depthWrite:false});
export function destinationLight(target){
  const ctx=keys.image.getContext('2d');
  ctx.clearRect(0,0,512,512);
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(let n=0;n<15;n++){
    const lit=n===target;
    ctx.save();
    ctx.translate((n%3+.5)*512/3,(4.5-Math.floor(n/3))*512/5);
    ctx.scale(1.77,1);
    ctx.fillStyle=lit?'#ffda92':'#14211f';
    ctx.beginPath();ctx.arc(0,0,29,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=lit?'#152924':'#f6dfb7';
    ctx.font='600 27px Arial';ctx.fillText(n?String(n):'R',0,1);
    ctx.restore();
  }
  keys.needsUpdate=true;
}
destinationLight(null);
const cabins=new T.Group();
const liftBank=new T.Group();
const sliders=[];
for(const x of liftX){
  for(const s of [-1,1]){
    box(liftBank,walnut,x+s*1.15,1.49,0,.84,3,.11);
    box(liftBank,brass,x+s*.742,1.21,.058,.057,2.42,.073);
    box(liftBank,cabinOak,x+s*1.11,1.27,-1.22,.08,2.54,2.4);
    for(let j=0;j<9;j++)ribs.push([x+s*1.045,1.29,-2.32+j*.057]);
    for(const z of [-.54,-1.89])spots.push([x+s*.61,2.512,z]);
    for(const z of [-1.81,-.54])box(liftBank,bronze,x+s*1.055,1.34,z,.028,2.32,.014);
    box(liftBank,brass,x+s*1.013,.92,-1.22,.045,.052,2.23,.015);
    box(liftBank,light,x+s*.94,2.52,-1.22,.045,.04,2.34);
  }
  for(const s of [-1,1]){
    box(liftBank,bronze,x+s*1.056,.089,-1.23,.037,.163,2.41);
    box(liftBank,cabinStone,x+s*1.057,1.59,-1.17,.028,1.21,1.25);
    for(const z of [-2.12,-.33])box(liftBank,brass,x+s*1.054,.92,z,.079,.04,.042);
    part(liftBank,new T.PlaneGeometry(1.68,2.84),spill,x+s*1.39,1.46,.084);
    part(liftBank,new T.PlaneGeometry(1.64,1.82),spill,x+s*1.38,.019,.67).rotation.x=-Math.PI/2;
    box(liftBank,bronze,x+s*.65,.018,-1.24,.022,.008,2.23);
  }
  box(liftBank,bronze,x,1.61,-2.388,1.62,1.25,.052);
  box(liftBank,inlay,x,1.61,-2.351,1.57,1.2,.026);
  for(const side of [-1,1]){
    for(let j=0;j<6;j++)ribs.push([x+side*(.818+.042*j),1.29,-2.382]);
    box(liftBank,bronze,x+side*.89,.029,-1.22,.012,.006,2.12);
    box(liftBank,bronze,x,.029,-1.22+side*1.06,1.79,.006,.012);
    box(liftBank,cove,x+side*.89,1.4,-2.337,.014,2.08,.015);
    box(liftBank,cove,x+side*.89,1.25,-.089,.012,2.28,.014);
  }
  box(liftBank,black,x,2.155,-.081,1.52,.20,.026);
  plaque(liftBank,x,2.15,-.113,.55,true);
  box(liftBank,bronze,x,2.522,-1.22,1.04,.036,1.93,.015);
  box(liftBank,cove,x,2.499,-1.22,.992,.018,1.88,.008);
  for(const z of [-1.52,-.92])box(liftBank,bronze,x,2.488,z,1.01,.01,.01);
  part(liftBank,new T.PlaneGeometry(1.32,1.32),new T.MeshBasicMaterial({map:logo,transparent:true}),x,1.59,-2.326);
  box(liftBank,brass,x,.027,.021,1.52,.034,.15);
  box(liftBank,light,x,2.426,.084,1.51,.028,.043);
  for(const s of [-1,1]){
    box(liftBank,black,x+s*.798,1.46,.06,.058,2.9,.041);
    box(liftBank,light,x+s*1.43,1.43,.063,.025,2.76,.018);
  }
  box(liftBank,cabinOak,x,1.31,-2.45,2.23,2.64,.09);
  box(liftBank,brass,x,.94,-2.327,2.064,.052,.052,.016);
  for(const s of [-1,1]) box(liftBank,light,x+s*.89,1.47,-2.389,.024,2.02,.022);
  box(liftBank,cabinStone,x,-.022,-1.23,2.29,.069,2.48);
  box(liftBank,ceiling,x,2.59,-1.23,2.29,.09,2.49);
  box(liftBank,walnut,x,2.68,0,1.51,.58,.14);
  box(liftBank,black,x,2.651,.087,.75,.32,.037);
  plaque(liftBank,x,2.65,.11,.76);
  box(liftBank,bronze,x+.94,1.27,.093,.15,.4,.032);
  for(const y of [1.2,1.34]){
    part(liftBank,new T.CylinderGeometry(.044,.044,.014,24),light,x+.94,y,.115).rotation.x=Math.PI/2;
    part(liftBank,new T.CylinderGeometry(.035,.035,.015,24),panel,x+.94,y,.12).rotation.x=Math.PI/2;
    for(const s of [-1,1])box(liftBank,light,x+.94+s*.009,y,.129,.028,.005,.004).rotation.z=(y>1.27?-s:s)*.72;
  }
  // The controls sit on the fixed jamb, clear of the sliding leaves.
  box(liftBank,bronze,x-.93,1.43,-.092,.298,.91,.03,.012);
  box(liftBank,black,x-.93,1.43,-.108,.279,.89,.014);
  plaque(liftBank,x-.93,1.71,-.12,.43,true);
  part(liftBank,new T.PlaneGeometry(.24,.425),legends,x-.93,1.276,-.14).rotation.y=Math.PI;
  for(let i=0;i<15;i++){
    const bx=x-1.01+.08*(i%3),y=1.106+.085*Math.floor(i/3);
    part(liftBank,new T.CylinderGeometry(.031,.031,.014,16),brass,bx,y,-.119).rotation.x=Math.PI/2;
    part(liftBank,new T.CylinderGeometry(.024,.024,.016,16),black,bx,y,-.126).rotation.x=Math.PI/2;
  }
  sliders.push(pair(cabins,x,0,1.43,2.42,steel));
}
box(liftBank,panel,0,1.48,0,.25,3,.14);
for(const s of [-1,1]) box(liftBank,walnut,s*3.34,1.49,0,.26,3,.12);
batch(liftBank);cabins.add(liftBank);
function repeatCabin(geometry,material,sites){
  const mesh=new T.InstancedMesh(geometry,material,sites.length);
  sites.forEach(([x,y,z],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y,z)));
  cabins.add(mesh);
}
repeatCabin(new T.BoxGeometry(.024,2.41,.026),ribMaterial,ribs);
repeatCabin(new T.CylinderGeometry(.077,.077,.04,20),bronze,spots);
repeatCabin(new T.CylinderGeometry(.054,.054,.045,20),cove,spots);
beams(cabins,spots.map(([x,y,z])=>[x,y-.024,z,.96,1.56]));
export function cabinHeight(){return cabins.position.y}
export function liftDoors(i,t){sliders.forEach((open,k)=>open(k===i?t:0));}
liftDoors(0,0);
export function setLanding(n){
  const y=n?base(n):hallHeight;
  cabins.visible=true;
  if(n){cabins.rotation.y=0;cabins.position.set(0,y,0);}
  else placeBank(cabins);
  (n?corridor:world).add(cabins);
  upper.position.y=cabins.position.y=y;
  upper.visible=!!n;
  indicator(n?String(n).padStart(2,'0'):'RDC');
}
export function transit(y,n){
  if(cabins.parent!==corridor)corridor.add(cabins);
  cabins.rotation.y=0;cabins.position.set(0,y,0);cabins.visible=true;upper.visible=false;
  indicator(n?String(n).padStart(2,'0'):'RDC');
}
setLanding(0);
export function lobbyVisible(visible,inside){
  core.visible=!inside;
  lobbyShell.visible=visible;
  if(cabins.parent===world) cabins.visible=visible;
}
export function onLanding(x,z,pad=.2){
  return Math.abs(x)<3.3-pad && z>.1+pad && z<depth-.12-pad &&
    !(Math.abs(x)>1.95-pad && z>1.55-pad);
}
