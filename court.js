import * as T from 'three';
import {surface,part,box,mat,shadow,batch,light,sunset,night} from './model.js';
import {finish,model} from './library.js';
import {seconds} from './fountain.js';

export const centreZ=26.95, islandRadius=1.78;
const [stone,olive,bark,barkNormal,courtPavers]=await Promise.all([
  surface('stone'),model('olea'),surface('bark'),surface('barknormal'),finish('pavers',0xfff6e9,1,1,.89)
]);
barkNormal.colorSpace=T.NoColorSpace;
courtPavers.color.multiplyScalar(2.42);
const rim=mat(0xeadac3,stone,.68);
const trim=mat(0x87603d,null,.42,.57);

// Mowing direction, local soil and broad patches are independent of the
// repeated PBR detail. Keep texture derivatives across the whole lawn.
export function lawnFinish(m){
  m.color.setHex(0x89b55e);
  m.normalScale.setScalar(.6);
  const pbr=m.onBeforeCompile;
  m.customProgramCacheKey=()=>'lawn';
  m.onBeforeCompile=(shader,renderer)=>{
    pbr(shader,renderer);
    shader.vertexShader='varying vec2 lawnXZ;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlawnXZ=position.xz;');
    shader.fragmentShader='varying vec2 lawnXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=lawnXZ;
      float cut=sin(2.32*p.x+.63*p.y+.17*sin(.31*p.y));
      float dry=.5+.24*sin(dot(p,vec2(.64,.32)))+.26*cos(dot(p,vec2(.31,-.67)));
      float detail=dot(diffuseColor.rgb,vec3(.35,.54,.11));
      vec3 turf=mix(vec3(.57,1.12,.29),vec3(.92,1.12,.31),dry);
      diffuseColor.rgb=mix(diffuseColor.rgb,turf*(.033+detail*1.34),.73);
      diffuseColor.rgb*=1.+.06*cut+.04*sin(dot(p,vec2(4.1,2.7)));
    `);
  };
}

function paving(group,r0,r1,y,material){
  const g=new T.RingGeometry(r0,r1,80);
  g.rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)/2.45,p.getZ(i)/2.45);
  part(group,g,material,0,y,centreZ);
}

function oliveTree(group){
  const wood=new T.MeshStandardMaterial({map:bark,normalMap:barkNormal,
    normalScale:new T.Vector2(.86,.86),roughness:.87,vertexColors:true});
  // A pair of warm ground spots grazes the furrows of the olive's bark.
  wood.customProgramCacheKey=()=>'olive-bark';
  wood.onBeforeCompile=shader=>{
    shader.uniforms.gold=sunset;
    shader.uniforms.dark=night;
    shader.vertexShader='varying vec3 stem;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nstem=position;');
    shader.fragmentShader='uniform float gold,dark; varying vec3 stem;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        float spot=1.-smoothstep(.16,2.4,stem.y);
        float side=.22+.78*abs(dot(normalize(stem.xz+vec2(.001)),vec2(.88,-.475)));
        outgoingLight+=diffuseColor.rgb*vec3(3.1,1.53,.52)*spot*side*(.74*gold+dark);
        #include <opaque_fragment>`);
  };
  const base=.95;
  const tree=part(group,olive.getObjectByName('Tronc').geometry,wood,0,base,centreZ);
  tree.castShadow=tree.receiveShadow=true;
  const leaves=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide});
  leaves.customProgramCacheKey=()=>'olive-tree';
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.breeze=seconds;
    shader.uniforms.gold=sunset;
    shader.uniforms.dark=night;
    shader.vertexShader='uniform float breeze; varying float outer;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 anchor=instanceMatrix[3].xyz;
        outer=smoothstep(1.8,5.1,anchor.y)*.58+.42*smoothstep(.3,2.85,length(anchor.xz));
        float motion=sin(1.81*breeze+anchor.x+.46*anchor.z)+.27*sin(breeze*5.2+position.z*5.);
        transformed.x+=motion*.059*position.y;
      `);
    shader.fragmentShader='uniform float gold,dark; varying float outer;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=mix(vec3(.44,.54,.47),vec3(1.12,1.08,.96),outer);
        if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.29,.175),.34);
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*vec3(.44,.215,.044)*(.28*gold+dark)*(1.-outer);
        #include <opaque_fragment>
      `);
  };
  const shoots=olive.children.filter(o=>o.name.startsWith('Olea'));
  const crown=new T.InstancedMesh(shoots[0].geometry,leaves,shoots.length);
  for(const [i,shoot] of shoots.entries()){
    shoot.updateMatrix();
    crown.setMatrixAt(i,shoot.matrix);
    const tint=.5+.5*Math.sin(i*2.4);
    crown.setColorAt(i,new T.Color(.87+.28*tint,.96+.08*tint,1.1-.25*tint));
  }
  crown.position.set(0,base,centreZ);
  crown.castShadow=crown.receiveShadow=true;
  group.add(crown);
  return crown;
}

