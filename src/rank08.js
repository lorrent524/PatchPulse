/* Binary character n-grams, normalized by token count in the training vocabulary.
 * Only for ordering a reading queue. Never take this score as a probability.
 */
const PPRank08=(()=>{
 'use strict';
 function tokens(text){
   const out=new Set();
   for(const w of text.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]){
     const chars=Array.from(w);
     for(let i=0;i<chars.length;i++){
       let key='';
       for(let j=i;j<Math.min(i+3,chars.length);j++){key+=chars[j];out.add(key)}
     }
   }
   return out;
 }
 function vector(words,vocab){
   let norm=0;const items=[];
   for(const k of words){
     if(!Object.hasOwn(vocab,k))continue;
     const val=Array.from(k).length===1?1:1.55;
     norm+=val*val;
     items.push([k,val]);
   }
   const len=Math.sqrt(norm||1);
   return items.map(([k,v])=>[k,v/len]);
 }
 const dot=(v,w)=>v.reduce((sum,[k,x])=>sum+x*w[k],0);
 function predict(text,model){
   const v=vector(tokens(text),model.weights);
   return v.length?dot(v,model.weights)+model.bias:null;
 }
 function fit(rows){
   const X=rows.map(r=>tokens(r[0])),df=new Map();
   for(const words of X)for(const w of words)df.set(w,(df.get(w)||0)+1);
   const weights=Object.create(null);
   for(const [w,n] of df)if(n>=2)weights[w]=0;
   const cols=Object.keys(weights);
   const vs=X.map(words=>vector(words,weights));
   const pos=rows.filter(r=>r[1]===1).length;
   if(!pos||pos===rows.length)throw Error('Both classes required');
   let bias=0;
   // Deterministic full-batch weighted logistic loss + L2, projected intercept update.
   for(let iter=0;iter<240;iter++){
     const grad=Object.create(null);for(const k of cols)grad[k]=0;
     let db=0;
     for(const [i,v] of vs.entries()){
       const y=rows[i][1],score=dot(v,weights)+bias;
       const diff=(1/(1+Math.exp(-score))-y)*rows.length/(2*(y?pos:rows.length-pos));
       db+=diff;
       for(const [k,x] of v)grad[k]+=x*diff;
     }
     const step=18/(1+iter/90);
     for(const k of cols)weights[k]-=step*(grad[k]/rows.length+0.0015*weights[k]);
     bias-=1.5*db/rows.length;
   }
   for(const k of cols)weights[k]=+weights[k].toFixed(7);
   return {type:'pp.rank.1',examples:rows.length,positive:pos,bias:+bias.toFixed(7),weights};
 }
 return {fit,predict};
})();
if(typeof module==='object')module.exports=PPRank08;
