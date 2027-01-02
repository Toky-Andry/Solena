// Produce a phone-specific copy of the static tour. Desktop and offline
// assets remain untouched. Keep every visible triangle and UV seam.
const fs=require('node:fs');
const sharp=require('sharp');
const {gzipSync}=require('node:zlib');
const {createHash}=require('node:crypto');

async function texture(name,bytes){
  // Keep the horizon, baked light atlases and thin silhouettes sharper.
  const width=name==='alps.webp'?2560:
    /^(indirect|moonlight|suitesday|suitesnight|woodland|grove|taiga|needles|crown|leaf|groundshade)\./.test(name)?1024:
    /normal|rough|arm/.test(name)?512:768;
  const data=await sharp(bytes).resize({width,height:width,fit:'inside',withoutEnlargement:true})
    .webp({quality:78,alphaQuality:94,effort:4}).toBuffer();
  return data.length<bytes.length?data:bytes;
}

// trees.js constructs each leaf from five control points and one green
// intensity. Its normals and triangle indices are regenerated at every LOD.
// Keep just the input data, with a guard against changes to the source GLB.
function leafControls(doc){
  const node=doc.nodes.find(n=>n.name==='foliage');
  const leaf=doc.meshes[node.mesh].primitives[0];
  const {NORMAL,COLOR_0}=leaf.attributes;
  const last=doc.accessors.length-1;
  if(leaf.indices!==last || NORMAL!==last-1 || doc.bufferViews.length!==last+1 ||
     doc.accessors.some((a,i)=>a.bufferView!==i) ||
     doc.accessors[COLOR_0].componentType!==5126 || doc.accessors[COLOR_0].type!=='VEC3')
    throw Error('Unexpected canopy control data');
  leaf.mode=0; // GLTF POINTS
  delete leaf.attributes.NORMAL;
  delete leaf.indices;
  doc.accessors.length-=2;
  doc.bufferViews.length-=2;
  delete doc.accessors[COLOR_0].min;
  delete doc.accessors[COLOR_0].max;
  return COLOR_0;
}

function webpSource(doc,image){
  const extension='EXT_texture_webp';
  for(const key of ['extensionsUsed','extensionsRequired']){
    doc[key]??=[];
    if(!doc[key].includes(extension))doc[key].push(extension);
  }
  const source=doc.images.indexOf(image);
  image.mimeType='image/webp';
  for(const texture of doc.textures){
    if(texture.source!==source)continue;
    texture.extensions??={};
    texture.extensions[extension]={source};
    delete texture.source;
  }
}

// Repack buffer views in their original order, preserving 4-byte alignment.
async function model(bytes,file){
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,end));
  const colors=file==='assets/canopy.glb'?leafControls(doc):-1;
  if(!doc.images?.length && colors<0)return bytes;
  if(doc.buffers.length!==1 || bytes.toString('ascii',end+4,end+7)!=='BIN')throw Error('Unexpected GLB layout');
  const photos=new Map((doc.images||[]).map(i=>[i.bufferView,i]));
  const parts=[];
  let size=0;
  for(const [index,view] of doc.bufferViews.entries()){
    const start=end+8+(view.byteOffset||0);
    let data=bytes.subarray(start,start+view.byteLength);
    if(index===colors){
      // Leave the sampled float unchanged. Zeroes cost almost nothing in gzip.
      const control=Buffer.alloc(data.length);
      for(let i=28;i<data.length;i+=60)data.copy(control,i,i,i+4);
      data=control;
    }
    if(photos.has(index)){
      const image=photos.get(index);
      const side=image.mimeType==='image/png'?768:512;
      const smaller=await sharp(data).resize({width:side,height:side,fit:'inside',withoutEnlargement:true})
        .webp({quality:81,alphaQuality:96,effort:4}).toBuffer();
      if(smaller.length<data.length){
        webpSource(doc,image);
        data=smaller;
      }
    }
    view.byteOffset=size;
    view.byteLength=data.length;
    const pad=(4-data.length%4)%4;
    parts.push(data,Buffer.alloc(pad));
    size+=data.length+pad;
  }
  doc.buffers[0].byteLength=size;
  const json=Buffer.from(JSON.stringify(doc));
  const header=Buffer.alloc(20);
  bytes.copy(header,0,0,20);
  const padded=(json.length+3)&~3;
  header.writeUInt32LE(28+padded+size,8);
  header.writeUInt32LE(padded,12);
  const binary=Buffer.from(bytes.subarray(end,end+8));
  binary.writeUInt32LE(size,0);
  return Buffer.concat([header,json,Buffer.alloc(padded-json.length,32),binary,...parts]);
}

exports.phonePath=path=>path.replace('assets/','assets/mobile/').replace(/\.glb$/,'.bin');
exports.build=async function(dir,files){
  const manifest={};
  let original=0,packed=0;
  for(const file of files){
    const bytes=fs.readFileSync(file);
    const output=exports.phonePath(file);
    const data=file.endsWith('.glb')?gzipSync(await model(bytes,file),{level:9}):
      await texture(file.slice(7),bytes);
    original+=bytes.length;packed+=data.length;
    fs.writeFileSync(dir+'/'+output,data);
    manifest[file]=output+'?v='+createHash('sha256').update(data).digest('hex').slice(0,16);
  }
  console.log('Phone variants:',original,'->',packed,'bytes');
  return manifest;
};
