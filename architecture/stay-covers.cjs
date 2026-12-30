// Recreate the four booking thumbnails from the navigable apartments.
const {chromium}=require('../.tools/node_modules/playwright');
const sharp=require('../.tools/node_modules/sharp');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--force-high-performance-gpu']});
 try {
   const p=await browser.newPage({viewport:{width:1300,height:970},reducedMotion:'reduce'});
   const errors=[];
   p.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.log(msg.text().slice(0,225))}});
   p.on('pageerror',error=>{errors.push(error.message);console.log(error.message.slice(0,190))});
   p.setDefaultTimeout(60000);
   await p.goto(process.argv[2]||pathToFileURL('ClickHouse.html').href);
   await p.waitForSelector('main[aria-busy=false]');
   const go=async selector=>{await p.click(selector);await p.waitForSelector('main:not(.moving)')};
   for(const [name,n,room,offset,period] of [
     ['duplex',10,2,359,'sunset'],['penthouse',14,5,0,'day'],
     ['family',6,2,-215,'day'],['studio',1,4,0,'day']
   ]){
     await go('#'+period);
     while(+await p.locator('#floor').textContent()!==n)
       await go(+await p.locator('#floor').textContent()<n?'#up':'#down');
     await go('#enter');
     await go('nav button:nth-child('+(room+1)+')');
     if(offset){
       await p.mouse.move(661,435);
       await p.mouse.down();
       await p.mouse.move(661+offset,411);
       await p.mouse.up();
     }
     const hide=await p.addStyleTag({content:'main > :not(#tour){visibility:hidden!important;opacity:0!important}'});
     await p.waitForTimeout(250);
     const image=await p.screenshot({clip:{x:310,y:0,width:680,height:970}});
     await hide.evaluate(el=>el.remove());
     assert.deepEqual(errors,[]);
     await sharp(image).webp({quality:91}).toFile('assets/stay'+name+'.webp');
     console.log(name,n);
     await go('#back');
   }
 }finally{await browser.close()}
})();