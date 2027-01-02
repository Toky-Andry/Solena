import {conifers} from './conifers.js';
import {wind} from './wind.js';
import * as T from 'three';
import {seconds} from './fountain.js';
import {surface,shadow} from './model.js';
import {model} from './library.js';

const [specimen,bark,twig,barkNormal,twigNormal,leaf,leafNormal,leafArm,barkArm,twigArm]=await Promise.all([
  model('canopy'),...['bark','twig','barknormal','twignormal','leaf','leafnormal','leafarm','barkarm','twigarm'].map(surface)
]);
for(const map of [bark,twig,barkNormal,twigNormal,leaf,leafNormal,leafArm,barkArm,twigArm]){
  map.flipY=false;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=2;
  if(![bark,twig,leaf].includes(map))map.colorSpace=T.NoColorSpace;
}
const timber=(map,normalMap,arm)=>new T.MeshStandardMaterial({map,normalMap,
  normalScale:new T.Vector2(.88,.88),roughnessMap:arm,roughness:.96,aoMap:arm,aoMapIntensity:.75});
const foliage=new T.MeshStandardMaterial({map:leaf,normalMap:leafNormal,normalScale:new T.Vector2(.46,.46),
  roughnessMap:leafArm,roughness:.9,aoMap:leafArm,aoMapIntensity:.46,vertexColors:true,side:T.DoubleSide});
