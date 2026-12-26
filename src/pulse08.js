/* UTC cohorts. An event is evidence within a review, never a separate voter. */
const Pulse = (() => {
 'use strict';
 const topics=['localization','controller','stability','performance','save','network','balance','ui','content','other'];
 const states=['current','recurring','resolved','reported','unclear','request'];
 const active=e=>e.status==='current'||e.status==='recurring';
 const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
 const range=(day,n)=>({from:shift(day,-n),to:shift(day,n-1)});
 const pct=(hits,n)=>n?100*hits/n:null;
 function summary(rows,key='all'){
   let open=0,resolved=0,positive=0,known=0,hidden=0,seen=0,accepted=0,repeat=0,uncoded=0;
   for(const r of rows){
     const es=key==='all'?r.events:r.events.filter(e=>e.topic===key);
     if(!r.events.length)uncoded++;
     if(r.vote!==null){known++;if(r.vote)positive++}
     if(es.some(active)){
       open++; if(r.vote===true)hidden++;
       if(es.some(e=>active(e)&&e.checked))accepted++;
     }
     if(es.some(e=>e.status==='recurring'))repeat++;
     if(es.some(e=>e.status==='resolved'))resolved++;
     if(es.some(e=>e.checked))seen++;
   }
   const n=rows.length;
   return {n,open,resolved,positive,known,hidden,seen,accepted,repeat,uncoded,rate:pct(open,n),rec:pct(positive,known)};
 }
 function snapshot(rows,{day,span,hours,unedited,topic}){
   const {from,to}=range(day,span);
   const before=[],after=[],missing=[],out=[],daily=new Map();
   for(let i=-span;i<span;i++)daily.set(shift(day,i),[]);
   const eligible=rows.filter(r=>(!unedited||!r.edited)&&(hours==='all'||(r.hours!==null&&
      (hours==='low'?r.hours<2:hours==='mid'?r.hours>=2&&r.hours<10:hours==='high'?r.hours>=10:false))));
   for(const r of eligible){
     if(!r.date)missing.push(r);
     else if(!daily.has(r.date))out.push(r);
     else{daily.get(r.date).push(r);(r.date<day?before:after).push(r)}
   }
   const both=before.concat(after);
   function pair(key){
     const a=summary(before,key),b=summary(after,key);
     return {key,a,b,delta:a.n&&b.n?b.rate-a.rate:null};
   }
   const matrix=topics.map(pair).sort((a,b)=>(b.b.open-a.b.open)||(b.a.open-a.a.open)||(b.b.resolved-a.b.resolved));
   return {from,to,eligible,before,after,both,missing,out,matrix,total:pair('all'),selected:pair(topic),
     days:Array.from(daily,([date,rs])=>({date,...summary(rs,topic)}))};
 }
 function queue(s,{topic,period,status,search,mode}){
   const source=s[period] instanceof Array?s[period]:s.both.filter(r=>r.date===period);
   const find=search.trim().toLowerCase();
   function included(e,r){
     return (topic==='all'||e.topic===topic)&&(status==='all'||(status==='active'?active(e):status==='hidden'?active(e)&&r.vote===true:
       status==='accepted'?active(e)&&e.checked:e.status===status));
   }
   function matches(r){
     if(find&&!r.text.toLowerCase().includes(find))return false;
     if(status==='none')return !r.events.length;
     if(status==='missed')return !r.events.some(active);
     return (status==='all'&&topic==='all')||r.events.some(e=>included(e,r));
   }
   const rank=r=>mode==='long'?r.text.length:mode==='negative'?Number(r.vote===false):mode==='recent'?0:Math.max(0,...r.events.filter(e=>included(e,r)).map(e=>
     e.checked?0:(active(e)?(e.status==='recurring'?50:20)+(r.vote===true?10:0)+(e.trigger?5:0):e.status==='unclear'?12:3)));
   const list=source.filter(matches).map(row=>({row,score:rank(row)}));
   list.sort((a,b)=>(mode==='latest'?0:b.score-a.score)||b.row.date.localeCompare(a.row.date)||a.row.n-b.row.n);
   return (mode==='top'?list.slice(0,50):['long','negative','recent'].includes(mode)?list.slice(0,25):list).map(x=>x.row);
 }
 function dailyTable(s,topic) {
   return [['utc','topic','reviews','open_signals','open_percent','resolved_mentions','recurrences',
     'recommended_with_open_signal','confirmed_open','voted_up','known_votes','recommend_percent'],
   ...s.days.map(x=>[x.date,topic,x.n,x.open,x.rate?.toFixed(2),x.resolved,x.repeat,x.hidden,x.accepted,x.positive,x.known,x.rec?.toFixed(2)])];
 }
 const md=str=>String(str).trim().replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/[\\<>\[\]#_*`|~!&]/g,c=>'&#'+c.charCodeAt(0)+';').replace(/^([-+=]|\d+[.)])/,m=>'&#'+m.charCodeAt(0)+';'+m.slice(1));
 function report(s,opts){
   const {topic,day,game,source,span,hours,unedited,warning}=opts;
   const {a,b}=s.selected;
   const show=x=>x.rate===null?'no data':x.open+'/'+x.n+' ('+x.rate.toFixed(1)+'%)';
   const lines=['# PatchPulse · '+md(game),'',md(source)+' · '+topic+' · UTC',
    '','Patch day '+day+' · '+span+' days each side · Playtime filter '+hours+' · Exclude known edits '+(unedited?'yes':'no'),
    '',md(warning),'','## Signals in the selected window','',
    '- Before '+s.from+' through '+shift(day,-1)+' · '+show(a),
    '- After '+day+' through '+s.to+' · '+show(b),
    '- After, still recommending with open signals · '+(b.n?b.hidden:'no data'),
    '- After, mentioning a resolution · '+(b.n?b.resolved:'no data'),
    '- After, open signals marked confirmed · '+(b.n?b.accepted:'no data'),
    '- Outside window · '+s.out.length+' · Without date · '+s.missing.length,
    '','Rule-based screening with local edits. These rates show flags, not actual issue prevalence. Counts are reviews, once per category. A review may describe both a fix and a current problem. Unknown votes are excluded from recommendation counts. No causal inference or estimate of accuracy. English descriptions are drafts. No review text is included automatically.',
    '','## Breakdown by topic','',
    '| Topic | Before, flagged | After, flagged | After, reported improvement | After, confirmed open |',
    '| --- | ---: | ---: | ---: | ---: |'];
   for(const g of s.matrix){
     if(topic!=='all'&&topic!==g.key)continue;
     if(topic==='all'&&!g.a.open&&!g.b.open&&!g.a.resolved&&!g.b.resolved)continue;
     lines.push('| '+g.key+' | '+show(g.a)+' | '+show(g.b)+' | '+(g.b.n?g.b.resolved:'no data')+' | '+(g.b.n?g.b.accepted:'no data')+' |');
   }
   lines.push('','## Confirmed post-patch items','');
   let count=0;
   for(const r of s.after)for(const e of r.events){
     if(!e.checked||!active(e)||(topic!=='all'&&topic!==e.topic))continue;
     lines.push('### '+(++count)+'. '+e.topic+' · '+e.status+' · local row '+r.n+' · '+r.date,'',
       md(e.issue||'Issue needs description')+'','',
       'Trigger · '+md(e.trigger||'Not established')+'','');
   }
   if(!count)lines.push('No post-patch items were marked confirmed in this view. This does not establish that the issue is fixed.','');
   return lines.join('\n');
 }
 // A sidecar contains only explicit decisions. It cannot replace source rows or automatic evidence.
 async function digest(rows){
   const bytes=new TextEncoder().encode(JSON.stringify(rows.map(r=>[r.n,r.text,r.vote,r.hours,r.date,!!r.edited])));
   return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 }
 function decisions(rows){
   return rows.filter(r=>r.dirty).map(r=>({n:r.n,events:r.events.map(e=>({
     start:e.start,end:e.end,topic:e.topic,status:e.status,issue:e.issue,trigger:e.trigger,checked:!!e.checked
   }))}));
 }
 function restore(rows,sidecar,hash){
   const fail=()=>{throw new Error('Invalid changes / 核对记录格式不正确')};
   if(!sidecar||sidecar.schema!=='PatchPulse.edits.08'||!hash||sidecar.hash!==hash)
     throw new Error('File mismatch / 只可载入同一批、相同顺序的评测记录');
   if(!Array.isArray(sidecar.changes)||sidecar.changes.length>rows.length)fail();
   const map=new Map(rows.map(r=>[r.n,r])),edits=new Map();
   for(const item of sidecar.changes){
     const row=map.get(item?.n);
     if(!row||edits.has(item.n)||!Array.isArray(item.events)||item.events.length>1000)fail();
     const text=Array.from(row.text);
     edits.set(item.n,item.events.map(e=>{
       if(!e||!topics.includes(e.topic)||!states.includes(e.status)||typeof e.checked!=='boolean'||
         ![e.trigger,e.issue].every(x=>typeof x==='string'&&x.length<=400)||
         !Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<0||e.start>=e.end||e.end>text.length)fail();
       const {start,end,issue,trigger,status,topic,checked}=e;
       return {start,end,issue,trigger,status,topic,checked,quote:text.slice(start,end).join(''),reason:'本地核对记录'};
     }));
   }
   for(const r of rows){
     r.dirty=edits.has(r.n);
     r.events=edits.get(r.n)||r.auto.map(e=>({...e}));
   }
 }
 return {topics,states,active,pct,shift,range,summary,snapshot,queue,dailyTable,report,digest,decisions,restore};
})();
if(typeof module==="object")module.exports=Pulse;
