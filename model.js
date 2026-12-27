import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const height = 3.35;
export const base = n => n * height + 1.5;
export const world = new T.Scene();
export const flat = new T.Group();
world.add(flat);

const loader = new T.TextureLoader();
export async function surface(name) {
  const path = 'assets/'+name+'.webp';
  const map = await loader.loadAsync(window.embedded?.[path] || path);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  map.anisotropy = 4;
  return map;
}

export const [marina, oak, limestone, calacatta, fabric] =
  await Promise.all(['marina','wood','stone','marble','wool'].map(surface));

export const [onyx,elm,denim,painting,carpet]=await Promise.all(
  ['onyx','elm','denim','painting','rug'].map(surface)
);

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
export function shadow(group,x,z,w,d,y=.012) {
  part(group,new T.PlaneGeometry(w,d),contact,x,y,z).rotation.x = -Math.PI/2;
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

// The distant shoreline follows the viewing direction. Nearby architecture is in world space.
const sky = new T.Mesh(new T.SphereGeometry(420,64,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{image:{value:marina}},
  vertexShader:`varying vec3 direction;
    void main(){
      direction = position;
      gl_Position = projectionMatrix * viewMatrix * vec4(position+cameraPosition,1.);
    }`,
  fragmentShader:`uniform sampler2D image;
    varying vec3 direction;
    void main(){
      vec3 ray = normalize(direction);
      float u = atan(ray.x,-ray.z)/1.7+.20;
      float elevation = asin(ray.y)*1.12;
      float v = .5+sign(elevation)*(min(.37,abs(elevation))+.129*(1.-exp(-max(0.,abs(elevation)-.37)*7.75)));
      vec3 color=texture2D(image,vec2(u,v)).rgb;
      if(ray.y<-.04) {
        vec2 water=cameraPosition.xz-ray.xz*cameraPosition.y/ray.y;
        float ripple=sin(water.y*15.+sin(water.x*8.))+sin(water.x*12.+water.y*26.);
        vec2 distanceToQuay=abs(water)-vec2(34.,24.);
        float reach=length(max(distanceToQuay,vec2(0.)));
        float edge=exp(-reach*.4);
        float glints=smoothstep(.18,1.85,ripple)*edge;
        float shadow=exp(-reach*.124)*(1.-smoothstep(0.,1.,abs(water.x+2.)*.046));
        color=color*(1.-.46*shadow-.32*edge)+vec3(1.,.51,.14)*glints*.69;
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
}));
sky.frustumCulled = false;
sky.renderOrder = -5;
world.add(sky);
world.add(new T.HemisphereLight(0xfff5ed,0xf6d4bb,1.33));
export const sun = new T.DirectionalLight(0xffe3bd,2.25);
sun.castShadow = true;
Object.assign(sun.shadow.camera,{left:-12,right:12,top:10,bottom:-10,near:.5,far:55});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias = .015;
sun.shadow.bias = -.00018;
world.add(sun,sun.target);
export function illuminate(x,y,z,power,color=0xffc17a,distance=7) {
  const lamp = new T.PointLight(color,power,distance,2);
  lamp.position.set(x,y,z);
  flat.add(lamp);
}
