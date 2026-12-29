const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const p=await browser.newPage({viewport:{width:950,height:610},reducedMotion:'reduce'});
 const errors=[];p.on('pageerror',console.log);p.on('console',m=>console.log(m.text().slice(0,440)));
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
 p.setDefaultTimeout(60000);
 const start=Date.now();
 const args=process.argv.slice(2);
 await p.goto(args.includes('--local')?'http://127.0.0.1:3014/':require('node:url').pathToFileURL('ClickHouse.html').href);
 await p.waitForSelector('#levels button');
 console.log('startup ms',Date.now()-start);
 const levels=args.filter(v=>!v.startsWith('--')).map(Number);
 await p.click('#info');
 assert.ok(await p.locator('#about').isVisible());
 await p.click('#close');
for(const i of levels.length?levels:[10,1,2,3,4,5,6,7,8,9,11,12,13,14]){
  while(+await p.locator('#floor').textContent()!==i) await p.click(+await p.locator('#floor').textContent()<i?'#up':'#down');
  const mode=i%2 || args.includes('--night') ? 'night':'day';
  await p.click('#'+mode);
  assert.equal(await p.getAttribute('#'+mode,'aria-pressed'),'true');
  assert.equal(await p.locator('#elevation rect.selected').count(),1);
  await p.click('#enter');
  await p.waitForSelector('main:not(.moving)');
  for(const id of [2,3,4,6,5]){
   const btn=p.locator('nav button').nth(id);
   await btn.click();
   await p.waitForSelector('main:not(.moving)');
   assert.equal(await p.locator('#room').textContent(),await btn.textContent(),'Route '+i+' to '+id);
  }
  if(i>=10 && i<14){
    await p.click('#stairs',{timeout:2500});
    await p.waitForSelector('main:not(.moving)');
    assert.equal(await p.locator('#number').textContent(),(i%2?i-1:i+1)+'e étage');
    await p.locator('nav button').nth(6).click();
    await p.waitForSelector('main:not(.moving)');
  }
  await p.click(mode==='night'?'#day':'#night');
  assert.equal(await p.getAttribute('#'+mode,'aria-pressed'),'false');
  await p.click('#back');
  await p.waitForSelector('main:not(.moving):not(.visiting)',{timeout:3600});
  console.log(i,'ok');
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
})();
