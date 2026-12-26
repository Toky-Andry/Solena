import * as T from 'three';
import {surface,part,mat,shadow} from './model.js';
const [leaves,bark]=await Promise.all(['leaves','bark'].map(surface));
const trunk=mat(0xfff3dd,bark);
const leaf=new T.MeshStandardMaterial({map:leaves,side:T.DoubleSide,alphaTest:.32});
leaf.color.multiplyScalar(1.65);
leaf.emissive.setRGB(.021,.036,.008);
const blade=new T.PlaneGeometry(1,.58,3,2);
const {position,uv}=blade.attributes;
for(let i=0;i<position.count;i++) {
  const u=uv.getX(i);
  position.setXYZ(i,u,Math.sin(u*Math.PI)*.14-.14*u,position.getY(i));
  if(u<.25 && uv.getY(i)<.33) uv.setY(i,.34);
}
blade.computeVertexNormals();

export function grove(group,sites) {
  const rows=[];
  function limb(a,b,r1,r2) {
    const shape=new T.CylinderGeometry(r2,r1,a.distanceTo(b),9);
    const middle=a.clone().lerp(b,.5);
    part(group,shape,trunk,...middle.toArray()).quaternion.setFromUnitVectors(
      new T.Vector3(0,1,0),b.clone().sub(a).normalize()
    );
  }
  for(const [x,z] of sites) {
    const root=new T.Vector3(x,.75,z);
    const fork=root.clone().add(new T.Vector3(.12,1.64,.07));
    limb(root,fork,.207,.107);
    shadow(group,x,z,5,4,.78);
    for(let i=0;i<9;i++) {
      const a=i*2.4+x;
      const radius=1.12+.46*Math.cos(i*52);
      const joint=fork.clone().add(new T.Vector3(Math.cos(a)*radius,.92+i*.205,Math.sin(a)*radius));
      limb(fork,joint,.083,.032);
      for(let j=0;j<6;j++) {
        const theta=a+.58*j-1.5;
        const tip=joint.clone().add(new T.Vector3(Math.cos(theta)*.91,.7*Math.sin(j*7+i),Math.sin(theta)*.91));
        limb(joint,tip,.034,.009);
        for(let k=0;k<13;k++) {
          const stem=joint.clone().lerp(tip,.15+.07*k);
          const angle=theta+Math.sin(k*13.7+j)*1.94;
          const transform=new T.Matrix4().makeRotationFromEuler(
            new T.Euler(k*.61,angle,.13+.89*Math.cos(k*2.2+i),'YZX')
          );
          const s=.72+.24*Math.sin(k*13+i);
          transform.scale(new T.Vector3(s,s,s)).setPosition(stem);
          rows.push(transform);
        }
      }
    }
  }
  const canopy=new T.InstancedMesh(blade,leaf,rows.length);
  rows.forEach((row,i)=>canopy.setMatrixAt(i,row));
  canopy.castShadow=canopy.receiveShadow=true;
  return canopy;
}
