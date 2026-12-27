const esbuild=require('esbuild');
const fs=require('node:fs');
const {chromium}=require('../.tools/node_modules/playwright');
(async()=>{
 const images={};
 for(const name of fs.readdirSync('assets').filter(n=>/^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(n))){
  images['assets/'+name]='data:image/webp;base64,'+fs.readFileSync('assets/'+name,'base64');
 }
 const source=fs.readFileSync('apartment.js','utf8').replace('await lightApartment(flat,surface);','window.scene=flat;');
 const js=esbuild.buildSync({stdin:{contents:source,resolveDir:process.cwd()},format:'esm',bundle:true,write:false}).outputFiles[0].text;
 const browser=await chromium.launch({channel:'chrome'});
 try {
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 await page.evaluate(data=>window.embedded=data,images);
 await page.addScriptTag({type:'module',content:js});
 await page.waitForFunction(()=>window.scene,{},{timeout:30000});
 const file=fs.openSync('.tools/geometry.bin','w');
 await page.exposeFunction('writeColors',str=>fs.writeFileSync('.tools/reflectance.json',str));
 await page.exposeFunction('writeMesh',str=>fs.writeSync(file,Buffer.from(str,'base64')));
 console.log(await page.evaluate(async()=>{
  let triangles=0;
  const materials=[];
  const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  ctx.canvas.width=ctx.canvas.height=1;
  for(const mesh of window.scene.children){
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
    await window.writeMesh(btoa(text));
    triangles+=position.count/3;
  }
  await window.writeColors(JSON.stringify(materials));
  return triangles;
 }));
 fs.closeSync(file);
 }finally{await browser.close()}
})();
