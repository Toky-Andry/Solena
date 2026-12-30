const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',
   args:process.argv.includes('--high-performance')?['--force-high-performance-gpu']:[]
 });
 try{
 const p=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,380))}});
 const start=Date.now();
 await p.goto(process.argv.slice(2).find(a=>!a.startsWith('--'))||require('node:url').pathToFileURL('ClickHouse.html').href,{waitUntil:'domcontentloaded'});
 const shot=name=>p.screenshot({path:'.tools/suite'+name+'.jpg',quality:94});
 await shot('loading');
 await p.waitForSelector('main[aria-busy=false]',{timeout:70000});
 console.log('ready ms',Date.now()-start);
 await shot('overview');
 if(process.argv.includes('--cover')){
   const hide=await p.addStyleTag({content:'main > :not(#tour){display:none!important}'});
   await p.screenshot({path:'assets/arrival.jpg',quality:86});
   await hide.evaluate(s=>s.remove());
 }
 const width=()=>p.locator('#tour canvas').evaluate(c=>c.width);
 const w=await width();
 assert.equal(w,1440);
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.click('#spin');
 const fps=await p.evaluate(async()=>{
   const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   for(let n=0;n<15;n++)await frame();
   const start=await frame();
   for(let n=0;n<120;n++)await frame();
   return 120000/(performance.now()-start);
 });
 console.log('Orbit 1440x810',fps.toFixed(1),'fps');
 assert.equal(await width(),w);
 await shot('orbit');
 await p.click('#spin');
 await p.emulateMedia({reducedMotion:'reduce'});
 for(let i=0;i<3;i++)await p.click('#up');
 await p.click('#enter');
 await p.waitForSelector('main:not(.moving)');
 await p.locator('nav button').nth(1).click();
 await p.waitForSelector('main:not(.moving)');
 await p.mouse.move(680,310);
 await p.mouse.down();
 await p.mouse.move(680+Math.PI*810/(77*Math.PI/180),334);
 await p.mouse.up();
 assert.equal(await width(),w);
 await shot('view13');
 if(process.argv.includes('--forest')){
   // Sweep the visible woodland from a high terrace. Drive the same pointer
   // handler as a visitor, sampling both framebuffer dimensions every frame.
   assert.equal(await p.locator('#floor').textContent().then(Number),13);
   for(const mode of ['day','sunset','night']){
     await p.emulateMedia({reducedMotion:'reduce'});
     await p.click('#'+mode);
     await p.emulateMedia({reducedMotion:'no-preference'});
     await p.waitForSelector('main:not(.moving)');
     await p.mouse.move(680,310);
     await p.mouse.down();
     const report=await p.evaluate(async()=>{
       const target=document.querySelector('#tour'),canvas=target.querySelector('canvas');
       const frame=()=>new Promise(requestAnimationFrame);
       const times=[];
       let last=await frame();
       for(let j=-15;j<=180;j++){
         const x=680+550*Math.sin(j*Math.PI/90);
         target.dispatchEvent(new PointerEvent('pointermove',{clientX:x,clientY:310}));
         const now=await frame();
         if(canvas.width!==1440 || canvas.height!==810)throw Error('Forest render resized');
         if(j>0)times.push(now-last);
         last=now;
       }
       times.sort((a,b)=>a-b);
       return {fps:+(1000*times.length/times.reduce((a,b)=>a+b,0)).toFixed(1),
         p90:+times[Math.floor(times.length*.9)].toFixed(1),max:+times.at(-1).toFixed(1)};
     });
     // Release away from the drag origin to avoid selecting the floor.
     await p.mouse.move(689,310);
     await p.mouse.up();
     console.log('Forest 1440x810',mode,report);
     await shot('forest'+mode);
   }
 }
 console.log('orbit width',w,'floor',await p.locator('#number').textContent());
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})();
