/* One counted series, shared by the lead, chart, table and desk. */
const {daily,phases,surge,total,official,briefs,labels}=study;
const get=id=>document.getElementById(id), post=phases[3];
const fmt=x=>x.toLocaleString('en-US'), pct=(r,key='complaints')=>(100*r[key]/r.n).toFixed(1)+'%';
const topics=['2','3','1','5','4','6','7','G'];
let en=location.hash!=='#zh',rate=false,dispose;
const t=(a,b)=>en?a:b;
const phasesText=()=>t(['Early October','First revision beta','Team Cart Fix beta','Patch 4'],['10 月上半月','首轮改译公测','玩家译本公测','正式上线']);
const dates=()=>t(['1–15 Oct','16–27 Oct','28 Oct – 6 Nov','7–20 Nov'],['10.01–15','10.16–27','10.28–11.06','11.07–20']);
function draw(){
 if(dispose)dispose();
 document.documentElement.lang=t('en','zh-CN');
 document.title=t('PatchPulse · Silksong | Simplified Chinese localization','PatchPulse · 丝之歌 | 简体中文翻译');
 get('mission').textContent=t('PatchPulse tracks what players say about game updates in Chinese Steam reviews.','PatchPulse 追踪 Steam 中文评测中的更新反馈。');
 get('lang').textContent=t('中文版','English');
 get('lang').lang=t('zh-CN','en');
 get('leave').textContent=t('← Workspace','← 工作台');
 get('lablink').textContent=t('Analyze reviews ↗','分析评测 ↗');
 get('lablink').href=t('lab.html','lab.html#zh');
 get('desklink').textContent=t('AI review desk ↗','AI 细读台 ↗');
 get('top').textContent=t('Back to top ↑','回到页首 ↑');
 get('credit').textContent=t('By Atristraya · Independent project, unaffiliated with Team Cherry.','作者 Atristraya · 独立项目，与 Team Cherry 无隶属关系。');
 const names=phasesText(), spans=dates(),ev=official.events;
 const link=(url,txt)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${txt} ↗</a>`;
 get('headline').innerHTML=`<div class="eyebrow">${t('Hollow Knight: Silksong　/　Simplified Chinese','空洞骑士：丝之歌　/　简体中文')}</div>
 <h1>${t('Translation complaints fell to <b>'+pct(post)+'</b> after Patch 4','补丁上线后，<wbr>翻译投诉占比降至 <b>'+pct(post)+'</b>')}</h1>
 <p class="deck">${t('Of '+post.complaints+' reviews criticizing the translation, <b>'+post.complaints_up+' still recommended the game.</b>','上线后有 '+post.complaints+' 条评测批评翻译，<b>其中 '+post.complaints_up+' 条仍推荐游戏。</b>')}</p>
 <div class="stamp">${t('1 Oct – 20 Nov 2025','2025.10.01 – 11.20')}　·　${fmt(total.n)} ${t('reviews','条评测')}<span class="flag075">${t('Two AI readings · No human verification','两轮 AI 阅读 · 人工核验 0 条')}</span></div>`;
 get('timeline').innerHTML=`<div id="daily075"></div><div class="periods075">${phases.map((r,i)=>`<div><div class="phase"><strong>${names[i]}</strong><span>${spans[i]}</span></div>
 <div class="ratio075"><b>${pct(r)}</b> <span>${r.complaints} / ${fmt(r.n)}</span></div>
 <div class="rec075">${t('Recommended','推荐率')} <b>${pct(r,'up')}</b></div></div>`).join('')}</div>
 <p class="note">${t('Each percentage uses every review in that day or period. Phase rates use pooled counts. Reviews can criticize the translation and recommend the game at the same time.','投诉占比和推荐率都以当天或当期全部评测为分母。分期比例由当期总数计算，推荐和翻译批评可以同时出现。')}</p>`;
 dispose=ppTrend075(get('daily075'),daily,en);
 const peak=daily[15],late=daily.slice(37).reduce((a,b)=>a.complaints/a.n>b.complaints/b.n?a:b);
 get('surge').innerHTML=`<div class="eyebrow">${t('The two revisions','两次换译')}</div>
 <h2>${t('What happened on 16 October?','10 月 16 日的尖峰意味着什么？')}</h2>
 <p>${t('Team Cherry announced a revised translation on the opt-in beta branch. Complaints peaked at <b>'+pct(peak)+'</b> that day. Of the '+surge.complaints+' critical reviews on 16–17 October, only <b>'+surge.explicit+'</b> explicitly mentioned a translation change or version in both readings. We cannot attribute the whole spike to the rewrite.','Team Cherry 当天宣布首轮改译进入可选公测分支，翻译投诉占比达到全期最高的 <b>'+pct(peak)+'</b>。16、17 日共有 '+surge.complaints+' 条批评，两轮阅读都确认明确提及换译或版本的只有 <b>'+surge.explicit+' 条</b>。不能把整个尖峰都归因于这次改译。')}</p>
 <p>${t('On 28 October the beta switched to a translation by fan group Team Cart Fix. Complaints briefly rebounded on 30 October. The same translation reached the main PC release on 7 November with Patch 4 (1.0.29242). The highest daily share in the final window was <b>'+pct(late)+'</b> on 18 November.','10 月 28 日，公测分支换用玩家团队 Team Cart Fix 的译本。30 日投诉占比一度反弹。11 月 7 日，这版翻译随 Patch 4（1.0.29242）进入 PC 正式版。上线后观察期内，单日最高为 11 月 18 日的 <b>'+pct(late)+'</b>。')}</p>
 <details id="sources"><summary>${t('Dates, versions and source posts','日期、版本与公告原帖')}</summary>
 <p>${t('UTC posting dates group these reviews. The first public post was published at 03:45:56 UTC and edited at 03:48:11. The chart includes the whole day. An announcement time cannot establish when each player saw a build. The fan translation was also available as a mod.','按 UTC 发评日分组。首帖发布于 03:45:56，编辑于 03:48:11，图中纳入当天全部评测。公告时间不能确定每位玩家接触译文的时间，玩家译本此前也可通过模组使用。')}</p>
 <p class="sources075">${link(ev[0].archive,t('16 Oct · Archived beta post','10.16 · 公测首帖存档'))}${link(ev[1].source,t('28 Oct · Beta post','10.28 · 公测公告'))}${link(ev[2].source,t('7 Nov · Release notes','11.07 · 正式版公告'))}${link(ev[2].corroboration,t('Team Cherry blog','Team Cherry 博客'))}</p></details>`;
 const items=[[post.improved,t('reported an improvement','提到翻译改善')],[post.complaints,t('criticized the translation','批评翻译')],[post.bothSpecific,t('of those criticisms had a specific issue both readings identified','条批评的具体类别得到两轮共同确认')]];
 get('readout').innerHTML=`<div class="eyebrow">${t('After Patch 4　/　'+post.screened+' reviews about translation','正式上线后　/　初筛出 '+post.screened+' 条相关评测')}</div>
 <div class="counters">${items.map(([v,title])=>`<div><b>${v}</b><span>${title}</span></div>`).join('')}</div>
 <p>${t('One looked back at the launch script’s tone. The other questioned changes to the story and suggested the revision might help. Neither establishes a defect in the current build.','一条回顾首发译文的文风，另一条质疑剧情被改写，同时认为换译后可能好转。两条都无法确认现行版本仍有问题。')}</p>
 <span class="note">${t('The other '+post.remaining+' screened reviews had no agreement on either criticism or improvement.','其余 '+post.remaining+' 条未被两轮共同归入批评或改善。')}</span>`;
 drawTable();
 get('notes').innerHTML=`<div class="eyebrow">${t('For localization teams','给本地化团队')}</div><h2>${t('What to check in the script','回到游戏里，先查什么？')}</h2>
 ${topics.slice(0,7).map(k=>`<details><summary>${t(briefs[k].title,labels[k])}</summary><p>${t(briefs[k].signal,briefs[k].zh)}</p><p><b>${t('Check','英文核查建议')}</b>　<span lang="en">${briefs[k].check}</span></p></details>`).join('')}
 <details class="method"><summary>${t('How these 51 days were counted','这 51 天怎样统计')}</summary>
 <p>${t('A Chinese localization filter selected '+total.screened+' of '+fmt(total.n)+' Simplified Chinese Steam reviews. Two AI readings agreed on '+total.complaints+' criticisms, including references to earlier versions. We used the same rule across every date. A review counts once per day and may have several topics. Reviews from 1–13 October were collected separately. Coverage may differ between collections. Edits are retained under the original posting date.','同一套中文翻译线索从 '+fmt(total.n)+' 条 Steam 简体中文评测中筛出 '+total.screened+' 条。两轮 AI 阅读都认定有批评的共 '+total.complaints+' 条，包含回顾旧版的意见。每条评测只计入发布日一次，可归入多个类别。10 月 1–13 日为另批补采，两批留存情况可能不同。保留后续编辑，按最初发评日统计。')}</p>
 <p>${t('The filter may miss reviews and the two readings can make the same mistakes. No human labels were collected. These are associations in the observed reviews, with no control for who opted into the beta, later edits or other patch changes.','初筛可能漏掉反馈，两轮 AI 也可能犯同样的错。尚无人工核验。这里只呈现所收录评测的变化，无法排除自选公测、后续修改和其他更新内容的影响。')}</p></details>`;
}
function drawTable(){
 const short=t(['Readability','Meaning','Voice','Names','Memes','Display','Other issues','General only'],['难懂或不顺','原意偏差','文风口吻','译名术语','网络梗','文字呈现','其他具体','笼统不满']);
 const cols=t(['Early Oct','1st beta','Fan beta','Patch 4'],['10 月上半月','初次公测','玩家公测','正式上线']);
 get('aspects').innerHTML=`<div class="eyebrow">${t('Complaint topics','投诉细分')}</div><h2>${t('What became less common?','哪些批评变少了？')}</h2>
 <p>${t('Difficulty following the text came up '+phases[0].shared['2']+' times in early October. After Patch 4, no review drew this label from both readings. A zero here cannot prove a fix.','10 月上半月有 '+phases[0].shared['2']+' 条评测反映难懂或不顺。正式上线后，没有两轮共同标出的同类投诉。零条不能证明问题已修复。')}</p>
 <div class="tools"><button id="counts" aria-pressed="${!rate}">${t('Reviews','评测条数')}</button><button id="rate" aria-pressed="${rate}">${t('Per 1,000 reviews','每千条评测')}</button></div>
 <table><thead><tr><th>${t('Topic','类别')}</th>${cols.map((c,i)=>`<th>${c}<small>n=${fmt(phases[i].n)}</small></th>`).join('')}</tr></thead>
 <tbody>${topics.map((k,i)=>`<tr><th scope="row">${short[i]}</th>${phases.map(r=>`<td>${rate?(1000*r.shared[k]/r.n).toFixed(2):r.shared[k]}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <p class="note">${t('A topic counts when both readings picked it. Topics can overlap. For '+phases.map(r=>r.differentThemes).join(' / ')+' critical reviews respectively, the two readings shared no topic.','只计两轮共同标出的类别，同一条可以有多个具体问题。四期分别有 '+phases.map(r=>r.differentThemes).join(' / ')+' 条批评没有共同类别。')}</p>`;
 for(const id of ['rate','counts'])get(id).onclick=()=>{rate=id==='rate';drawTable();get(id).focus({preventScroll:true})};
}
get('lang').onclick=()=>{en=!en;draw()};
window.addEventListener('hashchange',()=>{en=location.hash!=='#zh';draw()});
get('top').onclick=()=>{window.scrollTo(0,0);get('lang').focus({preventScroll:true})};
if(window!==parent && window.name==='patchpulse073'){
 get('leave').hidden=false;
 get('desklink').hidden=true;
 get('lablink').hidden=true;
 get('leave').onclick=()=>parent.caseReturn073();
 document.addEventListener('keydown',e=>{if(e.key==='Escape')get('leave').click()});
}
draw();
