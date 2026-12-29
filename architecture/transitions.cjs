const {chromium}=require('../.tools/node_modules/playwright'), assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',
    args:process.argv.includes('--high-performance')?['--force-high-performance-gpu']:[]
  });
try{
 const viewport=process.argv.includes('--desktop')?{width:1440,height:810}:{width:960,height:600};
 const p=await browser.newPage({viewport,reducedMotion:'reduce'});
 p.setDefaultTimeout(65000);
 const errors=[];
 const floor=Number(process.argv.find(a=>a.startsWith('--floor='))?.split('=')[1]||14);
 await p.addInitScript(()=>{
   window.linkedPrograms=0;
   const gl=WebGL2RenderingContext.prototype,link=gl.linkProgram;
   gl.linkProgram=function(program){
     window.linkedPrograms++;
     return link.call(this,program);
   };
 });
 p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))});
 await p.goto(process.argv.slice(2).find(arg=>!arg.startsWith('--'))||require('node:url').pathToFileURL('ClickHouse.html').href);
 const wait=()=>p.waitForSelector('main:not(.moving)');
 await p.waitForSelector('main[aria-busy=false]');
 console.log('WebGL',await p.locator('#tour canvas').evaluate(canvas=>{
   const gl=canvas.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
   return debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
 }));
 await p.click('#garden');await wait();await p.click('nav button:nth-child(11)');await wait();
 await p.click('nav button:nth-child(13)');await p.emulateMedia({reducedMotion:'no-preference'});
 async function timed(selector,name){
  const [display,programs]=await p.locator('#tour canvas').evaluate(c=>[[c.width,c.height],window.linkedPrograms]);
  await p.click(selector);
  const result=await p.evaluate(async()=>{
    let n=0,minOpacity=1;
    const intervals=[];
    const canvas=document.querySelector('#tour canvas');
    const frame=()=>new Promise(requestAnimationFrame);
    const width=canvas.width,height=canvas.height;
    let changed=0;
    let last=await frame();
    const start=last;
    while(document.querySelector('main.moving') && n<1200){
      const now=await frame();
      intervals.push(now-last);
      last=now;
      if(canvas.width!==width || canvas.height!==height) changed++;
      minOpacity=Math.min(minOpacity,Number(getComputedStyle(canvas).opacity));
      n++;
    }
    intervals.sort((a,b)=>a-b);
    return {minOpacity,n,fps:Math.round(n*10000/(last-start))/10,room:document.querySelector('#room').textContent,
      width,height,changed,p95:Math.round(intervals[Math.floor(.95*n)]),worst:Math.round(intervals.at(-1))};
  });
  const {minOpacity:opacity,n:frames,fps,room,width,height,changed,p95,worst}=result;
  const linked=await p.evaluate(()=>window.linkedPrograms)-programs;
  console.log(name,room,frames,'frames',fps,'fps',width,height,changed,'resized',p95,'ms p95',worst,'ms max',linked,'new programs');
  if(name==='door' || name==='revisit')assert.equal(linked,0,name+' linked new WebGL programs at floor '+floor);
  assert.deepEqual([width,height],display,name+' changed the initial drawing buffer');
  assert.equal(changed,0,name+' changed resolution in motion');
  assert.equal(opacity,1);
  assert.ok(frames>1 && frames<1200);
 }
 if(process.argv.includes('--entry-only')){
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.click('[data-stop="'+floor+'"]');await wait();
   await p.emulateMedia({reducedMotion:'no-preference'});
 }else await timed('[data-stop="'+floor+'"]','lift');
 await timed('nav button:nth-child(14)','door');
 assert.equal(await p.locator('#room').textContent(),'Salon');
 if(process.argv.includes('--entry-only')){
   assert.deepEqual(errors,[]);
   return;
 }
 await timed('nav button:nth-child(12)','return');
 assert.equal(await p.locator('#room').textContent(),'Palier');
 await timed('nav button:nth-child(14)','revisit');
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.click('#back');await wait();
 await p.emulateMedia({reducedMotion:'no-preference'});
 await timed('#enter','front');
 assert.equal(await p.locator('#room').textContent(),'Terrasse');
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
