import * as T from 'three';
import {updatePlants} from './plant-detail.js';
import {pool} from './fountain.js';
import {steel,doorReflection} from './circulation.js';
import {bankX,bankZ} from './lift-layout.js';
import {night,sunset} from './model.js';

// Project only the reflecting rectangle, independent of the visitor's look
// direction. A head turn from a fixed position needs no new capture.
export function localMirrors(renderer){
  const mirror=new T.PerspectiveCamera(),last=new T.Vector3(),dir=new T.Vector3();
  const target=new T.WebGLRenderTarget(320,192);
  const water=pool.uniforms;
  let key='',stamp=0;
  return {
    update(camera,scene,upstairs,fast){
      water.reflectedSide.value=0;
      doorReflection.strength.value=0;
      const eye=camera.position,side=Math.sign(eye.x);
      const x=26.1*side,z=-4.9*side;
      const basin=!upstairs && eye.y<4 && Math.hypot(eye.x-x,eye.z-z)<9;
      const d=basin?eye.y-.966:upstairs?eye.z-.02:eye.x-bankX-.02;
      if(d<.15 || d>6 || (!basin && !upstairs && (eye.y>4 || Math.abs(eye.z-bankZ)>3.7)))return;
      camera.getWorldDirection(dir);
      if(basin?(dir.x*(x-eye.x)+dir.z*(z-eye.z)<0):(upstairs?dir.z:dir.x)>-.16)return;
      const id=[basin?side:0,upstairs,Math.floor(night.value*5),Math.floor(sunset.value*5)].join('/');
      const now=performance.now();
      if(key!==id || (last.distanceToSquared(eye)>.017 && (!fast || now-stamp>155))){
        const w=basin?2.61:2.5,h=basin?3.22:1.22;
        const u=basin?eye.x-x:upstairs?-eye.x:eye.z-bankZ;
        const v=basin?eye.z-z:upstairs?.27:eye.y-.79-h;
        mirror.position.copy(eye);
        if(basin)mirror.position.y-=2*d;
        else if(upstairs)mirror.position.z-=2*d;
        else mirror.position.x-=2*d;
        mirror.rotation.set(basin?Math.PI/2:0,basin?0:upstairs?Math.PI:-Math.PI/2,0);
        mirror.projectionMatrix.makePerspective(-w-u,w-u,h-v,-h-v,d,basin?490:22);
        mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
        mirror.updateMatrixWorld();
        doorReflection.projection.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
        const saved=renderer.getRenderTarget();
        pool.visible=steel.visible=false;
        renderer.setRenderTarget(target);
        if(basin)updatePlants(mirror,false,true,renderer.shadowMap.needsUpdate);
        try{renderer.render(scene,mirror);}
        finally{renderer.setRenderTarget(saved);pool.visible=steel.visible=true;}
        last.copy(eye);key=id;stamp=now;
      }
      if(basin){
        water.waterMirror.value=target.texture;
        water.reflectedSide.value=side;
      }else{
        doorReflection.image.value=target.texture;
        doorReflection.strength.value=.32;
      }
    },
    dispose(){
      water.waterMirror.value=doorReflection.image.value=null;
      target.dispose();
    }
  };
}
