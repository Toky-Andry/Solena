import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { flat, box, part, tube, rod, wood, brass, linen, marble, mat } from './model.js';

type Point = [number, number, number];
const leather = mat(0x8b4729, linen.map, .53);
const piping = mat(0xd2a570);
const walnut = wood.clone();
walnut.color.setHex(0xbc835a);

function taper(a:Point,b:Point,r1:number,r2:number) {
  const start=new T.Vector3(...a),end=new T.Vector3(...b);
  const mid=start.clone().lerp(end,.5);
  const leg=tube(flat,walnut,mid.x,mid.y,mid.z,r1,start.distanceTo(end),r2);
  leg.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
}

// Bend a rounded upholstered panel around the seat, including its normals.
function shell(x:number,z:number,depth:number,material:T.Material) {
  const panel=new RoundedBoxGeometry(.058,.303,.766,6,.028);
  const {position,normal}=panel.attributes;
  for(let i=0;i<position.count;i++) {
    const angle=position.getZ(i)/.32;
    const y=position.getY(i);
    const radius=.296+depth-position.getX(i)+.065*y;
    const c=Math.cos(angle),s=Math.sin(angle);
    position.setXYZ(i,-radius*c,y-.066*s*s,radius*s);
    const nx=normal.getX(i),nz=normal.getZ(i);
    normal.setXYZ(i,nx*c+nz*s,normal.getY(i),-nx*s+nz*c);
  }
  part(flat,panel,material,x,.977,z);
}

export function counterChair(x:number,z:number) {
  for(const dx of [-1,1]) for(const dz of [-1,1]) {
    const base:Point=[x+.21*dx,.056,z+.205*dz];
    taper(base,[x+.154*dx,.71,z+.148*dz],.016,.031);
    tube(flat,brass,base[0],.039,base[2],.017,.048);
    if(dx===-1) rod(flat,brass,[x+dx*.184,.295,z+dz*.182],[x-dx*.184,.295,z+dz*.182],.009);
    if(dx===-1) rod(flat,brass,[x+dz*.184,.295,z-.182],[x+dz*.184,.295,z+.182],.009);
  }
  box(flat,walnut,x,.695,z,.497,.067,.502,.032);
  box(flat,linen,x,.774,z,.55,.112,.544,.055);
  shell(x,z,.007,leather);
  shell(x,z,-.045,linen);
  const rim=Array.from({length:35},(_,i)=>{
    const a=1.16*(i/17-1);
    return new T.Vector3(-.286*Math.cos(a),1.128-.066*Math.sin(a)**2,.286*Math.sin(a));
  });
  part(flat,new T.TubeGeometry(new T.CatmullRomCurve3(rim),36,.005,6,false),piping,x,0,z);
  for(const sign of [-1,1]) {
    rod(flat,brass,[x-.19,.674,z+sign*.179],[x-.231,.965,z+sign*.204],.013);
  }
}

export function nightstand(side:number,z:number) {
  const x=side*6.61;
  for(const dx of [-1,1]) for(const dz of [-1,1])
    tube(flat,brass,x+dx*.248,.079,z+dz*.264,.023,.13,.029);
  box(flat,walnut,x,.36,z,.59,.472,.642,.035);
  box(flat,marble,x,.615,z,.65,.04,.685,.018);
  box(flat,brass,x,.588,z,.61,.012,.647,.006);
  for(const y of [.249,.464]) {
    box(flat,wood,x-side*.292,y,z,.043,.207,.602,.019);
    for(let i=-10;i<=10;i++)
      box(flat,walnut,x-side*.317,y,z+i*.027,.012,.185,.015,.005);
    for(const sign of [-1,1])
      rod(flat,brass,[x-side*.328,y,z+sign*.088],[x-side*.355,y,z+sign*.088],.009);
    box(flat,brass,x-side*.356,y,z,.017,.017,.211,.008);
  }
}

const shade=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
export function tableLamp(x:number,y:number,z:number) {
  tube(flat,brass,x,y+.012,z,.121,.025);
  const profile=[[0,0],[.082,0],[.09,.034],[.091,.084],[.072,.153],[.037,.2],[.034,.228],[0,.228]];
  const path=new T.SplineCurve(profile.map(([r,h])=>new T.Vector2(r,h)));
  part(flat,new T.LatheGeometry(path.getPoints(28),32),marble,x,y+.022,z);
  tube(flat,brass,x,y+.306,z,.016,.126);
  const pleats=new T.CylinderGeometry(.145,.198,.251,128,6,true);
  const {position,uv}=pleats.attributes;
  const colors=[];
  for(let i=0;i<position.count;i++) {
    const ridge=i%129%2;
    position.setX(i,position.getX(i)*(1+.034*ridge));
    position.setZ(i,position.getZ(i)*(1+.034*ridge));
    const glow=.72+.18*Math.sin(uv.getY(i)*Math.PI)+.26*ridge;
    colors.push(1.22*glow,.855*glow,.475*glow);
  }
  pleats.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  part(flat,pleats,shade,x,y+.474,z);
  for(const [h,r] of [[.349,.201],[.6,.148]])
    part(flat,new T.TorusGeometry(r,.004,6,48),brass,x,y+h,z).rotation.x=Math.PI/2;
}
