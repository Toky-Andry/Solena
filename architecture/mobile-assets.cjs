// Produce a phone-specific copy of the static tour. Desktop and offline
// assets remain untouched. Preserve all mesh data, pivots, UVs and materials.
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

// GLB images share the same binary chunk as geometry. Repack buffer views
// in their original order after shrinking JPEGs, preserving 4-byte alignment.
async function model(bytes){
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,end));
  if(!doc.images?.length)return bytes;
  if(doc.buffers.length!==1 || bytes.toString('ascii',end+4,end+7)!=='BIN')throw Error('Unexpected GLB layout');
  const photos=new Set(doc.images.filter(i=>i.mimeType==='image/jpeg').map(i=>i.bufferView));
  const parts=[];
  let size=0;
  for(const [index,view] of doc.bufferViews.entries()){
    const start=end+8+(view.byteOffset||0);
    let data=bytes.subarray(start,start+view.byteLength);
    if(photos.has(index)){
      const smaller=await sharp(data).resize({width:512,height:512,fit:'inside',withoutEnlargement:true})
        .jpeg({quality:81,chromaSubsampling:'4:4:4'}).toBuffer();
      if(smaller.length<data.length)data=smaller;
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
    const data=file.endsWith('.glb')?gzipSync(await model(bytes),{level:9}):
      await texture(file.slice(7),bytes);
    original+=bytes.length;packed+=data.length;
    fs.writeFileSync(dir+'/'+output,data);
    manifest[file]=output+'?v='+createHash('sha256').update(data).digest('hex').slice(0,16);
  }
  console.log('Phone variants:',original,'->',packed,'bytes');
  return manifest;
};