// Individual tips are visible only at walking height. All patches use one
// mesh from the Blender export. No alpha cards or per-blade draw calls.
function lawnBlades(group){
  const points=[];
  for(let i=-32;i<32;i++)for(let j=-22;j<31;j++){
    const x=i+.5,z=j+.5,u=Math.abs(x),v=Math.abs(z);
    if(v>23){
      if(u>24 || Math.hypot(x,z-centreZ)<5.95 || (u<4.9 && z>29))continue;
      if(u<13 && z>29)continue;
    }else{
      if(u<13 && v<11.5 || u<2 || Math.abs(u-21.5)<1.9 || Math.abs(u-30.8)<1.88 ||
         Math.abs(v-18)<1.81 || Math.abs(v-10)<1.83 || v<1.45 || v>19.35 && v<21.46 ||
         (v>12 && v<16.8 && u<20) || (u>12 && u<20 && v<8.94) ||
         (u>22 && u<30 && v<9.1) || u>28)continue;
    }
    points.push([x,z]);
  }
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=>'mown-grass';
  m.onBeforeCompile=shader=>{
    // Both sides receive the same sky fill, so leaning blades do not turn
    // into rows of black dashes when the visitor walks into the sun.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `);
  };
  const grass=olive.getObjectByName('Gazon').geometry;
  // A cut lawn receives diffuse sky on both sides of each short blade.
  const normals=grass.attributes.normal;
  for(let j=0;j<normals.count;j++){
    normals.setXYZ(j,normals.getX(j)*.31,.94,normals.getZ(j)*.31);
  }
  const lawn=new T.InstancedMesh(grass,m,points.length);
  const obj=new T.Object3D();
  points.forEach(([x,z],i)=>{
    obj.position.set(x,.755,z);
    obj.rotation.y=.26*Math.sin(.28*z)+.27*Math.sin(i*7.24);
    obj.scale.set(1,.72+.25*Math.cos(i*4.2),1);
    obj.updateMatrix();
    lawn.setMatrixAt(i,obj.matrix);
    const tint=.77+.10*Math.sin(.6*x+.3*z)+.08*Math.cos(.32*x-.5*z);
    lawn.setColorAt(i,new T.Color(tint,.96*tint,.92*tint));
  });
  lawn.receiveShadow=true;
  group.add(lawn);
  return lawn;
}

export function createCourt(site){
  const beds=new T.Group();
  // A continuous open throat connects the existing drive to the crossing.
  part(beds,new T.CylinderGeometry(5.54,5.54,.072,80,1,true),rim,0,.759,centreZ);
  paving(beds,0,5.32,.791,courtPavers);
  paving(beds,5.32,5.40,.793,trim);
  paving(beds,5.40,5.54,.795,rim);
  const flowerbed=part(beds,new T.CylinderGeometry(islandRadius,islandRadius+.035,.225,72),
    rim,0,.884,centreZ);
  flowerbed.castShadow=true;
  paving(beds,1.65,1.795,1.005,trim);
  paving(beds,0,1.65,1.006,mat(0x513d2a));
  for(let j=0;j<9;j++){
    const angle=j*Math.PI*2/9;
    box(beds,light,1.47*Math.cos(angle),1.022,centreZ+1.47*Math.sin(angle),.107,.043,.092);
  }
  for(const sign of [-1,1]){
    shadow(beds,sign*5.22,30.14,2.26,2.45,.763);
    shadow(beds,sign*12.08,30.14,2.22,2.22,.763);
    shadow(beds,sign*8.65,30.12,10.7,1.53,.762);
  }
  shadow(beds,-.49,centreZ-.29,7.8,6.9,.8);
  shadow(beds,0,centreZ,4.85,4.6,.803);
  shadow(beds,0,centreZ,2.26,2.26,1.011);
  batch(beds);
  for(const o of beds.children)o.receiveShadow=true;
  site.add(beds);
  const tree=oliveTree(site),grass=lawnBlades(site);
  // One copy of each midrib and a reduced number of complete leaves
  // for the distant camera. Preserve all shoot transforms and colours.
  const full=tree.geometry,lightweight=full.clone(),idx=full.index.array,keep=[];
  for(let j=0;j<idx.length;j+=3){
    // olea.py emits 8 twig vertices followed by 24 five-vertex leaves.
    const vertex=idx[j]%128;
    if(vertex<8 || Math.floor((vertex-8)/5)%3===0)keep.push(idx[j],idx[j+1],idx[j+2]);
  }
  lightweight.setIndex(keep);
  return (y,x,z)=>{
    const range=Math.hypot(x,y-3,z-centreZ);
    tree.geometry=range>24?lightweight:full;
    grass.visible=y<10 && Math.hypot(x,z)<44;
  };
}
