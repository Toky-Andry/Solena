const esbuild=require('esbuild');
const fs=require('node:fs');
const {chromium}=require('../.tools/node_modules/playwright');
(async()=>{
 const images={};
 for(const name of fs.readdirSync('assets').filter(n=>/^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(n))){
  images['assets/'+name]='data:image/webp;base64,'+fs.readFileSync('assets/'+name,'base64');
 }
 const garden=process.argv.includes('--garden');
 const source=garden ? fs.readFileSync('garden.js','utf8')+`
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
 import {prepareForestExport} from './estate.js';
 prepareForestExport();
 const scene=new T.Group();
 scene.add(grounds,shadeStructure,planting,estate);
 for(const obj of [...grounds.children]) {
   if(obj.material.isShaderMaterial) obj.material=new T.MeshStandardMaterial({color:0x23909c,roughness:.13});
   else if(obj.material.transparent && obj.material.isMeshBasicMaterial) grounds.remove(obj);
 }
 // Do not serialize the tour's LOD buffers and runtime metadata as extras.
 scene.traverse(o=>{o.userData={};});
 window.scene=()=>new GLTFExporter().parseAsync(scene,{binary:true,maxTextureSize:512});
 ` : fs.readFileSync('apartment.js','utf8').split('unwrap(flat);')[0]+`
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
 flat.remove(...replaced);
 fitJoinery(flat,mediaFront,{Clay:clay,Ink:ink,Sand:sand},books);
 const flowers=new T.Mesh(tulips.getObjectByName('Tulips').geometry,
   new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.68}));
 flowers.position.set(-2.66,.824,2.48);
 flat.add(flowers);
 const furnishings=new T.Group();
 for(const obj of [...flat.children]) {
   if(!obj.isMesh || obj.geometry.userData.architecture) continue;
   if(!obj.material.isMeshStandardMaterial){
     const original=obj.material;
     obj.material=new T.MeshStandardMaterial({color:original.color,emissive:original.transparent?0:original.color,transparent:original.transparent,opacity:original.opacity});
   }
   if(!obj.name) obj.name=obj.material.name || obj.geometry.type;
   furnishings.add(obj);
 }
 window.scene=()=>new GLTFExporter().parseAsync(furnishings,{binary:true,maxTextureSize:1024});
 `;
 const js=esbuild.buildSync({stdin:{contents:source,resolveDir:process.cwd()},format:'esm',bundle:true,write:false}).outputFiles[0].text;
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 await page.evaluate(data=>window.embedded=data,images);
 await page.addScriptTag({type:'module',content:js});
 await page.waitForFunction(()=>window.scene,{},{timeout:30000});
 const file=fs.openSync(garden?'.tools/gardens.glb':'.tools/furniture.glb','w');
 await page.exposeFunction('chunk',str=>fs.writeSync(file,Buffer.from(str,'base64')));
 await page.evaluate(async()=>{
   const data=new Uint8Array(await window.scene());
   for(let i=0;i<data.length;i+=393216){
     let text='';
     for(let j=i;j<Math.min(i+393216,data.length);j+=16384) text+=String.fromCharCode(...data.subarray(j,j+16384));
     await window.chunk(btoa(text));
   }
 });
 fs.closeSync(file);
 }finally{await browser.close()}
})();
