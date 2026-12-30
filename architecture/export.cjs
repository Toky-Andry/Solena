const esbuild=require('esbuild');
const fs=require('node:fs');
const {chromium}=require('../.tools/node_modules/playwright');
(async()=>{
 const images={};
 for(const name of fs.readdirSync('assets').filter(n=>/^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(n))){
  images['assets/'+name]='data:image/webp;base64,'+fs.readFileSync('assets/'+name,'base64');
 }
 const plans=process.argv.includes('--plans');
 const source=plans?`import {layout,stepSets} from "./plans.js"; window.scene={layout,stepSets};`:fs.readFileSync('apartment.js','utf8')
   // The flutes, bindings and lathed pieces inherit the lightmap of their solid proxies.
   .replace(/fitJoinery\(flat,.*?\);/,'')
   .replace('await lightApartment(flat,surface);','window.scene=flat;');
 const js=esbuild.buildSync({stdin:{contents:source,resolveDir:process.cwd()},format:'esm',bundle:true,write:false}).outputFiles[0].text;
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 // The geometry export can regenerate the suite atlases from scratch.
 images['assets/suitesday.webp']??=images['assets/indirect.webp'];
 images['assets/suitesnight.webp']??=images['assets/moonlight.webp'];
 await page.evaluate(data=>window.embedded=data,images);
 await page.addScriptTag({type:'module',content:js});
 await page.waitForFunction(()=>window.scene,{},{timeout:30000});
 for(const floor of plans?[10,11,12,13,14]:[0]){
  const suffix=floor||'';
  const file=fs.openSync('.tools/geometry'+suffix+'.bin','w');
  await page.exposeFunction('writeColors'+floor,str=>fs.writeFileSync('.tools/reflectance'+suffix+'.json',str));
  await page.exposeFunction('writeMesh'+floor,str=>fs.writeSync(file,Buffer.from(str,'base64')));
  console.log(await page.evaluate(async floor=>{
   let triangles=0;
   const materials=[];
   const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
   ctx.canvas.width=ctx.canvas.height=1;
   const meshes=floor?[...window.scene.layout(floor).group.children,
     ...(window.scene.stepSets.get(floor)?.children??[])]:window.scene.children;
   for(const mesh of meshes){
     if(!mesh.geometry?.attributes.uv1) continue;
     const {position,normal,uv1}=mesh.geometry.attributes;
     const {color,map,metalness}=mesh.material;
     let rho=color.toArray();
     if(map?.image){
       ctx.clearRect(0,0,1,1);
       ctx.drawImage(map.image,0,0,1,1);
       const pixel=ctx.getImageData(0,0,1,1).data;
       rho=rho.map((v,i)=>v*(pixel[i]/255)**2.2);
     }
     materials.push([position.count/3,...rho.map(v=>Math.min(.82,v)*(1-metalness))]);
     const data=new Float32Array(position.count*8);
     for(let i=0;i<position.count;i++){
       data.set(position.array.subarray(i*3,i*3+3),i*8);
       data.set(normal.array.subarray(i*3,i*3+3),i*8+3);
       data.set(uv1.array.subarray(i*2,i*2+2),i*8+6);
     }
     const bytes=new Uint8Array(data.buffer);
     let text='';
     for(let i=0;i<bytes.length;i+=16384) text+=String.fromCharCode(...bytes.subarray(i,i+16384));
     await window['writeMesh'+floor](btoa(text));
     triangles+=position.count/3;
   }
   await window['writeColors'+floor](JSON.stringify(materials));
   return triangles;
  },floor));
  fs.closeSync(file);
 }
 }finally{await browser.close()}
})();
