const sharp = require('../.tools/node_modules/sharp');
const fs = require('node:fs');

const night=process.argv.includes('--night');
const maps=process.argv.includes('--plans')?
  [['suitesday','suitesday'],['suitesnight','suitesnight']]:
  [night?['night','moonlight']:['illumination','indirect']];
for(const [input,output] of maps){
  sharp(fs.readFileSync('.tools/'+input+'.rgb'), {
    raw: {width:2048, height:2048, channels:3}
  }).webp({lossless:true}).toFile('assets/'+output+'.webp').catch(error=>{
    console.error(error);
    process.exitCode=1;
  });
}
