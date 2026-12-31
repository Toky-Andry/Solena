const {chromium}=require('../.tools/node_modules/playwright');
const {pathToFileURL}=require('node:url');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--force-high-performance-gpu']});
 const url=process.argv[2]||pathToFileURL('ClickHouse.html').href;
 const portfolio=process.argv.includes('--portfolio');
 const web=url.startsWith('http') && !portfolio;
 const p=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'});
 const errors=[];
 if(portfolio)p.on('request',req=>{
   if(req.method()!=='GET'||req.url().includes('/api/'))errors.push(req.method()+' '+req.url());
 });
 p.setDefaultTimeout(55000);
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,280));console.log(errors.at(-1))}});
 const shot=async name=>{await p.waitForTimeout(280);await p.screenshot({path:'.tools/suite'+name+'.jpg',quality:94})};
 const wait=()=>p.waitForSelector('main[aria-busy=false]:not(.moving)');
 const click=async selector=>{await p.click(selector);await wait()};
 const api=async body=>p.request.post(new URL('/api/reservations',url).href,{data:body});
 const testIds=[];
 try{
   await p.goto(url);await wait();await shot('reservehome');
   await click('#up');
   await click('#reserve');
   assert.equal(await p.inputValue('#stayUnit'),'10');
   assert.equal(await p.locator('#stayType').textContent(),'Duplex');
   await p.waitForSelector('#confirmStay:enabled');
   await shot('staydesktop');
   await p.fill('#arrivalDate','2096-10-02');
   await p.fill('#departureDate','2096-10-05');
   await p.waitForSelector('#confirmStay:enabled');
   assert.match(await p.locator('#stayTotal').textContent(),/1.095/);
   await click('#moreGuests');
   await click('#moreGuests');
   assert.ok(await p.isDisabled('#moreGuests'));
   await p.selectOption('#stayUnit','1');
   assert.equal(await p.locator('#guestCount').textContent(),'2');
   await p.selectOption('#stayUnit','10');
   await p.waitForSelector('#confirmStay:enabled');
   await click('#confirmStay');
   await p.waitForSelector('#stayItems article');
   await shot('stayconfirmed');
   const key=portfolio?'portfolio.'+new URL('.',url).pathname+'.file':web?'web':'file';
   const id=await p.evaluate(key=>JSON.parse(localStorage.getItem('clickhouse.demo.v1.'+key))[0],key);
   if(portfolio)assert.match(await p.innerText('#stayNote'),/navigateur/);
   testIds.push(id);
   await p.keyboard.press('Escape');
   assert.equal(await p.isVisible('#booking'),false);
   await p.setViewportSize({width:375,height:812});
   await shot('reservemobile');
   await click('#stayRate');
   await p.waitForSelector('#availability[data-ok=false]');
   await p.waitForFunction(()=>document.querySelector('#availability').textContent.includes('déjà réservé'));
   assert.ok(await p.isDisabled('#confirmStay'));
   await shot('staymobile');
   const overflow=await p.locator('#booking').evaluate(e=>e.scrollWidth-e.clientWidth);
   assert.ok(overflow<=1,'booking overflow '+overflow);
   await click('#nextDates');
   await p.waitForSelector('#confirmStay:enabled');
   assert.equal(await p.inputValue('#arrivalDate'),'2096-10-05');
   assert.equal(await p.inputValue('#departureDate'),'2096-10-08');
   assert.match(await p.locator('#stayTotal').textContent(),/1.095/);
   // The receipt and cancellation must still work on a fresh page load.
   await p.reload();await wait();await click('#reserve');
   await click('#manageStays');
   await p.waitForSelector('#stayItems article');
   if(web){
     const stay={floor:11,arrival:'2096-10-04',departure:'2096-10-06',guests:2};
     assert.equal((await api({action:'reserve',stay,id:randomUUID()})).status(),409);
     const next={...stay,arrival:'2096-10-05'};
     assert.equal((await api({action:'check',stay:next})).status(),200);
     assert.equal((await (await api({action:'check',stay:next})).json()).available,true);
     for(const bad of [{arrival:'2096-02-31'},{guests:9},{guests:1.5},{floor:0},{departure:'2096-10-03'}]){
       assert.equal((await api({action:'reserve',stay:{...stay,...bad},id:randomUUID()})).status(),400);
     }
     const a=randomUUID(),b=randomUUID();
     testIds.push(a,b);
     const race=await Promise.all([a,b].map(id=>api({action:'reserve',stay:next,id})));
     assert.deepEqual(race.map(r=>r.status()).sort(),[201,409]);
     const offer=await (await api({action:'check',stay})).json();
     assert.deepEqual(offer,{available:false,nextArrival:'2096-10-06'});
     assert.equal((await (await api({action:'list',ids:[]})).json()).items.length,0);
     console.log('SQLite overlap, shared duplex, check-out boundary, validation and concurrent reservations OK');
   }
   await click('#stayItems article button:first-of-type');
   await click('#stayItems article button:first-of-type');
   await p.waitForFunction(()=>document.querySelector('#stayMessage').textContent.includes('annulée'));
   await click('#manageStays');
   await p.fill('#arrivalDate','2096-10-02');
   await p.fill('#departureDate','2096-10-05');
   await p.waitForSelector('#confirmStay:enabled');
   await click('#closeBooking');
   await click('#enter');
   await click('#reserve');
   assert.equal(await p.inputValue('#stayUnit'),'10');
   await p.keyboard.press('Escape');
   assert.equal(await p.locator('#room').textContent(),'Terrasse');
   assert.deepEqual(errors,[]);
   console.log(portfolio?'Portfolio':web?'Next.js':'Offline','booking, list, cancel and mobile controls OK');
 }finally{
   try{
     if(web){
       const ours=await p.evaluate(()=>JSON.parse(localStorage.getItem('clickhouse.demo.v1.web')||'[]')).catch(()=>[]);
       for(const id of new Set([...testIds,...ours]))await api({action:'cancel',id});
     }
   }finally{await browser.close()}
 }
})();