const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--force-high-performance-gpu']});
 try{
 const mobile=process.argv.includes('--mobile');
 const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:810}});
 const errors=[];
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,380))});
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
   window.samples=[];
   new MutationObserver(()=>{
     const v=document.querySelector('#loadMeter')?.getAttribute('aria-valuenow');
     if(v!=null && window.samples.at(-1)!==+v)window.samples.push(+v);
   }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-valuenow']})
 });
 await p.goto(process.argv[2],{waitUntil:'domcontentloaded'});
 if(!process.argv.includes('--baseline')){
   await p.waitForSelector('#loadMeter[aria-valuenow]:not([aria-valuenow="0"])',{timeout:60000});
   await p.screenshot({path:'.tools/load'+(mobile?'mobile':'desktop')+'.jpg',quality:94});
 }
 await p.waitForSelector('main[aria-busy=false]',{timeout:120000});
 const info=await p.evaluate(()=>({ms:Math.round(performance.now()),samples:window.samples,
  assets:performance.getEntriesByType('resource').filter(x=>x.name.includes('/assets/')).map(x=>[x.name.split('/').pop(),Math.round(x.startTime),Math.round(x.responseEnd)])}));
 console.log(info.ms,info.samples.slice(-6),info.assets.length,info.assets.slice(-4),errors);
 fs.writeFileSync('.tools/'+process.argv[3]+'.json',JSON.stringify(info));
 assert.deepEqual(errors,[]);
 if(!process.argv.includes('--baseline')){
 assert.equal(info.samples[0],0);assert.equal(info.samples.at(-1),100);
 assert.ok(info.samples.every((v,i,a)=>!i||v>a[i-1]));
 }
 }finally{await browser.close()}
})();
