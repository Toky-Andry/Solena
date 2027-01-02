import * as T from 'three';
import {forestView} from './estate.js';
import {reflectionShader} from './reflections.js';
import {solar,night,sunset,alps,horizonGLSL,surface,flat} from './model.js';

// The garden is static at building scale. Capture it once, then correct
// reflections per pane against a cylinder through the nearest tree line.
const landscape={value:null};
export function captureLandscape(renderer,estate){
  const target=new T.WebGLCubeRenderTarget(window.phoneFiles?256:512,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.25,330,target);
  probe.position.set(0,11,0);
  const scene=new T.Scene(),parent=estate.parent;
  scene.add(new T.HemisphereLight(0xfff9fa,0xffe4c6,1.42),estate);
  const sun=new T.DirectionalLight(0xffedca,1.8);
  sun.position.copy(solar.value);
  scene.add(sun);
  const alpha=renderer.getClearAlpha(),shadows=renderer.shadowMap.enabled;
  renderer.shadowMap.enabled=false;
  renderer.setClearAlpha(0);
  try{probe.update(renderer,scene);}
  finally{
    renderer.setClearAlpha(alpha);
    renderer.shadowMap.enabled=shadows;
    parent.add(estate);
  }
  landscape.value=target.texture;
  return ()=>{landscape.value=null;target.dispose();};
}
const reflectedGarden=`
  uniform samplerCube garden;
  vec3 viewGarden(vec3 skyLight,vec3 p,vec3 r){
    float horizontal=max(.001,dot(r.xz,r.xz));
    float offset=dot(p.xz,r.xz);
    float t=(sqrt(max(0.,offset*offset+horizontal*(46.*46.-dot(p.xz,p.xz))))-offset)/horizontal;
    vec4 sampleColor=textureCube(garden,p-vec3(0.,11.,0.)+t*r);
    return mix(skyLight,sampleColor.rgb*mix(vec3(1.),vec3(.49,.55,.69),sunset),sampleColor.a*.86);
  }
`;
// Use the same horizon for the views through the windows and their reflections.
export function glazing(interior=null) {
  const rail=!interior;
  return new T.ShaderMaterial({
    uniforms:{garden:landscape,solar,night,sunset,sky:{value:alps},room:{value:interior || alps}},
    forceSinglePass:true,transparent:rail,depthWrite:!rail,side:rail?T.DoubleSide:T.FrontSide,
    vertexShader:`varying vec3 point;
      varying vec3 face;
      varying vec2 coord;
      void main(){
        coord=uv;
        mat4 frame=modelMatrix;
        #ifdef USE_INSTANCING
          frame*=instanceMatrix;
        #endif
        point=(frame*vec4(position,1.)).xyz;
        face=normalize(mat3(frame)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`${horizonGLSL}
    ${reflectedGarden}
varying vec3 point;
      varying vec3 face;
      varying vec2 coord;
      uniform sampler2D sky;
      uniform sampler2D room;
      void main(){
        vec3 eye=normalize(point-cameraPosition);
        vec3 n=normalize(face);
        vec3 ray=reflect(eye,n);
        float grazing=pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.);
        vec2 lookup=horizonUV(ray);
        vec3 reflection=viewGarden(dusk(radiance(sky,lookup),ray),point,ray)*vec3(.84,.96,1.);
        float glint=pow(max(dot(ray,solar),0.),380.);
        reflection*=mix(vec3(1.),vec3(.02,.064,.16),night);
        reflection+=(1.-night)*vec3(1.,.71,.38)*glint*2.2;
        ${rail ? `
          // Two glass-air interfaces and the slightly green polished edge.
          float edge=1.-smoothstep(.0,.029,min(coord.y,1.-coord.y));
          float f=.052+.83*grazing;
          vec3 pane=mix(reflection,vec3(.11,.27,.23)*(.84-.7*night),edge*.29);
          gl_FragColor=vec4(pane,2.*f/(1.+f)+edge*.038);
        `:`
          // A shallow recess behind each pane moves against the reflection
          // on the front surface. Both faces use their own local right vector.
          vec2 sight=vec2(dot(eye.xz,vec2(n.z,-n.x)),eye.y);
          vec2 insideUV=.5+(coord-.5)*.79+.102*sight;
          vec3 interior=texture2D(room,insideUV).rgb*mix(vec3(1.),vec3(1.27,.938,.69),sunset);
          // Thin mullion shadow on the liner, filtered over the pixel footprint.
          float bead=abs(coord.x-.5+.038*sight.x);
          float footprint=max(.005,fwidth(coord.x));
          interior*=1.-.23*(1.-smoothstep(.004,.009+footprint,bead))*
            (1.-smoothstep(.012,.08,footprint));
          float shade=smoothstep(0.,.54,1.-coord.y);
          // The recess under each lintel shades the upper part of the pane.
          float lintel=1.-smoothstep(.0,.13,1.-coord.y);
          interior*=1.-.35*lintel;
          float edge=min(coord.x,1.-coord.x);
          float reveal=.62+.38*smoothstep(0.,.106,edge);
          reflection*=mix(vec3(.46,.41,.36),vec3(.91,.98,1.),shade);
          float softSky=smoothstep(-.24,.03,ray.y);
          vec3 color=reveal*mix(interior*(.39+.71*shade),reflection,.27+.109*softSky+.53*grazing);
          float lit=night+.41*sunset;
          if(lit>0.){
            float id=floor(point.y/3.35)*17.+floor((point.x+point.z+12.)/3.);
            float lamp=fract(sin(id*3.172)*583.23);
            vec3 warmth=mix(vec3(1.,.54,.24),vec3(1.,.85,.56),lamp);
            vec3 litRoom=interior*warmth*(.13+smoothstep(.17,.32,lamp)*2.18);
            color=mix(color,reveal*mix(litRoom*(.54+.74*shade),reflection,.09+.54*grazing),lit);
          }
          gl_FragColor=vec4(color,1.);
        `}
        #include <colorspace_fragment>
      }`
  });
}
export const windows=(await Promise.all(['lounge','sunset','night','dining'].map(surface))).map(glazing);

// The apartment moves between floors. Keep reflections in its local frame
// even when the individual sliders are moving along their tracks.
export function apartmentGlass(probes) {
  return new T.ShaderMaterial({
    uniforms:{garden:landscape,solar,night,sunset,sky:{value:alps},probes,live:{value:null},
      capturedEye:{value:new T.Vector3()},plane:{value:0},origin:{value:flat.position}},
    side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      uniform vec3 origin;
      varying vec3 localPoint;
      varying vec3 worldPoint;
      varying vec2 coord;
      void main(){
        coord=uv;
        worldPoint=(modelMatrix*vec4(position,1.)).xyz;
        localPoint=worldPoint-origin;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldPoint,1.);
      }`,
    fragmentShader:reflectionShader+horizonGLSL+reflectedGarden+`
      uniform sampler2D sky;
      uniform sampler2D live;
      uniform float plane;
      uniform vec3 capturedEye;
      varying vec3 worldPoint;
      varying vec2 coord;
      void main(){
        vec3 incident=normalize(worldPoint-cameraPosition);
        vec3 ray=incident*vec3(1.,1.,-1.);
        float grazing=pow(1.-abs(incident.z),5.);
        // Two air/glass interfaces. Room reflections dominate after sunset.
        float fresnel=.043+.957*grazing;
        float reflectance=2.*fresnel/(1.+fresnel);
        vec3 color;
        if(ray.z*localPoint.z<0.){
          if(plane*localPoint.z>0. && localPoint.y>=0. && localPoint.y<=3.){
            // Reproject the cached image between captures. Approximate
            // the depth of the reflected furniture, never the camera pose.
            float side=sign(plane);
            float d=max(.14,5.-side*cameraPosition.z);
            float prior=5.-side*capturedEye.z;
            vec2 offset=capturedEye.xy-worldPoint.xy+(prior/d)*(worldPoint.xy-cameraPosition.xy);
            vec2 hit=localPoint.xy+offset*(2.2/(prior+2.2));
            vec2 p=vec2(.5+side*hit.x/15.,hit.y/3.);
            vec2 edge=min(p,1.-p);
            float weight=abs(plane)*smoothstep(.001,.028,min(edge.x,edge.y));
            color=texture2D(live,p).rgb;
            if(weight<1.)color=mix(sampleRoom(localPoint,ray,.26),color,weight);
          }else{
            color=sampleRoom(localPoint,ray,.26);
          }
          reflectance=mix(reflectance,1.,night*.27);
        }else{
          vec2 uv=horizonUV(ray);
          color=viewGarden(dusk(radiance(sky,vec2(uv.x,clamp(uv.y,.01,.99))),ray),worldPoint,ray)*mix(vec3(1.),vec3(.02,.064,.16),night);
        }
        vec2 edge=min(coord,1.-coord);
        float rim=1.-smoothstep(0.,.004,min(edge.x,edge.y));
        gl_FragColor=vec4(color*vec3(.91,.98,1.)+vec3(.065,.15,.16)*rim,
                          min(.91,reflectance+.24*rim)*smoothstep(.14,1.36,abs(worldPoint.z-cameraPosition.z)));
        #include <colorspace_fragment>
      }`
  });
}

