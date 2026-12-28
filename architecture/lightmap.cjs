const sharp = require('../.tools/node_modules/sharp');
const fs = require('node:fs');

const night=process.argv.includes('--night');
sharp(fs.readFileSync(night?'.tools/night.rgb':'.tools/illumination.rgb'), {
  raw: {width:2048, height:2048, channels:3}
}).webp({lossless:true}).toFile(night?'assets/moonlight.webp':'assets/indirect.webp').catch(error=>{
  console.error(error);
  process.exitCode=1;
});
