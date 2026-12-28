import * as T from 'three';

// Intersect the picked direction with the four faces of the occupied floor.
// Height is selected separately so the overhanging rails never steal a hit.
export function pickRoom(camera,clientX,clientY){
  const ray=new T.Raycaster();
  ray.setFromCamera({x:2*clientX/innerWidth-1,y:1-2*clientY/innerHeight},camera);
  const {origin:o,direction:d}=ray.ray;
  const tx=(Math.sign(o.x)*7.48-o.x)/d.x;
  const tz=(Math.sign(o.z)*5-o.z)/d.z;
  const side=tx>0 && (tz<=0 || tx>tz);
  const t=side?tx:tz;
  const x=o.x+t*d.x,z=o.z+t*d.z;
  if(side) return {face:o.x<0?'west':'east',id:z<-.27?(o.x<0?4:5):(o.x<0?2:6)};
  if(o.z<0) return {face:'back',id:x<-1.93?4:x>2?5:3};
  return {face:'front',id:x>1.35?6:1};
}

export function flyThrough(start,end,face,id,reverse,canvas,blend,open){
  const back=face==='back',lateral=face==='west'||face==='east';
  const dx=lateral?(face==='west'?-1:1):0,dz=lateral?0:back?-1:1;
  const x=lateral?dx*7.55:back?(id===4?-4.13:id===5?4.24:0):id===6?3.6:-2.43;
  const z=lateral?(id===4||id===5?-1.44:2.57):dz*5;
  const yaw=Math.atan2(-dx,dz);
  const point=(dist,h,fov)=>({...end,x:x+dx*dist,z:z+dz*dist,y:end.y+h,yaw,pitch:-.045,fov});
  const poses=[start,point(16,1.15,51),point(3.8,.28,63),point(.16,.05,68),end];
  // Ease the direction independently. Approach at eye height before passing
  // the balcony so low and high floors never cut through their neighbouring slabs.
  const times=[0,.47,.69,.82,1];
  return {duration:3380,frame(time){
    const t=reverse?1-time:time;
    const i=Math.min(3,times.findIndex((v,j)=>j>0 && v>=t)-1);
    const u=(t-times[i])/(times[i+1]-times[i]);
    const v=i===0?1-Math.pow(1-u,1.8):i===3?u*(2-u):u;
    const state=blend(poses[i],poses[i+1],v);
    if(i===0){
      const pivot=blend(start,poses[1],Math.min(1,v*1.45));
      state.yaw=pivot.yaw;
      state.pitch=pivot.pitch;
    }
    if(id===1) open(T.MathUtils.smoothstep(t,.48,.8));
    else open(1);
    // Side walls and some service bays are opaque. Mask just the thickness
    // of the wall instead of routing the camera around the tower.
    const mask=lateral || (id===6 && face==='front');
    canvas.style.opacity=mask?String(T.MathUtils.smoothstep(Math.abs(t-.834),.018,.072)):'1';
    return state;
  }};
}
