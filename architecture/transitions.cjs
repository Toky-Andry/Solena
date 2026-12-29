const {chromium}=require('../.tools/node_modules/playwright'), assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome'});
try{
 const p=await browser.newPage({viewport:{width:960,height:600},reducedMotion:'reduce'});
 p.setDefaultTimeout(65000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
 await p.goto(process.argv[2]||require('node:url').pathToFileURL('ClickHouse.html').href);
 const wait=()=>p.waitForSelector('main:not(.moving)');
 await p.click('#garden');await wait();await p.click('nav button:nth-child(11)');await wait();
 await p.click('nav button:nth-child(13)');await p.emulateMedia({reducedMotion:'no-preference'});
 async function timed(selector,name){
  await p.click(selector);
  const result=await p.evaluate(async()=>{
    let n=0,minOpacity=1;
    const canvas=document.querySelector('#tour canvas');
    const frame=()=>new Promise(requestAnimationFrame);
    const start=await frame();
    while(document.querySelector('main.moving') && n<1200){
      await frame();
      minOpacity=Math.min(minOpacity,Number(getComputedStyle(canvas).opacity));
      n++;
    }
    return [minOpacity,n,Math.round(n*1000/(performance.now()-start)),document.querySelector('#room').textContent];
  });
  const [opacity,frames,fps,room]=result;
  console.log(name,room,frames,'frames',fps,'fps');
  assert.equal(opacity,1);
  assert.ok(frames>1 && frames<1200);
 }
 await timed('[data-stop="14"]','lift');
 await timed('nav button:nth-child(14)','door');
 assert.equal(await p.locator('#room').textContent(),'Salon');
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.click('#back');await wait();
 for(let i=0;i<7;i++)await p.click('#rightView');
 await p.emulateMedia({reducedMotion:'no-preference'});
 await timed('[data-room="4"]','suite');
 assert.equal(await p.locator('#room').textContent(),'Suite');
 await timed('#back','reverse');
 await timed('[data-room="3"]','back');
 assert.equal(await p.locator('#room').textContent(),'Salle de bain');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
})();
