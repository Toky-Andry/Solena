import {flyThrough} from '../facade-flight.js';
import assert from 'node:assert/strict';

const rooms=[
  [1,-4.27,6.97,.42],[2,-2.98,4.59,.04],[3,0,-1.24,0],
  [4,-3.25,-1.45,-1.15],[5,3.24,-1.42,1.15],[5,6.78,-3.4,-Math.PI/2],
  [5,.38,3.44,.58],[6,1.52,4.27,1.02],[6,.33,4.3,.55]
];
let count=0;
for(const [id,x,z,yaw] of rooms){
  for(const [face,a] of [['front',0],['back',Math.PI],['west',Math.PI*.5],['east',-Math.PI*.5]]){
    if((face==='front'&&z<0)||(face==='back'&&z>0&&id!==5))continue;
    const start={x:-100*Math.sin(a),y:38,z:100*Math.cos(a),yaw:a,pitch:-.1,fov:45,shift:.16,lift:0};
    const end={x,y:5.49,z,yaw,pitch:-.09,fov:66,shift:0,lift:0};
    const route=reverse=>flyThrough(start,end,face,id,reverse,()=>{},x>0 && x<1);
    const f=route(false),r=route(true);
    let prev=start;
    for(let j=0;j<=500;j++){
      const p=f.frame(j/500),q=r.frame(1-j/500);
      for(const k of Object.keys(start))assert.ok(Math.abs(p[k]-q[k])<1e-6);
      assert.ok(Math.abs(p.yaw-prev.yaw)<.05);
      if(Math.abs(p.z)<7.55 && Math.abs(p.x)<7.6)assert.ok(Math.abs(p.y-end.y)<.15);
      prev=p;
    }
    assert.ok(Math.hypot(prev.x-x,prev.z-z)<1e-6);
    count++;
  }
}
console.log(count,'routes verified');
