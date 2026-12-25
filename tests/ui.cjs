const {chromium}=require('playwright');
const path=require('node:path'), fs=require('node:fs'), assert=require('node:assert/strict');
const outputs=path.resolve('.impeccable/review');
const assets=process.env.GA_ASSETS || path.resolve('assets');
fs.mkdirSync(outputs,{recursive:true});
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'en-IN',timezoneId:'Asia/Kolkata'});
 const errors=[];
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>{errors.push(e.message); console.error(e)});
 page.on('console',m=>{if(m.type()==='error') {errors.push(m.text());console.warn(m.text())}});
 await page.route('https://appassets.androidplatform.net/**',route=>{
   const file=new URL(route.request().url()).pathname.slice(1);
   if (!/^[a-zA-Z]+\.(html|css|js|ttf|svg|json)$/.test(file)) return route.abort();
   return route.fulfill({path:path.resolve(assets,file)});
 });
 const act=(name,key)=>page.locator('[data-action="'+name+'"]'+(key===undefined?'':'[data-key="'+key+'"]'));
 const click=(name,key)=>act(name,key).first().click();
 const snap=async name=>{
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(150);
  const excess=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  assert.ok(excess<=1, name+' page exceeds window width by '+excess);
  await page.screenshot({path:path.join(outputs,name+'.png')});
 };
 await page.goto('https://appassets.androidplatform.net/index.html');
 await page.waitForSelector('.story');
 await snap('phone');
 for(const [w,h] of [[320,612],[360,760],[600,900],[820,1080]]) {
   await page.setViewportSize({width:w,height:h}); await snap('phone-'+w);
 }
 await page.setViewportSize({width:390,height:844});
 await click('save');
 await click('open');
 await snap('reader');
 await click('annotate');
 await page.fill('#body','My <b>exam</b> note & reminder.');
 await snap('writing');
 await click('commit');
 await click('back');
 await page.reload();
 await page.waitForSelector('.rowstate');
 assert.match(await page.locator('.progress-label').innerText(),/^1 of/);
 await click('section','saved');
 assert.equal(await act('open').count(),1);
 await click('savedView','notes');
 assert.match(await page.locator('.summary').innerText(),/<b>exam/);
 await click('new');
 await page.fill('#noteTitle','Practice note');
 await page.fill('#body','Review CRR');
 await click('commit');
 assert.equal(await page.locator('.row').count(),2);
 await snap('saved');
 await click('open');
 await page.fill('#body','Revise CRR twice');
 await click('back'); await click('cancel'); await click('commit');
 await click('open');await click('delete');await click('remove');
 assert.equal(await act('open').count(),1);
 await click('section','archive');
 await snap('archive');
 await page.selectOption('#day','2026-12-23');
 assert.equal(await act('open').count(),5);
 await click('filter','Schemes');
 assert.equal(await act('open').count(),1);
 await click('section','library');
 await snap('library');
 await click('filter','Schemes');
 assert.equal(await act('open').count(),7);
 await click('search');
 await page.fill('#searchBox','RBI');
 await page.waitForSelector('.row');
 await snap('search');
 await click('open');await click('back');await click('back');
 assert.equal(await act('open').count(),7);
 await click('section','quiz');await snap('quiz');
 await click('choose','Finance');await click('start');
 for(let i=0;i<5;i++) {
   await click('answer',0);
   assert.equal(await page.locator('.correct').count(),1);
   if(i===0) await snap('answer');
   await click('continue');
 }
 await snap('results'); await click('finish');
 await click('section','brief');
 await page.selectOption('#briefDate','2026-12-24');
 assert.equal(await act('open').count(),8);
 await click('filter','Economy');
 assert.equal(await act('open').count(),3);
 await click('section','brief');
 await page.addInitScript(()=>{
   const entry={id:'news-456',title:'Update for <strong>markets</strong>',category:'Finance',date:'2026-12-26',summary:'Here is a story.',source:'SEBI',url:'https://www.sebi.gov.in/',points:['Recall: Which change was announced?']};
   const list=[entry];
   window.Device={
     scheduled(){return true},
     calendar(){return JSON.stringify({days:list.map(i=>i.date),updated:0,running:false})},
     news(period,term,n){return JSON.stringify(list.filter(i=>i.date.startsWith(period)&&i.title.toLowerCase().includes(term)).slice(n,n+100))},
     items(queries){return JSON.stringify(list.filter(i=>JSON.parse(queries).includes(i.id)))},
     refresh(){setTimeout(()=>window.synced(-1),200)},
     openSource(x){window.testSource=x}
   };
 });
 await page.reload();
 await page.waitForSelector('.sync.error');
 await snap('no-service');
 assert.equal(await page.locator('.headline strong').count(),0);
 await click('save');await click('open');await click('source');
 assert.equal(await page.evaluate(()=>window.testSource),'https://www.sebi.gov.in/');
 await click('back');
 await page.evaluate(()=>window.synced(1));
 assert.equal(await page.locator('.sync.error').count(),0);
 await click('section','saved');
 assert.equal(await act('open').count(),2);
 // A job in progress at launch must finish without a concurrent foreground fetch.
 await page.evaluate(()=>{
   let running=true;
   window.Device.calendar=()=>JSON.stringify({days:[],updated:running?0:Date.now(),running});
   window.Device.news=()=>'[]';
   window.Device.refresh=()=>{throw Error('Unexpected second refresh')};
   window.resumeBrief();
   running=false;
 });
 await click('section','brief');
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Daily updates scheduled'));
 if (process.env.GA_FEED_DUMP) {
   const feed=fs.readFileSync(process.env.GA_FEED_DUMP,'utf8').trim().split(/\r?\n/).map(line=>{
     const [id,title,url,source,category,date,summary,points]=line.split('\t');
     return {id,title,url,source,category,date,summary,points:points.split(' • ')};
   });
   assert.ok(feed.length>0 && new Set(feed.map(i=>i.id)).size===feed.length);
   const starter=JSON.parse(fs.readFileSync(path.join(assets,'edition.json'),'utf8'));
   const latest=starter.concat(feed).map(i=>i.date).sort().pop();
   const count=new Set(starter.concat(feed).filter(i=>i.date===latest).map(i=>i.id)).size;
   await page.evaluate(items=>{
     window.Device.calendar=()=>JSON.stringify({days:items.map(i=>i.date),updated:Date.now(),running:false});
     window.Device.news=(period,term,n)=>JSON.stringify(items.filter(i=>i.date.startsWith(period)).slice(n,n+100));
     window.synced(items.length);
   }, feed);
   assert.equal(await act('open').count(),Math.min(25,count+1));
   await click('section','archive');
   while(await act('more').count()) await click('more');
   const inMonth=new Set(starter.concat(feed).filter(i=>i.date.slice(0,7)===latest.slice(0,7)).map(i=>i.id));
   assert.equal(await act('open').count(),inMonth.size);
   const previous=feed.find(i=>i.date.slice(0,7)!==latest.slice(0,7));
   if(previous) {
     await page.selectOption('#month',previous.date.slice(0,7));
     await page.selectOption('#day',previous.date);
     await click('search');
     await page.evaluate(()=>window.synced(1));
     await click('back');
     assert.equal(await page.inputValue('#month'),previous.date.slice(0,7));
     assert.equal(await page.inputValue('#day'),previous.date);
     console.log('Archive date and month stayed aligned across a refresh during search.');
   }
   console.log('Merged '+feed.length+' live notes into '+inMonth.size+' distinct stories for '+latest.slice(0,7));
 }
 assert.equal(errors.length,0);
 console.log('Passed phone and tablet sizes, date & topic filters, notes, read progress, search, bookmarks, quiz, connection errors and refresh recovery.');
} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
