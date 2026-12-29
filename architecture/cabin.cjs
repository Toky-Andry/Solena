const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1120,height:720},reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,430));console.log(errors.at(-1))}});
  const shot=name=>p.screenshot({path:'.tools/suite'+name+'.jpg',quality:94});
  await p.goto(process.argv[2]||require('node:url').pathToFileURL('ClickHouse.html').href);
  await p.waitForSelector('main[aria-busy=false]',{timeout:55000});
  const click=async s=>{await p.click(s);await p.waitForSelector('main:not(.moving)')};
  await click('#garden');
  await click('nav button:nth-child(11)');
  await shot('hall');
  await click('nav button:nth-child(13)');
  // Step through the accessible reduced-motion path frame by frame.
  await p.evaluate(()=>{
    const events=[];
    window.requestAnimationFrame=fn=>{events.push(fn);return events.length};
    window.step=()=>events.splice(0).forEach(fn=>fn(performance.now()));
    document.querySelector('[data-stop="14"]').click();
  });
  for(const name of ['queue','open','inside','turned','shut','ride','exit','landing','out']){
    await p.evaluate(()=>window.step());
    await shot('car'+name);
  }
  assert.deepEqual(errors,[]);
  assert.equal(await p.locator('#number').textContent(),'14e étage');
 }finally{await browser.close()}
})();
