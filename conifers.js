import * as T from 'three';
import {wind} from './wind.js';
import {surface,shadow} from './model.js';

const sprays=await surface('needles');
sprays.wrapS=sprays.wrapT=T.ClampToEdgeWrapping;
sprays.anisotropy=2;
const up=new T.Vector3(0,1,0);
function geometry(){
  const pos=[],uv=[],tints=[],index=[];
  return {
    vertex(v,u,t,c){
      pos.push(v.x,v.y,v.z);
      uv.push(u,t);
      if(c)tints.push(c.r,c.g,c.b);
      return pos.length/3-1;
    },
    index,
    finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      if(tints.length)g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
      g.setIndex(index);
      g.computeVertexNormals();
      return g;
    }
  };
}
function limb(mesh,a,b,r,s,n=5){
  const axis=b.clone().sub(a).normalize();
  const side=new T.Vector3(1,0,0).cross(axis).normalize();
  for(let i=0;i<=n;i++){
    const d=side.clone().applyAxisAngle(axis,2*Math.PI*i/n);
    const k=mesh.vertex(a.clone().addScaledVector(d,r),i/n,a.y);
    mesh.vertex(b.clone().addScaledVector(d,s),i/n,b.y);
    if(i)mesh.index.push(k-2,k,k-1,k,k+1,k-1);
  }
}

// Golden-angle branching. Keep branch endpoints identical at all distances.
function specimen(pine){
  const wood=geometry(),levels=[geometry(),geometry(),geometry()];
  const count=pine?34:104;
  const point=(r,y,a)=>new T.Vector3(r*Math.cos(a),y,r*Math.sin(a));
  limb(wood,new T.Vector3(),point(0,pine?5.4:7,0),pine?.25:.145,.025,10);
  for(let i=0;i<count;i++){
    const t=i/count,a=i*2.39996+.22*Math.sin(i*51),jitter=Math.sin(i*78.3);
    const taper=pine?1:1-.86*T.MathUtils.smoothstep(t,.62,1);
    const length=pine?(.56+2.28*Math.sqrt(1-t)):(.22+.54*Math.sin(Math.PI*(.28+.72*t)));
    const r=length*(.88+.18*jitter)*taper;
    const y=pine?2.6+2.57*t+.112*jitter:.43+t*6.24;
    const root=point(0,y,0);
    const elbow=point(.46*r,y+(pine?.37+.18*jitter:.16),a+.22);
    const tip=point(r,pine?4.96+1.05*t+.29*jitter:y+.54,a);
    limb(wood,root,elbow,pine?.085:.035,pine?.057:.022);
    limb(wood,elbow,tip,pine?.057:.022,.009);
    // Overlapping folded sprays radiate from each bough. Lower levels
    // widen the surviving sprays to maintain foliage coverage.
    for(let j=0;j<(pine?154:52);j++){
      const q=(j*.618034)%1,b=j*2.39996+a;
      const reach=(pine?.94:.32)*Math.sqrt(q)*taper;
      const base=elbow.clone().lerp(tip,.14+.86*((j*.4237)%1));
      if(pine && j%6===0){
        // Secondary limbs break up the bare underside of the umbrella.
        base.lerp(root,.45);
        limb(wood,base,base.clone().add(point(reach*.98,.23,b)),.018,.004,3);
      }
      base.add(point(reach*.54,.15*Math.sin(j*17),b));
      const axis=point(reach,pine?.39-.32*q+.2*Math.sin(7*b):.38+.18*q+.12*Math.cos(4*b),b);
      const color=new T.Color(pine?0xacc295:0x91ad87)
        .multiplyScalar((.61+.59*t+.26*jitter)*(.85+.38*Math.sin(42*j)));
      levels.forEach((mesh,lod)=>{
        if(j%[1,3,9][lod])return;
        const half=(pine?.179:.089*taper)*[1,1.84,3.55][lod];
        const side=point(half,.33*half*Math.cos(j),b+Math.PI/2);
        const mid=base.clone().addScaledVector(axis,.54);
        const k=mesh.vertex(base,.5,0,color.clone().multiplyScalar(.47));
        mesh.vertex(mid.clone().sub(side),0,.5,color);
        mesh.vertex(mid.clone().addScaledVector(up,.065),.5,.5,color);
        mesh.vertex(mid.add(side),1,.5,color);
        mesh.vertex(base.clone().add(axis),.5,1,color.clone().multiplyScalar(1.52));
        mesh.index.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
      });
    }
  }
  return [wood.finish(),levels.map(g=>g.finish())];
}

export function conifers(group,grounds,sites,bark){
  const needles=new T.MeshLambertMaterial({map:sprays,alphaTest:.32,vertexColors:true,side:T.DoubleSide});
  needles.customProgramCacheKey=()=>'needles';
  needles.onBeforeCompile=shader=>wind(shader,'leaves');
  for(const pine of [true,false]){
    const columns=pine?[25.5,18.34,28.24]:[16.8,24.77,17.96,14];
    const selected=sites.filter(([x])=>columns.includes(Math.abs(x)));
    sites=sites.filter(([x])=>!columns.includes(Math.abs(x)));
    if(!selected.length)continue;
    const [wood,levels]=specimen(pine);
    for(const foliage of [false,true]){
      const row=new T.InstancedMesh(foliage?levels[0]:wood,foliage?needles:bark,selected.length);
      row.userData.tree=true;
      if(foliage)row.userData.crowns=levels;
      row.castShadow=row.receiveShadow=true;
      selected.forEach(([x,z],i)=>{
        const scale=.95+.16*Math.sin(2*x+z);
        row.setMatrixAt(i,new T.Matrix4().makeRotationY(z).scale(
          new T.Vector3(scale,1+.13*Math.sin(z),scale)).setPosition(x,.74,z));
        if(foliage){
          row.setColorAt(i,new T.Color(scale,1,1.85-scale));
          shadow(grounds,x,z,pine?5.6:2.1,pine?5:2,.777);
          shadow(grounds,x,z,1.23,1.16,.781);
        }
      });
      group.add(row);
    }
  }
  return sites;
}
