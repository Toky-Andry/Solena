const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',
    args:process.argv.includes('--high-performance')?['--force-high-performance-gpu']:[]
  });
  try{
    const page=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,430))});
    await page.goto(process.argv.slice(2).find(a=>!a.startsWith('--'))||require('node:url').pathToFileURL('ClickHouse.html').href);
    await page.waitForSelector('main[aria-busy=false]',{timeout:65000});
    assert.match(await page.title(),/ClickHouse/);
    for(const [width,height] of [[375,812],[820,1180],[1440,810]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(380);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('header button')].every(b=>b.getBoundingClientRect().right<=innerWidth+1)),'header overflow');
      await page.screenshot({path:'.tools/suitecheck'+width+'.jpg',quality:91});
    }
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.click('#spin');
    const result=await page.evaluate(async()=>{
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const canvas=document.querySelector('#tour canvas'),times=[];
      const start=await raf(),w=canvas.width;
      let last=start,minWidth=w,elapsed=0;
      // Match the capped time step of orbit() until at least one full lap.
      while(elapsed<2*Math.PI/.00019){
        const now=await raf();
        minWidth=Math.min(minWidth,canvas.width);
        times.push(now-last);
        elapsed+=Math.min(45,now-last);
        last=now;
      }
      const fps=1000*times.length/(last-start);
      times.sort((a,b)=>a-b);
      return {fps:+fps.toFixed(1),frames:times.length,seconds:(last-start)/1000,
        p90:+times[Math.floor(times.length*.90)].toFixed(1),w,minWidth};
    });
    console.log(result);
    assert.equal(result.minWidth,1440);
    await page.click('#spin');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})();
