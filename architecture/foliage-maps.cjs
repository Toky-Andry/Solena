// Transcode the original Poly Haven Tree Small 02 textures without changing UVs.
const sharp=require('../.tools/node_modules/sharp');
const path='.tools/raw/tree_small_02';
async function build(){
  for(const [name,source] of Object.entries({pavers:'stone_pavers',grass:'leafy_grass',deck:'wood_floor_deck',flax:'rough_linen'})){
    await sharp('.tools/raw/'+source+'_arm_1k.jpg').webp({quality:91}).toFile('assets/'+name+'rough.webp');
  }
  for(const [name,key] of Object.entries({
    leaf:'leaves_diff',leafnormal:'leaves_nor_gl',leafarm:'leaves_arm',
    twigarm:'branch_arm',barkarm:'arm'
  })){
    const packed=name.endsWith('arm');
    await sharp(path+'_'+key+'_1k.jpg').resize(packed?512:1024)
      .webp({quality:packed?87:92}).toFile('assets/'+name+'.webp');
  }
}
build().catch(e=>{console.error(e);process.exitCode=1;});
