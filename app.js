import * as THREE from 'three';
import {estate,forestView,setEstateDetail} from './estate.js';
import {mountBooking} from './lib/booking';
import {closedDoor} from './apartment.js';
import {prepareFurniture,furnitureDetail,cullFurniture,restoreFurniture} from './geometry.js';
import {world,base,flat} from './model.js';
import {groundLevel,gardenWalkable,gardens,planting,pergolaDetail} from './garden.js';
import {band,prepareSlabs,apartmentDetail,setFloor,focusLight,podium} from './tower.js';
import {gardenStart,court,walkable,location,destinations,pathTo,landingPoint} from './paths.js';

import {pickRoom,flyThrough} from './facade-flight.js';
import {lobby,landing,lobbyVisible,hallHeight,frontDoors,liftDoors,destinationLight,setLanding,suiteDoor,transit,onLanding,corridor} from './circulation.js';
import {liftX,bankX,bankZ,depth,toBuilding,toLanding} from './lift-layout.js';
import {seconds} from './fountain.js';
import {gsap} from 'gsap';
import {optics} from './optics.js';
import {localMirrors} from './local-mirrors.js';
import {captureLandscape,planarWindows} from './glazing.js';
import {indoorTextures} from './lighting.js';
import {glass,opening} from './entrance.js';

import {illuminate,showFacadeGlow} from './evening.js';
import {layout,changePlan,adjacentVisible} from './plans.js';
import {selectInterior} from './interiors.js';
import {preparePlants,updatePlants} from './plant-detail.js';
import {progress} from './startup.js';
progress(86,'Installation des jardins');
// Let the browser paint between CPU-heavy setup stages.
const yieldToBrowser=()=>new Promise(resolve=>setTimeout(resolve,0));
await yieldToBrowser();
await Promise.all([preparePlants(planting),prepareFurniture(flat)]);
progress(92,'Préparation de la scène');
await yieldToBrowser();

