import * as T from 'three';
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js';
import {cushion,bedspread} from './textiles.js';
import {night,world,flat,base,height,mat,fabric,carpet as weave,painting,wood,stone,marble,black,brass,linen,light,box,tube,rod,oval,batch,shadow} from './model.js';
import {obstacles} from './apartment.js';
import {stairOpening} from './tower.js';
import {finish,model} from './library.js';
import {unwrap,planLight} from './lighting.js';
import {usePlan} from './paths.js';

const [walnut,tableStone]=await Promise.all([
  finish('walnut',0xffc698,1,1,.83),finish('calacatta',0xfff7ed,1,1,.56)
]);
walnut.normalScale.setScalar(.44);
tableStone.normalScale.setScalar(.24);
const moss=mat(0x43584c), sand=mat(0xe4c6a1), ink=mat(0x374354);
// Share meshes, normal maps and one draw call per chair model in a room.
const [dining,writing]=await Promise.all(['dining_chair_02','gallinera_chair'].map(model));
// Reduce distant seating while keeping the full leather seams at table height.
if(MeshoptSimplifier.supported) await MeshoptSimplifier.ready;
const chairLODs=new Map();
const chairView=new T.Vector3();
function seatSet(group,source,placements){
  if(!placements.length) return;
  const original=source.getObjectByProperty('isMesh',true);
  const material=original.material.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.evening=night;
    shader.fragmentShader='uniform float evening;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*vec3(.54,.34,.19)*(.46+.62*evening);
      #include <opaque_fragment>`);
  };
  const chairs=new T.InstancedMesh(original.geometry,material,placements.length);
  const seat=new T.Object3D();
  placements.forEach(([x,y,z,yaw],i)=>{
    seat.position.set(x,y,z);
    seat.rotation.y=yaw;
    seat.updateMatrix();
    chairs.setMatrixAt(i,seat.matrix);
  });
  if(MeshoptSimplifier.supported){
    const g=original.geometry;
    if(!chairLODs.has(g)){
      const pos=g.attributes.position;
      const coords=pos.isInterleavedBufferAttribute?pos.clone().array:pos.array;
      const [indices]=MeshoptSimplifier.simplify(g.index.array,coords,3,7800,.017,['Prune','Permissive']);
      const low=new T.BufferGeometry();
      low.attributes={...g.attributes};
      low.setIndex(new T.BufferAttribute(indices,1));
      chairLODs.set(g,low);
    }
    chairs.computeBoundingBox();
    chairs.userData.seating=source===dining?'dining':'writing';
  }
  chairs.castShadow=chairs.receiveShadow=true;
  group.add(chairs);
}
const carpet=mat(0xcbb59b,weave);
const framed=mat(0xffffff,painting);
const softGreen=mat(0x627a67,fabric),softBlue=mat(0x586b8a,fabric);
const cream=mat(0xffe2c1,fabric);
const crystal=new T.MeshPhongMaterial({color:0xc4e6e6,specular:0xffffed,shininess:95,transparent:true,opacity:.36,side:T.DoubleSide,depthWrite:false});
const cache=new Map();
// Movable furnishings have no UVs in the fixed Cycles atlas. Approximate
// bounced light and local warm pools in their own floor coordinates.
function finishRoom(group,floor){
  batch(group,true);
  for(const mesh of group.children){
    if(!mesh.material.isMeshStandardMaterial || mesh.material.transparent) continue;
    const m=mesh.material=mesh.material.clone();
    if(floor>=10){
      planLight(m,floor);
      continue;
    }
    m.onBeforeCompile=shader=>{
      shader.uniforms.evening=night;
      shader.vertexShader='varying vec3 roomPos;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nroomPos=position;');
      shader.fragmentShader='uniform float evening; varying vec3 roomPos;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          vec2 p=roomPos.xz;
          vec2 offset=p-(p.y<0.?vec2(5.25,-2.8):vec2(4.2,2.45));
          float overhead=1./(1.+.56*dot(offset,offset));
          float falloff=smoothstep(0.,.58,roomPos.y);
          vec3 warm=vec3(1.,.685,.39);
          float bounce=.11+.15*falloff+.42*overhead;
          outgoingLight+=warm*diffuseColor.rgb*bounce*(.26+.77*evening);
          outgoingLight+=warm*metalnessFactor*(.045+.19*overhead);
          outgoingLight*=.73+.27*falloff;
          #include <opaque_fragment>`);
    };
  }
}
function build(n){
  const studio=n<=3, duplex=n>=10&&n<=13, pent=n===14;
  const upper=duplex && n%2===1, twin=[5,7,9].includes(n);
  const lower=upper?n-1:n;
  const open=studio||pent, east=duplex||twin||studio||pent;
  const boundary=[0,2.08,2.92,3.84][n];
  const feature=upper?'Palier':'Escalier';
  const type=studio?'Studio':duplex?'Duplex '+lower+'–'+(lower+1):pent?'Penthouse':'Familial';
  const count=studio?'Coin nuit':duplex?(upper?'Niveau haut':'Niveau bas'):pent?'1 suite':'2 chambres';
  const area=studio?Math.round(94+(boundary-2)*5):duplex?292:148;
  const partner=duplex?(upper?n-1:n+1):0;
  const zStair=lower===10?-3.4:-2.43;
  const stairs=duplex?{z:zStair,from:3.23,to:6.27,upper,lower}:null;
  const rooms={};
  const hidden=new Set();
  if(east) hidden.add('eastBed');
  if(open) hidden.add('eastDoor');
  if(studio) hidden.add('westDoor');
  if(studio||upper) hidden.add('kitchen');
  const bounds=obstacles.filter(([a,b,c,d])=>{
    const x=(a+b)/2,z=(c+d)/2;
    if(east && x>2.15 && z<-.65 && z>-4.8) return false;
    if(open && x>3 && Math.abs(z+.27)<.01) return false;
    if(studio && x< -6.5 && Math.abs(z+.27)<.01) return false;
    if((studio||upper) && x>3 && z>0 && z<4.8) return false;
    return true;
  });
  const group=new T.Group();
  const diners=[],office=[];
  const block=(x,z,w,d)=>bounds.push([x-w/2,x+w/2,z-d/2,z+d/2]);
  const b=(...args)=>box(group,...args);
  const pillar=(x,z,y,h,r,m)=>tube(group,m,x,y,z,r,h);
  const planterX=n%2?5.92:-5.92;
  block(planterX,7.066,2.32,.41);
  if(n%3===0 || n===14) block(-planterX,7.066,2.32,.41);
  function fins(x,z,d,h=2.93){
    block(x,z,.14,d);
    const steps=Math.max(2,Math.round(d/.115));
    for(let i=0;i<steps;i++) b(wood,x,h/2,z-d/2+(i+.5)*d/steps,.105,h,.055);
    for(const y of [.06,h-.06]) b(brass,x,y,z,.13,.025,d);
  }
  function desk(x,z,w){
    block(x,z,w,1.05);
    b(wood,x,.78,z,w,.08,.63,.018);
    for(const side of [-1,1]) b(walnut,x+side*(w/2-.08),.397,z,.08,.76,.59);
    b(black,x,1.065,z-.14,.65,.39,.032,.012);
    b(framed,x,1.065,z-.121,.612,.352,.006);
    pillar(x-w*.34,z,.841,.036,.086,brass);
    pillar(x-w*.34,z,1.038,.39,.013,brass);
    pillar(x-w*.34,z,1.258,.092,.138,light);
    b(brass,x,.885,z-.14,.042,.15,.034);
    b(black,x,.829,z+.161,.42,.016,.14);
    office.push([x,.017,z+.48,Math.PI]);
    shadow(group,x,z+.48,.79,.87,.023);
  }
  function table(x,z,r,seats){
    block(x,z,2*r+.76,2*r+.76);
    pillar(x,z,.39,.74,r*.38,walnut);
    pillar(x,z,.77,.07,r,tableStone);
    oval(group,stone,x,.95,z,.145,.162,.145);
    pillar(x,z,1.084,.084,.063,brass);
    for(let i=0;i<9;i++){
      const a=i*2.4,dx=Math.cos(a)*.17,dz=Math.sin(a)*.17;
      const h=1.3+.11*Math.sin(2*i);
      rod(group,moss,[x,1.11,z],[x+dx,h,z+dz],.006);
      oval(group,i%2?cream:sand,x+dx,h,z+dz,.067,.087,.068);
    }
    for(let j=0;j<seats;j++){
      const angle=j*2*Math.PI/seats;
      const dx=Math.sin(angle),dz=Math.cos(angle);
      const px=x+dx*(r+.21),pz=z+dz*(r+.21);
      const tx=x+dx*(r-.225),tz=z+dz*(r-.225);
      pillar(tx,tz,.818,.019,.157,linen);
      pillar(tx,tz,.834,.015,.126,stone);
      const gx=tx-.165*dx+.134*dz,gz=tz-.165*dz-.134*dx;
      pillar(gx,gz,.813,.007,.042,brass);
      pillar(gx,gz,.864,.097,.005,brass);
      const cup=new T.LatheGeometry([[.004,.09],[.039,.113],[.044,.139],[.034,.185]].map(a=>new T.Vector2(...a)),20);
      const stemware=new T.Mesh(cup,crystal);
      stemware.position.set(gx,.81,gz);group.add(stemware);
      b(softGreen,tx,.852,tz,.107,.019,.201,.008).rotation.y=angle;
      b(brass,tx+dz*.19,.817,tz-dx*.19,.019,.011,.23).rotation.y=angle;
      diners.push([px,.031,pz,angle+Math.PI]);
      shadow(group,px,pz,.79,.85,.034);
    }
    shadow(group,x,z,3*r,3*r,.031);
  }
  function shelves(x,z,w){
    block(x,z,w,.38);
    b(walnut,x,1.4,z,w,2.8,.18);
    for(let i=0;i<6;i++){
      const y=.27+i*.43;
      b(wood,x,y,z+.12,w,.055,.33);
      b(light,x,y-.028,z+.232,w-.1,.009,.012);
      for(let j=0;j<8;j++){
        const px=x+(i%2?1:-1)*(w*.43-j*.06);
        const h=.185+.11*Math.sin(j*12+i)**2;
        b([ink,sand,moss,linen][(i+j)%4],px,y+.028+h/2,z+.187,.047,h,.148);
      }
      oval(group,stone,x+(i%2?-.26:.26)*w,y+.158,z+.17,.126,.13,.105);
    }
  }
  // Bronze reading lights sit in the fluted oak either side of the screen.
  for(const x of [-4.69,-1.08]){
    b(black,x,1.55,-.061,.09,1.31,.059,.011);
    b(brass,x,1.55,-.017,.048,1.34,.032,.008);
    b(light,x,1.55,.002,.017,1.23,.008);
  }
  // Terrace side table with a ribbed pedestal and two hurricane lamps.
  const tx=3.24,tz=6.15;
  block(tx,tz,.65,.65);
  shadow(group,tx,tz,1.33,1.33,.024);
  pillar(tx,tz,.259,.48,.21,walnut);
  for(let j=0;j<22;j++){
    const a=j*Math.PI/11;
    b(wood,tx+.213*Math.sin(a),.25,tz+.213*Math.cos(a),.042,.46,.03).rotation.y=a;
  }
  pillar(tx,tz,.493,.015,.34,brass);
  pillar(tx,tz,.522,.045,.351,marble);
  for(const s of [-1,1]){
    const x=tx+.12*s,z=tz+.086*s,h=s<0?.26:.18;
    pillar(x,z,.553,.018,.095,black);
    pillar(x,z,.56+h*.5,h,.083,crystal);
    pillar(x,z,.561+h*.33,h*.65,.055,light);
    pillar(x,z,.56+h,.013,.088,brass);
  }
  if(studio){
    rooms[4]={name:'Coin nuit'};
    rooms[5]={name:n===1?'Lecture':n===2?'Bureau':'Repas',x:.38,z:3.44,yaw:.58};
    rooms[6]={x:boundary-1.75,z:4.3,yaw:.55};
    b(stone,boundary,1.49,2.35,.14,2.98,5.4);
    block(boundary+3.5,2.4,7.12,5.55);
    b(wood,(boundary+1.96)/2,1.49,-.27,boundary-1.84,2.98,.18);
    block(4.7,-.27,5.4,.2);
    b(wood,boundary,1.45,6.12,.1,2.9,2.31);
    block(boundary,6.12,.12,2.32);
    const k=boundary-.41;
    for(let i=0;i<6;i++){
      const z=.49+i*.68;
      b(wood,k,.481,z,.63,.9,.67);
      b(walnut,k+.124,2.22,z,.4,.93,.669);
      b(brass,k-.325,.777,z,.018,.02,.33);
    }
    b(marble,k,.962,2.19,.73,.068,4.12);
    b(marble,k+.285,1.37,2.19,.04,.76,4.12);
    b(light,k-.06,1.74,2.19,.028,.022,4.04);
    for(const z of [.84,1.18]){
      const ring=new T.Mesh(new T.TorusGeometry(.132,.004,5,36),brass);
      ring.rotation.x=Math.PI/2;ring.position.set(k,1.015,z);group.add(ring);
    }
    for(let i=0;i<3;i++){
      pillar(k+.085,1.86+i*.24,1.129,.266,.081,stone);
      pillar(k+.085,1.86+i*.24,1.278,.032,.084,wood);
    }
    b(black,k,1,1.01,.53,.021,.76);
    b(black,k,1,3.12,.41,.018,.69,.008);
    rod(group,brass,[k+.21,1,3.12],[k+.21,1.4,3.12],.019);
    rod(group,brass,[k+.21,1.4,3.12],[k-.08,1.4,3.12],.019);
    block(k,2.19,.75,4.15);
    if(n===1){
      shelves(.96,.15,.8);
      b(moss,.74,.35,1.36,.82,.64,.77,.15);
      b(moss,.74,.76,1.05,.82,.57,.21,.095);
      block(.74,1.36,.85,.82);
    }else if(n===2){
      desk(1.31,.51,1.51);
      fins(-6.94,-.68,.66);
    }else{
      table(1.61,1.79,.56,3);
      fins(-6.24,-.27,.79);
    }
  }else if(pent){
    rooms[5]={name:'Réception',x:3.18,z:-.95,yaw:.97};
    table(4.96,-2.88,1.02,6);
    b(carpet,4.96,.022,-2.88,3.55,.013,3.55);
    fins(2.42,-2.79,3.03);
    for(let i=0;i<5;i++){
      const z=-4.1+i*.666;
      b(walnut,6.98,.5,z,.61,.965,.655);
      b(brass,6.67,.85,z,.03,.025,.34);
      pillar(6.89,z,1.174,.24,.077,i%2?moss:brass);
      pillar(6.89,z,1.33,.087,.033,brass);
    }
    b(tableStone,6.96,1.012,-2.77,.74,.068,3.47);
    block(6.95,-2.77,.77,3.49);
    b(brass,7.19,2.12,-2.77,.051,1.27,2.62);
    b(framed,7.15,2.12,-2.77,.024,1.21,2.56);
    b(light,7.09,1.443,-2.77,.05,.033,3.35);
    pillar(4.96,-2.88,2.52,.85,.018,brass);
    for(const r of [.45,.68,.83]){
      const ring=new T.Mesh(new T.TorusGeometry(r,.022,8,64),light);
      ring.rotation.x=Math.PI/2;ring.position.set(4.96,1.87+r*.39,-2.88);group.add(ring);
    }
  }else if(duplex){
    rooms[5]={name:feature,x:upper?6.78:2.7,z:zStair,yaw:upper?-Math.PI/2:Math.PI/2};
    if(upper){
      rooms[6]={name:n===11?'Bibliothèque':'Bureau',x:2.05,z:4.14,yaw:.85};
      shelves(5.07,.125,2.97);
      if(n===11) table(4.79,2.37,.8,4);
      else {desk(4.63,1.63,2.81);fins(2.03,2.82,1.82);}
    }else if(n===12) fins(1.52,2.34,1.84);
    block(4.75,zStair,3.15,1.45);
    if(lower===10) shelves(5.49,-.64,2.14);
    else desk(4.9,-4.23,2.62);
  }else{
    // Keep an uninterrupted route between the kitchen and bedroom doors.
    if(n===4) {shelves(1.59,.08,1.33);fins(2.08,1.13,1.65);}
    rooms[6]={x:2.32,z:4.38,yaw:.91};
    if(n===5) fins(1.73,3.89,1.63);
    if(n===6){
      b(black,1.71,.51,2.5,.12,1,2.42);
      b(wood,1.71,1.03,2.5,.2,.068,2.52);
      for(let j=0;j<5;j++) b(black,1.71,1.99,1.3+j*.6,.055,1.98,.048);
      const pane=mat(0xb6dcd1,null,.16);pane.transparent=true;pane.opacity=.18;pane.depthWrite=false;
      b(pane,1.71,1.97,2.5,.02,1.86,2.39);
      block(1.71,2.5,.2,2.52);
    }
    if(n===7) desk(1.58,.396,1.39);
    if(n===8){fins(1.57,.59,1.46);fins(1.57,4.12,1.43);}
    if(n===9){shelves(1.57,.104,1.44);fins(1.51,2.38,1.91,1.1);}
    if(twin){
      rooms[5]={name:n===9?'Chambre enfants':'Lits jumeaux',x:3.22,z:-2.6,yaw:1.57};
      b(wood,7.224,1.5,-2.66,.12,2.98,4.56);
      b(carpet,5.46,.023,-2.66,3.54,.016,4.02);
      b(wood,6.71,.33,-2.62,.75,.61,.74,.027);
      b(marble,6.71,.658,-2.62,.78,.05,.77,.018);
      pillar(6.71,-2.62,.89,.42,.034,brass);
      pillar(6.71,-2.62,1.14,.26,.153,light);
      b(light,7.081,1.54,-2.66,.04,.025,4.43);
      for(const z of [-1.48,-3.76]){
        b(wood,5.96,.262,z,2.23,.41,1.26,.055);
        b(linen,5.94,.562,z,2.19,.29,1.23,.112);
        bedspread(n===5?softGreen:softBlue,5.73,z,1.85,1.58,.756,.41,1,group);
        bedspread(cream,5.28,z,.53,1.6,.82,.46,1,group);
        cushion(linen,6.78,.96,z,-Math.PI/2,.98,.61,0,group);
        cushion(n===7?softGreen:cream,6.46,.921,z,-Math.PI/2,.61,.45,.05,group);
        b(brass,7.118,2.19,z,.05,.857,1.24);
        b(framed,7.083,2.19,z,.018,.81,1.2).rotation.x=z<-2?Math.PI:0;
        b(wood,7.133,.71,z,.14,1.41,1.32,.041);
        b(light,7.04,1.43,z,.035,.025,1.22);
        block(6.01,z,2.42,1.32);
        shadow(group,5.94,z,3,1.87,.027);
      }
      if(n===7) desk(3.56,-4.2,1.44);
      else shelves(5.33,-.61,1.45);
    }
  }
  if(duplex || pent){
    const steps=duplex && !upper?flightOfSteps(stairs):null;
    unwrap({children:[...group.children,...(steps?.children??[])]});
    if(steps){
      finishRoom(steps,n);
      stepSets.set(n,steps);
    }
  }
  finishRoom(group,n);
  seatSet(group,dining,diners);
  seatSet(group,writing,office);
  return {rooms,bounds,hidden,type,count,area,partner,stairs,group,studio};
}

