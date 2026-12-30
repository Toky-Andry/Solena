import {obstacles} from './apartment.js';

export const gardenStart=7;
export const destinations = [
  {name:'Tour'},
  {name:'Terrasse',x:-4.27,z:6.97,yaw:.42},
  {name:'Salon',x:-2.98,z:4.59,yaw:.04},
  {name:'Salle de bain',x:0,z:-1.24,yaw:0},
  {name:'Suite',x:-3.25,z:-1.45,yaw:-1.15},
  {name:'Chambre',x:3.24,z:-1.42,yaw:1.15},
  {name:'Cuisine',x:1.52,z:4.27,yaw:1.02},
  {name:'Jardins',x:-21.5,z:16.3,yaw:.03},
  {name:'Pergola',x:-19.41,z:4.67,yaw:1.3},
  {name:'Bassin',x:-26.12,z:10.3,yaw:0},
  {name:'Hall',x:-5.76,z:2.67,yaw:-Math.PI/2},
  {name:'Palier',x:0,z:.71,yaw:Math.PI},
  {name:'Parvis',x:-10.02,z:28.63,yaw:.858,pitch:.079}
];
export const court=destinations.length-1;

const defaults=destinations.map(p=>({...p}));
let blocked=obstacles,studio=false;
export function usePlan(plan){
  blocked=plan.bounds;
  studio=plan.studio;
  for(let i=1;i<=6;i++) Object.assign(destinations[i],defaults[i],plan.rooms[i]);
}
export function location(x,z) {
  if(z>5) return 1;
  if(studio && z>-.27 && x>-.5) return z<3.67 && x<destinations[6].x+.39 ? 5 : 6;
  if(z>-.27) return x<1.32 ? 2 : 6;
  if(x < -1.93) return 4;
  return x>2 ? 5 : 3;
}
export function walkable(x,z,pad=.2) {
  return Math.abs(x)<7.27-pad && z> -4.67+pad && z<7.27-pad &&
    !blocked.some(([a,b,c,d])=> x>a-pad && x<b+pad && z>c-pad && z<d+pad);
}
function clear(a,b,allowed) {
  const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.05);
  for(let i=1;i<=steps;i++) {
    const t=i/steps;
    if(!allowed(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)) return false;
  }
  return true;
}
// Search a 10 cm grid, then remove waypoints with clear lines of sight.
export function pathTo(start,end,allowed=walkable) {
  const resolution=allowed===walkable?10:4;
  if(!allowed(end.x,end.z)) return null;
  if(clear(start,end,allowed)) return [start,end];
  // Keep the regular grid for wide routes. If the visitor stopped in a
  // gap narrower than a grid cell, align a second search to their position.
  return search(start,end,allowed,resolution,false) ||
    search(start,end,allowed,resolution,true);
}
function search(start,end,allowed,resolution,aligned){
  const ox=aligned?start.x:0,oz=aligned?start.z:0;
  const queue=[start];
  const visited=new Set();
  const steps=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
  for(let i=0;i<queue.length;i++) {
    const current=queue[i];
    if(Math.hypot(end.x-current.x,end.z-current.z)<.26 && clear(current,end,allowed)) {
      const points=[end];
      let node=current;
      while(node) {
        if (!node.parent || !clear(points.at(-1),node.parent,allowed)) points.push(node);
        node=node.parent;
      }
      return points.reverse();
    }
    for(const [dx,dz] of steps) {
      const x=Math.round((current.x-ox)*resolution)+dx;
      const z=Math.round((current.z-oz)*resolution)+dz;
      const id=x*512+z;
      if(visited.has(id)) continue;

      const next={x:ox+x/resolution,z:oz+z/resolution,parent:current};
      if(!allowed(next.x,next.z,aligned?.2:.25)) continue;
      if((aligned || !i || (dx && dz)) && !clear(current,next,allowed)) continue;
      visited.add(id);
      queue.push(next);
    }
  }
  return null;
}

// Bias a tap on furniture towards the viewer-facing edge. Never change
// the collision rules or snap across an obstacle to its far side.
export function landingPoint(start,point,allowed){
  const dx=point.x-start.x,dz=point.z-start.z;
  const distance=Math.hypot(dx,dz);
  if(distance<.001) return null;
  for(let retreat=0;retreat<=Math.min(1.3,distance);retreat+=.05){
    const t=1-retreat/distance;
    const x=start.x+dx*t,z=start.z+dz*t;
    if(allowed(x,z)) return {x,z};
  }
  return null;
}
