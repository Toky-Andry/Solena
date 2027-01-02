import * as T from 'three';
import {surface,part,box,mat,shadow,batch,light,sunset,night} from './model.js';
import {finish,model} from './library.js';
import {seconds} from './fountain.js';

export const centreZ=26.95, islandRadius=1.78;
const [stone,olive,wood,courtPavers,skyAccess,bermuda,grassBase]=await Promise.all([
  surface('stone'),model('olea'),finish('olive',0xffffff,1,1),finish('pavers',0xfff6e9,1,1,.89),
  surface('groundshade'),surface('bermuda'),surface('grass')
]);
for(const tex of [wood.map,wood.normalMap,wood.roughnessMap,bermuda])tex.flipY=false;
wood.vertexColors=true;
wood.normalScale.setScalar(.83);
skyAccess.colorSpace=T.NoColorSpace;
skyAccess.wrapS=skyAccess.wrapT=T.ClampToEdgeWrapping;
courtPavers.color.multiplyScalar(2.42);
const rim=mat(0xeadac3,stone,.68);
const trim=mat(0x87603d,null,.42,.57);

// Cycles integrated only the sky hemisphere. Leave the moving sun and
// the evening lamps alone. Use world coordinates across paving seams.
export function groundShade(m){
  const pbr=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-ground';
  m.onBeforeCompile=(shader,renderer)=>{
    pbr(shader,renderer);
    shader.uniforms.skyAccess={value:skyAccess};
    shader.vertexShader='varying vec2 groundUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 groundPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        groundPoint=instanceMatrix*groundPoint;
      #endif
      groundUV=.5+(modelMatrix*groundPoint).xz*vec2(1.,-1.)/72.;
      #include <project_vertex>
    `);
    shader.fragmentShader='uniform sampler2D skyAccess; varying vec2 groundUV;\n'+shader.fragmentShader.replace(
      '#include <aomap_fragment>',`
        #include <aomap_fragment>
        float skyFactor=texture2D(skyAccess,groundUV).r;
        reflectedLight.indirectDiffuse*=mix(.24,1.,skyFactor*skyFactor);
        reflectedLight.indirectSpecular*=skyFactor;
      `);
  };
}
groundShade(courtPavers);

// Use the grass scan for soil, moss and microrelief. Sample the finer
// leaf litter at a different angle and scale to break up repetition.
export function lawnFinish(m){
  m.color.setHex(0x93b268);
  m.normalScale.setScalar(.51);
  m.customProgramCacheKey=()=>'lawn';
  m.onBeforeCompile=shader=>{
    shader.uniforms.grassBase={value:grassBase};
    shader.fragmentShader='uniform sampler2D grassBase;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vMapUv*1.86;
      vec3 litter=texture2D(grassBase,mat2(.71,.32,-.32,.71)*p).rgb;
      float cut=sin(2.32*p.x-.63*p.y+.17*sin(.31*p.y));
      float dry=.5+.24*sin(dot(p,vec2(.64,.32)))+.26*cos(dot(p,vec2(.31,-.67)));
      dry=clamp(dry*.72+.28*smoothstep(.05,.31,litter.g),0.,1.);
      float detail=dot(diffuseColor.rgb,vec3(.35,.54,.11));
      vec3 turf=mix(vec3(.49,1.06,.31),vec3(.82,1.07,.33),dry);
      float value=max(.021,detail*.75+dot(litter,vec3(.19,.42,.09))-.019);
      value*=.87+.12*dry+.094*sin(.72*p.x+.37*p.y+1.6*dry);
      diffuseColor.rgb=mix(diffuseColor.rgb,turf*value,.79)*(1.+.044*cut);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor*=.79+.18*dry+.03*cut;
    `);
  };
  groundShade(m);
}

function paving(group,r0,r1,y,material){
  const g=new T.RingGeometry(r0,r1,80);
  g.rotateX(-Math.PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,p.getX(i)/2.45,p.getZ(i)/2.45);
  part(group,g,material,0,y,centreZ);
}

function oliveTree(group){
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
        #if NUM_DIR_LIGHTS > 0
          vec3 sunDir=directionalLights[0].direction;
          float through=max(0.,-dot(normal,sunDir));
          float rim=max(0.,-dot(normalize(vViewPosition),sunDir));
          outgoingLight+=diffuseColor.rgb*vec3(.92,1.,.52)*directionalLights[0].color
            *through*outer*(.035+.15*rim*rim);
        #endif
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
  const m=new T.MeshLambertMaterial({map:bermuda,alphaTest:.32,vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=>'mown-grass';
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float range=distance(cameraPosition,instanceMatrix[3].xyz);
      transformed.y*=1.-smoothstep(8.,14.,range);
    `);
    // Both sides receive the same sky fill, so leaning blades do not turn
    // into rows of black dashes when the visitor walks into the sun.
    // Dark borders in the alpha atlas bleed into subpixel mip levels.
    // Match the ground's albedo there, retaining individual tips up close.
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 tip=min(diffuseColor.rgb*vec3(1.1,1.67,.84),vec3(.24,.31,.13));
      diffuseColor.rgb=vec3(.078,.136,.046)+.43*tip;
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `);
  };
  groundShade(m);
  const grass=olive.getObjectByName('Gazon').geometry;
  const normals=grass.attributes.normal;
  for(let j=0;j<normals.count;j++){
    normals.setXYZ(j,normals.getX(j)*.31,.94,normals.getZ(j)*.31);
  }
  const lawn=new T.InstancedMesh(grass,m,points.length);
  const obj=new T.Object3D();
  points.forEach(([x,z],i)=>{
    obj.position.set(x,.755,z);
    obj.rotation.y=(i%4)*Math.PI/2+.09*Math.sin(i*7.24);
    obj.scale.set(1,.72+.25*Math.cos(i*4.2),1);
    obj.updateMatrix();
    lawn.setMatrixAt(i,obj.matrix);
    const tint=.77+.10*Math.sin(.6*x+.3*z)+.08*Math.cos(.32*x-.5*z);
    lawn.setColorAt(i,new T.Color(tint,.96*tint,.92*tint));
  });
  lawn.name='Bermuda';
  lawn.receiveShadow=true;
  group.add(lawn);
  // Retain the original buffers for the Blender export. Refresh the GPU
  // subset only on crossing a 4 m cell. All excluded tips have faded out.
  const matrices=lawn.instanceMatrix.array.slice(),colors=lawn.instanceColor.array.slice();
  lawn.computeBoundingSphere();
  let cx,cz;
  return (x,y,z)=>{
    lawn.visible=y<14.755 && Math.hypot(x,z)<49;
    if(!lawn.visible)return;
    const a=4*Math.round(x/4),b=4*Math.round(z/4);
    if(cx===a && cz===b)return;
    cx=a;cz=b;
    let n=0;
    for(let i=0;i<points.length;i++){
      const [px,pz]=points[i];
      if((px-a)**2+(pz-b)**2>17**2)continue;
      for(let j=0;j<16;j++)lawn.instanceMatrix.array[n*16+j]=matrices[i*16+j];
      for(let j=0;j<3;j++)lawn.instanceColor.array[n*3+j]=colors[i*3+j];
      n++;
    }
    lawn.count=n;
    lawn.instanceMatrix.needsUpdate=lawn.instanceColor.needsUpdate=true;
  };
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
    grass(x,y,z);
  };
}
