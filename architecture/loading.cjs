const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--force-high-performance-gpu']});
 try{
 const mobile=process.argv.includes('--mobile');
 const pixel=process.argv.includes('--pixel');
 const p=await browser.newPage(pixel?{
  viewport:{width:412,height:915},hasTouch:true,isMobile:true,deviceScaleFactor:2.625,reducedMotion:'reduce'
 }:{viewport:mobile?{width:390,height:844}:{width:1440,height:810}});
 p.setDefaultTimeout(90000);
 p.on('requestfailed',r=>console.log('Failed',r.url().slice(-90)));
 const errors=[];
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,380))});
 p.on('pageerror',e=>{console.error(e.message.slice(0,350));errors.push(e.message)});
 await p.addInitScript(()=>{
   window.samples=[];window.milestones={};
   new MutationObserver(()=>{
     const v=document.querySelector('#loadMeter')?.getAttribute('aria-valuenow');
     if(v!=null && window.samples.at(-1)!==+v){
       window.samples.push(+v);
       if(+v>=84) window.milestones[v]=Math.round(performance.now());
     }
   }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-valuenow']})
 });
 await p.goto(process.argv[2],{waitUntil:'domcontentloaded'});
 if(!process.argv.includes('--baseline')){
   await p.waitForSelector('#loadMeter[aria-valuenow]:not([aria-valuenow="0"])',{timeout:60000});
   await p.screenshot({path:'.tools/load'+(mobile?'mobile':'desktop')+'.jpg',quality:94});
 }
 await p.waitForSelector('main[aria-busy=false]',{timeout:120000});
 const info=await p.evaluate(()=>({mobileAssets:!!window.phoneFiles,
  bytes:performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.encodedBodySize,0),
  ms:Math.round(performance.now()),milestones:window.milestones,samples:window.samples,
  assets:performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/')).map(x=>[x.name.split('/').pop(),Math.round(x.startTime),Math.round(x.responseEnd)])}));
 console.log(info.ms,info.bytes,'bytes',info.milestones,info.mobileAssets,info.samples.slice(-6),info.assets.length,info.assets.slice(-4),errors);
 fs.writeFileSync('.tools/'+process.argv[3]+'.json',JSON.stringify(info));
 if(pixel){
   const shot=async label=>{
     await p.waitForSelector('main[aria-busy=false]:not(.moving)');
     await p.screenshot({path:'.tools/phone'+label+'.jpg',quality:90});
   };
   await shot('Tower');
   await p.tap('#garden');
   await shot('Garden');
   await p.tap('#back');
   await shot('Return');
   await p.tap('#enter');
   await shot('Flat');
 }
 assert.deepEqual(errors,[]);
 if(!process.argv.includes('--baseline')){
 if(process.argv.includes('--check-assets')){
   assert.equal(info.mobileAssets,mobile);
   const requests=await p.evaluate(()=>performance.getEntriesByType('resource')
      .map(r=>new URL(r.name).pathname).filter(n=>n.includes('/assets/')&&!n.endsWith('.jpg')));
   assert.ok(requests.length>=85);
   assert.equal(new Set(requests).size,requests.length);
   assert.ok(requests.every(r=>r.includes('/assets/mobile/')===mobile));
 }
 assert.equal(info.samples[0],0);assert.equal(info.samples.at(-1),100);
 assert.ok(info.samples.every((v,i,a)=>!i||v>a[i-1]));
 }
 }finally{await browser.close()}
})();
