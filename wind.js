import * as T from 'three';
import {seconds} from './fountain.js';

// World-space gusts pass through nearby crowns in sequence. Rotate only the
// displacement into view space so differently oriented trees lean together.
export function wind(shader,kind){
  shader.uniforms.windTime=seconds;
  const distant=kind==='forest'||kind==='top';
  const deform=`
    vec2 root=${distant?'instanceMatrix[3].xz':'modelMatrix[3].xz'};
    float phase=windTime*1.48-dot(root,vec2(.29,.15));
    float gust=sin(phase)+.44*sin(phase*.53+1.3);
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
