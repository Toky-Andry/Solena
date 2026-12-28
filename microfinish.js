import * as T from 'three';

// One seamless height field per surface family. Store the slopes in RG
// and the roughness variation in B. Mip filtering fades subpixel detail.
const profiles={
  walnut:['grain',6,8,.115,.076],deck:['grain',8,5,.15,.086],
  calacatta:['stone',8,8,.035,.046],pavers:['stone',12,12,.21,.10],
  flax:['weave',5,5,.16,.08]
};
const maps=new Map();
function detailMap(kind){
  if(maps.has(kind))return maps.get(kind);
  const n=128,data=new Uint8Array(n*n*4),heights=new Float32Array(n*n);
  let state=57341;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*Math.PI*2/n,v=y*Math.PI*2/n;
    const noise=random()-.5;
    let h=noise*.52-(random()<.036?.57:0);
    if(kind==='grain')h=.22*Math.sin(27*v+1.1*Math.sin(2*u+v))+.12*Math.cos(48*v+Math.sin(u*3))+.15*noise;
    if(kind==='weave')h=.31*Math.cos(16*u)*Math.cos(16*v)+.12*(Math.cos(32*u)+Math.cos(32*v))+.095*noise;
    heights[y*n+x]=h;
  }
  const at=(x,y)=>heights[((y+n)%n)*n+(x+n)%n];
  const pack=v=>Math.round(255*T.MathUtils.clamp(.5+.5*v,0,1));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=4*(y*n+x);
    data[j]=pack(at(x-1,y)-at(x+1,y));
    data[j+1]=pack(at(x,y-1)-at(x,y+1));
    data[j+2]=pack(-at(x,y)*1.7);
    data[j+3]=255;
  }
  const texture=new T.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.needsUpdate=true;
  maps.set(kind,texture);
  return texture;
}
export function microfinish(shader,material){
  const profile=profiles[material.userData.finish];
  if(!profile || !material.normalMap)return;
  const [kind,x,y,slope,roughness]=profile;
  shader.uniforms.surfaceDetail={value:detailMap(kind)};
  shader.uniforms.relief={value:new T.Vector4(x,y,slope,roughness)};
  shader.fragmentShader=`uniform sampler2D surfaceDetail;
    uniform vec4 relief;
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    #ifdef USE_NORMALMAP_TANGENTSPACE
      vec3 grain=texture2D(surfaceDetail,vNormalMapUv*relief.xy).rgb*2.-1.;
      float weight=1.-smoothstep(1.2,5.8,-vViewPosition.z);
      normal=normalize(normal+tbn*vec3(grain.xy*(weight*relief.z),0.));
      roughnessFactor=clamp(roughnessFactor+grain.b*relief.w*weight,.065,1.);
    #endif
  `);
}