/** @param {HTMLElement} main */
export function mountVisit(main) {
const get = selector => main.querySelector(selector);
const events = new AbortController();
const {signal} = events;
const tour=get('#tour');
const status=get('#status');
const nav=get('nav');
const dialog=get('#about'),liftDialog=get('#liftDialog');
let portal=false,upstairs=false,entry=null,car=0;
setLanding(0);
suiteDoor(0);
liftDoors(0,0);
const canvas=document.createElement('canvas');
const context=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
if(!context) {
  status.textContent='La visite nécessite WebGL 2. Ouvrez le fichier dans Chrome ou Edge avec l’accélération graphique activée.';
  throw Error('WebGL 2 indisponible');
}
const renderer=new THREE.WebGLRenderer({canvas,context,antialias:false});
const effects=optics(renderer);
const mirrors=localMirrors(renderer);
setEstateDetail(38);
const releaseLandscape=captureLandscape(renderer,estate);
const reflection=planarWindows(renderer,world,glass);
renderer.localClippingEnabled=true;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
tour.append(canvas);
const camera=new THREE.PerspectiveCamera(42,1,.045,500);
const clamp=THREE.MathUtils.clamp;
const mix=THREE.MathUtils.lerp;
const ease=t=>t*t*(3-2*t);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const keys=new Set();
let level=10, plan, crossing=false;
const booking=mountBooking(main,()=>level,signal);
const modalOpen=()=>dialog.open || liftDialog.open || booking.dialog.open;
let room=0;
let outsideLight=false;
function lighting(outdoor) {
  if(outdoor===outsideLight) return;
  outsideLight=outdoor;
  focusLight(level,outdoor);
  renderer.shadowMap.needsUpdate=true;
}
function canWalk(x,z) {
  if(upstairs) return onLanding(x,z);
  return room>=gardenStart?gardenWalkable(x,z):walkable(x,z);
}
let flight=null;
let drag=null,dragged=false;
let timer;
let hintTimer;
const front=Math.atan(.5);
let azimuth=front, altitude=38, distance=1, spinning=false, lastSpin=0;
let pose=outside();
function label(n) {
  return n+(n===1?'er':'e')+' étage';
}
function outside(angle=azimuth,elevation=altitude,zoom=distance) {
  const narrow=innerWidth<=800 || innerWidth/innerHeight<=1.1;
  const scale=narrow ? Math.max(1.48,.67*innerHeight/innerWidth) : 1;
  const radius=Math.hypot(45,90)*scale*zoom;
  return {x:-radius*Math.sin(angle),y:elevation,z:radius*Math.cos(angle),yaw:angle,
    pitch:Math.atan2(23.3-elevation,radius),fov:45,
    shift:narrow?0:.16,lift:narrow?.095:0};
}
function inside(point) {
  const outdoor=destinations.indexOf(point)>=gardenStart && point!==destinations[landing];
  return {x:point.x,y:(outdoor?groundLevel:base(level))+1.49,z:point.z,yaw:point.yaw,pitch:point.pitch??(outdoor?-.12:-.09),
    fov:innerWidth<innerHeight?81:point===destinations[1]?77:66,shift:0,lift:0};
}
function blend(a,b,t) {
  const result={};
  for(const key of Object.keys(a)) result[key]=mix(a[key],b[key],t);
  const turn=b.yaw-a.yaw;
  result.yaw=a.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*t;
  return result;
}
const projected=new THREE.Vector3();
function project(x,y,z) {
  const v=projected.set(x,y,z).project(camera);
  return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,visible:Math.abs(v.z)<1};
}
function positionFloors() {
  const rear=get('#rear');
  const showRear=Math.cos(azimuth)<-.61;
  if(rear.hidden===showRear) rear.hidden=!showRear;
  const marker=get('#marker'),width=marker.offsetWidth;
  const panel=get('#panel').getBoundingClientRect();
  // Project the visible faces at each slab. Perspective makes the two
  // sides meet at different heights on screen, especially from above.
  const x=9.42,z=6.96;
  const sx=pose.x<0?-x:x,sz=pose.z<0?-z:z;
  const corners=[];
  if(Math.abs(pose.z)>z)corners.push([-sx,sz]);
  corners.push([sx,sz]);
  if(Math.abs(pose.x)>x)corners.push([sx,-sz]);
  const rows=Array.from({length:15},(_,i)=>corners.map(([a,b])=>project(a,base(i+1)-.15,b)));
  const target=level;
  Array.from(get('#levels').children).forEach((item,i)=>{
    const points=rows[i].concat([...rows[i+1]].reverse());
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
    const polygon=points.map(p=>(p.x-l).toFixed(1)+'px '+(p.y-t).toFixed(1)+'px').join(',');
    Object.assign(item.style,{left:l+'px',top:t+'px',width:(r-l)+'px',height:(b-t)+'px',
      clipPath:'polygon('+polygon+')'});
    if(i+1===target){
      const edge=rows[i].reduce((a,p)=>p.x>a.x?p:a);
      const above=rows[i+1][rows[i].indexOf(edge)];
      const y=(above.y+edge.y)/2;
      const limit=panel.top<y && y<panel.bottom?panel.left:innerWidth;
      const span=Math.max(10,Math.min(54,limit-r-width-18));
      marker.style.top=y+'px';
      marker.style.left=(r+span)+'px';
      marker.style.setProperty('--span',span+'px');
      if(marker.textContent!==label(target))marker.textContent=label(target);
      marker.dataset.level=String(target);
    }
  });
}
const anchors=[
  [8,-18.8,1.45,6.4,[7,9]],
  [9,-25.35,1.14,6.7,[7,8]],
  [7,-21.5,1.12,14.5,[8,9]],
  [2,-2.95,1.22,3.95,[1]],
  [3,0,1.54,-.27,[2,6]],
  [4,-5.8,1.54,-.27,[2]],
  [5,3.25,1.54,-.27,[6]],
  [6,3.95,1.5,2.56,[2,1]],
  [2,0,1.44,-.27,[3]],
  [2,-5.8,1.44,-.27,[4]],
  [6,3.25,1.44,-.27,[5]],
  [1,-2.9,1.36,5.5,[2]],
  [2,-2.9,1.3,2.3,[6]]
].map(([id,x,y,z,rooms])=>{
  const button=document.createElement('button');
  button.dataset.target=String(id);
  button.textContent=destinations[id].name;
  button.onclick=()=>visit(id);
  get('#points').append(button);
  return {x,y,z,rooms,button};
});
function positionPoints() {
  const placed=[];
  const noKitchen=plan.hidden.has('kitchen') || plan.hidden.has('eastDoor');
  const floor=room>=gardenStart?groundLevel:base(level);
  const w=innerWidth,h=innerHeight;
  for(const {x,y,z,rooms,button} of anchors) {
    const id=button.dataset.target;
    if(!rooms.includes(room) || (noKitchen && (id==='5'||id==='6'||rooms.includes(5)))){
      if(!button.hidden)button.hidden=true;
      continue;
    }
    const point=project(x,floor+y,z);
    const hide=!point.visible || point.x<64 || point.x>w-64 || point.y<h*.19 || point.y>h*.76 ||
      placed.some(p=>Math.abs(p.x-point.x)<130 && Math.abs(p.y-point.y)<44);
    if(button.hidden!==hide)button.hidden=hide;
    if(!hide) {
      placed.push(point);
      button.style.transform='translate3d('+point.x+'px,'+point.y+'px,0) translate(-50%,-50%)';
    }
  }
}
// The curtains, trees and fountains share one animation clock.
const animated=()=>room!==3 && (room<lobby || room===court) && !upstairs;
let poolFrame=0,poolRequest=0,maskRooms=false;
reduced.addEventListener('change',schedulePool,{signal});
function schedulePool(){
  if(!poolRequest && animated() && (!reduced.matches || spinning)) poolRequest=requestAnimationFrame(animatePool);
}
function animatePool(now) {
  poolRequest=0;
  if(!animated() || (reduced.matches && !spinning)) return;
  if(spinning && !flight && !modalOpen()){
    orbit(azimuth+.00019*Math.min(45,now-lastSpin));
    lastSpin=now;
    schedulePool();
    return;
  }
  if(!solarTween?.isActive() && !flight && !drag && !keys.size && !modalOpen() && now-poolFrame>12){
    // Water and wind only change shader time. Reuse the camera, visibility
    // and projected DOM labels until the next interaction.
    poolFrame=now;
    seconds.value=now*.001;
    effects.begin();
    renderScene(pose);
    effects.end();
  }
  schedulePool();
}
// Project the garden bounds onto the slab at eye level. If even the
// treetops project inside the opaque footprint, the entire site is hidden.
function gardenHidden(aspect,pose){
  const eye=pose.y-base(level);
  if(eye<1.4 || eye>1.6 || pose.y<=12 || Math.abs(pose.z)>7.12 || crossing) return false;
  const t=eye/(pose.y-10.5);
  if(Math.abs(pose.x)*(1-t)+34.2*t>8.12) return false;
  const extent=Math.tan(pose.fov*Math.PI/360);
  const forward=Math.cos(pose.yaw)*Math.cos(pose.pitch);
  const span=extent*(Math.abs(Math.sin(pose.yaw))*aspect+
                    Math.abs(Math.cos(pose.yaw)*Math.sin(pose.pitch)));
  const near=pose.z*(1-t);
  return (forward>span || near+32.6*t<7.12) && (forward< -span || near-24.2*t> -7.12);
}
function draw() {
  poolFrame=performance.now();
  main.classList.toggle('travelling',!!(flight || drag || spinning || keys.size || solarTween?.isActive()));
  if(!reduced.matches) seconds.value=poolFrame*.001;
  const w=innerWidth,h=innerHeight;
  const grade=portal?THREE.MathUtils.smoothstep(depth-pose.z,0,1.29):+(upstairs || room===lobby);
  effects.begin(grade);
  if(upstairs){
    setCamera(pose,w,h);
    mirrors.update(camera,corridor,true,flight || drag || keys.size);
  }
  if(!upstairs || portal){
    const view=portal?toBuilding(pose):pose;
    camera.near=portal?Math.max(.045,depth-pose.z+.04):.045;
    setCamera(view,w,h);
    renderWorld(view,w/h);
  }
  if(upstairs){
    camera.near=.045;
    setCamera(pose,w,h);
    if(portal){
      // The opening in the landing is a view into the live apartment.
      // Draw only the foreground over it, from the matching perspective.
      const background=corridor.background;
      corridor.background=null;
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(corridor,camera);
      renderer.autoClear=true;
      corridor.background=background;
    }else renderer.render(corridor,camera);
  }
  effects.end();
  if(!flight) room ? positionPoints() : positionFloors();
}
function setCamera(view,w,h){
  camera.position.set(view.x,view.y,view.z);
  camera.rotation.set(view.pitch,-view.yaw,0,'YXZ');
  camera.fov=view.fov;
  camera.setViewOffset(w,h,w*view.shift,h*view.lift,w,h);
}
function renderWorld(pose,aspect){
  closedDoor.visible=!portal;
  frontDoors(1-THREE.MathUtils.smoothstep(Math.hypot(pose.x-.92,pose.z-7.1),.94,2.8));
  lighting(Math.abs(pose.z)>18 || Math.abs(pose.x)>11.6 || pose.y<4.7);
  // From the upper apartments the continuous balcony slab completely
  // masks the site at ground level. Restore it before crossing the sill.
  const indoor=portal || (pose.y>4.5 && Math.abs(pose.z)<4.8 && Math.abs(pose.x)<7.4);
  const interior=indoor && pose.y>31;
  const terrace=pose.z>4.8 && pose.z<7.15 && Math.abs(pose.x)<7.4 &&
    Math.abs(pose.y-base(level)-1.49)<.06 && Math.cos(pose.yaw)>.76 && !crossing;
  const radius=Math.hypot(pose.x,pose.z),distant=radius>38;
  showFacadeGlow(distant);
  setEstateDetail(pose.y,pose.x,pose.z);
  // Choose the facade by distance alone. Orbiting and stopping use the
  // same full-resolution glass, frames, planting and balcony geometry.
  const proxy=radius>54 && !flight?.parts[0].facade;
  adjacentVisible(pose,crossing,proxy);
  const trimTower=pose.y<4.5 && !renderer.shadowMap.needsUpdate &&
    Math.hypot(Math.abs(pose.x)-26.1,pose.z+Math.sign(pose.x)*4.9)>9;
  apartmentDetail(level,!proxy && pose.y>4.5,indoor || terrace,trimTower?camera:null);
  // Populate depth with the room before shading the gardens beyond it.
  flat.renderOrder=indoor || terrace?-1:0;
  if(flat.visible)furnitureDetail(pose,base(level));
  gardens.visible=podium.visible=!interior && !gardenHidden(aspect,pose);
  lobbyVisible(podium.visible && radius<45,indoor || portal);
  pergolaDetail(radius>48 || pose.y>17);
  // The solid west wall and the closed sides of the lift bank mask
  // the landscape while walking into the cabin. Keep the shadow pass intact.
  const behindBank=pose.y<4 && pose.x< -5.2 && pose.x>bankX-2.5 &&
    pose.z>.25 && pose.z<5.7 && Math.sin(pose.yaw)<-.94 && Math.abs(pose.pitch)<.24 &&
    aspect*Math.tan(pose.fov*Math.PI/360)<1.75 && !renderer.shadowMap.needsUpdate;
  estate.visible=!behindBank;
  gardens.visible &&= !behindBank;
  if(!portal)mirrors.update(camera,world,false,flight || drag || keys.size);
  if(gardens.visible){
    const fast=pose.y<4.5 && !!(flight || keys.size);
    updatePlants(camera,distant,fast,renderer.shadowMap.needsUpdate,terrace || indoor ? base(level) : 0);
  }
  reflection.update(camera,indoor && !portal && !crossing,
    get('#night').ariaPressed==='true'?'night':get('#sunset').ariaPressed==='true'?'sunset':'day');
  // A slab hides the same trees as it hides the planting beds. Preserve
  // full reflection, shadow and stairwell views.
  const solidFloor=(terrace || indoor) && !plan.stairs && !crossing && !portal;
  if(estate.visible)forestView(camera,renderer.shadowMap.needsUpdate,solidFloor?base(level):0);
  maskRooms=(indoor || terrace) && !crossing;
  renderScene(pose);
}
// The wind and fountain pass reuses the same room visibility as movement.
// Restore every occluder before a shadow map or mirrored view is drawn.
function renderScene(pose){
  if(!maskRooms || renderer.shadowMap.needsUpdate)return renderApartment(pose);
  cullFurniture(camera,flat,plan.hidden);
  try{renderApartment(pose);}
  finally{restoreFurniture();}
}
function renderApartment(pose){
  if(!portal || renderer.shadowMap.needsUpdate) return renderer.render(world,camera);
  // In this part of the walk the eye is centred, level and perpendicular
  // to the doorway. Clip only the apartment pass in target pixels.
  const target=renderer.getRenderTarget();
  const d=Math.max(.045,bankX+depth-pose.x-.09);
  const scale=target.height/(2*Math.tan(pose.fov*Math.PI/360)*d);
  const left=Math.max(0,Math.floor(target.width*.5-.69*scale));
  const bottom=Math.max(0,Math.floor(target.height*.5-1.53*scale));
  const top=Math.min(target.height,Math.ceil(target.height*.5+1.04*scale));
  renderer.setScissor(left,bottom,target.width-2*left,top-bottom);
  renderer.setScissorTest(true);
  try{renderer.render(world,camera);}
  finally{renderer.setScissorTest(false);}
}
function resize(paint=true) {
  // Keep a single buffer size through flights, drags and walking.
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6,1900/innerWidth));
  renderer.setSize(innerWidth,innerHeight);
  if(!room && !flight) pose=outside();
  if(paint)draw();
}
function selectLevel(n,paint=true) {
  level=clamp(n,1,14);
  booking.rate(level);
  get('#ambience').textContent=selectInterior(level);
  setFloor(level);
  plan=changePlan(level);
  prepareInterior();
  get('#kind').textContent=plan.type;
  for(const b of get('#rear').children) b.textContent=destinations[+b.dataset.room].name;
  get('#beds').textContent=plan.count;
  get('#area').textContent='≈ '+plan.area+' m²';
  roomButtons.forEach((button,i)=>button.textContent=destinations[i].name);
  for(const {button} of anchors) button.textContent=destinations[button.dataset.target].name;
  outsideLight=false;
  renderer.shadowMap.needsUpdate=true;
  for(const [i,rect] of Array.from(get('#elevation').querySelectorAll('rect')).entries())
    rect.classList.toggle('selected',i===level-1);
  get('#floor').value=String(level).padStart(2,'0');
  get('#marker').textContent=label(level);
  get('#down').disabled=level===1;
  get('#up').disabled=level===14;
  Array.from(get('#levels').children).forEach((button,i)=>button.ariaPressed=i+1===level);
  if(paint)draw();
}
function showRoom(id) {
  room=id;
  schedulePool();
  band.visible=!id;
  main.classList.toggle('visiting',!!id);
  get('#number').textContent=id>=gardenStart && id!==landing?'Rez-de-jardin':label(level);
  get('#room').textContent=destinations[id].name;
  get('#stairs').hidden=!(id===5 && plan.stairs);
  get('#stairs').textContent=(plan.stairs?.upper?'↓ Descendre au ':'↑ Monter au ')+label(plan.partner);
  roomButtons.forEach((button,i)=>{
    if(id===landing) button.hidden=i!==0 && i!==landing;
    else if(id>=gardenStart) button.hidden=i!==0 && (i<gardenStart || i===landing);
    else button.hidden=i>gardenStart && i!==landing;
    button.classList.toggle('active',i===id);
    button.ariaPressed=i===id;
  });
  liftButton.hidden=id<gardenStart;
  doorButton.hidden=id!==landing;
  doorButton.textContent=level===14?'Entrer dans le penthouse':'Entrer dans le logement';
  roomButtons[id].scrollIntoView({block:'nearest',inline:'nearest'});
}
function message(text) {
  status.textContent=text;
  clearTimeout(timer);
  timer=setTimeout(()=>status.textContent='',2200);
}

