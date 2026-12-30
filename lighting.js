import {microfinish} from './microfinish.js';
import {indexBakedMeshes} from './geometry.js';
import {billow} from './wind.js';
import {night,sunset} from './model.js';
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
    // Material UVs may cross tile boundaries. Give the opposing faces
    // separate charts so the sunny side of a wall cannot light its back.
    if(source.userData.architecture) {
      const {position,normal}=geometry.attributes;
      const extent=size.toArray(),minimum=geometry.boundingBox.min.toArray();
      const axes=[0,1,2].sort((a,b)=>extent[b]-extent[a]);
      const thin=extent[axes[2]]<.055;
      const byFace=new Map();
      for(let i=0;i<position.count;i+=3) {
        const n=[normal.getX(i),normal.getY(i),normal.getZ(i)];
        const axis=thin?axes[2]:n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));
        const [a,b]=axes.filter(k=>k!==axis);
        const id=2*axis+Number(n[axis]<0);
        if(!byFace.has(id)) {
          const chart={lightUV,width:extent[a],height:extent[b],indices:[]};
          byFace.set(id,chart);
          charts.push(chart);
        }
        const chart=byFace.get(id);
        for(let k=i;k<i+3;k++) {
          lightUV.setXY(k,(position.getComponent(k,a)-minimum[a])/extent[a],
                          (position.getComponent(k,b)-minimum[b])/extent[b]);
          chart.indices.push(k);
        }
      }
      continue;
    }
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
    if(density===12) throw Error("Atlas d’éclairage saturé");
  }
  for(const {lightUV,start,count,w,h,x,y,indices} of charts) {
    for(let j=0;j<(indices?.length??count);j++) {
      const i=indices?indices[j]:start+j;
      lightUV.setXY(i,(x+lightUV.getX(i)*w)/size,(y+lightUV.getY(i)*h)/size);
    }
  }
}

