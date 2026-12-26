(() => {
 'use strict';
 const $=id=>document.getElementById(id),P=Pulse;
 const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
 const t=(z,e)=>en?e:z, put=(id,v)=>$(id).textContent=v, on=(id,fn)=>$(id).onclick=fn;
 const label=k=>({all:t('全部主题','All topics'),localization:t('本地化','Localization'),controller:t('手柄','Controller'),
   stability:t('稳定性','Stability'),performance:t('性能','Performance'),save:t('存档','Saves'),network:t('网络','Network'),
   balance:t('平衡难度','Balance'),ui:t('界面','UI'),content:t('玩法内容','Content'),other:t('其他','Other'),
   current:t('仍存在','Current'),recurring:t('复发','Recurring'),resolved:t('已改善','Resolved'),reported:t('转述','Reported'),
   unclear:t('待判断','Unclear'),request:t('建议','Request')})[k];
 const fmt=x=>x==null?'—':x.toFixed(1)+'%';
 const delta=x=>x==null?'—':(x>=.05?'+':'')+(Math.abs(x)<.05?0:x).toFixed(1);
 const ratio=(n,total)=>total?n+'/'+total:'—';
 const days=()=>[1,2,3,7,14,30].map(n=>[n,n+t(' 天',' d')]);
 const options=(pairs,v)=>pairs.map(([k,a])=>`<option value="${esc(k)}"${String(v)===String(k)?' selected':''}>${esc(a)}</option>`).join('');
 const setOpts=(id,pairs,v)=>$(id).innerHTML=options(pairs,v??$(id).value);
 const pack=(pairs)=>pairs.map(k=>[k,label(k)]);
 const local=location.hostname==='127.0.0.1'&&location.protocol==='http:';
 const today=()=>new Date().toISOString().slice(0,10);
 let readerReady=false;
 const prefersEnglish=()=>location.hash!=='#zh'&&!/^zh(?:-|$)/i.test(navigator.language||'');
 let en=prefersEnglish(),batch,view,page=0,topic='all',period='both',status='all',inputSteam=false,controller,undo=null,lastChange=0;
 const perPage=8;
 const samples=[
['灯塔列车第二章，一拉汽笛就闪退。',0],
['中文翻译把左转写成右转了，害我坐反三次。',1],
['一上车手柄就断连，键鼠正常。',0],
['站台告示的简中字幕乱码，音乐挺好。',1],
['简体中文翻译很生硬，好多对话看不懂。',1],
['雨夜车站很美，原声好听。',1],
['补丁后拉汽笛不再闪退，终于可以玩了。',1],
['左转右转那处已经翻对了，现在中文没问题。',1],
['手柄断连这个老毛病总算治好了。',1],
['手柄断连上周已经好了，今天一打开地图又断了。',0],
['翻译改好了才怪，车票上的出发地和目的地还是写反了。',1],
['听说有人进站就黑屏，我没碰到。',1]];
 // Hand-written fiction, never used for fitting or evaluation.
 const extra=[
  ['下车读条时黑屏了。','港口灯光真好看。','字幕全是乱码。'],
  ['空格跳过对话很方便。','劝你们戴耳机，听海浪。'],
  ['地图按钮太小，点不到。','读档后一片黑屏。'],
  ['方言配音好玩。','列车上的猫可以摸。'],
  ['镜头有点晕。','手柄断连，拔插也没用。'],
  ['灯塔门口的译名不统一。','到了山顶开始掉帧。'],
  ['建议可以自定义车票。','一进车库就闪退。'],
  ['雨夜还是掉帧。','补丁后字幕终于正常了。'],
  ['存档还在，谢天谢地。','开地图就黑屏。'],
  ['有轨电车很可爱。','海边那段终于不掉帧了。'],
  ['海风吹开信纸那段好美。','喜欢新加的车站广播。'],
  ['修好闪退了，这回顺利通关。','没找到车站广播的音量选项。'],
  ['想听老版的站台提示音。','车站广播很有味道。'],
  ['能不能单独关掉车站广播？','好喜欢那只值班猫。','手柄还是断连。']
 ];
 const demoRows=()=>{
   const base=samples.map(([text,v],i)=>({text,n:i+1,vote:!!v,hours:[.6,1,7,3,11,45,2,6,9,23,3,17][i],date:P.shift('2026-02-01',i)}));
   extra.forEach((lines,i)=>lines.forEach(text=>base.push({text,n:base.length+1,vote:![13,15,18,22,26,34,42].includes(base.length+1),
     hours:((base.length*13)%170+4)/10,date:P.shift('2026-01-31',i)})));
   return base;
 };
 function locale(){
   document.documentElement.lang=en?'en':'zh-CN';document.title='PatchPulse · '+t('补丁复盘','Patch review');
   for(const el of document.querySelectorAll('[data-en]')){
     if(!el.dataset.zh)el.dataset.zh=el.textContent;
     el.textContent=t(el.dataset.zh,el.dataset.en);
   }
   put('lang',t('English','中文'));
   $('caseLink').href=t('index.html#zh','index.html');$('q').placeholder=t('查找原文…','Search reviews…');
   for(const id of ['span','size'])setOpts(id,days(),$(id).value||7);
   setOpts('hours',[['all',t('不限时长','Any playtime')],['low','< 2 h'],['mid','2 – < 10 h'],['high','≥ 10 h']]);
   const methods=[['long',t('长评优先','Longest first')],['negative',t('差评优先','Negative first')],['recent',t('最新优先','Newest first')]];
   setOpts('strategy',methods);
   setOpts('mode',[['priority',t('优先核对','Priority')],['top',t('优先看 50 条','First 50')],['latest',t('按最新排序','Most recent')],...methods.map(([k,a])=>[k,a+' · 25'])]);
 }
 function config(){
   return {day:$('day').value,span:+$('span').value,hours:$('hours').value,unedited:$('unedited').checked,topic};
 }
 function source(){
   return batch.demo?t('虚构示例 · '+batch.rows.length+' 条自编评测','Fictional example · '+batch.rows.length+' authored reviews'):
    batch.steam?'Steam · AppID '+batch.appid+' · '+t('简体中文','Simplified Chinese'):t('本地导入','Local import')+' · '+batch.format;
 }
 function title(){return batch.demo?t('灯塔列车 / 1.2','Lighthouse Express / 1.2'):batch.name||t('未命名游戏','Untitled game')}
 function partial(){
   const st=batch.steam;
   return st&&(!st.complete||view.from<batch.from||view.to>batch.to||view.to>=batch.fetchedDay);
 }
 function dayCoverage(date){
   if(!batch.steam)return batch.demo?'demo':'unknown';
   if(date<batch.from||date>batch.to||date>batch.fetchedDay)return 'uncovered';
   if(!batch.steam.complete){
     if(batch.steam.oldest&&date<batch.steam.oldest)return 'uncovered';
     return 'partial';
   }
   return date===batch.fetchedDay?'ongoing':'complete';
 }
 function coverage(english){
   const f=(a,b)=>english?b:a,st=batch.steam,notes=[];
   if(st){
     notes.push(f('取数区间 ','Requested ')+batch.from+' – '+batch.to+' · '+f('已扫描 ','Scanned ')+st.scanned+'/'+(st.matched??'?')+f(' 条，可用 ',' reviews, usable ')+batch.rows.length+f(' 条，跳过 ',', skipped ')+st.skipped+f(' 条。','.'));
     if(partial())notes.push(f('覆盖不全，仅描述已取样本。请缩短范围或重新读取。','Incomplete coverage. Sample only. Narrow the window or fetch again.')+' ['+(st.complete?(view.to>=batch.fetchedDay?'ongoing':'window'):st.reason)+']');
   }else if(!batch.demo)notes.push(f('仅描述导入样本，未核实是否完整。','Imported sample only. Completeness unknown.'));
   if(!view.before.length||!view.after.length)notes.push(f('至少一期没有评测，无法比较。','A period is empty. No comparison.'));
   else if(Math.min(view.before.length,view.after.length)<30)notes.push(f('有一期不足 30 条，样本很小。','Fewer than 30 reviews in a period. Small sample.'));
   notes.push(f('规则可能漏判或误报。下图仅显示标记占比，不能当作真实投诉率。','Rules can miss or misread reviews. Flag rates do not estimate complaint rates.'));
   return notes.join(' ');
 }
 function draw(){
   const cfg=config();view=P.snapshot(batch.rows,cfg);
   const {a,b,delta:d}=view.selected;
   put('origin',source());put('game',title());
   put('subtitle',view.from+' – '+view.to+'  ·  '+batch.rows.length+t(' 条载入，',' loaded, ')+view.both.length+t(' 条进入比较',' in window'));
   $('editFilter').hidden=!batch.steam;
   put('quality',coverage(en));$('tryFix').hidden=!batch.demo||batch.rows[29].dirty;$('notice').className=partial()||!a.n||!b.n?'warn':'';
   put('chartTitle',label(topic)+t(' · 规则标记占比',' · Open signals from rules'));
   $('clearTopic').hidden=topic==='all';
   const metric=(x,k,txt)=>`<button class="metric ${k}" data-period="${k}" data-status="active"><b>${fmt(x.rate)}</b><small>${txt} · ${ratio(x.open,x.n)}</small></button>`;
   $('kpi').innerHTML=metric(a,'before',t('补丁前','Before'))+(partial()?'<em> / </em>':'<em>→</em>')+metric(b,'after',t('补丁后','After'))+
     `<span>${partial()?t('区间未取全','Incomplete window'):d==null?t('缺少对照','No comparison'):delta(d)+t(' 个百分点',' pp')}</span>`;
   const tr=({key,a,b,delta:d})=>`<button data-topic="${key}" class="tr ${topic===key?'selected':''}" aria-pressed="${topic===key}"><span>${label(key)}</span><span>${ratio(a.open,a.n)}</span><span>${ratio(b.open,b.n)}</span><span class="${partial()?'':d>0?'rise':d<0?'fall':''}">${partial()?'—':delta(d)}</span></button>`;
   $('topics').innerHTML=`<div class="tr th"><span>${t('主题','Topic')}</span><span>${t('之前','Before')}</span><span>${t('之后','After')}</span><span>${t('百分点','pp')}</span></div>`+
    [view.total,...view.matrix.filter(r=>r.a.open+r.b.open+r.a.resolved+r.b.resolved||topic===r.key||view.both.some(x=>x.events.some(e=>e.topic===r.key)))].map(tr).join('');
   const jump=(k,v,st)=>`<button data-period="after" data-status="${st}">${k}<b>${v}</b></button>`;
   $('signals').innerHTML=jump(t('补丁后 · 推荐且被标记','After · Positive & flagged'),b.n?b.hidden:'—','hidden')+
     jump(t('提到改善','After · Improved'),b.n?b.resolved:'—','resolved')+jump(t('疑似复发','After · Recurring'),b.n?b.repeat:'—','recurring')+
     jump(t('已确认仍有问题','After · Confirmed open'),b.n?b.accepted:'—','accepted');
   const votes=x=>x.known?fmt(x.rec)+' ('+x.positive+'/'+x.known+')':t('无票','No votes');
   put('basis',t('推荐率（全主题）','Recommendation (all topics) ')+votes(a)+(partial()?' / ':' → ')+votes(b)+'  ·  '+
    t('无日期 ','Undated ')+view.missing.length+'  ·  '+t('区间外 ','Outside window ')+view.out.length+'  ·  '+t('统计方法与排除项','Method & exclusions'));
   put('method',t('补丁当天按 UTC 整日计入之后。分母为各期符合筛选的非空评测。仍存在或复发计入分子，每条评测在同一主题下最多一次，全部主题再去重。改善与现存问题可以共存。转述、许愿与不确定不进入问题数。缺日期不进比较，缺推荐票不进推荐率。空白日期不按零算。仅作描述，不代表补丁造成变化。','The entire UTC patch day counts as after. Denominators include all non-empty reviews passing filters in each period. Current or recurring issues count once per review per topic and once overall. Fixes can coexist with open issues. Reports, requests and unclear mentions do not count as open. Unknown votes are excluded from recommendation rates. Missing dates do not enter the comparison. Chart gaps mean no data. No causal inference.'));
   put('dataNotes',t('空正文跳过 ','Empty rows skipped ')+batch.skipped+' · '+t('被时长或编辑筛选排除 ','Excluded by playtime or edits ')+(batch.rows.length-view.eligible.length)+' · '+t('区间内没有识别到事件 ','Unclassified in window ')+(a.uncoded+b.uncoded)+
   (batch.steam?' · '+t('本批曾编辑 ','Known edits ')+batch.rows.filter(r=>r.edited).length:'')+' · '+t('已确认代表本地操作或导入的核对记录。','Confirmed means a local edit or imported decision, not independent validation.'));
   chart();extras();list();
 }
let currentScan=null;
 function stopScan(){
   if(currentScan){
     currentScan.ctrl.abort();
     currentScan.worker?.terminate();
     if(currentScan.url)URL.revokeObjectURL(currentScan.url);
     currentScan=null;
   }
   $('suggest').setAttribute('aria-busy','false');
   $('suggest').disabled=!!partial()||Math.min(view.before.length,view.after.length)<2;
 }
 function extras(){
   stopScan();
   $('term').placeholder=t('输入游戏里的词，如 车站广播','Search a phrase from the game');
   const scope=view.both.length?view.both:view.eligible;
   const n=scope.filter(r=>!r.events.some(P.active)).length;
   $('rank').disabled=!n;
   put('rank',t('补查 '+Math.min(25,n)+' 条','Read '+Math.min(25,n)+' reviews'));
   put('rankNote',t('有 '+n+' 条评测未被标为仍有问题。默认从最长的读起。','Read the longest first among '+n+' reviews without open flags.'));
   put('phraseHint',partial()?t('区间未取全。请缩短取数范围后重读，或输入词查看已有样本。','Incomplete coverage. Fetch a shorter window or search the available reviews.'):
     $('suggest').disabled?t('前后各需至少 2 条有日期的评测。','Use at least two dated reviews on each side.'):
     t('补丁前 '+view.before.length+' 条，补丁后 '+view.after.length+' 条。提及变多可能是称赞，也可能是抱怨。',view.before.length+' before · '+view.after.length+' after. Rising mentions may be praise or criticism.'));
   $('terms').replaceChildren();$('wordstat').replaceChildren();
 }

 function mentions(){
   const term=$('term').value.trim().toLowerCase();
   if(!term){$('term').focus();return}
   const part=rs=>{if(!rs.length)return t('无数据','No data');const n=rs.filter(r=>r.text.toLowerCase().includes(term)).length;return ratio(n,rs.length)+' ('+fmt(P.pct(n,rs.length))+')'};
   put('wordstat',term+' · '+part(view.before)+(partial()?' / ':' → ')+part(view.after)+' · '+t('原文提及，不区分褒贬。','Mentions only. Sentiment unknown.'));
   const action=document.createElement('button');action.className='text';action.textContent=t('查看评测 ↗','Read reviews ↗');
   action.onclick=()=>{topic='all';resetList();$('q').value=term;draw();$('evidence').scrollIntoView()};
   $('wordstat').append(action);
 }
 on('tryFix',()=>{
   reset();$('q').value='存档还在';list();$('evidence').scrollIntoView();
   const detail=$('list').querySelector('.event');
   if(detail)detail.open=true;
 });
 on('rank',()=>{
   topic='all';resetList();status='missed';$('mode').value=$('strategy').value;draw();$('evidence').scrollIntoView();
 });
 on('findTerm',mentions);$('term').onkeydown=e=>{if(e.key==='Enter')mentions()};
 $('term').oninput=()=>put('wordstat','');


 function displayPhrases(job,result){
   if(job!==currentScan)return;
   stopScan();
   const area=$('terms');area.replaceChildren();
   if(!result.items.length)area.textContent=result.limited?t('超出导入范围。可输入关键词查看。','Input exceeds supported limits. Search a phrase directly.'):t('没有符合条件的上升短语（至少两份不同正文、G² ≥ 1）。仍可输入关键词查原文。','No rising phrase had both two distinct sources and G² ≥ 1. You can still search the reviews directly.');
   for(const item of result.items){
     const key=document.createElement('button'),counts=document.createElement('span');
     key.textContent=item.term;
     counts.textContent=item.before+' → '+item.after;
     key.append(counts);
     key.onclick=()=>{$('term').value=item.term;mentions()};
     area.append(key);
   }
   if(result.items.length){
     const tip=document.createElement('div');tip.className='explain';
     tip.textContent=t('两期没有变化时也会列出词，请点开原文判断。数字为补丁前 → 后的提及条数，排序时合并重复正文。','Phrases can surface by chance even when nothing has changed. Check the original reviews. Counts show before → after. Ranking groups repeated texts.');
     area.prepend(tip);
   }
 }
 // The worker is made only from the compiled application. Review text travels
 // as plain data. If workers are unavailable, the identical scan yields in slices.
 on('suggest',()=>{
   if($('suggest').disabled||currentScan)return;
   const job=currentScan={ctrl:new AbortController()};
   const btn=$('suggest');
   btn.disabled=true;btn.setAttribute('aria-busy','true');
   put('terms',t('正在比较两个时期的原文…','Comparing the two periods…'));put('wordstat','');
   const data=[view.before,view.after].map(rows=>rows.map(r=>({text:r.text})));
   const fallback=async()=>{
     if(job!==currentScan||job.fallback)return;
     job.fallback=true;job.worker?.terminate();
     try{
       const result=await window.PPPhrases08.sliced(data[0],data[1],job.ctrl.signal);
       displayPhrases(job,result);
     }catch{
       if(job!==currentScan)return;
       stopScan();put('terms',t('这次没有算完。请缩短日期范围后重试。','Scan failed. Try a shorter window.'));
     }
   };
   try{
     if(typeof Worker==='undefined'){fallback();return}
     const workerCode=$('vocabulary').textContent+
       '\nself.onmessage = async e => { const [a,b]=e.data; try { self.postMessage(await self.PPPhrases08.sliced(a,b)); } catch { self.postMessage(null); } };';
     job.url=URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'}));
     const worker=job.worker=new Worker(job.url);
     worker.onmessage=e=>e.data?displayPhrases(job,e.data):fallback();
     worker.onmessageerror=fallback;
     worker.onerror=e=>{e.preventDefault();fallback()};
     worker.postMessage(data);
   }catch{fallback()}
 });
 function chart(){
   const days=view.days,w=Math.max(254,$('chart').clientWidth),h=w<470?195:224,L=39,R=w-10,T=28,B=h-28,step=(R-L)/days.length;
   const x=i=>L+step*(i+.5),y=v=>B-v/100*(B-T),mid=L+step*days.length/2;
   let svg=`<svg viewBox="0 0 ${w} ${h}" role="group" aria-label="UTC"><rect x="${mid}" y="${T}" width="${R-mid}" height="${B-T}" fill="#fdf1f6"/>`;
   for(const n of [0,25,50,75,100])svg+=`<path d="M${L} ${y(n)}H${R}" stroke="#e4dfea" stroke-dasharray="3 3"/><text x="${L-6}" y="${y(n)+4}" text-anchor="end">${n}%</text>`;
   svg+=`<path d="M${mid} 22 V${B}" stroke="#ab2858"/><text x="${mid}" y="14" text-anchor="middle">${t('补丁','Patch')} · ${config().day.slice(5)}</text>`;
   const times=new Set([0,days.length-1]);
   if(days.length>4)times.add(days.length/2);
   if(w>480&&days.length>=8){times.add(Math.floor(days.length/4));times.add(Math.floor(days.length*3/4))}
   days.forEach((v,i)=>{
     const color=i<days.length/2?'#4937ae':'#ab2858',prev=days[i-1];
     if(times.has(i))svg+=`<text x="${Math.max(L,Math.min(w-19,x(i)))}" y="${h-5}" text-anchor="middle">${v.date.slice(5)}</text>`;
     if(v.n&&prev?.n&&i!==days.length/2)svg+=`<path d="M${x(i-1)} ${y(prev.rate)}L${x(i)} ${y(v.rate)}" stroke="${color}" fill="none" stroke-width="2.4"/>`;
     if(v.n)svg+=`<circle cx="${x(i)}" cy="${y(v.rate)}" r="${step<9?2.3:4.5}" stroke="white" fill="${color}"/>`;
   });
   const info=v=>{
     const state=dayCoverage(v.date);
     if(state==='uncovered')return v.date+t(' · 未覆盖',' · Not covered');
     const incomplete=state==='ongoing'||state==='partial';
     return v.date+(incomplete?t(' · 部分覆盖',' · Partial'):'')+' · '+(v.n?ratio(v.open,v.n)+' · '+fmt(v.rate):
       incomplete?t('未取到评测','None retrieved'):t('样本无评测','No reviews in sample'));
   };
   days.forEach((v,i)=>{svg+=`<g role="button" tabindex="0" data-i="${i}" class="cell" aria-label="${info(v)}"><rect x="${L+step*i}" width="${step}" y="${T-5}" height="${B-T+10}"/></g>`});
   $('chart').innerHTML=svg+'</svg>';
   const hint=()=>put('readout',t('点日期核对当天评测。无评测的日期留空。','Select a day to inspect reviews. Gaps mean no reviews.'));
   hint();
   $('chart').querySelectorAll('g').forEach(g=>{
     const v=days[+g.dataset.i];g.onmouseenter=g.onfocus=()=>put('readout',info(v));g.onmouseleave=g.onblur=hint;
     g.onclick=()=>jump(v.date,'all');g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick()}};
   });
 }

 function mark(r){
   let i=0,s='';const text=Array.from(r.text);
   for(const e of [...r.events].sort((a,b)=>a.start-b.start||b.end-a.end)){
     if(e.end<=i)continue;
     s+=esc(text.slice(i,e.start).join(''))+`<mark class="${P.active(e)?'hot':''}">${esc(text.slice(Math.max(e.start,i),e.end).join(''))}</mark>`;
     i=e.end;
   }
   return s+esc(text.slice(i).join(''));
 }
 function eventCard(e,i){
   const add=!e;
   const head=add?t('＋ 补记遗漏','＋ Add missed issue'):`<span class="pill ${P.active(e)?'hot':''}">${e.checked?'✓ ':''}${label(e.topic)} · ${label(e.status)}</span>${esc(e.issue)}${e.trigger?' / '+esc(e.trigger):''} <span class="text">${t('核对','Review')}</span>`;
   return `<details class="event" data-index="${i}"><summary>${head}</summary></details>`;
 }
 function editor(d,r){
   const e=r.events[+d.dataset.index];
   const note=batch.demo&&r.n===30&&!r.dirty&&e?t('示例里的误报。“存档还在”表达庆幸，点“移除此项”后，存档问题就会从图表中扣掉。','False positive in the example. This player is relieved their save survived. Remove this item to correct the chart.') : '';
   d.insertAdjacentHTML('beforeend',`<div class="editor"><p>${e?esc(e.quote):t('新增项关联整条原文。','The new item refers to the entire review.')}</p>
   <p>${note|| (e?esc(e.checked?t('已本地确认','Marked confirmed'):t(e.reason,'Rule-based suggestion. Check the original.')):'')}</p>
   <label>${t('主题','Topic')}<select class="topic">${options(pack(P.topics),e?.topic??(topic==='all'?'other':topic))}</select></label>
   <label>${t('状态','Status')}<select class="state">${options(pack(P.states),e?.status??'unclear')}</select></label>
   <label class="wide">${t('英文问题摘要','English issue')}<input maxlength="400" class="issue" value="${esc(e?.issue)}"></label>
   <label class="wide">${t('英文触发条件','Trigger')}<input maxlength="400" class="trigger" placeholder="${t('没说就留空','Leave blank if unknown')}" value="${esc(e?.trigger)}"></label>
   <button class="accept primary">${t('确认并更新','Confirm & update')}</button>
   ${e?`<button class="remove">${t('移除此项','Remove item')}</button>`:''}</div>`);
   const edit=drop=>{
     const idx=+d.dataset.index;
     undo={r,events:r.events.slice(),dirty:r.dirty};lastChange++;
     if(drop)r.events.splice(idx,1);
     else{
       const get=k=>d.querySelector('.'+k).value;
       r.events[idx]={...(e||{start:0,end:Array.from(r.text).length,quote:r.text,reason:''}),
         topic:get('topic'),status:get('state'),issue:get('issue').trim(),trigger:get('trigger').trim(),checked:true};
     }
     r.dirty=true;draw();
   };
   d.querySelector('.accept').onclick=()=>edit(false);
   if(e)d.querySelector('.remove').onclick=()=>edit(true);
 }
 function list(){
   const periods=[['both',t('前后两期','Both periods')],['after',t('补丁后','After')],['before',t('补丁前','Before')],
     ['missing',t('无日期','Undated')],['out',t('区间外','Outside window')],['eligible',t('全部日期','All dates')]];
   if(view.days.some(x=>x.date===period))periods.push([period,period]);
   if(!periods.some(([k])=>k===period))period='both';
   setOpts('period',periods,period);
   setOpts('status',[['all',t('全部状态','All states')],['active',t('仍存在或复发','Open signals')],['hidden',t('推荐且被标记','Positive & flagged')],
     ['accepted',t('已确认仍有问题','Confirmed open')],...pack(P.states),['none',t('没有识别到事件','Unclassified')],['missed',t('未标为仍有问题','No open flag')]],status);
   const mode=$('mode').value;
   const matches=P.queue(view,{topic,period,status,mode,search:$('q').value});
   const max=Math.max(1,Math.ceil(matches.length/perPage));
   page=Math.min(max-1,Math.max(0,page));
   $('prev').disabled=!page;$('next').disabled=page===max-1;put('page',(page+1)+' / '+max);
   put('count',label(topic)+' · '+matches.length+t(' 条',' reviews'));
   put('listNote',(['long','negative','recent'].includes(mode)?t('按所选顺序取前 25 条。','Up to 25 reviews in the selected order.'):mode==='latest'?t('按日期从新到旧。','Newest first.'):t('未确认的复发优先，再看推荐票里的问题和有触发条件的项目。','Unconfirmed recurrence first, then positive reviews with issues and known triggers.'))+
     t(' 展开标签核对。这里的筛选只影响列表。',' Expand a label to verify. List filters do not change totals.'));
   $('undo').hidden=!undo;
   const slice=matches.slice(page*perPage,(page+1)*perPage);
   $('list').innerHTML=slice.map(r=>`<div class="review" data-row="${r.n}"><div class="reviewMeta"><b>#${r.n} · ${r.date||t('日期未知','Undated')}</b>
     <span>${r.vote===null?t('推荐未知','Unknown vote'):r.vote?t('推荐','Recommended'):t('不推荐','Not recommended')}</span>
     <span>${r.hours===null?'':+r.hours.toFixed(2)+' h'}</span>${r.edited?t('曾编辑','Edited'):''}${r.dirty?t(' · 本地已修改',' · Edited here'):''}</div>
     <p class="body">${mark(r)}</p>${r.events.map(eventCard).join('')}${eventCard(null,r.events.length)}</div>`).join('')||
     `<p class="empty">${t('当前筛选没有评测。试试清除核对筛选或调整补丁日期。','No matches. Clear filters or change the patch day.')}</p>`;
   $('list').querySelectorAll('.review').forEach((el,i)=>el.querySelectorAll('details').forEach(d=>{
     d.ontoggle=()=>{if(d.open&&!d.querySelector('.editor'))editor(d,slice[i])};
   }));
 }
 function jump(p,s){
   period=p;status=s;page=0;$('q').value='';$('mode').value='priority';list();$('evidence').scrollIntoView();
 }
 function resetList(){period=view.both.length?'both':'eligible';status='all';$('q').value='';$('mode').value='priority';page=0}
 function reset(){
   topic='all';$('day').value=batch.day;$('span').value=batch.span;$('hours').value='all';$('unedited').checked=false;
   view=P.snapshot(batch.rows,config());resetList();draw();
 }
 function mount(data){batch=data;$('term').value='';undo=null;lastChange=0;reset();window.scrollTo(0,0)}
 function analyze(r){r.auto=window.PPEvents08.analyze(r.text);r.events=r.auto.map(e=>({...e}));return r}
 function demo(){mount({demo:true,rows:demoRows().map(analyze),day:'2026-02-07',span:7,skipped:0})}
 function download(name,content,type){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 function csv(name,rs){download(name,'\uFEFF'+ppCsv(rs),'text/csv;charset=utf-8')}
 function exportInfo(){
   put('exportInfo',label(topic)+' · '+view.from+' – '+view.to+' · '+t('两份导出沿用上方图表范围，不受原文列表筛选影响。英文工单只含补丁后已确认仍存在或复发的事件。','Both exports follow the chart, ignoring list filters. Only confirmed post-patch open or recurring events enter the handoff.'));
 }
 on('export',()=>{put('outMsg','');exportInfo();$('output').showModal()});
 on('daily',()=>{
   const table=P.dailyTable(view,topic);
   for(const [i,row] of table.entries()){
     const state=dayCoverage(row[0]);
     if(i&&(state==='uncovered'||(!row[2]&&['partial','ongoing'].includes(state))))row.fill(null,2);
     row.push(...(i?[$('day').value,$('hours').value,$('unedited').checked,partial()?'partial':batch.steam?'complete':batch.demo?'demo':'unknown',state]:
        ['patch_utc','hours_filter','exclude_known_edits','coverage','day_coverage']));
   }
   csv('PatchPulse-daily.csv',table);
 });
 on('brief',()=>download('PatchPulse-handoff.md',P.report(view,{...config(),game:batch.demo?'Lighthouse Express / 1.2':title(),
   source:batch.demo?'Fictional example · 42 authored reviews':batch.steam?'Steam · AppID '+batch.appid+' · Simplified Chinese':'Local '+batch.format,
   warning:coverage(true)}),'text/markdown;charset=utf-8'));
 on('save',async()=>{
   try{
     const payload={schema:'PatchPulse.edits.08',hash:await P.digest(batch.rows),changes:P.decisions(batch.rows)};
     const text=JSON.stringify(payload);if(new Blob([text]).size>32*1024*1024)throw Error('>32 MiB');
     download('PatchPulse-edits.json',text,'application/json');lastChange=0;
   }catch(e){put('outMsg',String(e.message))}
 });
 on('resume',()=>$('changes').click());
 $('changes').onchange=async()=>{
   const f=$('changes').files[0];if(!f)return;
   try{
     if(f.size>32*1024*1024)throw Error('>32 MiB');
     const data=JSON.parse(await f.text());
     if(!confirm(t('替换本页全部修改？请只使用可信的核对记录。','Replace all current edits? Only use trusted files.')))return;
     P.restore(batch.rows,data,await P.digest(batch.rows));undo=null;lastChange=0;draw();
     put('outMsg',t('已载入修改行数 ','Rows with edits ')+data.changes.length);
   }catch(e){put('outMsg',e instanceof SyntaxError?t('无法读取 JSON。','Invalid JSON.'):e.message)}
   finally{$('changes').value=''}
 };
 function updateRange(){
   const day=$('cut').value;
   if(day&&$('cut').checkValidity()){
     const {from,to}=P.range(day,+$('size').value);
     put('window',from+' – '+to+' UTC'+(to>=today()?t(' · 含今天或未来，区间尚未结束。',' · Window includes today or future dates.'):''));
   }else put('window','');
 }
 async function probe(){
   if(!local)return;
   try{
     const res=await fetch('/api/health',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)});
     readerReady=res.ok&&(await res.json()).ok===true;
   }catch{readerReady=false}
   if(inputSteam&&!controller){
     $('go').disabled=!readerReady;
     put('service',readerReady?t('本机读取器已打开。','Local reader is running.'):t('本机读取器连接失败。请重新打开 Start-PatchPulse.cmd。','Cannot reach the reader. Restart Start-PatchPulse.cmd.'));
   }
 }
 function inputMode(steam){
   inputSteam=steam;$('localPanel').hidden=steam;$('steamPanel').hidden=!steam;
   $('csvTab').classList.toggle('on',!steam);$('steamTab').classList.toggle('on',steam);
   put('message','');put('go',steam?t('从 Steam 读取','Read Steam'):t('分析评测','Analyze'));
   $('go').disabled=steam&&!readerReady;
   if(steam&&local){readerReady=false;$('go').disabled=true;probe()}
   put('service',local?t('正在检查读取器…','Checking the reader…'):
     t('当前是离线页面。请从本地版文件夹双击 Start-PatchPulse.cmd，在它打开的新页面里读取 Steam。也可在这里直接导入 CSV。','Offline view. Run Start-PatchPulse.cmd in the local package and use the new tab, or import CSV here.'));
   updateRange();
 }
 function openImport(steam){
   $('name').value='';$('cut').value=batch.demo?P.shift(today(),-7):batch.day;$('size').value=batch.span;
   put('replaceHint',t('成功载入会替换当前批次。关闭页面前请导出需要的修改。','A successful import replaces the batch. Export any edits before closing.'));
   inputMode(steam);$('importBox').showModal();
 }
 function busy(b){
   $('importBox').querySelectorAll('input,select,button,textarea').forEach(x=>{if(x.id!=='stop'&&!x.classList.contains('close'))x.disabled=b});
   $('go').disabled=b||(inputSteam&&!readerReady);
 }
 function cancel(){controller?.abort();controller=null;busy(false);$('importBox').close()}
 function guard(){return !lastChange||confirm(t('还没保存核对记录。丢弃修改并继续？','Discard unsaved decisions?'))}
 async function load(){
   const day=$('cut').value,span=+$('size').value;
   if(!day||!$('cut').checkValidity()){put('message',t('请填有效补丁日期。','Enter a valid patch day.'));return}
   if(!guard())return;
   const active=new AbortController(),signal=active.signal;
   controller=active;busy(true);
   try{
     const result={day,span,name:$('name').value.trim(),...P.range(day,span)};
     let records;
     if(inputSteam){
       const appid=$('appid').value.trim();
       if(!readerReady||!/^\d{1,10}$/.test(appid)||+appid<1||+appid>4294967295)throw Error(t('请输入有效的数字 AppID。','Enter a numeric AppID.'));
       put('message',t('正在按页读取，可随时取消…','Reading pages. Cancel at any time…'));
       result.fetchedDay=today();
       const params=new URLSearchParams({appid,start:result.from,end:result.to,limit:$('limit').value});
       const res=await fetch('/api/reviews?'+params,{signal,cache:'no-store',credentials:'omit',redirect:'error'});
       if(!res.headers.get('content-type')?.includes('application/json'))throw Error(t('请重启本机读取器。','Restart the local reader.'));
       const st=await res.json();if(!res.ok)throw Error(st.error||'Steam connection failed.');
       if(!Array.isArray(st.rows)||!st.rows.length)throw Error(t('未收到评测，请换日期或检查 AppID。','No reviews. Check dates or AppID.')+' ['+(st.reason||'empty')+']');
       records=st.rows.map((r,i)=>({n:i+1,text:r.review,vote:r.voted_up,hours:r.hours,date:r.date,edited:r.edited}));
       const {rows,...meta}=st;result.steam=meta;result.appid=appid;result.name||='AppID '+appid;
     }else{
       const f=$('file').files[0],format=$('format').value;
       if((f?f.size:new Blob([$('paste').value]).size)>8*1024*1024)throw Error('>8 MiB');
       let content=$('paste').value;
       if(f){try{content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}
         catch{throw Error(t('请选择 UTF-8 文件。','Use UTF-8 files.'))}}
       signal.throwIfAborted();result.format=format.toUpperCase();
       if(!content.trim())throw Error(t('请选文件或粘贴正文。','Choose a file or paste text.'));
       records=ppParse(content,format);
     }
     result.rows=records.filter(r=>r.text.trim());result.skipped=records.length-result.rows.length;
     if(!result.rows.length)throw Error(t('没有非空评测。','No non-empty reviews.'));
     let last=0;
     for(const [i,r] of result.rows.entries()){
       if(!i||performance.now()-last>40){
         put('message',t('正在本地分析 ','Analyzing locally ')+i+' / '+result.rows.length);
         await new Promise(resolve=>setTimeout(resolve,1));signal.throwIfAborted();last=performance.now();
       }
       analyze(r);
     }
     signal.throwIfAborted();mount(result);$('file').value='';$('paste').value='';$('importBox').close();
   }catch(e){if(!signal.aborted)put('message',t('未替换当前数据。','Current data retained. ')+
       (en&&/[\u4e00-\u9fff]/.test(e.message)?'Check CSV headings, quotes, dates, vote values and size limits. ':'')+e.message)}
   finally{if(controller===active){controller=null;busy(false)}}
 }

 on('new',()=>openImport(false));on('connect',()=>openImport(true));on('csvTab',()=>inputMode(false));on('steamTab',()=>inputMode(true));
 on('go',load);on('stop',cancel);$('importBox').oncancel=e=>{e.preventDefault();cancel()};
 $('importBox').querySelector('.close').onclick=cancel;$('output').querySelector('.close').onclick=()=>$('output').close();
 $('cut').onchange=$('size').onchange=updateRange;
 $('file').onchange=()=>{const f=$('file').files[0];if(f){$('paste').value='';$('format').value=/\.txt$/i.test(f.name)?'txt':'csv'}};
 $('paste').oninput=()=>{if($('paste').value)$('file').value=''};
 on('template',()=>csv('Lighthouse-2026-02-07.csv',[['review','date','voted_up','hours'],...demoRows().map(r=>[r.text,r.date,r.vote,r.hours])]));
 on('lang',()=>{en=!en;locale();draw()});
 window.addEventListener('hashchange',()=>{en=prefersEnglish();locale();draw()});
 on('demo',()=>{if(guard())demo()});
 on('reset',reset);
 for(const id of ['day','span','hours','unedited'])$(id).onchange=()=>{
   if(!$('day').value||!$('day').checkValidity())$('day').value=batch.day;
   page=0;period='both';draw();
   if(!view.both.length){period='eligible';list()}
 };
 on('topics',e=>{
   const k=e.target.closest('button')?.dataset.topic;if(!k)return;
   topic=k;resetList();draw();
 });
 on('clearTopic',()=>{topic='all';resetList();draw()});
 for(const id of ['kpi','signals'])on(id,e=>{const b=e.target.closest('button');if(b)jump(b.dataset.period,b.dataset.status)});
 $('period').onchange=()=>{period=$('period').value;page=0;list()};
 $('status').onchange=()=>{status=$('status').value;page=0;if(['none','missed'].includes(status)&&topic!=='all'){topic='all';draw()}else list()};
 $('mode').onchange=$('q').oninput=()=>{page=0;list()};
 on('undo',()=>{if(undo){undo.r.events=undo.events;undo.r.dirty=undo.dirty;undo=null;lastChange++;draw()}});
 on('clear',()=>{topic='all';resetList();draw()});
 for(const id of ['prev','next'])on(id,()=>{page+=id==='prev'?-1:1;list();$('evidence').scrollIntoView()});
 window.addEventListener('beforeunload',e=>{if(lastChange){e.preventDefault();e.returnValue=''}});
 locale();demo();
 new ResizeObserver(()=>chart()).observe($('chart'));
})();
