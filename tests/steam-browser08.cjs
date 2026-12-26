/* Opt-in live integration. Only public, date-bound requests. No text persisted. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),{spawn}=require('node:child_process'),{once}=require('node:events');
const chrome=process.env.CHROME_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
(async()=>{
 const child=spawn(process.env.PYTHON||'python',['-B','-X','utf8','steam_local.py','--no-browser'],
   {cwd:process.env.PP_ROOT||process.cwd(),windowsHide:true,stdio:['ignore','pipe','inherit']});
 let browser;
 try{
   const [line]=await once(child.stdout,'data');
   const url=String(line).match(/http:\/\/127\.0\.0\.1:\d+\/lab\.html/)[0];
   browser=await chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{})});
   const page=await browser.newPage({locale:'zh-CN',viewport:{width:1250,height:900}});
   const errors=[],network=[];
   page.on('pageerror',err=>errors.push(err.name));page.on('request',req=>network.push(new URL(req.url()).origin===new URL(url).origin));
   page.setDefaultTimeout(25000);
   const $=q=>page.locator(q);
   await page.goto(url);await $('#connect').click();
   await $('#cut').fill('2025-11-18');await $('#size').selectOption('1');await $('#appid').fill('620');
   const first=page.waitForResponse(r=>r.url().includes('/api/reviews?'));
   await $('#go').click();const res=await first;const batch=await res.json();
   if(!res.ok)throw Error(batch.error);
   await $('#importBox').waitFor({state:'hidden'});
   assert.match(await $('#origin').innerText(),/AppID 620/);
   assert.ok(batch.rows.length>0&&batch.rows.every(r=>Object.keys(r).every(k=>['date','review','edited','hours','voted_up'].includes(k))));
   const initial=await $('#subtitle').innerText(),edited=batch.rows.filter(r=>r.edited).length;
   console.log('AppID 620',initial,{complete:batch.complete,matched:batch.matched,skipped:batch.skipped,edited});
   await $('#unedited').check();
   assert.ok((await $('#subtitle').innerText()).includes((batch.rows.length-edited)+' 条进入比较'));
   await $('#span').selectOption('7');
   assert.match(await $('#quality').innerText(),/覆盖不全/);
   assert.equal(await $('#suggest').isDisabled(),true);
   await $('#reset').click();await $('#connect').click();await $('#go').click();await $('#stop').click();
   assert.equal(await $('#subtitle').innerText(),initial);
   assert.ok(network.every(Boolean));assert.deepEqual(errors,[]);
   console.log('PASS local helper → browser → live Steam → edit filter → uncovered date range → cancel');
 }finally{
   if(browser)await browser.close();
   child.kill();
 }
})().catch(err=>{console.error(err);process.exitCode=1});
