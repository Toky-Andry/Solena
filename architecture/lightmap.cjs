const sharp = require('../.tools/node_modules/sharp');
const fs = require('node:fs');

sharp(fs.readFileSync('.tools/illumination.rgb'), {
  raw: {width:2048, height:2048, channels:3}
}).webp({lossless:true}).toFile('assets/indirect.webp').catch(error=>{
  console.error(error);
  process.exitCode=1;
});
