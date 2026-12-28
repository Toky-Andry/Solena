const {chromium}=require('../.tools/node_modules/playwright');
const sharp=require('../.tools/node_modules/sharp');
const fs=require('fs');
const esbuild=require('esbuild');
const path=require('path');
const night=process.argv.includes('--night');
const size=320;
const rooms=[[-2.91,1.38,1.4],[4.45,1.43,2.16],[0,1.48,-2.65],[-4.25,1.52,-2.65],[4.25,1.52,-2.65]];
const js=esbuild.buildSync({stdin:{contents:`
import * as THREE from 'three';
import {setNight} from './evening.js';
import './entrance.js';
import {world} from './model.js';
import {setFloor,band} from './tower.js';
import {selectInterior} from './interiors.js';
import {estate} from './estate.js';
world.add(estate);
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setSize(${size},${size});
const camera=new THREE.PerspectiveCamera(92,1,.035,500);
setFloor(10);
selectInterior(10);
setNight(${night});
band.visible=false;
window.frame=(point,side)=>{
 camera.position.set(point[0],point[1]+35,point[2]);
 camera.up.set(0,1,0);
 if (Math.abs(side[1])) camera.up.set(0,0,-side[1]);
 camera.lookAt(camera.position.clone().add(new THREE.Vector3(...side)));
 renderer.render(world,camera);
 return renderer.domElement.toDataURL().split(',')[1];
};`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false}).outputFiles[0].text;
(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage();
page.on('pageerror',console.error);
const images={};
for(const file of fs.readdirSync('assets').filter(n=>/^(?:[a-z]+\.webp|[a-z_0-9]+\.glb)$/.test(n))){
 images['assets/'+file]='data:image/webp;base64,'+fs.readFileSync('assets/'+file,'base64');
}
// Seed reflections with the last daytime capture on a clean rebuild.
images['assets/nocturne.webp']??=images['assets/probes.webp'];
await page.evaluate(data=>{window.embedded=data},images);
await page.addScriptTag({type:'module',content:js});
await page.waitForFunction(()=>window.frame);
const atlas=[];
for(const [i,center] of rooms.entries()){
 let index=0;
 for(const side of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
  const pixels=await page.evaluate(([center,side])=>window.frame(center,side),[center,side]);
  atlas.push({input:Buffer.from(pixels,'base64'),left:size*index++,top:i*size});
 }
 console.log(i);
}
await sharp({create:{width:6*size,height:5*size,channels:3,background:'black'}}).composite(atlas).webp({quality:89}).toFile(night?'assets/nocturne.webp':'assets/probes.webp');
}finally{await browser.close()}
})();
