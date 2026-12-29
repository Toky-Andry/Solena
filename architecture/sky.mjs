import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {FloatType} from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
const sharp=createRequire(import.meta.url)('../.tools/node_modules/sharp');
const file=readFileSync(process.argv[2] || '.tools/alps_field.hdr');
const {data,width,height}=new HDRLoader().setDataType(FloatType)
  .parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.length));
const pixels=Buffer.alloc(width*height*3);
const hemispheres=[[0,0,0],[0,0,0]];
// Integrate diffuse light against projected solid angle. Direct sun is
// rendered separately so it can move without leaving a second solar disc.
for(let y=0;y<height;y++){
  const a=Math.PI*((y+.5)/height-.5);
  const sum=hemispheres[a<0?0:1],weight=Math.abs(Math.cos(a)*Math.sin(a));
  for(let x=0;x<width;x++){
    const i=y*width+x;
    const direct=Math.max(1,data[4*i]/2);
    for(let c=0;c<3;c++){
      const linear=data[4*i+c]/direct;
      sum[c]+=weight*linear;
      pixels[i*3+c]=Math.min(255,Math.round(42.5*Math.log2(1+linear*16)));
    }
  }
}
const colors=hemispheres.map(sum=>sum.map(v=>+(v/Math.max(...sum)).toFixed(5)));
writeFileSync('architecture/skylight.json',JSON.stringify(colors)+'\n');
await sharp(pixels,{raw:{width,height,channels:3}}).webp({quality:95,effort:5}).toFile('assets/alps.webp');
