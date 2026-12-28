import * as T from 'three';
import {flat,part,linen} from './model.js';

const drape=linen.clone();
drape.name='drape';
drape.vertexColors=true;
drape.map=linen.map.clone();
drape.map.repeat.set(1.7,6);
drape.bumpMap=drape.map;
drape.bumpScale=.0016;
drape.side=T.DoubleSide;

export function curtain(x,z) {
  const folds=new T.PlaneGeometry(.65,2.92,52,12);
  const {position,uv}=folds.attributes;
  const tones=[];
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i),v=uv.getY(i);
    const angle=u*36+.48*Math.sin(4*v+u*5);
    // Preserve the baked folds and UV bounds. Double the cloth at each hem.
    const hem=(u<.035 || u>.965 || v<.025 || v>.95)?.78:1;
    const tone=hem*(.88+.12*Math.sin(angle)*Math.sign(z));
    tones.push(tone,tone,tone);
    position.setX(i,position.getX(i)*(1.11-v*.2));
    position.setZ(i,.075*Math.sin(angle)+.012*Math.sin(2*angle)+.022*(1-v));
  }
  folds.computeVertexNormals();
  folds.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  part(flat,folds,drape,x+.265,1.48,z);
}

// Pinch the edges and leave the centre full, with slight folds near the seams.
export function cushion(m,x,y,z,angle,width=.54,height=.5,tilt=.13,parent=flat) {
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
  const item=part(parent,geometry,m,x,y,z);
  item.rotation.set(-.23,angle,tilt,'YXZ');
  const outline=Array.from({length:64},(_,i)=>{
    const u=curve(Math.cos(i*Math.PI/32)),v=curve(Math.sin(i*Math.PI/32));
    return new T.Vector3(width*.5*u*(.91+.13*v*v),height*.5*v*(.94+.1*u*u),0);
  });
  const welt=new T.TubeGeometry(new T.CatmullRomCurve3(outline,true),72,.0045,5,true);
  part(parent,welt,m,x,y,z).rotation.copy(item.rotation);
}

export function bedspread(m,x,z,w,d,h,drop,side,parent=flat) {
  // Wrap the foot and long edges over the mattress, leaving the corners loose.
  const runner=w<1;
  const cloth=new T.PlaneGeometry(w,d,64,94);
  const {position,uv}=cloth.attributes;
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i)*2-1, v=uv.getY(i)*2-1;
    const along=u*side;
    const foot=Math.max(0,(-along-.72)/.28);
    const fall=Math.max(0,(Math.abs(v)-.73)/.27);
    const pleat=Math.sin(19*v+along*3)+.42*Math.sin(43*v-along*6);
    const ripple=.012*Math.sin(13*u+v*3)+.008*Math.sin(27*v-6*u)+.008*pleat;
    const edge=fall*(.029*Math.sin(22*u)+.019*Math.cos(9*u+7*v));
    const reach=u*w*.5-side*foot*(runner?.75:.29)*(1-.6*foot+.06*pleat);
    const depth=v*d/2-Math.sign(v)*fall*fall*.137+edge;
    const sag=Math.hypot(fall*fall,foot*foot);
    const hem=Math.exp(-1600*(Math.abs(v)-.96)**2);
    const roll=Math.exp(-54*(along-.8)**2);
    position.setXYZ(i,reach,depth,ripple-drop*sag+.061*roll+.008*hem);

  }
  cloth.computeVertexNormals();
  const sheet=m.clone();
  // Keep UVs normalized for the light atlas. Tile only the fabric maps.
  for(const key of ['map','bumpMap','normalMap','roughnessMap']) {
    if(!sheet[key]) continue;
    sheet[key]=sheet[key].clone();
    sheet[key].repeat.multiply(new T.Vector2(2*w,2*d));
  }
  sheet.side=T.DoubleSide;
  part(parent,cloth,sheet,x,h,z).rotation.x=-Math.PI/2;
}
