/* Freeze audit design before reading any private references.
 * Use ALL non-open reviews to make the actual queue. Unknown ref rows consume a slot.
 * Compare to original order and a uniform draw with the same reading budget.
 * A hit here requires the independent reader to have called the review open.
 */
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {predict}=require('../src/rank08.js'),{active}=require('../src/pulse08.js'),{analyze}=require('../src/events08.js');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const model=read('data/ranker08.json');
const pairs=process.argv.slice(2);
assert(pairs.length&&pairs.length%2===0);
const sources=['src/events08.js','src/rank08.js','data/ranker08.json','tests/rank-audit08.cjs'];
const out={hashes:Object.fromEntries(sources.map(f=>[f,hash(f)])),sets:[]};
for(let i=0;i<pairs.length;i+=2){
 const data=read(pairs[i]),refs=read(pairs[i+1]);
 assert(data.length===refs.length&&refs.every(x=>x===1||x===0||x===null));
 const queue=data.map((row,j)=>({n:j,ref:refs[j],open:analyze(row.review).some(active),rank:predict(row.review,model)??-Infinity})).filter(r=>!r.open);
 const longest=queue.slice().sort((x,y)=>data[y.n].review.length-data[x.n].review.length||x.n-y.n);
 const down=queue.slice().sort((x,y)=>Number(data[x.n].voted_up)-Number(data[y.n].voted_up)||x.n-y.n);
 const positives=list=>list.filter(r=>r.ref===1).length;
 const q=queue.slice().sort((x,y)=>y.rank-x.rank||x.n-y.n);
 const sample={input:hash(pairs[i]),reference:hash(pairs[i+1]),n:data.length,notFlagged:q.length,missed:positives(q),
   pending:q.filter(x=>x.ref===null).length,read:{}};
 for(const n of [10,25,50]){
   const top=q.slice(0,n);
   sample.read[n]={hits:positives(top),unscored:top.filter(x=>x.ref===null).length,chronological:positives(queue.slice(0,n)),longest:positives(longest.slice(0,n)),negativeFirst:positives(down.slice(0,n)),
     randomExpected:+(top.length*sample.missed/(q.length||1)).toFixed(2)};
 }
 out.sets.push(sample);
}
process.stdout.write(JSON.stringify(out,null,2)+'\n');
