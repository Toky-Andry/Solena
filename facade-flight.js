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

// Monotone cubic interpolation keeps velocity continuous at the sill without
// overshooting the floor height or drifting through a window mullion.
function track(times,values){
  const slopes=values.slice(1).map((v,i)=>(v-values[i])/(times[i+1]-times[i]));
  const tangent=values.map((_,i)=>{
    const a=slopes[i-1],b=slopes[i];
    return a*b>0?2*a*b/(a+b):0;
  });
  return (i,u)=>{
    const dt=times[i+1]-times[i];
    return T.MathUtils.lerp(values[i],values[i+1],u*u*(3-2*u))
      +dt*u*(1-u)*((1-u)*tangent[i]-u*tangent[i+1]);
  };
}

export function flyThrough(start,end,face,id,reverse,open,studio){
  // Gables are solid. Round the closest corner at the selected floor,
  // then approach through the pane belonging to the requested room.
  const back=id===3 || id===4 || (id===5 && end.z<0);
  const sign=back?-1:1;
  const rearPane=id===4?-3.41:id===3?-.51:end.x>6?4.86:3.63;
  const frontPane=id===6?(studio?-.38:2.32):id===5?-.38:-2.43;
  const x=back?rearPane:frontPane;
  const sill=id===1?7.65:5;
  const side=face==='east'||face==='west'||start.z*sign<0;
  const yaw=back?Math.PI:0;
  const approach=(px,d,h,angle,fov)=>({...end,x:px,z:sign*(sill+d),y:end.y+h,yaw:angle,pitch:-.045,fov});
  const poses=[start];
  const times=[0];
  if(side){
    const direction=Math.sign(start.x)||1;
    poses.push(approach(direction*17,11,2,Math.atan2(x-direction*17,sign*13),52));
    times.push(.34);
  }
  poses.push(approach(x+(side?Math.sign(start.x)*2:0),7,.34,yaw,59),
    approach(x,1.46,.04,yaw,66),approach(x,0,0,yaw,68));
  if(id===5 && end.x>6){
    // Turn onto the upper landing only after clearing the curtain.
    poses.push(approach(6.55,-.83,0,-Math.PI*.55,68));
    times.push(.53,.64,.71,.85,1);
  }else times.push(.53,.64,.71,1);
  poses.push(end);
  for(let j=1;j<poses.length;j++){
    const prev=poses[j-1].yaw,delta=poses[j].yaw-prev;
    poses[j]={...poses[j],yaw:prev+Math.atan2(Math.sin(delta),Math.cos(delta))};
  }
  const tracks=Object.keys(start).map(key=>[key,track(times,poses.map(p=>p[key]))]);
  return {facade:true,duration:(side?4700:4080)+(id===3?420:0),frame(time){
    const t=reverse?1-time:time;
    let i=0;
    while(times[i+1]<t)i++;
    const u=(t-times[i])/(times[i+1]-times[i]);
    const state={};
    for(const [key,value] of tracks)state[key]=value(i,u);
    open(T.MathUtils.smoothstep(t,.31,.63));
    return state;
  }};
}
