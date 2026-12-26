/* Optional real-browser integration. No network is used except explicit local helper runs. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const {ppCsv}=require('../src/intake.js');
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
(async()=>{
 const browser=await chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{})});
 const page=await browser.newPage({locale:'zh-CN',offline:true,viewport:{width:1380,height:950},acceptDownloads:true});
 const errors=[],network=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,120))});
 page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())});
 page.on('dialog',d=>d.accept());
 page.setDefaultTimeout(7500);
 const $=q=>page.locator(q),click=q=>$(q).first().click(),txt=q=>$(q).innerText();
 async function readDownload(q){
   const [file]=await Promise.all([page.waitForEvent('download'),click(q)]);
   const data=fs.readFileSync(await file.path(),'utf8');await file.delete();return data;
 }
 async function start(name,data,format='csv'){
   await click('#new');await $('#name').fill(name);await $('#cut').fill('2026-02-07');
   await $('#file').setInputFiles({name:'data.'+format,mimeType:'text/plain',buffer:Buffer.from(data)});
   await click('#go');
 }
 async function loaded(){await $('#importBox').waitFor({state:'hidden'})}
 const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
 try{
   await page.goto(pathToFileURL(path.resolve(process.env.PP_DOCS||'docs','lab.html')).href);
   await $('#kpi b').first().waitFor();
   assert.match(await txt('#origin'),/虚构/);
   await click('#tryFix');assert.match(await txt('#list'),/存档还在/);
   await click('.editor .remove');assert.equal(await $('[data-topic=save]').count(),0);
   await click('#undo');assert.equal(await $('[data-topic=save]').count(),1);await click('#clear');
   await click('#suggest');await $('#terms button').first().waitFor();assert.ok(await $('#terms button').count()>0);
   assert.match(await txt('#terms .explain'),/两期没有变化时也会列出词，请点开原文判断/);
   await $('#term').fill('车站广播');await click('#findTerm');assert.match(await txt('#wordstat'),/4\/21/);
   await click('#wordstat button');assert.equal(await $('.review').count(),4);await click('#clear');
   await click('#rank');assert.equal(await $('#mode').inputValue(),'long');await click('#clear');
   assert.equal(await $('#strategy option[value=rank],#mode option[value=rank]').count(),0);
   assert.equal(await page.evaluate(()=>typeof PPRank08+','+typeof PPModel08),'undefined,undefined');
   assert.ok(await $('#suggest').evaluate(el=>el.getBoundingClientRect().top < document.getElementById('kpi').getBoundingClientRect().top));
   assert.ok(await $('#kpi b').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize)<=17));
   await $('#strategy').selectOption('negative');await click('#rank');assert.equal(await $('#mode').inputValue(),'negative');assert.equal(await $('#status').inputValue(),'missed');
   assert.equal(await $('#list .hot').count(),0);await click('#clear');
   await click('#connect');assert.equal(await $('#go').isDisabled(),true);
   await click('#csvTab');const sample=await readDownload('#template');await click('#stop');
   await start('Own game',sample);await loaded();
   assert.equal(await txt('#game'),'Own game');assert.match(await txt('#origin'),/CSV/);
   await click('#lang');assert.match(await txt('#chartTitle'),/Open signals/);await click('#lang');
   await click('[data-topic=controller]');await click('#signals [data-status=recurring]');
   assert.match(await txt('#list'),/一打开地图/);
   assert.doesNotMatch(await txt('#list'),/总算治好了/);
   await click('#clear');await click('[data-topic=stability]');
   await click('#kpi .before');assert.match(await txt('#list'),/汽笛/);
   await click('#clear');
   const data=ppCsv([['review','date','hours','voted_up','steamid'],
    ['昨天一进仓库就闪退。','2026-02-06',.7,0,123],
    ['今天一进仓库就闪退。','2026-02-07',4,1,345],
    ['<img src=x onerror=alert(1)>衣服好漂亮，\n场景很漂亮。','2026-02-07',12,1,456],
    ['未知日期。','','','',789],['很久以前','2025-01-02',8,1,890],['','','','','']]);
   await start('<b>New</b>',data);await loaded();
   assert.equal(await txt('#game'),'<b>New</b>');assert.equal(await $('#game b,#list img').count(),0);
   assert.match(await txt('#basis'),/无日期 1.*区间外 1/);assert.match(await txt('#kpi'),/1\/1[\s\S]*1\/2/);
   await $('#hours').selectOption('high');assert.match(await txt('#quality'),/无法比较/);
   await click('#reset');await $('#span').selectOption('1');assert.equal(await $('#chart .cell').count(),2);
   await click('#chart g[data-i="1"]');assert.equal(await $('.review').count(),2);
   await click('#signals [data-status=hidden]');assert.equal(await $('.review').count(),1);
   await click('#export');const empty=await readDownload('#brief');
   assert.match(empty,/No post-patch items/);assert.doesNotMatch(empty,/仓库|<b>|345/);await click('#output .close');
   await click('#list summary');await $('.editor .issue').fill('Warehouse crash');await $('.editor .trigger').fill('');
   await click('.editor .accept');assert.equal(await txt('[data-status=accepted] b'),'1');
   await click('#export');const brief=await readDownload('#brief');
   assert.match(brief,/Warehouse crash/);assert.match(brief,/Not established/);assert.doesNotMatch(brief,/仓库|<b>/);
   const daily=await readDownload('#daily');assert.equal(daily.split('\r\n').length,3);assert.doesNotMatch(daily,/仓库|<b>/);
   const edits=await readDownload('#save');assert.doesNotMatch(edits,/仓库|<b>/);
   await click('#output .close');await click('#undo');assert.equal(await txt('[data-status=accepted] b'),'0');
   const apply=async body=>{
     await click('#export');await $('#changes').setInputFiles({name:'edits.json',mimeType:'application/json',buffer:Buffer.from(body)});
     await page.waitForFunction(()=>document.querySelector('#outMsg').textContent.length>0);
     const msg=await txt('#outMsg');await click('#output .close');return msg;
   };
   assert.match(await apply(edits),/载入修改行数 1/);assert.equal(await txt('[data-status=accepted] b'),'1');
   await click('#clear');await $('#q').fill('场景');await click('#list summary');await $('.editor .state').selectOption('current');
   await $('.editor .topic').selectOption('ui');await click('.editor .accept');assert.equal(await txt('[data-status=accepted] b'),'2');
   await click('#list summary');await click('.editor .remove');assert.equal(await txt('[data-status=accepted] b'),'1');
   await click('#reset');await $('#day').fill('2026-02-08');await $('#day').blur();
   assert.match(await txt('#quality'),/无法比较/);
   await start('bad','review,date\nABC,2026-02-29');await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('日期'));
   assert.equal(await txt('#game'),'<b>New</b>');await click('#stop');
   await start('txt','很好玩\n手柄断连了','txt');await loaded();assert.equal(await $('.review').count(),2);
   assert.match(await txt('#quality'),/无法比较/);assert.match(await apply(edits),/File mismatch/);
   await click('#demo');
   for(const width of [1440,920,768,390,320]){
     await page.setViewportSize({width,height:820});
     for(let i=0;i<2;i++){
       await click('#lang');await noOverflow();await click('#new');await noOverflow();
       assert.ok(await $('#importBox').evaluate(d=>d.scrollWidth<=d.clientWidth+1),'dialog overflow '+width);
       await click('#stop');
     }
   }
   await page.setViewportSize({width:1200,height:850});
   await click('#new');await $('#format').selectOption('txt');await $('#paste').fill('手柄断连\n音乐真好');await click('#go');await loaded();
   assert.equal(await $('.review').count(),2);
   const now=Date.now();
   await start('Scale',ppCsv([['review','date'],...Array.from({length:10000},(_,i)=>['第'+i+'条，风景真美。',i%2?'2026-02-07':'2026-02-06'])]));
   await $('#importBox').waitFor({state:'hidden',timeout:45000});
   assert.match(await txt('#subtitle'),/10000/);await $('#mode').selectOption('top');assert.match(await txt('#count'),/50/);
   console.log('10000 synthetic short reviews, import through render (ms)',Date.now()-now);
   assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
   console.log('PASS offline import, dates, vote, topic, hours, chart, edits, undo, missing triggers, downloads, bad input, mobile, 0 external requests');
 }finally{if(errors.length)console.error(errors);await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
