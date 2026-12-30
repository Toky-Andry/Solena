import * as T from 'three';
import {finish,model} from '../library.js';
import {mat} from '../model.js';

// The detailed faces follow the lighting of their simple baking proxies.
// Never interpolate between the separate islands of the six box faces.
function chart(proxy,side=0){
  const g=proxy.geometry,uv=g.attributes.uv1;
  const {start,count}=g.groups[side] || {start:0,count:uv.count};
  let l=1,r=0,b=1,t=0;
  for(let i=start;i<start+count;i++){
    l=Math.min(l,uv.getX(i));r=Math.max(r,uv.getX(i));
    b=Math.min(b,uv.getY(i));t=Math.max(t,uv.getY(i));
  }
  const scale=(v,a,b)=>a+(b-a)*T.MathUtils.clamp(v,.035,.965);
  return (uv,k,u,v)=>uv.setXY(k,scale(u,l,r),scale(v,b,t));
}

const [details,veneer]=await Promise.all([model('joinery'),finish('walnut',0xffe2c9,1,1,.61)]);
veneer.normalScale.setScalar(.36);
const glaze=mat(0xffffff,null,.24),gold=mat(0xffedc9,null,.27,.68);
const binding=mat(0xffffff,null,.84);
for(const m of [veneer,glaze,gold,binding])m.vertexColors=true;
export function fitJoinery(flat,front,pots,books){
  const shades={Tambour:veneer,Handles:gold,Clay:glaze,Ink:glaze,Sand:glaze,Albums:binding};
  const bake=!!front.geometry.attributes.uv1;
  details.traverse(obj=>{
    if(!obj.isMesh)return;
    const name=obj.name,g=obj.geometry.clone(),p=g.attributes.position;
    const mesh=new T.Mesh(g,shades[name]);
    mesh.name=name;
    flat.add(mesh);
    if(!bake)return;
    const light=g.attributes.uv.clone();
    const pot=pots[name];
    if(pot){
      const [body]=pot;
      const set=chart(body);
      for(let i=0;i<p.count;i++){
        const y=(p.getY(i)-body.position.y)/body.scale.y;
        const v=.5+Math.asin(T.MathUtils.clamp(y,-.98,.98))/Math.PI;
        set(light,i,g.attributes.uv.getX(i),v);
      }
    }else if(name==='Albums'){
      const set=chart(books[1],2);
      for(let i=0;i<p.count;i++)set(light,i,.5+(p.getX(i)+3.11)/.405,.5-(p.getZ(i)-2.22)/.278);
    }else{
      const set=chart(front,4);
      for(let i=0;i<p.count;i++)set(light,i,.5+(p.getX(i)+2.9)/3.84,.5+(p.getY(i)-.48)/.215);
    }
    g.setAttribute('uv1',light);
  });
  flat.remove(...Object.values(pots).flat(),...books);
}