function flightOfSteps({from,to,z,lower}){
  const steps=new T.Group();
  steps.position.y=base(lower);
  // Timber reveals close the thickness of the cut slab and the room perimeter.
  for(const edge of [-1,1]){
    box(steps,wood,(from+to)/2,height-.202,z+edge*.705,to-from+.07,.44,.064);
    box(steps,brass,(from+to)/2,height+.022,z+edge*.71,to-from+.06,.017,.081);
  }
  for(const x of [from,to]) box(steps,wood,x,height-.202,z,.055,.44,1.45);
  for(const x of [2.04,7.35]) box(steps,walnut,x,height-.211,-2.65,.095,.45,4.73);
  for(const edge of [-4.974,-.311]) box(steps,walnut,4.69,height-.211,edge,5.36,.45,.091);
  box(steps,brass,7.22,height+.83,z,.063,1.41,1.24);
  box(steps,framed,7.177,height+.83,z,.033,1.35,1.18);
  box(steps,light,7.129,height+1.61,z,.073,.025,1.33);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const offset=side*(.735+i*.089);
      box(steps,wood,7.246,3.17,z+offset,.118,6.32,.053);
    }
    box(steps,light,7.187,3.17,z+side*.684,.014,6.24,.017);
  }
  const rise=height/17,run=(to-from)/17;
  for(let i=0;i<17;i++){
    const x=from+run*(i+.5),y=rise*(i+1);
    box(steps,wood,x,y-.038,z,run+.018,.076,1.37);
    box(steps,walnut,x-run/2,y-rise*.5,z,.026,rise,1.35);
    box(steps,light,x-run/2-.012,y-.047,z,.01,.011,1.2);
    box(steps,brass,x-run/2+.029,y+.002,z,.012,.004,1.31);
    for(const side of [-1,1]){
      if(i%2===0) box(steps,black,x,y+.446,z+side*.633,.028,.95,.026);
    }
  }
  for(const side of [-1,1]){
    const edge=z+side*.633;
    for(const [h,m,r] of [[.983,brass,.036],[-.125,black,.086]]){
      rod(steps,m,[from,h,edge],[to,height+h,edge],r);
    }
    for(let j=0;j<=10;j++) box(steps,black,from+(to-from)*j/10,height+.458,z+side*.734,.023,.93,.023);
    box(steps,brass,(from+to)/2,height+.927,z+side*.734,to-from,.046,.05);
  }
  for(let j=-2;j<=2;j++) box(steps,black,from,height+.46,z+j*.35,.026,.933,.026);
  box(steps,brass,from,height+.93,z,.047,.05,1.46);
  return steps;
}
let active,other,staircase;
export const stepSets=new Map();
export function layout(n){
  if(!cache.has(n)) cache.set(n,build(n));
  return cache.get(n);
}
function applyZones(root,plan){
  root.traverse(item=>{
    if(item.userData.zone) item.visible=!plan.hidden.has(item.userData.zone);
  });
}
export function changePlan(n){
  if(active) flat.remove(active.group);
  if(other) world.remove(other,staircase);
  other=null;
  const plan=active=layout(n);
  usePlan(plan);
  applyZones(flat,plan);
  let planes=null;
  if(plan.stairs){
    const {from,to,z,lower}=plan.stairs;
    const y=base(lower+1);
    // Only cut the slab between the two floors. Clip inside all six planes.
    planes=[new T.Plane(new T.Vector3(-1,0,0),from),new T.Plane(new T.Vector3(1,0,0),-to),
      new T.Plane(new T.Vector3(0,0,-1),z-.709),new T.Plane(new T.Vector3(0,0,1),-z-.709),
      new T.Plane(new T.Vector3(0,-1,0),y-.54),new T.Plane(new T.Vector3(0,1,0),-y-.09)];
    other=flat.clone();
    other.position.y=base(plan.partner);
    const adjacent=layout(plan.partner);
    applyZones(other,adjacent);
    other.add(adjacent.group.clone());

    staircase=stepSets.get(lower);
    world.add(other,staircase);
  }
  for(const m of flat.children) if(m.userData.zone==='slab'){
    m.material.clippingPlanes=planes;
    m.material.clipIntersection=true;
  }
  stairOpening(plan.partner,planes);
  flat.add(plan.group);
  return plan;
}
export function adjacentVisible(pose,crossing,distant){
  for(const seat of active.group.children){
    if(!seat.userData.seating) continue;
    const original=seat.userData.seating==='dining'?dining:writing;
    const g=original.getObjectByProperty('isMesh',true).geometry;
    const near=seat.boundingBox.distanceToPoint(chairView.set(pose.x,1.49,pose.z))<3.4;
    seat.geometry=near?g:chairLODs.get(g);
  }
  if(other){
    other.visible=crossing || (!distant && pose.x>1.5 && pose.z<.5);
    staircase.visible=!distant && pose.y>4.5;
  }
}
