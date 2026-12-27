import * as T from 'three';
import {seconds} from './fountain.js';
import {surface,part,mat,shadow} from './model.js';
const [leaves,bark]=await Promise.all(['leaves','bark'].map(surface));
leaves.anisotropy=1;
const trunk=mat(0xfff3dd,bark);
const leaf=new T.MeshStandardMaterial({map:leaves,side:T.DoubleSide,alphaTest:.32});
leaf.color.multiplyScalar(1.47);
leaf.emissive.setRGB(.009,.015,.003);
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
      const radius=1.18+.48*Math.cos(i*52+x);
      const joint=fork.clone().add(new T.Vector3(Math.cos(a)*radius,1.04+i*(.237+.057*Math.sin(x)),Math.sin(a)*radius));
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
  rows.forEach((row,i)=>{
    canopy.setMatrixAt(i,row);
    const tone=.5+.5*Math.sin(i*4.7+row.elements[12]);
    const exposure=T.MathUtils.clamp(.22+.24*(row.elements[13]-2.35),.28,1.17);
    canopy.setColorAt(i,new T.Color(.56+.49*tone,.75+.31*tone,.55+.43*tone).multiplyScalar(exposure));
  });
  breeze(leaf,.041);
  canopy.castShadow=canopy.receiveShadow=true;
  return canopy;
}

function breeze(material,strength) {
  material.customProgramCacheKey=()=>`breeze-${strength}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.gardenTime=seconds;
    shader.vertexShader='uniform float gardenTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float phase=dot(root,vec2(.84,.56))+gardenTime*1.45;
      transformed.x+=uv.x*${strength}*(sin(phase)+.38*sin(phase*2.8));
      `);
  };
}

// One shared tuft. Each blade bends along a quadratic arc, tapering to
// a sunlit tip. Vary height, angle and colour across the planting beds.
export function ornamentalGrass(sites) {
  const vertices=[],colors=[],uv=[],indices=[];
  for(let i=0;i<26;i++){
    const a=i*2.39996, dx=Math.cos(a),dz=Math.sin(a);
    const reach=.07+.18*(i/26);
    const height=.48-.22*i/26+.095*Math.sin(7*i);
    const offset=vertices.length/3;
    for(let j=0;j<=4;j++){
      const t=j/4,r=reach*(.24+t*t);
      const width=.012*(1-t)+.001;
      for(const side of [-1,1]){
        vertices.push(dx*r-side*dz*width,height*t*(1.48-.48*t),dz*r+side*dx*width);
        colors.push(.032+t*t*.37,.072+t*.41,.016+t*t*.107);
        uv.push(t,(side+1)/2);
      }
      if(j){
        const n=offset+j*2;
        indices.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
  }
  const shape=new T.BufferGeometry();
  for(const [name,values,size] of [['position',vertices,3],['color',colors,3],['uv',uv,2]])
    shape.setAttribute(name,new T.Float32BufferAttribute(values,size));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.94});
  breeze(material,.033);
  const tufts=new T.InstancedMesh(shape,material,sites.length);
  sites.forEach(([x,z,y=.862],i)=>{
    const s=.79+.27*Math.sin(i*2.81+x);
    const m=new T.Matrix4().makeRotationY(i*1.33);
    m.scale(new T.Vector3(1.1,s,1.1)).setPosition(x,y,z);
    tufts.setMatrixAt(i,m);
  });
  tufts.receiveShadow=true;
  return tufts;
}
