import * as T from 'three';
import {solar,night,sunset,alps,horizonGLSL} from './model.js';

export const seconds={value:0};
// The two pools share a material. Local coordinates place each splash
// directly under its jet, even after the landscape meshes are batched.
export const pool=new T.ShaderMaterial({
  uniforms:{waterMirror:{value:null},reflectedSide:{value:0},solar,night,sunset,sky:{value:alps},time:seconds},
  vertexShader:`
    varying vec3 point;
    void main(){
      point=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`${horizonGLSL}
    uniform sampler2D sky,waterMirror;
    uniform float reflectedSide;
    uniform float time;
    varying vec3 point;
    void main(){
      vec2 p=point.xz-sign(point.x)*vec2(26.1,-4.9);
      float t=time;
      vec2 slope=vec2(sin(dot(p,vec2(13.,8.))+t*2.),
                       cos(dot(p,vec2(7.,21.))-t*2.3))*.017;
      float foam=0.;
      for(int i=-1;i<=1;i++){
        vec2 q=p-vec2(0.,float(i)*1.9);
        float d=length(q);
        float a=atan(q.y,q.x+.0001);
        float r=d-.42-.054*sin(a*7.+t*2.)-.028*cos(a*17.-t*3.);
        float phase=34.*r-t*6.+sin(a*4.);
        slope+=q/max(.01,d)*sin(phase)*.097*exp(-abs(r)*2.6);
        foam+=exp(-abs(r)*15.)*(.26+.14*sin(31.*a+phase)+.1*sin(13.*a-t));
      }
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      vec3 eye=normalize(cameraPosition-point);
      vec3 ray=reflect(-eye,n);
      vec3 skyColor=dusk(texture2D(sky,horizonUV(ray)).rgb,ray);
      if(sign(point.x)==reflectedSide){
        vec2 uv=clamp(.5+p/vec2(5.22,6.44)+slope*.14,.002,.998);
        vec3 reflected=texture2D(waterMirror,uv).rgb;
        skyColor=mix(skyColor,reflected,.9);
      }
      float fresnel=.154+.78*pow(1.-clamp(dot(eye,n),0.,1.),3.);
      vec2 tile=abs(fract((p+slope*.6)*7.)-.5);
      float grout=smoothstep(.46,.5,max(tile.x,tile.y));
      float caustic=pow(.5+.25*sin(29.*p.x+slope.y*82.)+.25*cos(19.*p.y+slope.x*72.),4.);
      vec3 base=vec3(.017,.245,.255)*(.68+caustic*.59+grout*.27);
      float edge=min(2.61-abs(p.x),3.22-abs(p.y));
      vec3 color=mix(base,skyColor,fresnel)+vec3(.72,.93,1.)*foam;
      if(night>0.){
        float lamps=exp(-1.8*abs(p.x)-2.4*abs(mod(p.y+.95,1.9)-.95));
        color=mix(color,color*vec3(.12,.36,.56)+vec3(.015,.34,.48)*lamps,night);
      }
      gl_FragColor=vec4(color*(.59+.41*smoothstep(.0,.28,edge)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
});