// A single off-axis camera covers all coplanar windows on the visible side.
// Clipping at the pane excludes the terrace between the virtual eye and room.
export function planarWindows(renderer,world,glass){
  const target=new T.WebGLRenderTarget(960,192,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const mirror=new T.PerspectiveCamera();
  const direction=new T.Vector3(),last=new T.Vector3(Infinity,0,0);
  const bounds=new T.Box3(),frustum=new T.Frustum(),matrix=new T.Matrix4();
  const uniforms=glass.uniforms;
  uniforms.live.value=target.texture;
  uniforms.capturedEye.value=last;
  let previous='',stamp=0,ready=false;
  return {
    // The linear render target uses different shader variants from the
    // canvas. Compile them ahead of the first window-facing arrival.
    prepare(){
      const saved=renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      try{
        renderer.compileAsync(world,mirror).then(()=>{ready=true;});
      }finally{renderer.setRenderTarget(saved);}
    },
    update(camera,enabled,mode){
      uniforms.plane.value=0;
      const eye=camera.position,base=flat.position.y;
      if(!ready || !enabled || Math.abs(eye.z)>4.87 || Math.abs(eye.x)>7.45) return;
      const side=eye.z<-.25?-1:1;
      // A wide frustum intersects a sliver of the bay even while walking
      // away from it. Reserve the mirror pass for a view towards the glass.
      const facing=camera.getWorldDirection(direction).z*side;
      if(facing<.12) return;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const z=5*side;
      bounds.min.set(-7.45,base,z-.12);
      bounds.max.set(7.45,base+3,z+.12);
      if(!frustum.intersectsBox(bounds)) return;
      const key=[side,base,mode].join('/');
      const now=performance.now();
      if(key!==previous || (last.distanceToSquared(eye)>.014 && now-stamp>92)){
        const x=side*eye.x,y=eye.y-base,d=5-side*eye.z;
        mirror.position.set(eye.x,eye.y,2*z-eye.z);
        mirror.rotation.y=side<0?Math.PI:0;
        mirror.near=d;
        mirror.far=65;
        mirror.projectionMatrix.makePerspective(-7.5-x,7.5-x,3-y,-y,d,65);
        mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
        const saved=renderer.getRenderTarget();
        glass.visible=false;
        renderer.setRenderTarget(target);
        forestView(mirror,renderer.shadowMap.needsUpdate);
        try{ renderer.render(world,mirror); }
        finally{renderer.setRenderTarget(saved);glass.visible=true;}
        previous=key;
        stamp=now;
        last.copy(eye);
      }
      uniforms.plane.value=side*T.MathUtils.smoothstep(facing,.12,.38);
    },
    dispose(){uniforms.live.value=null;target.dispose();}
  };
}
