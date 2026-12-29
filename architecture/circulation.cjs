const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:1120,height:720},reducedMotion:'reduce'});
 p.setDefaultTimeout(65000);
 const errors=[];
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,400));errors.push(m.text())}});
 await p.goto(process.argv[2]||require('node:url').pathToFileURL('ClickHouse.html').href);
 await p.waitForSelector('#levels button');
 const shot=async name=>{await p.waitForTimeout(150);await p.screenshot({path:'.tools/suite'+name+'.jpg',quality:92})};
 async function go(selector,expected){
   await p.locator(selector).click({timeout:9000});
   await p.waitForSelector('main:not(.moving)');
   const name=await p.locator('#room').textContent();
   console.log(name,await p.locator('#number').textContent(),await p.locator('#status').textContent());
   if(expected)assert.equal(name,expected);
 }
 const item=n=>'nav button:nth-child('+(n+1)+')';
 await go('#garden','Jardins');await shot('avenue');
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.mouse.move(430,370);
 await p.mouse.down();
 await p.mouse.move(570,380);
 await p.waitForTimeout(250);
 await p.mouse.up();
 await p.waitForSelector('main:not(.travelling)');
 await p.emulateMedia({reducedMotion:'reduce'});
 await go(item(8),'Pergola');
 await go(item(9),'Bassin');await shot('pool');
 await p.click('#night');await shot('poolnight');
 await p.click('#day');
 await go(item(10),'Hall');await shot('hall');
 // Select the left cabin in 3D from the standard hall viewpoint.
 await p.mouse.click(360,295);
 await p.waitForSelector('#liftDialog[open]',{timeout:4500});
 assert.equal(await p.getAttribute('[data-car="0"]','aria-pressed'),'true');
 await shot('lift');
 await go('[data-stop="14"]','Palier');await shot('corridor');
 await go(item(13),'Salon');await shot('home');
 await p.click('#sunset');await shot('homesunset');
 await p.click('#night');await shot('homenight');
 await p.click('#day');
 await go(item(3),'Salle de bain');await shot('bath');
 await go(item(2),'Salon');
 await go(item(11),'Palier');await shot('lifts');
 await p.click(item(12));await p.click('[data-car="1"]');
 await go('[data-stop="6"]','Palier');
 await p.click(item(12));await go('[data-stop="0"]','Hall');
 await go(item(7),'Jardins');await go('#back','Tour');
 for(let i=0;i<7;i++) await p.click('#rightView');
 await shot('rearentry');
 for(const [fraction,name] of [[.5,'Salle de bain'],[.74,'Suite'],[.26,'Chambre']]){
   const button=p.locator('#levels button').nth(3);
   const box=await button.boundingBox();
   await button.click({position:{x:box.width*fraction,y:box.height*.5}});
   await p.waitForSelector('main:not(.moving)');
   console.log('direct',await p.locator('#room').textContent());
   assert.equal(await p.locator('#room').textContent(),name);
   await go('#back','Tour');
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
