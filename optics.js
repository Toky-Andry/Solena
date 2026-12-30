import * as T from 'three';
import {night,sunset} from './model.js';

// Extract and blur highlights at one fifth resolution per axis,
// then combine the soft halo and the colour grade in one screen pass.
export function optics(renderer){
  const indoor={value:0};
  const size=new T.Vector2(),step={value:new T.Vector2()};
  const color=new T.WebGLRenderTarget(1,1);
  color.texture.colorSpace=T.SRGBColorSpace;
  const bright=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const halo=bright.clone();
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),null);
  quad.frustumCulled=false;
  const pass=fragmentShader=>new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{indoor,night,sunset,stepUV:step,sceneColor:{value:color.texture},glow:{value:bright.texture},halo:{value:halo.texture}},
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord;
      uniform vec2 stepUV;
      uniform sampler2D sceneColor,glow,halo;
      uniform float night,sunset,indoor;
    `+fragmentShader
  });
  const extract=pass(`
    vec3 highlight(vec2 offset){
      vec3 c=texture2D(sceneColor,coord+offset*stepUV).rgb;
      float peak=max(c.r,max(c.g,c.b));
      return c*smoothstep(.69-night*.21-.09*indoor,.99,peak);
    }
    void main(){
      gl_FragColor=vec4(.25*(highlight(vec2(.25,.25))+highlight(vec2(.25,-.25))+
        highlight(vec2(-.25,.25))+highlight(vec2(-.25,-.25))),1.);
    }`);
  // Bilinear filtering combines adjacent taps. The final full-resolution
  // pass only reads the scene and one prefiltered bloom sample.
  const blur=pass(`
    void main(){
      vec2 d=stepUV*1.45;
      vec3 b=texture2D(glow,coord).rgb*.2;
      b+=.13*(texture2D(glow,coord+vec2(d.x,0.)).rgb+texture2D(glow,coord-vec2(d.x,0.)).rgb+
              texture2D(glow,coord+vec2(0.,d.y)).rgb+texture2D(glow,coord-vec2(0.,d.y)).rgb);
      b+=.07*(texture2D(glow,coord+d).rgb+texture2D(glow,coord-d).rgb+
              texture2D(glow,coord+d*vec2(1.,-1.)).rgb+texture2D(glow,coord+d*vec2(-1.,1.)).rgb);
      gl_FragColor=vec4(b,1.);
    }`);
  const finish=pass(`
    void main(){
      vec3 c=texture2D(sceneColor,coord).rgb;
      vec3 bloom=texture2D(halo,coord).rgb;
      float l=dot(c,vec3(.2126,.7152,.0722));
      // Keep foliage hue variations in the midtones and soften the
      // transition to white on bright stone and sunlit glazing.
      c=mix(vec3(l),c,1.015-.092*smoothstep(.45,.92,l));
      c*=mix(vec3(.968,.995,1.044),vec3(1.038,1.008,.956),smoothstep(.035,.56,l));
      c*=mix(vec3(1.),vec3(.966,1.022,1.09),indoor);
      c+=bloom*(.068+.093*night+.041*sunset+.047*indoor);
      c+=vec3(.001,.002,.004)*indoor*(1.-smoothstep(.02,.26,l));
      // A restrained split tone preserves neutral stone in the midrange.
      float shade=1.-smoothstep(.0,.23,l);
      c*=mix(vec3(1.),vec3(.91,1.015,1.072),shade*(1.-night));
      c+=c*(.114-.083*night)*(c-.165)*(1.-c);
      vec3 peak=max(vec3(0.),c-.76);
      c-=peak*peak*.86;
      vec2 p=coord-.5;
      c*=1.-.17*dot(p,p);
      gl_FragColor=vec4(max(c,vec3(0.)),1.);
      #include <colorspace_fragment>
    }`);
  return {
    begin(inside=false){
      indoor.value=+inside;
      renderer.getDrawingBufferSize(size);
      color.setSize(size.x,size.y);
      bright.setSize(Math.ceil(size.x/5),Math.ceil(size.y/5));
      halo.setSize(bright.width,bright.height);
      step.value.set(1/bright.width,1/bright.height);
      renderer.setRenderTarget(color);
    },
    end(){
      quad.material=extract;
      renderer.setRenderTarget(bright);
      renderer.render(quad,camera);
      quad.material=blur;
      renderer.setRenderTarget(halo);
      renderer.render(quad,camera);
      quad.material=finish;
      renderer.setRenderTarget(null);
      renderer.render(quad,camera);
    },
    dispose(){
      quad.geometry.dispose();extract.dispose();blur.dispose();finish.dispose();halo.dispose();bright.dispose();color.dispose();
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
