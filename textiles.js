import * as T from 'three';
import {flat,part,linen} from './model.js';

export function curtain(x,z) {
  const folds=new T.PlaneGeometry(.65,2.92,52,12);
  const {position,uv}=folds.attributes;
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const angle=u*36+.48*Math.sin(4*v+u*5);
    position.setX(i,position.getX(i)*(1.11-v*.2));
    position.setZ(i,.075*Math.sin(angle)+.012*Math.sin(2*angle)+.022*(1-v));
  }
  folds.computeVertexNormals();
  const cloth=linen.clone();
  cloth.side=T.DoubleSide;
  part(flat,folds,cloth,x+.265,1.48,z);
}

// Pinch the edges and leave the centre full, with slight folds near the seams.
export function cushion(m,x,y,z,angle,width=.54,height=.5,tilt=.13) {
  const geometry=new T.SphereGeometry(1,32,20);
  const positions=geometry.attributes.position;
  const curve=t=>Math.sign(t)*Math.pow(Math.abs(t),.47);
  for(let i=0;i<positions.count;i++) {
    const u=curve(positions.getX(i)), v=curve(positions.getY(i));
    const depth=curve(positions.getZ(i));
    const pleat=.012*Math.sin(20*u+3*v)*Math.pow(Math.abs(v),4);
    positions.setXYZ(i,width*.5*u*(.91+.13*v*v),height*.5*v*(.94+.1*u*u),depth*(.136+pleat-.045*(u*u+v*v)));
  }
  geometry.computeVertexNormals();
  const item=part(flat,geometry,m,x,y,z);
  item.rotation.set(-.23,angle,tilt,'YXZ');
}

export function bedspread(m,x,z,w,d,h,drop,side) {
  const cloth=new T.PlaneGeometry(w,d,46,76);
  const {position,uv}=cloth.attributes;
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i)*2-1, v=uv.getY(i)*2-1;
    const fall=Math.max(0,Math.abs(v)-.76)/.24;
    const ripple=.012*Math.sin(13*u+v*3)+.006*Math.sin(27*v-6*u);
    const edge=fall*(.021*Math.sin(22*u)+.018*Math.cos(9*u+7*v));
    const depth=v*d/2-Math.sign(v)*fall*fall*.137+edge;
    position.setXYZ(i,u*w*.5,depth,ripple-drop*fall*fall+.045*Math.exp(-80*(u*side-.8)**2));
  }
  cloth.computeVertexNormals();
  const sheet=m.clone();
  sheet.side=T.DoubleSide;
  part(flat,cloth,sheet,x,h,z).rotation.x=-Math.PI/2;
}
