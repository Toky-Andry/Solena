// Run after extracting the CC0 packs listed in the README to .tools/scans.
const fs=require('node:fs');
const sharp=require('../.tools/node_modules/sharp');
const dir='.tools/scans/';
async function surface(id,name,size){
  const path=key=>sharp(dir+id+'/'+id+'_1K-JPG_'+key+'.jpg').resize(size);
  const output=suffix=>'assets/'+name+suffix+'.webp';
  await path('Color').webp({quality:88}).toFile(output(''));
  await path('NormalGL').webp({quality:88}).toFile(output('normal'));
  const plane=key=>path(key).greyscale().raw().toBuffer();
  const [ao,rough]=await Promise.all(['AmbientOcclusion','Roughness'].map(plane));
  // Three.js reads AO from R, roughness from G. Both maps are linear.
  const arm=Buffer.alloc(size*size*3);
  for(let i=0;i<size*size;i++){
    arm[3*i]=ao[i];
    arm[3*i+1]=rough[i];
  }
  await sharp(arm,{raw:{width:size,height:size,channels:3}}).webp({quality:85}).toFile(output('rough'));
}
(async()=>{
  await surface('Bark015','olive',1024);
  await surface('Ground037','sward',1024);
  const base=dir+'textures/grass_bermuda_01_';
  // The glTF contains RGB only. Keep the separately published mask in
  // the alpha channel so mipmaps preserve the silhouettes of the blades.
  const alpha=await sharp(base+'alpha_1k.png').greyscale().raw().toBuffer();
  await sharp(base+'diff_1k.jpg').joinChannel(alpha,{raw:{width:1024,height:1024,channels:1}})
    .webp({quality:91,alphaQuality:94}).toFile('assets/bermuda.webp');
})();
