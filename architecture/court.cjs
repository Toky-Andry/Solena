// Exercise the entrance court with real navigation and fixed-size pointer sweeps.
const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:process.argv.includes('--high-performance')?
    ['--force-high-performance-gpu']:[]});
  try{
    const p=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
    p.setDefaultTimeout(70000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,400));});
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,460))}});
    await p.goto(process.argv.slice(2).find(s=>s.startsWith('http'))||pathToFileURL('ClickHouse.html').href);
    const ready=()=>p.waitForSelector('main[aria-busy=false]:not(.moving)');
    const shot=async name=>p.screenshot({path:'.tools/suite'+name+'.jpg',quality:94});
    await ready();
    await p.click('#sunset');await shot('twilight');
    await p.click('#garden');await ready();
    await shot('eveningwalk');
    const enter=async name=>{
      await p.locator('nav').getByRole('button',{name,exact:true}).click();
      await ready();
      assert.equal(await p.locator('#room').textContent(),name);
    };
    await enter('Parvis');
    for(const light of ['sunset','day','night']){
      await p.emulateMedia({reducedMotion:'reduce'});
      await p.click('#'+light);
      await shot('court'+light);
      if(process.argv.includes('--preview'))continue;
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.mouse.move(720,320);await p.mouse.down();
      const stats=await p.evaluate(async()=>{
        const target=document.querySelector('#tour'),canvas=target.querySelector('canvas');
        const frame=()=>new Promise(requestAnimationFrame),times=[];
        let last=await frame();
        for(let j=-15;j<=180;j++){
          target.dispatchEvent(new PointerEvent('pointermove',{
            clientX:720+493*Math.sin(j*Math.PI/90),clientY:320-158*Math.sin(j*Math.PI/180)}));
          const now=await frame();
          if(canvas.width!==1440||canvas.height!==810)throw Error('Drawing buffer resized');
          if(j>0)times.push(now-last);
          last=now;
        }
        times.sort((a,b)=>a-b);
        return {fps:+(180000/times.reduce((a,b)=>a+b)).toFixed(1),
          p90:+times[162].toFixed(1),max:+times.at(-1).toFixed(1)};
      });
      await p.mouse.move(728,320);await p.mouse.up();
      console.log('Parvis 1440x810',light,stats);
    }
    await p.emulateMedia({reducedMotion:'reduce'});
    await p.click('#day');
    if(process.argv.includes('--walk')){
      await p.emulateMedia({reducedMotion:'no-preference'});
      for(const name of ['Hall','Parvis','Jardins']){
        await p.locator('nav').getByRole('button',{name,exact:true}).click();
        const timing=await p.evaluate(async()=>{
          const canvas=document.querySelector('#tour canvas');
          const frame=()=>new Promise(requestAnimationFrame);
          const samples=[];
          let last=await frame();
          while(document.querySelector('main.moving') && samples.length<1200){
            const now=await frame();
            samples.push(now-last);last=now;
            if(canvas.width!==1440||canvas.height!==810)throw Error('Walk resized');
          }
          samples.sort((a,b)=>a-b);
          return {frames:samples.length,fps:+(samples.length*1000/samples.reduce((a,b)=>a+b,0)).toFixed(1),
            p90:samples[Math.floor(samples.length*.9)]?.toFixed(1),max:samples.at(-1)?.toFixed(1)};
        });
        console.log('Walk 1440x810',name,timing);
        assert.ok(timing.frames>1 && timing.frames<1200);
        assert.equal(await p.locator('#room').textContent(),name);
      }
    }else{
      await enter('Hall');await enter('Parvis');await enter('Jardins');
    }
    assert.deepEqual(errors,[]);
    console.log('Parvis, hall, jardins OK');
  }finally{await browser.close()}
})();