// A single continuous flight over the rail, followed by walking at eye height.
function approach(reverse=false,garden=false) {
  const entry=inside(destinations[garden?gardenStart:1]);
  const start=outside(front,38,1);
  const points=garden?[
    start,
    {...entry,x:-35,y:21,z:53,yaw:.37,pitch:-.28,fov:54},
    {...entry,x:-23.8,y:8.4,z:29,yaw:.145,pitch:-.31,fov:62},
    entry
  ]:[
    start,
    {...entry,x:-19,y:mix(start.y,entry.y+1,.8),z:37,yaw:.395,pitch:-.05,fov:46,shift:.035,lift:0},
    {...entry,x:-8.5,y:entry.y+.52,z:15,yaw:.34,pitch:-.095,fov:57},
    entry
  ];
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p.x,p.y,p.z)));
  const direction=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p.yaw,p.pitch,p.fov)));
  const travel=gsap.parseEase('sine.inOut');
  return {duration:garden?3200:4050,frame(time) {
    const elapsed=reverse?1-time:time;
    const t=travel(elapsed);
    if(!garden) opening((elapsed-.59)/.4);
    const index=Math.min(2,Math.floor(t*3));
    const state=blend(points[index],points[index+1],t*3-index);
    const v=curve.getPoint(t);
    const aim=direction.getPoint(t);
    return {...state,x:v.x,y:v.y,z:v.z,yaw:aim.x,pitch:aim.y,fov:aim.z};
  }};
}
function walk(start,end,backward=false,allowed=upstairs?onLanding:start.y<4.7?gardenWalkable:walkable) {
  const points=pathTo(start,end,allowed);
  if(!points) return null;
  const track=new THREE.CurvePath();
  const vector=p=>new THREE.Vector3(p.x,0,p.z);
  let previous=vector(points[0]);
  for(let i=1;i<points.length;i++) {
    const corner=vector(points[i]);
    if(i===points.length-1) {
      track.add(new THREE.LineCurve3(previous,corner));
      break;
    }
    const next=vector(points[i+1]);
    const radius=Math.min(.27,previous.distanceTo(corner)*.35,corner.distanceTo(next)*.35);
    const a=corner.clone().lerp(previous,radius/previous.distanceTo(corner));
    const b=corner.clone().lerp(next,radius/corner.distanceTo(next));
    const arc=new THREE.QuadraticBezierCurve3(a,corner,b);
    if(arc.getPoints(12).every(p=>allowed(p.x,p.z))) {
      track.add(new THREE.LineCurve3(previous,a));
      track.add(arc);
      previous=b;
    } else {
      track.add(new THREE.LineCurve3(previous,corner));
      previous=corner;
    }
  }
  const length=track.getLength();
  // Track the turn continuously, even as the path crosses the ±π boundary.
  let previousTurn=0;
  return {duration:clamp(620+length*390,740,5800),frame(time) {
    const t=ease(time);
    const state=blend(start,end,t);
    if(length<.01) return state;
    const position=track.getPoint(t);
    state.x=position.x;
    state.z=position.z;
    if(length>2.5 && !backward) {
      const ahead=track.getPoint(Math.min(1,t+1.25/length));
      const heading=Math.atan2(ahead.x-position.x,position.z-ahead.z);
      const influence=ease(Math.min(1,time*3,(1-time)*2.6))*.76;
      const delta=heading-state.yaw-previousTurn;
      previousTurn+=Math.atan2(Math.sin(delta),Math.cos(delta));
      state.yaw+=previousTurn*influence;
    }
    return state;
  }};
}
let pending=null;
function play(parts,target) {
  if(parts.some(p=>!p)) return message('Passage bloqué. Choisissez un espace libre.');
  keys.clear();
  releasePad();
  clearTimeout(hintTimer);
  get('#hint').hidden=true;
  get('#stairs').hidden=true;
  flight={parts,target,last:null,elapsed:0};
  main.classList.add('moving','visiting');
  band.visible=false;
  requestAnimationFrame(advance);
}
function advance(now) {
  if(!flight) return;
  const part=flight.parts[0];
  // Limit camera displacement after a long main-thread stall or a hidden tab.
  if(flight.last!==null)flight.elapsed+=clamp(now-flight.last,0,50);
  flight.last=now;
  const time=reduced.matches?1:Math.min(1,flight.elapsed/part.duration);
  pose=part.frame(time);
  if(time===1) {
    flight.parts.shift();
    flight.elapsed=0;
    if(!flight.parts.length) {
      const id=flight.target;
      flight=null;
      main.classList.remove('moving');
      if(crossing){
        crossing=false;
        selectLevel(plan.partner,false);
        pose=inside(destinations[5]);
      }
      canvas.style.opacity='1';
      showRoom(id);
      if(!id) pose=outside();
      if(id===2) {
        get('#hint').hidden=false;
        hintTimer=setTimeout(()=>get('#hint').hidden=true,4200);
      }
      draw();
      const next=pending;
      pending=null;
      if(next!==null && next!==room) visit(next);
      return;
    }
  }
  draw();
  requestAnimationFrame(advance);
}
function takeStairs(){
  if(flight || !plan.stairs || room!==5) return;
  const start=inside(destinations[5]);
  const {upper,z}=plan.stairs;
  const end={...start,x:upper?2.7:6.78,y:base(plan.partner)+1.49,z};
  const approachSteps=walk(pose,start);
  if(!approachSteps) return;
  crossing=true;
  get('#stairs').hidden=true;
  const aligned=Math.hypot(pose.x-start.x,pose.z-start.z)<.04 && Math.abs(pose.yaw-start.yaw)<.05;
  play([...(aligned?[]:[approachSteps]),{duration:3900,frame(time){
    const t=ease(Math.min(1,time/.8)),state=blend(start,end,t);
    const u=clamp((t-.12)/.76,0,1);
    state.y=mix(start.y,end.y,u);
    state.pitch+=Math.sin(t*Math.PI)*(upper?-.69:.41);
    state.yaw+=Math.PI*ease(clamp((time-.74)/.26,0,1));
    return state;
  }}],5);
}
get('#stairs').onclick=takeStairs;
function visit(id) {
  if(flight) {
    pending=id;
    return;
  }
  if(spinning) spin(false);
  if(upstairs){
    if(id===landing) return play([walk(pose,inside(destinations[landing]))],landing);
    if(!id) return exitLanding();
    return;
  }
  if(id===landing && room>0 && room<gardenStart) return apartmentDoor(true);
  if(!room && !id){ orbit(front,38,1);return; }
  if(!room && id>0 && id<gardenStart) return enterFacade(defaultEntry());
  const parts=[];
  const fromGarden=room>=gardenStart;
  const toGarden=id>=gardenStart;
  const leaving=room && (!id || fromGarden!==toGarden);
  const entering=id && (!room || fromGarden!==toGarden);
  let start=pose;
  if(leaving) {
    const from=entry && !fromGarden?entry.id:1;
    const exit=inside(destinations[fromGarden?gardenStart:from]);
    if(Math.hypot(start.x-exit.x,start.z-exit.z)>.01 || Math.abs(start.yaw-exit.yaw)>.01) {
      parts.push(walk(start,exit,true));
    }
    if(!fromGarden && entry){
      parts.push(flyThrough(outside(),exit,entry.face,entry.id,true,opening,plan.studio));
    }else parts.push(approach(true,fromGarden));
  }
  if(entering && (!room || entry)){
    const delta=Math.atan2(Math.sin(front-azimuth),Math.cos(front-azimuth));
    const a=azimuth,h=altitude,d=distance;
    if(Math.abs(delta)>.001 || h!==38 || d!==1){
      parts.push({duration:480+Math.abs(delta)*530,frame:t=>
        outside(a+delta*ease(t),mix(h,38,ease(t)),mix(d,1,ease(t)))});
    }
    azimuth=front;altitude=38;distance=1;
  }
  if(entering) {
    entry=null;
    parts.push(approach(false,toGarden));
    start=inside(destinations[toGarden?gardenStart:1]);
  }
  if(id && (!entering || id!==(toGarden?gardenStart:1))) {
    parts.push(walk(start,inside(destinations[id]),id===1 || (id===2 && room>=3 && room<=5)));
  }
  play(parts,id);
}
function defaultEntry(){
  const z=Math.cos(azimuth),x=-Math.sin(azimuth);
  if(Math.abs(z)>.61) return z>0?{face:'front',id:1}:{face:'back',id:3};
  return {face:x>0?'east':'west',id:x>0?6:2};
}
function enterFacade(hit){
  if(flight || room) return;
  if(spinning) spin(false);
  entry=hit;
  play([flyThrough(pose,inside(destinations[hit.id]),hit.face,hit.id,false,opening,plan.studio)],hit.id);
}
function groundRoom({x,z}){
  if(upstairs) return landing;
  if(x>bankX && x<7.12 && z>.08 && z<7.14) return lobby;
  if(z>22.1 && Math.abs(x)<11.38)return court;
  return room===lobby || room===court?gardenStart:room;
}
// Both cabins travel between the same two navigable spaces. Only exchange
// the hall and the modular landing while the lift doors are entirely shut.
function motion(a,b,duration,action){
  return {duration,frame(t){
    const u=ease(t);
    action?.(u);
    return blend(a,b,u);
  }};
}
function chooseCar(i){
  car=i;
  for(const b of liftDialog.querySelectorAll('[data-car]')) b.ariaPressed=String(+b.dataset.car===car);
}
function callLift(i=(upstairs?pose.x:bankZ-pose.z)>0?1:0){
  if(flight || liftDialog.open) return;
  keys.clear();releasePad();
  chooseCar(i);
  for(const b of liftDialog.querySelectorAll('[data-stop]')) b.disabled=+b.dataset.stop===(upstairs?level:0);
  liftDialog.showModal();
}
function ride(to){
  const from=upstairs?level:0;
  liftDialog.close();
  if(flight || to===from) return;
  const x=liftX[car],floor=n=>n?base(n):hallHeight;
  const local={...(from?pose:toLanding(pose)),x,y:floor(from)+1.49,z:1.19,yaw:0,pitch:-.04,fov:73};
  const atStart=view=>from?view:toBuilding(view);
  const queue=atStart(local),cabin=atStart({...local,z:-1.32});
  const facing={...local,z:-1.46,yaw:Math.PI,pitch:.105},reverse=atStart(facing);
  const raised={...facing,y:floor(to)+1.49};
  const arrival=to?raised:toBuilding(raised);
  const end=to?{...arrival,x:0,z:.71}:{...arrival,x:-6.58,z:2.65};
  const exit=to?{...arrival,z:.81}:toBuilding({...raised,z:1.44});
  const path=walk(pose,queue);
  if(!path) return message('Approchez-vous des ascenseurs depuis le hall.');
  destinationLight(to);
  play([path,
    motion(queue,queue,690,u=>liftDoors(car,u)),
    motion(queue,cabin,1370),motion(cabin,reverse,870),
    motion(reverse,reverse,650,u=>liftDoors(car,1-u)),
    {duration:1250+Math.abs(to-from)*190,frame(t){
      const u=ease(t);
      upstairs=true;
      if(to && level!==to)selectLevel(to,false);
      const current=Math.round(mix(from,to,u));
      status.textContent=current?label(current):'Rez-de-jardin';
      transit(mix(floor(from),floor(to),u),current);
      if(t===1){
        status.textContent='';
        destinationLight(null);
        setLanding(to);
        upstairs=!!to;
        renderer.shadowMap.needsUpdate=true;
        if(to)prepareLandingView(end);
      }
      return t===1?arrival:blend(facing,raised,u);
    }},
    motion(arrival,arrival,650,u=>liftDoors(car,u)),
    motion(arrival,exit,1260),
    motion(exit,end,920,u=>liftDoors(car,1-u))
  ],to?landing:lobby);
}
const doorApproach=1.52;
function prepareLandingView(arrival){
  // The car is stationary and closed. Populate the actual floor's sunlight
  // shadow map before the first moving frame that looks through the door.
  const target=new THREE.WebGLRenderTarget(16,10);
  target.texture.colorSpace=THREE.SRGBColorSpace;
  const saved=renderer.getRenderTarget(),near=camera.near;
  const wasVisible=closedDoor.visible,wasMasked=maskRooms;
  const view=toBuilding({...arrival,z:doorApproach,pitch:0});
  const previous=opening(1);
  try{
    portal=true;
    renderer.setRenderTarget(target);
    camera.near=depth-doorApproach+.04;
    setCamera(view,innerWidth,innerHeight);
    renderWorld(view,innerWidth/innerHeight);
  }finally{
    opening(previous);
    portal=false;
    closedDoor.visible=wasVisible;
    maskRooms=wasMasked;
    camera.near=near;
    renderer.setRenderTarget(saved);
    target.dispose();
  }
}
function apartmentDoor(reverse){
  if(flight) return;
  const lobbySide={...inside(destinations[landing]),z:doorApproach,pitch:0};
  const end={...lobbySide,z:depth+1.35};
  const home=toBuilding(end),salon=inside(destinations[2]);
  let initialized=false;
  const threshold={duration:1910,frame(time){
    const t=reverse?1-time:time;
    if(!initialized){
      initialized=true;
      opening(1);
      entry=null;
      if(reverse)setLanding(level);
    }
    suiteDoor(THREE.MathUtils.smoothstep(t,0,.46));
    const state=blend(lobbySide,end,THREE.MathUtils.smoothstep(t,.14,1));
    // The leaf swings 1.30 m into the apartment. Continue rendering it
    // in front of the living room until the eye is past its leading edge.
    upstairs=state.z<depth+1.30;
    portal=upstairs && t>0;
    if(!reverse && time===1)setLanding(0);
    return upstairs?state:toBuilding(state);
  }};
  if(reverse){
    play([walk(pose,home),threshold,
      motion(lobbySide,{...lobbySide,yaw:0,z:1.72},1250)],landing);
  }else play([walk(pose,lobbySide),threshold,walk(home,salon,false,walkable)],2);
}
function exitLanding(){
  const out=outside();
  play([{duration:670,frame(t){
    canvas.style.opacity=String(Math.abs(1-t*2));
    if(t<.5) return pose;
    upstairs=false;setLanding(0);suiteDoor(0);entry=null;
    return out;
  }}],0);
}
for(const button of liftDialog.querySelectorAll('[data-car]')) button.onclick=()=>chooseCar(+button.dataset.car);
for(const button of liftDialog.querySelectorAll('[data-stop]')) button.onclick=()=>ride(+button.dataset.stop);
get('#closeLift').onclick=()=>liftDialog.close();
for(let i=1;i<=14;i++) {
  const button=document.createElement('button');
  button.ariaLabel=label(i);
  button.dataset.level=String(i);
  button.onpointermove=e=>{
    if(!drag){
      const hit=pickRoom(camera,e.clientX,e.clientY);
      button.title=label(i)+' · '+(hit.id===5?'Pièce de droite':destinations[hit.id].name);
    }
  };
  button.onclick=e=>{
    if(flight || room || (dragged && e.detail)) return;
    if(spinning) spin(false);
    if(i!==level) selectLevel(i);
    enterFacade(e.detail?pickRoom(camera,e.clientX,e.clientY):defaultEntry());
  };
  get('#levels').append(button);
}
function navButton(text,action){
  const button=document.createElement('button');
  button.textContent=text;
  button.onclick=action;
  return button;
}
const roomButtons=destinations.map(({name},i)=>navButton(name,()=>visit(i)));
const liftButton=navButton('Ascenseurs',()=>callLift());
const doorButton=navButton('Entrer dans le logement',()=>apartmentDoor(false));
nav.append(...roomButtons.slice(0,court),liftButton,doorButton,roomButtons[court]);
for(const b of get('#rear').children) b.onclick=()=>enterFacade({id:+b.dataset.room,face:'back'});
get('#down').onclick=()=>selectLevel(level-1);
get('#up').onclick=()=>selectLevel(level+1);
get('#garden').onclick=()=>visit(gardenStart);
get('#enter').onclick=()=>enterFacade(defaultEntry());
get('#marker').onclick=()=>{
  const n=Number(get('#marker').dataset.level);
  if(n && n!==level)selectLevel(n);
  enterFacade(defaultEntry());
};
get('#home').onclick=get('#back').onclick=()=>visit(0);
const clock={time:0};
let solarTween;
function timeOfDay(isNight,golden=false,instant=false){
  main.classList.toggle('night',isNight);
  get('#night').ariaPressed=String(isNight);
  get('#day').ariaPressed=String(!isNight && !golden);
  get('#sunset').ariaPressed=String(golden);
  solarTween?.kill();
  const target=isNight?2:golden?1:0;
  let stamp=-Infinity;
  function refresh(){
    illuminate(clock.time);
    const now=performance.now();
    if(now-stamp>75 || clock.time===target){
      focusLight(level,outsideLight);
      renderer.shadowMap.needsUpdate=true;
      stamp=now;
    }
    draw();
  }
  if(instant || reduced.matches || clock.time===target){
    clock.time=target;
    refresh();
  }else{
    solarTween=gsap.to(clock,{time:target,duration:1.65*Math.abs(target-clock.time),
      ease:'sine.inOut',onUpdate:refresh});
  }
}
get('#sunset').onclick=()=>timeOfDay(false,true);
get('#day').onclick=()=>timeOfDay(false);
get('#night').onclick=()=>timeOfDay(true);
get('#info').onclick=()=>dialog.showModal();
get('#close').onclick=()=>dialog.close();
const full=get('#full');
full.hidden=!document.fullscreenEnabled;
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():main.requestFullscreen();
document.addEventListener('fullscreenchange',()=>full.ariaLabel=document.fullscreenElement?'Quitter le plein écran':'Plein écran',{signal});

