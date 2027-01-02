// Measure actual animation-frame intervals while rotating in the salon and garden.
// Reduced motion skips scripted travel. All frames must keep the same resolution.
const {chromium}=require('../.tools/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');

const viewport=process.argv.includes('--desktop')?{width:1440,height:810}:{width:960,height:600};
const walk=process.argv.includes('--walk');
const all=process.argv.includes('--all');
async function measure(browser,file) {
  const p=await browser.newPage({viewport,reducedMotion:'reduce'});
  try {
    p.setDefaultTimeout(75000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,300));});
    if(process.argv.includes('--gpu'))await p.addInitScript(()=>{
      const gl=WebGL2RenderingContext.prototype;
      const stats=window.renderStats={calls:0,triangles:0};
      for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
        const draw=gl[name];
        gl[name]=function(...args){
          stats.calls++;
          if(args[0]===this.TRIANGLES){
            stats.triangles+=(name.startsWith('drawArrays')?args[2]:args[1])*
              (name.endsWith('Instanced')?args.at(-1):1)/3;
          }
          return draw.apply(this,args);
        };
      }
    });
    await p.goto(file.startsWith('http://127.0.0.1:')?file:pathToFileURL(file).href);
    await p.waitForSelector('#levels button');
    console.log('WebGL',await p.locator('#tour canvas').evaluate(canvas=>{
      const gl=canvas.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
      return debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    }));
    const level=Number(process.argv.find(v=>v.startsWith('--floor='))?.split('=')[1]||6);
    while(+await p.locator('#floor').textContent()!==level) await p.click(+await p.locator('#floor').textContent()<level?'#up':'#down');
    if(process.argv.includes('--sunset')) await p.click('#sunset');
    if(process.argv.includes('--orbit')){
      await p.emulateMedia({reducedMotion:'no-preference'});
      await p.click('#spin');
      await p.waitForTimeout(700);
      const stats=await p.evaluate(async()=>{
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const start=await frame();
        for(let i=0;i<180;i++) await frame();
        return [Math.round(1800000/(performance.now()-start))/10,document.querySelector('canvas').width];
      });
      assert.deepEqual(errors,[]);
      console.log('Orbit',stats[0],'fps',stats[1],'px');
      await p.click('#spin');
      await p.emulateMedia({reducedMotion:'reduce'});
    }
    if(process.argv.includes('--night')) await p.click('#night');
    if(process.argv.includes('--arrival')) await p.emulateMedia({reducedMotion:'no-preference'});
    await p.click('#enter');
    await p.waitForSelector('main:not(.moving)');
    for(const id of process.argv.includes('--landscape')?[1,7,8,9]:process.argv.includes('--suites')?[1,2,5,6,7]:all?[1,2,3,4,5,6,7,8,9]:process.argv.includes('--living')?[1,2]:[2,7]){
      await p.emulateMedia({reducedMotion:'reduce'});
      const button=p.locator('nav button').nth(id);
      await button.click();
      await p.waitForSelector('main:not(.moving)');
      const room=await p.locator('#room').textContent();
      assert.equal(room,await button.textContent(),room+' to '+await button.textContent()+' '+await p.locator('#status').textContent());
      if(walk){
        await p.emulateMedia({reducedMotion:'no-preference'});
        await p.keyboard.down('w');
      }else{
        await p.mouse.move(490,295);
        await p.mouse.down();
      }
      const report=await p.evaluate(async({walk,width,height})=>{
        const canvas=document.querySelector('#tour canvas');
        const tour=document.querySelector('#tour');
        const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
        const times=[];
        const slow=[];
        let last=await frame();
        for(let j=0;j<135;j++){
          if(!walk) tour.dispatchEvent(new PointerEvent('pointermove',{
            clientX:490+100*Math.sin(j*.2),clientY:295
          }));
          if(j===15 && window.renderStats)Object.assign(window.renderStats,{calls:0,triangles:0});
          const now=await frame();
          if(j>=15){
            const elapsed=now-last;
            times.push(elapsed);
            if(elapsed>24)slow.push([j,+elapsed.toFixed(1)]);
          }
          if(canvas.width!==width || canvas.height!==height) throw Error('Unexpected canvas size');
          last=now;
        }
        times.sort((a,b)=>a-b);
        const mean=times.reduce((a,b)=>a+b)/times.length;
        return {slow,stats:window.renderStats,width:canvas.width,meanMs:mean,medianMs:times[60],p90Ms:times[108],fps:1000/mean};
      },{walk,...viewport});
      assert.deepEqual(errors,[]);
      if(walk) await p.keyboard.up('w');
      else await p.mouse.up();
      assert.equal(await p.locator('#liftDialog').isVisible(),false,'Unexpected lift call from '+room);
      if(report.slow.length)console.log(room,'frames >24 ms',report.slow.length,JSON.stringify(report.slow.slice(0,8)));
      if(report.stats)console.log(room,Math.round(report.stats.calls/120),'calls/frame',Math.round(report.stats.triangles/120),'triangles/frame');
      console.log(file,room,Math.round(report.fps*10)/10,'fps',report.width,'px',report.p90Ms.toFixed(1),'ms p90');
    }
  } finally {await p.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',
    args:process.argv.includes('--high-performance')?['--force-high-performance-gpu']:[]
  });
  try {
    const files=process.argv.slice(2).filter(x=>!x.startsWith('--'));
    for(const file of files.length?files:['ClickHouse.html']) await measure(browser,file);
  } finally {await browser.close();}
})();
