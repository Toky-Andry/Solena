import * as T from 'three';
import {reflectionShader} from './reflections.js';
import {night,alps,horizonGLSL,surface,flat} from './model.js';

// Use the same horizon for the views through the windows and their reflections.
export function glazing(interior=null) {
  const rail=!interior;
  return new T.ShaderMaterial({
    uniforms:{night,sky:{value:alps},room:{value:interior || alps}},
    forceSinglePass:true,transparent:rail,depthWrite:!rail,side:rail?T.DoubleSide:T.FrontSide,
    vertexShader:`varying vec3 point;
      varying vec3 face;
      varying vec2 coord;
      void main(){
        coord=uv;
        point=(modelMatrix*vec4(position,1.)).xyz;
        face=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`${horizonGLSL}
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
        vec3 reflection=texture2D(sky,lookup).rgb*vec3(.83,.95,1.);
        float glint=pow(max(dot(ray,normalize(vec3(.5,.35,1.))),0.),380.);
        reflection*=mix(vec3(1.),vec3(.02,.064,.16),night);
        reflection+=(1.-night)*vec3(1.,.71,.38)*glint*2.2;
        ${rail ? `
          gl_FragColor=vec4(reflection,.078+.68*grazing);
        `:`
          vec3 interior=texture2D(room,coord).rgb;
          float shade=smoothstep(0.,.54,1.-coord.y);
          float edge=min(coord.x,1.-coord.x);
          float reveal=.71+.29*smoothstep(0.,.088,edge);
          reflection*=mix(vec3(.46,.41,.36),vec3(.91,.98,1.),shade);
          vec3 color=reveal*mix(interior*(.43+.77*shade),reflection,.26+.57*grazing);
          if(night>.5){
            float id=floor(point.y/3.35)*17.+floor((point.x+point.z+12.)/3.);
            float lamp=fract(sin(id*3.172)*583.23);
            vec3 warmth=mix(vec3(1.,.54,.24),vec3(1.,.85,.56),lamp);
            vec3 litRoom=interior*warmth*(.13+smoothstep(.17,.32,lamp)*2.18);
            color=reveal*mix(litRoom*(.54+.74*shade),reflection,.09+.54*grazing);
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
    uniforms:{night,sky:{value:alps},probes,origin:{value:flat.position}},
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
    fragmentShader:reflectionShader+horizonGLSL+`
      uniform sampler2D sky;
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
          color=sampleRoom(localPoint,ray,.26);
          reflectance=mix(reflectance,1.,night*.27);
        }else{
          vec2 uv=horizonUV(ray);
          color=texture2D(sky,vec2(uv.x,clamp(uv.y,.01,.99))).rgb*mix(vec3(1.),vec3(.02,.064,.16),night);
        }
        vec2 edge=min(coord,1.-coord);
        float rim=1.-smoothstep(0.,.004,min(edge.x,edge.y));
        gl_FragColor=vec4(color*vec3(.91,.98,1.)+vec3(.065,.15,.16)*rim,
                          min(.91,reflectance+.24*rim));
        #include <colorspace_fragment>
      }`
  });
}