// Share one sampler per atlas across all materials, including the duplex clones.
export const probes={value:null};
let dayMap,nightMap,dayRooms,nightRooms,planDay,planNight;
// Shader-only samplers are absent from the material's enumerable maps.
export const indoorTextures=()=>[dayMap,nightMap,planDay,planNight,probes.value];
export function planLight(material,floor){
  // The five strips occupy one shared texture, so a duplex needs no extra sampler.
  const offset=[0,512,768,1280,1536][floor-10]/2048;
  material.lightMap=planDay;
  material.lightMapIntensity=3.25*Math.PI;
  material.onBeforeCompile=shader=>{
    microfinish(shader,material);
    twilight(shader,planNight);
    shader.uniforms.stripOffset={value:offset};
    shader.vertexShader='uniform float stripOffset;\n'+shader.vertexShader.replace(
      '#include <uv_vertex>', '#include <uv_vertex>\nvLightMapUv.y+=stripOffset;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight-=.52*reflectedLight.directDiffuse;
      outgoingLight+=vec3(.14,.094,.048)*metalnessFactor;
      outgoingLight=max(vec3(0.),.81*outgoingLight);
      vec3 peak=max(outgoingLight-vec3(.72),vec3(0.));
      outgoingLight=min(outgoingLight,vec3(.72))+.28*peak/(.28+peak);
      #include <opaque_fragment>`);
  };
}
export function switchLightmaps(enabled){
  probes.value=enabled?nightRooms:dayRooms;
}

// Blend the two Cycles bakes only during twilight, one lookup at either endpoint.
function twilight(shader,darkMap){
  shader.uniforms.twilight=night;
  shader.uniforms.darkMap={value:darkMap};
  const maps=T.ShaderChunk.lights_fragment_maps.replace(
    'vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );',
    `vec4 lightMapTexel;
    if(twilight>=1.) lightMapTexel=texture2D(darkMap,vLightMapUv);
    else {
      lightMapTexel=texture2D(lightMap,vLightMapUv);
      if(twilight>0.) lightMapTexel=mix(lightMapTexel,texture2D(darkMap,vLightMapUv),twilight);
    }`);
  shader.fragmentShader='uniform float twilight; uniform sampler2D darkMap;\n'+
    shader.fragmentShader.replace('#include <lights_fragment_maps>','irradiance=vec3(0.);\n'+maps);
}
export async function lightApartment(group,texture) {
  indexBakedMeshes(group);
  [dayMap,nightMap,dayRooms,nightRooms,planDay,planNight]=await Promise.all(
    ['indirect','moonlight','probes','nocturne','suitesday','suitesnight'].map(texture));
  for(const map of [dayMap,nightMap,planDay,planNight]){
    map.channel=1;
    map.generateMipmaps=false;
    map.minFilter=T.LinearFilter;
    map.flipY=false;
  }
  switchLightmaps(false);
  for(const mesh of group.children) {
    if(mesh.material?.name==='display') {
      const display=new T.MeshStandardMaterial({color:0x121a25,roughness:.1,emissive:0x101e30});
      display.onBeforeCompile=shader=>addReflections(shader,probes,'screen');
      mesh.material=display;
      continue;
    }
    if(!mesh.material?.isMeshStandardMaterial) continue;
    const material=mesh.material=mesh.material.clone();
    material.lightMap=dayMap;
    material.lightMapIntensity=3.25*Math.PI;
    const stone=material.userData.stone || material.userData.finish==='calacatta';
    if(stone)material.roughness=Math.min(material.roughness,.34);
    const mode=material.metalness===.25?'mirror':stone?'marble':material.roughness<.48?'polished':'matte';
    const woven=material.name==='woven';
    const drape=material.name==='drape';
    material.customProgramCacheKey=()=>(drape?'drape':woven?'woven':mode)+(material.userData.finish||'');
    material.onBeforeCompile=shader=>{
      microfinish(shader,material);
      twilight(shader,nightMap);
      if(drape) billow(shader,'sign(position.z)');
      shader.uniforms.sunset=sunset;
      shader.fragmentShader='uniform float sunset;\n'+shader.fragmentShader;
      // Project the fabric at a constant scale around the rounded seams.
      if(woven) {
        const varyings='varying vec3 weavePosition, weaveNormal;\n';
        shader.vertexShader=varyings+shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\nweavePosition=position; weaveNormal=normal;'
        );
        shader.fragmentShader=varyings+shader.fragmentShader.replace('#include <map_fragment>', `
          vec3 weight=pow(abs(normalize(weaveNormal)),vec3(5.));
          weight/=max(.001,dot(weight,vec3(1.)));
          vec3 p=weavePosition*3.8;
          vec3 thread=texture2D(map,p.zy).rgb*weight.x
                     +texture2D(map,p.xz).rgb*weight.y
                     +texture2D(map,p.xy).rgb*weight.z;
          // A soft pile picks up light along the silhouette of the cushions.
          float nap=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));
          vec3 yarn=mix(thread,vec3(.017,.074,.18),.38);
          float pile=dot(thread,vec3(.26,.59,.15));
          diffuseColor.rgb*=yarn*(.97+.56*nap*nap);
        `);
        // Reuse the prefiltered woven albedo. Tangents come from the
        // projected surface, so the nap follows the armrest around bends.
        shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition);
          vec3 ax=cross(dy,normal), ay=cross(normal,dx);
          float det=dot(dx,ax);
          vec3 slope=(dFdx(pile)*ax+dFdy(pile)*ay)*sign(det);
          normal=normalize(normal-.0017*slope/max(abs(det),.0000001));
          roughnessFactor=clamp(.89-.17*pile-.075*nap,.56,.97);
        `);
      }
      if(woven || drape || material.userData.finish==='flax'){
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float fuzz=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
          outgoingLight+=sqrt(max(outgoingLight,vec3(0.)))*fuzz*fuzz*.115;
          #include <opaque_fragment>`);
      }
      if(mode!=='matte') addReflections(shader,probes,mode);
      // Smooth the highlight shoulder so white ceramics keep their detail.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=max(vec3(0.),outgoingLight-.52*reflectedLight.directDiffuse);
        outgoingLight*=mix(vec3(1.),vec3(.94,.64,.43),sunset);
        float luminance=dot(outgoingLight,vec3(.2126,.7152,.0722));
        outgoingLight*=.945*(1.-.34/(1.+24.*luminance));
        vec3 above=max(outgoingLight-vec3(.72),vec3(0.));
        outgoingLight=min(outgoingLight,vec3(.72))+.28*above/(.28+above);
        #include <opaque_fragment>`);

    };
  }
}
