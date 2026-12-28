import * as T from 'three';
import {seconds} from './fountain.js';

// World-space gusts pass through nearby crowns in sequence. Rotate only the
// displacement into view space so differently oriented trees lean together.
export function wind(shader,kind){
  shader.uniforms.windTime=seconds;
  const distant=kind==='forest'||kind==='top';
  if(!distant){
    // Expand some crowns and taper others around the same anchored trunk.
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 site=instanceMatrix[3].xz;
      float crown=smoothstep(1.42,4.6,position.y);
      float shape=sin(dot(site,vec2(1.33,.73)));
      transformed.xz*=1.+shape*(crown-.26)*.29;
      transformed.x+=crown*.22*shape;
      transformed.y+=crown*.13*sin(position.x*1.7+site.y);
    `);
  }
  const deform=`
    vec2 root=instanceMatrix[3].xz;
    float phase=windTime*1.48-dot(root,vec2(.29,.15));
    float gust=sin(phase)+.44*sin(phase*.53+1.3);
    gust*=.72+.28*sin(phase*.27+root.x*.21);
    float bend=${distant?
      (kind==='top'?'.52*length(instanceMatrix[1].xyz)':'max(0.,(position.y+.36)*length(instanceMatrix[1].xyz))'):
      'max(0.,position.y-.54)'};
    vec2 shift=vec2(.91,.39)*gust*bend*bend*${distant?'.0016':'.0036'};
    ${kind==='leaves'?`
      float flutter=sin(windTime*5.3+position.z*3.1+position.x*2.2+phase);
      shift+=vec2(.004,.006)*flutter*bend;`:''}
    mvPosition.xyz+=(mat3(viewMatrix)*vec3(shift.x,0.,shift.y));
  `;
  const project=T.ShaderChunk.project_vertex.replace('gl_Position =',deform+'\ngl_Position =');
  shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <project_vertex>',project);
}

// The upper hem stays pinned to the track. Bias movement into the room
// to keep the fabric in front of the glass.
export function billow(shader,side){
  shader.uniforms.clothTime=seconds;
  shader.vertexShader='uniform float clothTime;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
      #include <begin_vertex>
      float freeHem=(1.-uv.y)*(1.-uv.y);
      float wave=sin(1.67*clothTime+position.x*2.7+uv.y*3.);
      float ripple=sin(2.48*clothTime+uv.x*8.-uv.y*4.);
      transformed.z-=${side}*freeHem*(.072+.049*wave+.019*ripple);
      transformed.x+=freeHem*(.029*wave+.009*ripple);
      transformed.y+=freeHem*.006*(1.+wave);`);
}
