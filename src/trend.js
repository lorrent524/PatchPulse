/* The same unsmoothed daily series drives the two offline pages.
   All date positions are equally spaced UTC posting days. Interpolation is linear. */
function ppTrend075(host,rows,english,compact=false){
 const t=(a,b)=>english?a:b, pct=r=>(100*r.complaints/r.n).toFixed(1)+'%';
 const fmt=(i,short=false)=>{
   const [,m,d]=rows[i].day.split('-').map(Number);
   return short?m+'/'+d:t(d+' '+(m===10?'Oct':'Nov'),m+' 月 '+d+' 日');
 };
 const peak=rows.reduce((i,r,j)=>r.complaints/r.n>rows[i].complaints/rows[i].n?j:i,0);
 const points=[0,15,27,37,50];
 const captions=t(['October','First beta','Team Cart Fix beta','Patch 4','November'],['10 月','首轮改译公测','玩家译本公测','正式上线','11 月']);
 let selected=peak,layout=null;
 host.className='trend075'+(compact?' compact075':'');
 host.innerHTML=`<div class="trendTitle"><strong>${t('Translation complaints by day','每天有多少评测在批评翻译？')}</strong><span>${t('Share of all reviews · UTC','占当天全部评测 · UTC')}</span></div>
 <div class="plot075" role="slider" aria-label="${t('Daily complaint share. Use the arrow keys to inspect each day.','逐日翻译投诉占比，按左右方向键查看每天的数量。')}" tabindex="0" aria-valuemin="1" aria-valuemax="${rows.length}"></div>
 <div class="read075"><span></span><small>${t('Point, tap or use ← →','指向折线、轻触或按 ← →')}</small></div>`;
 const plot=host.querySelector('.plot075'),readout=host.querySelector('.read075 span');
 const pick=j=>{
   selected=Math.max(0,Math.min(rows.length-1,j));
   const r=rows[selected];
   const words=fmt(selected)+'　'+r.complaints+' / '+r.n+'　'+pct(r);
   readout.textContent=words;
   plot.setAttribute('aria-valuenow',selected+1);plot.setAttribute('aria-valuetext',words);
   if(layout){
    const {x,y,base,top}=layout;
    const px=x(selected),py=y(r),layer=plot.querySelector('.cursor075');
    layer.innerHTML=`<path d="M${px} ${top}V${base}" stroke="currentColor" opacity=".62" stroke-dasharray="2 3"/><circle cx="${px}" cy="${py}" r="6" fill="#fbf8f2" stroke="currentColor" stroke-width="2.6"/><circle cx="${px}" cy="${py}" r="2.2" fill="currentColor"/>`;
   }
 };
 const draw=()=>{
   const w=Math.round(plot.clientWidth),h=plot.clientHeight;
   if(w<80||h<80)return;
   const narrow=w<600,small=w<440;
   const top=30,base=h-29,left=small?29:39,right=w-(small?14:23);
   const x=i=>left+(right-left)*i/50, y=r=>base-(base-top)*(r.complaints/r.n)/.15;
   layout={x,y,base,top,right,left};
   const marks=points.map((i,k)=>{
     const anchor=k===4?'end':k===0?'start':'middle', px=x(i);
     const label=small ? fmt(i,true) : fmt(i);
     const title=k>0&&k<4?(small?['',t('Beta 1','改译公测'),t('Beta 2','玩家公测'),t('Patch 4','上线')][k]:captions[k]):'';
     return `<g><text x="${px}" y="${h-8}" text-anchor="${anchor}">${label}</text>${title?`<path d="M${px} 21V${base}" stroke="#887297" stroke-width=".95" stroke-dasharray="4 4"/><text class="event075" x="${px}" y="14" text-anchor="middle">${title}</text>`:''}</g>`;
   }).join('');
   const grid=[0,5,10,15].map(value=>{
     const py=base-(base-top)*value/15;
     return `<path d="M${left} ${py}H${right}" stroke="#cfc4d5" opacity=".83"/><text x="${left-6}" y="${py+4}" text-anchor="end">${value}%</text>`;
   }).join('');
   const path=rows.map((r,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(r).toFixed(2)).join(' ');
   const circles=rows.map((r,i)=>`<circle cx="${x(i)}" cy="${y(r)}" r="${small?1.35:2.1}"/>`).join('');
   const pid='shade'+(host.id||'trend').replace(/[^a-z0-9]/gi,'');
   const peakLabel=small?'':`<text class="peak075" x="${x(peak)+9}" y="${y(rows[peak])-6}">${pct(rows[peak])}</text>`;
   plot.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">
   <defs><linearGradient id="${pid}" x2="0" y2="1"><stop stop-color="#b21657" stop-opacity=".19"/><stop offset="1" stop-color="#b21657" stop-opacity=".015"/></linearGradient></defs>
   <g font-size="${small?10:narrow?11:12}"><path d="M${x(15)} ${top}H${x(27)}V${base}H${x(15)}Z M${x(37)} ${top}H${right}V${base}H${x(37)}Z" fill="#7254a0" opacity=".055"/>
   ${grid}${marks}<path d="${path}L${right} ${base}H${left}Z" fill="url(#${pid})"/>
   <path data-daily-line d="${path}" stroke="currentColor" stroke-width="${small?1.85:2.4}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
   <g class="dots075" fill="currentColor">${circles}</g>${peakLabel}<g class="cursor075"></g></g></svg>`;
   pick(selected);
 };
 function point(e){
   if(!layout)return;
   pick(Math.round((e.clientX-plot.getBoundingClientRect().left-layout.left)*50/(layout.right-layout.left)));
 }
 plot.addEventListener('pointermove',point);plot.addEventListener('pointerdown',point);
 plot.addEventListener('keydown',e=>{
   const k={ArrowRight:selected+1,ArrowLeft:selected-1,ArrowUp:selected+1,ArrowDown:selected-1,Home:0,End:50};
   if(Object.hasOwn(k,e.key)){e.preventDefault();pick(k[e.key])}
 });
 draw();pick(peak);
 const ro=new ResizeObserver(()=>{if(host.isConnected)draw();else ro.disconnect()});
 ro.observe(plot);
 return ()=>ro.disconnect();
}
