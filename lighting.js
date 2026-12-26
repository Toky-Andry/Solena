import {addReflections} from './reflections.js';
import * as T from 'three';

// Each surface has a second UV set for its illumination. Keep the packing
// independent of the selected floor and camera so the atlas works offline.
export function unwrap(group) {
  const charts=[];
  for(const mesh of group.children) {
    if(!mesh.isMesh || !mesh.material.isMeshStandardMaterial) continue;
    const source=mesh.geometry;
    const geometry=source.index?source.toNonIndexed():source.clone();
    mesh.geometry=geometry;
    const lightUV=geometry.attributes.uv.clone();
    geometry.setAttribute('uv1',lightUV);
    geometry.computeBoundingBox();
    const size=geometry.boundingBox.getSize(new T.Vector3()).multiply(mesh.scale);
    const faces=geometry.groups.length?geometry.groups:[{start:0,count:lightUV.count}];
    faces.forEach(({start,count},index)=>{
      let width=size.x, height=size.y;
      if(source.isBoxGeometry || source.type.includes('Box')) {
        if(index<2) width=size.z;
        if(index===2 || index===3) height=size.z;
      } else if(source.type==='CylinderGeometry' && index>0) {
        height=size.z;
      } else if(source.type!=='PlaneGeometry') {
        width=Math.PI*Math.max(size.x,size.z);
        height=Math.max(height,.5*size.z);
      }
      charts.push({lightUV,start,count,width,height});
    });
  }
  const size=2048;
  for(let density=38; density>=12; density-=2) {
    for(const chart of charts) {
      chart.w=Math.max(2,Math.ceil(chart.width*density));
      chart.h=Math.max(2,Math.ceil(chart.height*density));
    }
    charts.sort((a,b)=>b.h-a.h || b.w-a.w);
    let x=0,y=0,row=0;
    for(const chart of charts) {
      if(x+chart.w+6>size) {
        y+=row;
        x=row=0;
      }
      chart.x=x+3;
      chart.y=y+3;
      x+=chart.w+6;
      row=Math.max(row,chart.h+6);
    }
    if(y+row<=size) break;
  }
  for(const {lightUV,start,count,w,h,x,y} of charts) {
    for(let i=start;i<start+count;i++) {
      lightUV.setXY(i,(x+lightUV.getX(i)*w)/size,(y+lightUV.getY(i)*h)/size);
    }
  }
}

export async function lightApartment(group,texture) {
  const [lighting,probes]=await Promise.all(['indirect','probes'].map(texture));
  lighting.channel=1;
  lighting.generateMipmaps=false;
  lighting.minFilter=T.LinearFilter;
  lighting.flipY=false;
  for(const mesh of group.children) {
    if(mesh.material?.name==='display') {
      const display=new T.MeshStandardMaterial({color:0x121a25,roughness:.1,emissive:0x101e30});
      display.onBeforeCompile=shader=>addReflections(shader,probes,'screen');
      mesh.material=display;
      continue;
    }
    if(!mesh.material?.isMeshStandardMaterial) continue;
    const material=mesh.material=mesh.material.clone();
    material.lightMap=lighting;
    material.lightMapIntensity=4*Math.PI;
    const mode=material.metalness===.25?'mirror':material.roughness<.48?'polished':'matte';
    material.customProgramCacheKey=()=>mode;
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace(
        '#include <lights_fragment_maps>',
        'irradiance = vec3(0.0);\n#include <lights_fragment_maps>'
      );
      if(mode!=='matte') addReflections(shader,probes,mode);
    };
  }
}
