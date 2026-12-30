import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const height = 3.35;
export const base = n => n * height + 1.5;
export const world = new T.Scene();
export const flat = new T.Group();
world.add(flat);

const loader = new T.TextureLoader();
const images=new Map();
function source(name){
  if(!images.has(name)){
    const path='assets/'+name+'.webp';
    images.set(name,loader.loadAsync(window.embedded?.[path] || path));
  }
  return images.get(name);
}
// Start decoding late dependencies while the scene graph is being built.
// A clone keeps each material's sampler and UV transform independent.
for(const name of ['indirect','moonlight','suitesday','suitesnight','grove','woodland','taiga','needles',
  'walnut','walnutnormal','walnutrough','pavers','deck','flax','bark','leaf']){
  source(name).catch(()=>{}); // surface() propagates failures to the loader UI.
}
export async function surface(name) {
  const map = (await source(name)).clone();
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export const [alps, oak, limestone, calacatta, fabric, onyx, elm, denim, painting, carpet] =
  await Promise.all(['alps','wood','stone','marble','wool','onyx','elm','denim','painting','rug'].map(surface));

export function tile(map,x,y) {
  const copy = map.clone();
  copy.repeat.set(x,y);
  return copy;
}
export const plain = color => new T.MeshBasicMaterial({color});
/** @param {T.Texture | null} [map] */
export function mat(color, map=null, roughness=.72, metalness=0) {
  const material=new T.MeshStandardMaterial({color,map,roughness,metalness});
  if(map) {
    material.bumpMap=map;
    material.bumpScale=roughness>.5 ? .0035 : .0006;
    if(map.source===onyx.source || map.source===calacatta.source){
      material.userData.stone=true;
      material.bumpScale=.00045;
    }
  }
  return material;
}
export const wood = mat(0xfff7eb,oak);
export const stone = mat(0xfff9f1,onyx);
export const marble = mat(0xfff9ee,calacatta,.23);
export const brass = mat(0xeebd79,null,.22,.78);
export const black = mat(0x241d19,null,.35,.16);
export const linen = mat(0xfffaf4,tile(fabric,2.8,2.8));
export const light = plain(0xffedbc);
export const glass = new T.MeshPhongMaterial({color:0x8bbace,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
const solids = new Map();
export function part(parent,geometry,material,x,y,z) {
  if (typeof material === 'number') {
    if (!solids.has(material)) solids.set(material,mat(material));
    material = solids.get(material);
  }
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
const cube = new T.BoxGeometry();
export function box(parent,m,x,y,z,w,h,d,r=0) {
  if (r) return part(parent,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
  const item = part(parent,cube,m,x,y,z);
  item.scale.set(w,h,d);
  return item;
}
const sphere = new T.SphereGeometry(1,16,12);
export function oval(parent,m,x,y,z,a,b=a,c=a) {
  const item = part(parent,sphere,m,x,y,z);
  item.scale.set(a,b,c);
  return item;
}
export function tube(parent,m,x,y,z,r,h,top=r) {
  return part(parent,new T.CylinderGeometry(top,r,h,28),m,x,y,z);
}
export function rod(parent,m,a,b,r) {
  const start = new T.Vector3(...a);
  const end = new T.Vector3(...b);
  const center = start.clone().lerp(end,.5);
  const item = tube(parent,m,...center.toArray(),r,start.distanceTo(end));
  item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize());
  return item;
}
// Merge static objects by material so the furniture and the facade use few draw calls.
export function batch(group,shadows=false) {
  const groups = new Map();
  for (const item of [...group.children]) {
    if (!item.isMesh) continue;
    item.updateMatrix();
    const geometry = item.geometry.index ? item.geometry.toNonIndexed() : item.geometry.clone();
    geometry.applyMatrix4(item.matrix);
    if (!groups.has(item.material)) groups.set(item.material,[]);
    groups.get(item.material).push(geometry);
    group.remove(item);
  }
  for (const [material,items] of groups) {
    const mesh = new T.Mesh(mergeGeometries(items),material);
    mesh.castShadow = shadows && !material.transparent && !material.isMeshBasicMaterial;
    mesh.receiveShadow = shadows;
    group.add(mesh);
  }
}

export function canvasMap(size,paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'),size);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const contact = new T.MeshBasicMaterial({transparent:true,depthWrite:false,
  map:canvasMap(128,(ctx,s)=>{
    const gradient = ctx.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,'#1b0b02ca');
    gradient.addColorStop(.55,'#250e0350');
    gradient.addColorStop(1,'#32150600');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,s,s);
  })
});
export function shadow(group,x,z,w,d,y=.012,angle=0) {
  part(group,new T.PlaneGeometry(w,d),contact,x,y,z).rotation.set(-Math.PI/2,0,angle);
}
export function plant(group,x,y,z,s=1) {
  tube(group,0xc5ae93,x,y+.21*s,z,.17*s,.42*s,.23*s);
  tube(group,0x382418,x,y+.425*s,z,.21*s,.012);
  for (let i=0;i<14;i++) {
    const angle = i*2.4;
    const reach = (.22+.16*Math.sin(i*7))*s;
    const top = (.78+.042*i)*s;
    const dx = Math.cos(angle)*reach;
    const dz = Math.sin(angle)*reach;
    rod(group,0x485826,[x,y+.4*s,z],[x+dx,y+top,z+dz],.008*s);
    const leaf = oval(group,[0x637536,0x324f23,0x819448][i%3],x+dx,y+top,z+dz,.105*s,.28*s,.025*s);
    leaf.rotation.set(.4+i%4*.18,Math.PI/2-angle,0,'YXZ');
  }
}

// The horizon and all reflective surfaces share an equirectangular sky.
alps.colorSpace=T.NoColorSpace;
export const solar={value:new T.Vector3(-38,54,29).normalize()};
alps.wrapS=T.RepeatWrapping;
alps.wrapT=T.ClampToEdgeWrapping;
export const night={value:0},sunset={value:0};
export const horizonGLSL=`
  uniform float night,sunset;
  uniform vec3 solar;
  vec3 dusk(vec3 color,vec3 ray){
    // Log-encoded linear radiance, shared by glass, water and sky.
    color=(exp2(color*6.)-1.)*.079;
    float glow=clamp(dot(ray,solar),0.,1.);
    vec3 disc=mix(vec3(3.6,3.35,2.9),vec3(1.26,.85,.52),sunset)
      *smoothstep(.999884,.999931,glow)*(1.-night);
    // The same aerial perspective is visible in the glazing and the sky.
    float air=exp(-abs(ray.y-.024)*9.5);
    color*=mix(vec3(.89,1.018,1.025),vec3(1.08,1.,.91),air);
    color=mix(color,vec3(.46,.57,.63),.115*air);
    if(sunset==0.) return color+disc;
    // Keep the shaded hills cool. The blush is confined to the sky
    // facing the low sun, including its reflection in the glass.
    float horizon=exp(-abs(ray.y-.065)*5.3);
    float sky=smoothstep(.024,.16,ray.y)*smoothstep(.12,.34,dot(color,vec3(.25,.6,.15)));
    vec3 tint=color*vec3(.36,.43,.59)+vec3(.019,.03,.048)*horizon;
    vec3 cloud=color/(1.+color*.79);
    vec3 blue=cloud*vec3(.55,.63,.81)+vec3(.068,.086,.12);
    vec3 rose=cloud*vec3(.69,.57,.51)+vec3(.13,.073,.06);
    tint=mix(tint,mix(blue,rose,horizon*(.49+.5*glow)),sky);
    tint+=vec3(1.,.51,.25)*(.16*pow(glow,15.)+.55*pow(glow,420.))*sky;
    return mix(color,tint,sunset)+disc;
  }
  // Unwrap UV derivatives across the meridian to avoid a vertical mip seam.
  vec3 radiance(sampler2D panorama,vec2 uv){
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=floor(dx.x+.5);
    dy.x-=floor(dy.x+.5);
    return textureGrad(panorama,uv,dx,dy).rgb;
  }
  vec2 horizonUV(vec3 ray) {
    float a=asin(clamp(ray.y,-1.,1.));
    float elevation=.508+.052*smoothstep(2.,36.,cameraPosition.y)+.27*a+.081*tanh(4.4*a);
    return vec2(.954+atan(ray.x,-ray.z)*.15915494,elevation);
  }
`;
const sky = new T.Mesh(new T.SphereGeometry(420,64,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{solar,night,sunset,image:{value:alps}},
  vertexShader:`varying vec3 direction;
    void main(){
      direction = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position+cameraPosition,1.);
    }`,
  fragmentShader:`${horizonGLSL}
 uniform sampler2D image;
    varying vec3 direction;
    void main(){
      vec3 ray = normalize(direction);
      vec3 color=dusk(radiance(image,horizonUV(ray)),ray);
      if(night>0.){
        vec3 blue=color*vec3(.017,.046,.125);
        float haze=exp(-abs(ray.y-.04)*7.);
        color=mix(color,blue+vec3(.008,.012,.026)*haze,night);
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
}));
sky.frustumCulled = false;
// Shade the horizon only where opaque geometry left the depth buffer empty.
sky.renderOrder = 1000;
world.add(sky);
export const ambient=new T.HemisphereLight(0xfff5ed,0xf6d4bb,1.33);
world.add(ambient);
export const sun = new T.DirectionalLight(0xffe3bd,2.25);
sun.castShadow = true;
Object.assign(sun.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.5,far:55});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias = .015;
sun.shadow.bias = -.00018;
world.add(sun,sun.target);
