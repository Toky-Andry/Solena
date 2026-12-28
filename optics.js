import * as T from 'three';
import {night,sunset} from './model.js';

// A compact two-pass bloom. Extract highlights at one fifth resolution,
// then combine the soft halo and the colour grade in one screen pass.
export function optics(renderer){
  const size=new T.Vector2(),step={value:new T.Vector2()};
  const color=new T.WebGLRenderTarget(1,1);
  color.texture.colorSpace=T.SRGBColorSpace;
  const bright=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),null);
  quad.frustumCulled=false;
  const pass=fragmentShader=>new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{night,sunset,stepUV:step,sceneColor:{value:color.texture},glow:{value:bright.texture}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform vec2 stepUV;
      uniform sampler2D sceneColor,glow;
      uniform float night,sunset;
    `+fragmentShader
  });
  const extract=pass(`
    vec3 highlight(vec2 offset){
      vec3 c=texture2D(sceneColor,coord+offset*stepUV).rgb;
      return c*smoothstep(.68-night*.24,.99,max(c.r,max(c.g,c.b)));
    }
    void main(){
      gl_FragColor=vec4(.25*(highlight(vec2(.25,.25))+highlight(vec2(.25,-.25))+
        highlight(vec2(-.25,.25))+highlight(vec2(-.25,-.25))),1.);
    }`);
  const finish=pass(`
    void main(){
      vec3 c=texture2D(sceneColor,coord).rgb;
      vec3 bloom=vec3(0.);
      for(int i=0;i<8;i++){
        float a=float(i)*2.39996;
        bloom+=texture2D(glow,coord+stepUV*vec2(cos(a),sin(a))*(.62+.35*float(i))).rgb;
      }
      c+=bloom*(.008+.013*night+.006*sunset);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c=mix(vec3(l),c,.974);
      c*=mix(vec3(.976,1.,1.035),vec3(1.033,1.007,.959),smoothstep(.045,.55,l));
      vec2 p=coord-.5;
      c*=1.-.22*dot(p,p);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`);
  return {
    begin(){
      renderer.getDrawingBufferSize(size);
      color.setSize(size.x,size.y);
      bright.setSize(Math.ceil(size.x/5),Math.ceil(size.y/5));
      step.value.set(1/bright.width,1/bright.height);
      renderer.setRenderTarget(color);
    },
    end(){
      quad.material=extract;
      renderer.setRenderTarget(bright);
      renderer.render(quad,camera);
      quad.material=finish;
      renderer.setRenderTarget(null);
      renderer.render(quad,camera);
    },
    dispose(){
      quad.geometry.dispose();extract.dispose();finish.dispose();bright.dispose();color.dispose();
    }
  };
}

// Integrate a short scattering cone inside each luminaire's bounding box.
// The beams share a single instanced draw call per lighting group.
export function beams(group,sites,exterior=false){
  const material=new T.ShaderMaterial({
    uniforms:{night,sunset,exterior:{value:+exterior}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.BackSide,
    vertexShader:`varying vec3 localEye,point;
      void main(){
        mat4 model=modelMatrix*instanceMatrix;
        localEye=(inverse(model)*vec4(cameraPosition,1.)).xyz;
        point=position;
        gl_Position=projectionMatrix*viewMatrix*model*vec4(position,1.);
      }`,
    fragmentShader:`varying vec3 localEye,point;
      uniform float night,sunset,exterior;
      void main(){
        vec3 ray=normalize(point-localEye);
        vec3 span=(point+.5*sign(ray))/(ray+vec3(.000001));
        float len=min(length(point-localEye),min(span.x,min(span.y,span.z)));
        float density=0.;
        for(int i=0;i<8;i++){
          vec3 p=point-ray*(float(i)+.5)*len*.125;
          float h=.5-p.y;
          density+=(1.-smoothstep(.0,.085+.4*h,length(p.xz)))*(1.-h)*(1.-h);
        }
        float strength=mix(.38,.72*night+.23*sunset,exterior);
        gl_FragColor=vec4(vec3(1.,.66,.31),density*len*.125*strength);
      }`
  });
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,sites.length);
  sites.forEach(([x,y,z,w,h],i)=>mesh.setMatrixAt(i,new T.Matrix4().makeScale(w,h,w).setPosition(x,y-h/2,z)));
  group.add(mesh);
  return mesh;
}
