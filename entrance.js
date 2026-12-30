import './apartment.js';
import {billow} from './wind.js';
import * as T from 'three';
import {gsap} from 'gsap';
import {flat,fabric,night,box,brass,black,part,shadow,batch} from './model.js';
import {probes} from './lighting.js';
import {apartmentGlass} from './glazing.js';
import {finish} from './library.js';

// Backlit voiles behind the heavier bedroom drapes.
const voile=new T.MeshBasicMaterial({map:fabric,color:0xfff9ec,transparent:true,
  opacity:.47,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,vertexColors:true});
voile.onBeforeCompile=shader=>{
  billow(shader,'-1.');
  shader.uniforms.night=night;
  shader.fragmentShader='uniform float night;\n'+shader.fragmentShader.replace(
    '#include <opaque_fragment>',`
      outgoingLight*=mix(vec3(1.),vec3(.28,.21,.17),night);
      #include <opaque_fragment>`);
};
for(const center of [-4.09,4.35]){
  box(flat,brass,center,2.895,-4.898,3.28,.022,.026);
  for(const sign of [-1,1]){
    const cloth=new T.PlaneGeometry(.57,2.84,48,10);
    const {position,uv}=cloth.attributes;
    const shades=[];
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i),a=31*u+.42*Math.sin(5*v+3*u);
      position.setX(i,position.getX(i)*(1.15-.22*v));
      position.setZ(i,.034*Math.sin(a));
      const hem=(v<.05 || v>.95 || u<.04 || u>.96)?.82:1;
      const light=hem*(.77+.19*Math.cos(a)+.04*Math.sin(a*2.));
      shades.push(light,light,light);
    }
    cloth.setAttribute('color',new T.Float32BufferAttribute(shades,3));
    part(flat,cloth,voile,center+sign*1.32,1.45,-4.899);
  }
}

// The four sliding panels retract over the two fixed panes on separate tracks.
const center=-2.425;
const width=1.3875;
const slider=gsap.timeline({paused:true});
export const glass=apartmentGlass(probes);
for(const [x,z,w,h] of [
  [-4.09,-4.995,3.1,2.9],[0,-4.995,2.52,2.9],[4.35,-4.995,3.1,2.9],
  [-6.86,5,.86,2.9],[6.86,5,.86,2.9],[-5.78,5,1.16,2.75],[.93,5,1.16,2.75]
]) part(flat,new T.PlaneGeometry(w,h),glass,x,h/2,z);
for(const side of [-1,1]) {
  for(const index of [0,1]) {
    const pane=new T.Group();
    pane.position.set(center+side*(index+.5)*width,1.378,5.035+index*.055);
    part(pane,new T.PlaneGeometry(width,2.704),glass,0,0,0);
    for(const edge of [-1,1]) {
      box(pane,black,edge*width/2,0,0,.033,2.731,.048);
      box(pane,black,0,edge*1.348,0,width,.034,.048);
    }
    if(index===0) {
      const x=-side*(width/2-.055);
      box(pane,brass,x,-.18,.071,.024,.48,.026,.006);
      for(const y of [-.38,.02]) box(pane,brass,x,y,.034,.02,.022,.084);
    }
    flat.add(pane);
    slider.to(pane.position,{
      x:center+side*(3.49+index*.064), duration:1.32,
      ease:'power2.inOut'
    },index*.115);
  }
}
export function opening(progress) {
  const previous=slider.progress();
  slider.progress(T.MathUtils.clamp(progress,0,1));
  return previous;
}

const deck=await finish('deck',0xf2cfaf,5,1,.8);
deck.normalScale.setScalar(1.17);
const floor=part(flat,new T.PlaneGeometry(15.4,2.48),deck,0,.012,6.264);
floor.rotation.x=-Math.PI/2;
const contacts=new T.Group();
for(const x of [-5.65,4.75]){
  shadow(contacts,x,6.13,3.26,1.76,.019);
  for(const dx of [-.83,.83])for(const dz of [-.32,.32])
    shadow(contacts,x+dx,6.16+dz,.43,.36,.02);
}
for(const x of [-7.06,6.83]){
  shadow(contacts,x,6.31,1.44,1.56,.02);
  shadow(contacts,x,6.31,.88,.88,.021);
}
for(let i=-7;i<=7;i++)shadow(contacts,i,5.117,2.52,.51,.018);
batch(contacts);
flat.add(contacts);
