/* Simulate an interrupted Steam window, a current day and a static localhost. No network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{})});
 try{
   const p=await browser.newPage({locale:'zh-CN',acceptDownloads:true});
   const html=fs.readFileSync(path.resolve(process.env.PP_DOCS||'docs','lab.html'),'utf8');
   const today=new Date().toISOString().slice(0,10);
   let state='static';
   await p.route('**/*',async r=>{
     const url=new URL(r.request().url());assert.equal(url.hostname,'127.0.0.1');
     if(url.pathname==='/api/health'&&state!=='static')return r.fulfill({json:{ok:true}});
     if(url.pathname==='/api/reviews'){
       if(['skipped','duplicate','weak'].includes(state)){
         const weak=state==='weak';
         const rows=Array.from({length:weak?41:8},(_,i)=>{
           const before=i<(weak?21:4);
           const hit=weak?i<4||i>=37:i>=4;
           return {review:(hit?'浮桥！':'')+String.fromCodePoint(0x7000+i),date:before?'2026-02-09':'2026-02-10',voted_up:true,hours:3,edited:false};
         });
         const n=rows.length+3,complete=state!=='duplicate';
         return r.fulfill({json:{rows,complete,oldest:rows[0].date,reason:complete?'complete':'mismatch',
             scanned:n,pages:1,skipped:3,matched:n}});
       }
       const partial=state==='partial',date=partial?'2026-02-10':today;
       return r.fulfill({json:{rows:[{review:'评测甲',date,voted_up:true,hours:3,edited:false}],
         complete:!partial,oldest:date,reason:partial?'limit':'complete',scanned:1,pages:1,skipped:0,matched:partial?40:1}});
     }
     await r.fulfill({contentType:'text/html; charset=utf-8',body:html});
   });
   p.setDefaultTimeout(5000);
   await p.goto('http://127.0.0.1:51860/lab.html');
   await p.click('#connect');await p.waitForFunction(()=>document.querySelector('#service').textContent.includes('失败'));
   assert.ok(await p.isDisabled('#go'));await p.click('#stop');
   for(const kind of ['partial','ongoing']){
     state=kind;
     await p.click('#connect');await p.fill('#appid','620');await p.fill('#cut',kind==='partial'?'2026-02-10':today);
     await p.selectOption('#size','1');await p.click('#go');await p.locator('#importBox').waitFor({state:'hidden'});
     assert.match(await p.innerText('#quality'),/覆盖不全/);
     assert.equal(await p.isDisabled('#suggest'),true);
     await p.click('#export');
     const [d]=await Promise.all([p.waitForEvent('download'),p.click('#daily')]);
     const [header,a,b]=fs.readFileSync(await d.path(),'utf8').trim().split('\r\n');
     assert.match(header,/day_coverage/);
     if(kind==='partial'){assert.match(a,/"all","",""/);assert.match(a,/"uncovered"$/)}
     assert.ok(b.endsWith('"partial","'+kind+'"'));
     await p.click('#output .close');await d.delete();
   }
   for (const kind of ['skipped','duplicate','weak']){
     state=kind;
     await p.click('#connect');await p.fill('#appid','620');await p.fill('#cut','2026-02-10');await p.selectOption('#size','1');
     await p.click('#go');await p.locator('#importBox').waitFor({state:'hidden'});
     assert.match(await p.innerText('#quality'),/跳过 3 条/);
     assert.equal(await p.isDisabled('#suggest'),kind==='duplicate');
     if(kind==='duplicate'){assert.match(await p.innerText('#quality'),/覆盖不全/);continue}
     await p.click('#suggest');await p.locator('#suggest[aria-busy=false]').waitFor();
     if(kind==='weak'){
       assert.equal(await p.locator('#terms button').count(),0);
       assert.match(await p.innerText('#terms'),/G² ≥ 1/);
       await p.fill('#term','浮桥');await p.click('#findTerm');
       assert.match(await p.innerText('#wordstat'),/4\/21.*4\/20/);
     }else{
       assert.match(await p.innerText('#quality'),/已扫描 11\/11 条，可用 8 条/);
       assert.equal(await p.locator('#terms button').count(),1);
       assert.match(await p.innerText('#terms'),/两期没有变化时也会列出词/);
       await p.click('#terms button');assert.match(await p.innerText('#wordstat'),/0\/4.*4\/4/);
     }
   }
   console.log('PASS simulated static server, caps, partial dates, valid skips, duplicate IDs, weak phrases and manual search');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
