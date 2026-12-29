const {chromium}=require('../.tools/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:{width:960,height:600},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,360))});
    await page.goto(process.argv[2]||require('node:url').pathToFileURL('ClickHouse.html').href);
    await page.waitForSelector('#levels button',{timeout:65000});
    await page.click('#garden');
    await page.waitForSelector('main:not(.moving)');
    const shot=name=>page.screenshot({path:'.tools/suite'+name+'.jpg',quality:95});
    await shot('avenue');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.click('#sunset');
    await page.waitForTimeout(810);
    await shot('sunmid');
    await page.waitForTimeout(1250);
    await shot('golden');
    await page.click('#day');
    await page.waitForTimeout(350);
    await page.click('#night');
    await page.waitForTimeout(3100);
    await page.waitForSelector('main:not(.travelling)');
    await shot('bluehour');
    assert.equal(await page.getAttribute('#night','aria-pressed'),'true');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})();
