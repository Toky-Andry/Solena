const {chromium}=require('../.tools/node_modules/playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--force-high-performance-gpu']});
 try {
 const p=await b.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
 p.setDefaultTimeout(90000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,800))});
 const shot=async n=>{
 await p.waitForSelector('main[aria-busy=false]:not(.moving)');
 await p.waitForTimeout(350);
 await p.screenshot({path:'.tools/'+process.argv[2]+n+'.jpg',quality:96});
 };
 await p.goto(process.argv[3]||pathToFileURL('ClickHouse.html').href);
 await shot('Tower');
 await p.click('#enter');
 await p.waitForSelector('main:not(.moving)');
 await p.locator('nav button').nth(1).click();
 await p.waitForSelector('main:not(.moving)');
 async function drag(x,y){
   await p.mouse.move(180,395);await p.mouse.down();
   await p.mouse.move(x,y,{steps:5});await p.mouse.up();
 }
 await drag(1320,285);await drag(1320,395);
 await shot('Terrace');
 await p.locator('nav button').nth(7).click();
 await shot('Garden');
 await drag(600,730);await shot('Branches');
 await p.click('#sunset');await shot('Evening');
 if(errors.length)throw Error(errors.join('\n'));
 console.log("Tree views OK");
 }finally{await b.close()}
})();
