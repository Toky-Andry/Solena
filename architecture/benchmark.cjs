// Measure actual animation-frame intervals while rotating in the salon and garden.
// Reduced motion skips scripted travel and keeps resolution fixed.
const {chromium}=require('../.tools/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

const walk=process.argv.includes('--walk');
async function measure(browser,file,garden) {
  const p=await browser.newPage({viewport:{width:960,height:600},reducedMotion:'reduce'});
  try {
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,300));});
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#levels button');
    await p.click(garden?'#garden':'#enter');
    await p.waitForSelector('main:not(.moving)');
    await p.locator('nav button').nth(garden?7:2).click();
    await p.waitForSelector('main:not(.moving)');
    assert.equal(await p.locator('#room').textContent(),garden?'Jardins':'Salon');
    if(walk){
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.keyboard.down('w');
    }else{
      await p.mouse.move(490,295);
      await p.mouse.down();
    }
    const report=await p.evaluate(async(walk)=>{
      const canvas=document.querySelector('#tour canvas');
      const tour=document.querySelector('#tour');
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const times=[];
      let last=await frame();
      for(let j=0;j<75;j++){
        if(!walk) tour.dispatchEvent(new PointerEvent('pointermove',{
          clientX:490+100*Math.sin(j*.2),clientY:295
        }));
        const now=await frame();
        if(j>=15) times.push(now-last);
        if(!walk && (canvas.width!==960 || canvas.height!==600)) throw Error('Unexpected canvas size');
        last=now;
      }
      times.sort((a,b)=>a-b);
      const mean=times.reduce((a,b)=>a+b)/times.length;
      return {width:canvas.width,meanMs:mean,medianMs:times[30],p90Ms:times[54],fps:1000/mean};
    },walk);
    assert.deepEqual(errors,[]);
    console.log(file,garden?"Jardins":"Salon",report);
  } finally {await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const files=process.argv.slice(2).filter(x=>x!=='--walk');
    for(const file of files.length?files:['Solena.html']) for(const garden of [false,true]) await measure(browser,file,garden);
  } finally {await browser.close();}
})();