const finishes={trunk:timber(bark,barkNormal,barkArm),branches:timber(twig,twigNormal,twigArm),foliage};
for(const material of Object.values(finishes)){
  const kind=material===foliage?'leaves':'timber';
  material.customProgramCacheKey=()=>kind;
  material.onBeforeCompile=shader=>{
    wind(shader,kind);
    if(kind==='leaves'){
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        // The thin leaf transmits warm light when seen against the sun.
        #if NUM_DIR_LIGHTS > 0
          float backlight=clamp(dot(normalize(-vViewPosition),directionalLights[0].direction),0.,1.);
          float incidence=max(0.,-dot(normal,directionalLights[0].direction));
          float rim=backlight*backlight*(.12+.88*incidence);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*vec3(.31,.24,.085)*rim;
        #endif
      `);
    }
  };
}

// Axis endpoints and half widths on the original leaf atlas (512-unit grid).
const blades=[[94,95,22,137,17],[209,293,138,300,17],[208,349,151,368,12],
  [105,172,36,199,16],[363,145,416,94,16],[346,181,295,156,13],[363,84,375,29,12]];
const source=specimen.getObjectByName('foliage').geometry;
// Local shelter from leaves overhead. Accumulate once for all three LODs.
// A compact grid keeps nearby shoots together without per-frame ray tests.
function canopyLight(p){
  const density=new Float32Array(32*32*32);
  const cell=x=>Math.max(1,Math.min(30,Math.floor(16+4*x)));
  const index=i=>cell(p.getX(i))+32*cell(p.getZ(i))+1024*cell(p.getY(i)-3);
  for(let i=2;i<p.count;i+=5)density[index(i)]++;
  for(let i=density.length-1025;i>=0;i--)density[i]+=.82*density[i+1024];
  const light=new Float32Array(p.count/5);
  for(let i=0;i<light.length;i++){
    const j=index(i*5+2);
    const cover=density[j]+.36*(density[j+1]+density[j-1]+density[j+32]+density[j-32]);
    light[i]=.62+.58*Math.exp(-.024*cover);
  }
  return light;
}
const shelter=canopyLight(source.attributes.position);
function crown(count,scale,detailed){
  const pos=[],colors=[],uv=[],indices=[];
  const p=source.attributes.position,c=source.attributes.color;
  for(let i=0;i<count;i++){
    const first=i*5,mid=first+2,a=pos.length/3;
    const [x,y,u,v,width]=blades[i%blades.length];
    const rx=u-x,ry=v-y,k=width/Math.hypot(rx,ry);
    const cluster=Math.sin(3.12*p.getX(mid)+1.44*p.getZ(mid)+p.getY(mid)*2.55);
    const exposure=T.MathUtils.smoothstep(p.getY(mid),1.7,4.1);
    const shade=.49+.56*exposure+.18*Math.min(1,Math.hypot(p.getX(mid),p.getZ(mid))*.47);
    const tint=(.82+.12*Math.sin(i*4.37)+.14*cluster)*shade;
    const light=Math.min(5.3,1.3+c.getY(mid)*10.8)*tint*shelter[i];
    const roll=.83*Math.sin(i*2.37);
    const curl=.52+.43*Math.sin(i*1.34);
    const bias=.16*Math.cos(3.72*i);
    const size=scale*(1.03+.13*Math.sin(i*7.23));
    function vertex(t,w,bend){
      const mix=(attr)=>((1-t)*attr(first)+t*attr(first+4)+w*.5*(attr(first+3)-attr(first+1)));
      const coord=j=>{
        const f=n=>p.getComponent(n,j);
        return f(mid)+(mix(f)-f(mid))*size;
      };
      pos.push(coord(0),coord(1)+size*(bend*curl+w*.042*roll+.023*t*t*bias),coord(2));
      uv.push((x+t*rx-w*ry*k)/512,(y+t*ry+w*rx*k)/512);
      const l=light*(.77+.35*t-.066*Math.abs(w))*(1.+bias);
      // Copper tips, cooler shaded leaves, and a few mature ochre leaves.
      const mature=i%37===0;
      colors.push(l*(mature?1.78:.91+.22*exposure+.12*cluster),
        l*(mature?.87:1.1),l*(1.03-.22*exposure));
    }
    vertex(0,0,0);
    if(detailed){
      for(const t of [.34,.68]){
        vertex(t,-.94,.003);vertex(t,0,.021);vertex(t,.94,.004);
      }
      vertex(1,0,-.015);
      for(const j of [0,1,2,0,2,3,1,4,2,2,4,5,2,5,6,2,6,3,4,7,5,5,7,6])indices.push(a+j);
    }else{
      vertex(.47,-1,0);vertex(.47,1,.011);vertex(1,0,-.012);
      indices.push(a,a+1,a+2,a+1,a+3,a+2);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
const crowns=[crown(7300,1,true),crown(3100,1.64,false),crown(1160,2.53,false)];
export function grove(group,grounds,sites){
  sites=conifers(group,grounds,sites,finishes.trunk);
  for(const name of ['trunk','branches','foliage']){
    const leaves=name==='foliage';
    const row=new T.InstancedMesh(leaves?crowns[0]:specimen.getObjectByName(name).geometry,finishes[name],sites.length);
    row.userData.tree=true;
    if(leaves)row.userData.crowns=crowns;
    row.castShadow=row.receiveShadow=true;
    sites.forEach(([x,z],i)=>{
      // Stable variation per planting site. Keep wood and leaves registered
      // across all detail levels, including when reflected in the pond.
      const seed=2.17*x+.83*z;
      const age=.5+.5*Math.sin(seed);
      const spread=.94+.44*age;
      const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(
        .057*Math.cos(seed*2),x*1.33+z,.071*Math.sin(seed*3),'YXZ'));
      transform.scale(new T.Vector3(spread,1.06+.28*age+.12*Math.cos(z),
        spread*(1+.18*Math.sin(x*3.6))));
      row.setMatrixAt(i,transform.setPosition(x,.74,z));
      if(leaves){
        const hue=.5+.5*Math.sin(i*6.72+x);
        row.setColorAt(i,new T.Color(.67+.4*hue,.76+.19*hue,1.22-.41*hue));
        shadow(grounds,x,z,1.34,1.21,.781);
      }
    });
    group.add(row);
  }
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
  // A few straw-coloured seed heads on fine arching stems. The wind
  // deforms these through the same UV ramp as the blades, in one batch.
  for(let i=0;i<5;i++){
    const a=2.4*i,dx=Math.cos(a),dz=Math.sin(a),h=.56+.12*Math.cos(i*4);
    const base=vertices.length/3;
    for(const [j,[t,w]] of [[0,.003],[.76,.003],[.83,.014],[.96,.009],[1,.001]].entries()){
      const r=.19*t*t+.03;
      for(const s of [-1,1]){
        vertices.push(dx*r-s*dz*w,h*t,dz*r+s*dx*w);
        colors.push(...(j<2?[.19,.235,.064]:[.68,.51,.22]));
        uv.push(t,(s+1)/2);
      }
      if(j){const n=base+2*j;indices.push(n-2,n-1,n,n,n-1,n+1)}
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
    const moisture=.5+.5*Math.cos(.64*x+.87*z);
    const s=.63+.21*Math.sin(i*2.81+x)+.33*moisture;
    tufts.setColorAt(i,new T.Color(1.19-.42*moisture,.91+.12*moisture,.72+.28*moisture));
    const m=new T.Matrix4().makeRotationY(i*1.33);
    m.scale(new T.Vector3(1.1,s,1.1)).setPosition(x,y,z);
    tufts.setMatrixAt(i,m);
  });
  tufts.receiveShadow=true;
  return tufts;
}
