// Box-projected reflection probes, captured from the five furnished rooms.
// The ray hits the room boundary before we project it into the capture.
export const reflectionShader=`
uniform sampler2D probes;
varying vec3 localPoint;
vec3 sampleRoom(vec3 p,vec3 ray,float blur) {
  vec3 center,lo,hi;
  float row;
  if(p.z>-.26) {
    bool kitchen=p.x>1.25;
    center=kitchen?vec3(4.45,1.43,2.16):vec3(-2.91,1.38,1.4);
    lo=vec3(-7.35,0.,-.21);
    hi=vec3(7.35,2.96,5.01);
    row=kitchen?1.:0.;
  } else {
    bool bath=abs(p.x)<1.95;
    center=bath?vec3(0.,1.48,-2.65):vec3(sign(p.x)*4.25,1.52,-2.65);
    lo=vec3(bath?-1.78:(p.x<0.?-7.33:2.04),0.,-5.);
    hi=vec3(bath?1.78:(p.x<0.?-2.:7.33),2.95,-.30);
    row=bath?2.:(p.x<0.?3.:4.);
  }
  p=clamp(p,lo+.01,hi-.01);
  vec3 dist=(mix(lo,hi,step(0.,ray))-p)/(ray+vec3(.000001));
  vec3 dir=p+ray*min(dist.x,min(dist.y,dist.z))-center;
  vec3 size=abs(dir);
  float face;
  vec2 uv;
  if(size.x>=size.y && size.x>=size.z){
    face=dir.x>0.?0.:1.;
    uv=vec2(sign(dir.x)*dir.z,dir.y)/size.x;
  }else if(size.y>size.z){
    face=dir.y>0.?2.:3.;
    uv=vec2(-dir.x,-sign(dir.y)*dir.z)/size.y;
  }else{
    face=dir.z>0.?4.:5.;
    uv=vec2(-sign(dir.z)*dir.x,dir.y)/size.z;
  }
  uv=clamp(.5+uv*.48284,.032,.968);
  return textureLod(probes,(vec2(face,4.-row)+uv)/vec2(6.,5.),blur).rgb;
}
`;

export function addReflections(shader,texture,mode) {
  shader.uniforms.probes=texture;
  shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;'
  );
  const reflection=mode==='screen' ? `
    vec3 ray=reflect(normalize(vViewPosition*-1.),normal);
    vec3 image=sampleRoom(localPoint,inverseTransformDirection(ray,viewMatrix),1.2);
    outgoingLight=outgoingLight*.42+image*vec3(.031,.042,.062);
  ` : mode==='marble' ? `
    // The polished face reflects the room. Veins break up its polish,
    // especially where the observer looks almost parallel to the slab.
    vec3 view=normalize(vViewPosition);
    vec3 ray=inverseTransformDirection(reflect(-view,normal),viewMatrix);
    float rough=clamp(roughnessFactor+.17*(.54-dot(diffuseColor.rgb,vec3(.27,.62,.11))),.095,.57);
    float fresnel=.047+.79*pow(1.-clamp(abs(dot(view,normal)),0.,1.),5.);
    vec3 reflected=sampleRoom(localPoint,ray,clamp(rough*6.8-.25,.15,3.3));
    outgoingLight=mix(outgoingLight,reflected*vec3(1.03,1.01,.98),fresnel*(1.-.65*rough));
  ` : `
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
    vec3 image=sampleRoom(localPoint,inverseTransformDirection(ray,viewMatrix),clamp(roughnessFactor*10.-.5,0.,3.5));
    ${mode==='mirror' ? 'outgoingLight=mix(outgoingLight,image,.96);' : `
      vec3 tint=mix(vec3(.052),diffuseColor.rgb,metalnessFactor);
      outgoingLight+=image*(tint+grazing*.27)*(1.2-roughnessFactor);
    `}
  `;
  shader.fragmentShader=reflectionShader+shader.fragmentShader.replace(
    '#include <opaque_fragment>',reflection+'\n#include <opaque_fragment>'
  );
}
