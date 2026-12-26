import * as T from 'three';
import {marina,surface} from './model.js';

// Use the same horizon for the views through the windows and their reflections.
export function glazing(interior=null) {
  const rail=!interior;
  return new T.ShaderMaterial({
    uniforms:{sky:{value:marina},room:{value:interior || marina}},
    transparent:rail,depthWrite:!rail,side:rail?T.DoubleSide:T.FrontSide,
    vertexShader:`varying vec3 point;
      varying vec3 face;
      varying vec2 coord;
      void main(){
        coord=uv;
        point=(modelMatrix*vec4(position,1.)).xyz;
        face=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`varying vec3 point;
      varying vec3 face;
      varying vec2 coord;
      uniform sampler2D sky;
      uniform sampler2D room;
      void main(){
        vec3 eye=normalize(point-cameraPosition);
        vec3 n=normalize(face);
        vec3 ray=reflect(eye,n);
        float grazing=pow(1.-abs(dot(eye,n)),3.);
        vec2 lookup=vec2(atan(ray.x,-ray.z)/1.7+.20,clamp(.5+asin(ray.y)*1.12,.01,.99));
        vec3 reflection=texture2D(sky,lookup).rgb*vec3(.80,.94,1.);
        ${rail ? `
          gl_FragColor=vec4(reflection,.105+.46*grazing);
        `:`
          vec3 interior=texture2D(room,coord).rgb;
          float shade=smoothstep(0.,.38,1.-coord.y);
          vec3 color=mix(interior*(.56+.73*shade),reflection,.105+.46*grazing);
          gl_FragColor=vec4(color,1.);
        `}
        #include <colorspace_fragment>
      }`
  });
}
export const windows=(await Promise.all(['lounge','sunset','night','dining'].map(surface))).map(glazing);