function orbit(angle,h=altitude,d=distance){
  if(room || flight) return;
  azimuth=angle;
  altitude=clamp(h,9,72);
  distance=clamp(d,.79,1.42);
  pose=outside();
  draw();
}
function spin(enabled){
  spinning=enabled;
  lastSpin=performance.now();
  get('#spin').ariaPressed=String(enabled);
  get('#spin').querySelector('span').textContent=enabled?'Pause':'Vue 360°';
  if(!enabled && !room && !flight) draw();
  schedulePool();
}
get('#spin').onclick=()=>spin(!spinning);
function rotateBy(step){spin(false);orbit(azimuth+step*Math.PI/8);}
get('#leftView').onclick=()=>rotateBy(-1);
get('#rightView').onclick=()=>rotateBy(1);
function zoom(delta) {
  if(flight) return;
  if(!room) return orbit(azimuth,altitude,distance+delta*.015);
  pose.fov=clamp(pose.fov+delta,40,92);
  draw();
}
get('#near').onclick=()=>zoom(-6);
get('#far').onclick=()=>zoom(6);
const levels=get('#levels');
levels.onwheel=tour.onwheel=e=>zoom(Math.sign(e.deltaY)*3);
levels.onpointerdown=tour.onpointerdown=e=>{
  if(flight) return;
  if(!room && spinning) spin(false);
  dragged=false;
  const target=e.target;
  target.setPointerCapture(e.pointerId);
  target.onlostpointercapture=()=>{
    drag=null;
    if(!flight && !keys.size)draw();
  };
  drag={x:e.clientX,y:e.clientY,yaw:pose.yaw,pitch:pose.pitch};
  drag.h=altitude;
  get('#hint').hidden=true;
};
levels.onpointermove=tour.onpointermove=e=>{
  if(!drag || flight) return;
  if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>5) dragged=true;
  if(!room && !dragged) return;
  if(!room) return orbit(drag.yaw+(drag.x-e.clientX)*Math.PI*2/innerWidth,
    drag.h+(e.clientY-drag.y)*72/innerHeight);
  const scale=pose.fov*Math.PI/180/innerHeight;
  pose.yaw=drag.yaw+(drag.x-e.clientX)*scale;
  pose.pitch=clamp(drag.pitch+(e.clientY-drag.y)*scale,-1.22,1.22);
  draw();
};
tour.onpointerup=e=>{
  if(!room || !drag || flight || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6) return;
  const ray=new THREE.Raycaster();
  ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera);
  const point=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),room>=gardenStart && !upstairs?-groundLevel:-base(level)),new THREE.Vector3());
  if(room===2 && pose.x< -5 && ray.ray.direction.x<0){
    const door=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(1,0,0),7.27),new THREE.Vector3());
    if(door && Math.abs(door.z-bankZ)<.65 && door.y>base(level) && door.y<base(level)+2.48)return apartmentDoor(true);
  }
  if(room===lobby || room===landing){
    const face=upstairs?new THREE.Plane(new THREE.Vector3(0,0,1),0):
      new THREE.Plane(new THREE.Vector3(1,0,0),-bankX);
    const hit=ray.ray.intersectPlane(face,new THREE.Vector3());
    const offset=hit && (upstairs?hit.x:bankZ-hit.z);
    const y=upstairs?base(level):hallHeight;
    if(hit && liftX.some(x=>Math.abs(offset-x)<1.14) && hit.y>y && hit.y<y+2.68){
      callLift(offset>0?1:0);return;
    }
    const leaf=upstairs && ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,0,-1),depth),new THREE.Vector3());
    if(leaf && Math.abs(leaf.x)<.68 && leaf.y>y && leaf.y<y+2.5) return apartmentDoor(false);
  }
  if(!point) return message('Visez un point au sol.');
  const stairs=plan.stairs;
  if(room===5 && stairs && Math.abs(point.z-stairs.z)<.72 &&
      point.x>stairs.from && point.x<stairs.to) return takeStairs();
  const target=landingPoint(pose,point,canWalk);
  if(!target) return message('Visez un point au sol plus proche.');
  if(Math.hypot(target.x-pose.x,target.z-pose.z)<.06) return;
  play([walk(pose,{...pose,...target})],room>=gardenStart?groundRoom(target):location(target.x,target.z));
};
let lastStep=0;
function step(now) {
  if(!keys.size || flight || modalOpen()) {
    keys.clear();
    lastStep=0;
    return;
  }
  const elapsed=Math.min(.045,(now-lastStep)/1000);
  lastStep=now;
  const held=(...names)=>Number(names.some(name=>keys.has(name)));
  const forward=held('w','z','arrowup')-held('s','arrowdown')+stick.y;
  const right=held('d','arrowright')-held('a','q','arrowleft')+stick.x;
  const speed=elapsed*2.15/Math.max(1,Math.hypot(forward,right));
  const x=pose.x+speed*(Math.sin(pose.yaw)*forward+Math.cos(pose.yaw)*right);
  const z=pose.z+speed*(-Math.cos(pose.yaw)*forward+Math.sin(pose.yaw)*right);
  if(room===5 && plan.stairs && Math.abs(pose.z-plan.stairs.z)<.51 &&
    (plan.stairs.upper ? pose.x>6.27 && x<6.59 && x<pose.x : pose.x<3.23 && x>2.91 && x>pose.x)){
    lastStep=0;
    takeStairs();return;
  }
  // Sweep short increments so diagonal motion slides along a wall without
  // cutting through thin obstacles, even after a delayed animation frame.
  const dx=x-pose.x,dz=z-pose.z;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.035));
  for(let j=0;j<steps;j++){
    if(canWalk(pose.x+dx/steps,pose.z)) pose.x+=dx/steps;
    if(canWalk(pose.x,pose.z+dz/steps)) pose.z+=dz/steps;
  }
  if(room===2 && pose.x< -6.82 && x<pose.x && Math.abs(pose.z-bankZ)<.54){
    lastStep=0;apartmentDoor(true);return;
  }
  if(room===landing && pose.z>depth-.61 && Math.abs(pose.x)<.63 && z>pose.z){
    lastStep=0;apartmentDoor(false);return;
  }
  const approaching=upstairs?pose.z<.73 && z<pose.z:pose.x>bankX && pose.x<bankX+.73 && x<pose.x;
  if((room===landing || room===lobby) && approaching && liftX.some(cx=>Math.abs((upstairs?pose.x:bankZ-pose.z)-cx)<.75)){
    lastStep=0;callLift();return;
  }
  const id=room>=gardenStart?groundRoom(pose):location(pose.x,pose.z);
  if(id!==room) showRoom(id);
  draw();
  requestAnimationFrame(step);
}
function press(key) {
  if(!lastStep) {
    lastStep=performance.now();
    requestAnimationFrame(step);
  }
  keys.add(key);
}
const pad=get('#walk'),stick=new THREE.Vector2();
let origin;
function releasePad(){
  origin=null;
  keys.delete('stick');
  stick.set(0,0);
  pad.style.removeProperty('--stick-x');
  pad.style.removeProperty('--stick-y');
}
pad.onpointerdown=e=>{
  if(flight || origin) return;
  pad.setPointerCapture(e.pointerId);
  origin={x:e.clientX,y:e.clientY,id:e.pointerId};
  stick.set(0,1);
  press('stick');
};
pad.onpointermove=e=>{
  if(origin?.id!==e.pointerId) return;
  const dx=e.clientX-origin.x,dy=origin.y-e.clientY;
  if(Math.hypot(dx,dy)<5) stick.set(0,1);
  else stick.set(dx/32,dy/32).clampLength(0,1);
  pad.style.setProperty('--stick-x',stick.x*16+'px');
  pad.style.setProperty('--stick-y',-stick.y*16+'px');
};
pad.onlostpointercapture=pad.onpointercancel=releasePad;
window.addEventListener('blur',()=>{keys.clear();releasePad();},{signal});
document.addEventListener('keydown',e=>{
  if(modalOpen()) return;
  const key=e.key.toLowerCase();
  if(key==='escape') visit(0);
  if(flight) return;
  if(!room) {
    if(key==='arrowleft') rotateBy(-1);
    if(key==='arrowright') rotateBy(1);
    if(key==='arrowup') selectLevel(level+1);
    if(key==='arrowdown') selectLevel(level-1);
  } else if(['w','a','s','d','z','q','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) {
    e.preventDefault();
    press(key);
  }
},{signal});
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),{signal});
window.addEventListener('resize',resize,{signal});
// Prepare both material maps and shader-only light maps while exploring
// the garden, choosing a floor or riding the lift. Spread uploads out so
// opening the door doesn't have to upload every texture in one frame.
const uploaded=new WeakSet(),uploads=new Set();
let warmup;
function prepareInterior(){
  const collect=value=>{
    if(value?.isTexture && value.image && !value.isRenderTargetTexture && !uploaded.has(value))
      uploads.add(value);
  };
  indoorTextures().forEach(collect);
  flat.traverse(mesh=>{
    if(mesh.material)Object.values(mesh.material).forEach(collect);
  });
  if(!warmup && uploads.size)warmup=setTimeout(warm,32);
}
function warm(){
  warmup=null;
  if(!uploads.size)return;
  if(!drag && !spinning && !solarTween?.isActive() && (!flight || room===lobby || upstairs)){
    const map=uploads.values().next().value;
    uploads.delete(map);
    uploaded.add(map);
    renderer.initTexture(map);
  }
  if(uploads.size)warmup=setTimeout(warm,32);
}
// A shader compile alone does not upload geometry or initialise the
// driver's draw pipelines. Draw the landing and the entrance at postage
// stamp size before navigation, using the same colour space as the tour.
function prepareDoorway(){
  const target=new THREE.WebGLRenderTarget(16,10);
  target.texture.colorSpace=THREE.SRGBColorSpace;
  const eye=new THREE.PerspectiveCamera(80,1.6,.045,24);
  const saved=renderer.getRenderTarget();
  const hidden=[];
  const visible=flat.visible;
  try{
    renderer.setRenderTarget(target);
    // Before the initial duplex cuts its stairwell, warm the uncut floor
    // slabs and the standard room finishes in the same target and light rig.
    // Floor 7 contains the shared desk, upholstery, stone and timber shaders.
    prepareSlabs(renderer,eye);
    renderer.compileAsync(layout(7).group,eye,world);
    selectLevel(level,false);
    for(const m of world.children)if(m.visible && !m.isLight && m!==flat)hidden.push(m);
    setLanding(level);
    eye.position.set(liftX[0],base(level)+1.49,-1.46);
    eye.rotation.y=Math.PI;
    renderer.render(corridor,eye);
    eye.position.set(0,base(level)+1.49,.71);
    renderer.render(corridor,eye);
    flat.visible=true;
    for(const item of hidden)item.visible=false;
    eye.position.set(bankX+depth,base(level)+1.49,bankZ);
    eye.rotation.y=-Math.PI/2;
    renderer.shadowMap.needsUpdate=true;
    renderer.render(world,eye);
  }finally{
    flat.visible=visible;
    for(const item of hidden)item.visible=true;
    setLanding(0);
    renderer.setRenderTarget(saved);
    target.dispose();
  }
}
progress(96,'Mise en lumière');
resize(false);
// A phone should draw the tower before paying for hidden interior and
// corridor shader variants. The normal navigation path builds them on use.
if(window.phoneFiles)selectLevel(level,false);
else prepareDoorway();
schedulePool();
timeOfDay(main.classList.contains('night'),false,true);
status.textContent='';
progress(100,'Visite prête');
main.setAttribute('aria-busy','false');
const mirrorWarmup=setTimeout(()=>reflection.prepare(),220);
return () => {
  solarTween?.kill();
  events.abort();
  keys.clear();
  flight=null;
  cancelAnimationFrame(poolRequest);
  clearTimeout(timer);
  clearTimeout(hintTimer);
  clearTimeout(warmup);
  clearTimeout(mirrorWarmup);
  effects.dispose();
  mirrors.dispose();
  releaseLandscape();
  reflection.dispose();
  renderer.dispose();
  canvas.remove();
  for(const container of [nav,get('#levels'),get('#points')]) container.replaceChildren();
  main.classList.remove('visiting','moving','travelling');
};
}
