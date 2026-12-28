import * as T from 'three';

// The lightmap unwrap expands every triangle. Restore shared vertex indices
// after baking, without welding across UV seams or hard normal boundaries.
export function indexBakedMeshes(root){
  for(const {geometry:g} of root.children){
    if(!g || g.index || !g.attributes.uv1 || g.attributes.position.count<900) continue;
    const attrs=Object.entries(g.attributes);
    const n=g.attributes.position.count;
    const buckets=new Int32Array(2**Math.ceil(Math.log2(n)));
    const prev=new Int32Array(n),unique=new Int32Array(n),index=new Uint32Array(n);
    const positions=new Uint32Array(g.attributes.position.array.buffer);
    const columns=attrs.map(([,a])=>[a.array,a.itemSize]);
    let size=0;
    for(let i=0;i<n;i++){
      const j=i*3;
      const hash=(Math.imul(positions[j],73856093)^Math.imul(positions[j+1],19349663)^
        Math.imul(positions[j+2],83492791))>>>0;
      const k=(hash^(hash>>>16))&(buckets.length-1);
      let slot=buckets[k]-1;
      search:while(slot>=0){
        const u=unique[slot];
        for(let a=0;a<columns.length;a++){
          const data=columns[a][0],width=columns[a][1];
          for(let c=0;c<width;c++) if(data[u*width+c]!==data[i*width+c]){
            slot=prev[slot];continue search;
          }
        }
        break;
      }
      if(slot<0){
        slot=size++;
        unique[slot]=i;
        prev[slot]=buckets[k]-1;
        buckets[k]=slot+1;
      }
      index[i]=slot;
    }
    if(size>n*.9) continue;
    for(const [name,a] of attrs){
      const w=a.itemSize,data=new a.array.constructor(size*w);
      for(let i=0;i<size;i++) for(let c=0;c<w;c++) data[i*w+c]=a.array[unique[i]*w+c];
      g.setAttribute(name,new T.BufferAttribute(data,w,a.normalized));
    }
    g.setIndex(new T.BufferAttribute(size<65535?new Uint16Array(index):index,1));
  }
}
