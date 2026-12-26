/* Private inputs only. Never log rows or account metadata. */
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {analyze}=require('../src/events08.js'),{active}=require('../src/pulse08.js');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
function compare(input,labels){
 const data=read(input),refs=read(labels);
 assert(data.length===refs.length&&refs.every(x=>x===1||x===0||x===null));
 const s={rows:data.length,unknown:0,tp:0,fp:0,fn:0,tn:0,activeAmongUnknown:0,activeOnPositiveVotes:0,
          missedOnPositiveVotes:0,missedWithNoEvent:0,missedWithAnyEvent:0};
 for(const [i,row] of data.entries()){
   const es=analyze(row.review),marked=es.some(active),ref=refs[i];
   if(ref===null){s.unknown++;if(marked)s.activeAmongUnknown++;continue}
   s[marked?(ref?'tp':'fp'):(ref?'fn':'tn')]++;
   if(ref&&row.voted_up)s.activeOnPositiveVotes++;
   if(ref&&!marked){
     if(row.voted_up)s.missedOnPositiveVotes++;
     if(!es.length)s.missedWithNoEvent++;else s.missedWithAnyEvent++;
   }
 }
 return {inputDigest:digest(fs.readFileSync(input)),labelDigest:digest(fs.readFileSync(labels)),...s};
}
if(require.main===module){
 const pairs=process.argv.slice(2);
 assert(pairs.length&&pairs.length%2===0,'Supply pairs of private data and AI reference JSON files');
 const result={engineSha256:digest(fs.readFileSync(require.resolve('../src/events08.js'))),sets:[]};
 for(let i=0;i<pairs.length;i+=2)result.sets.push(compare(pairs[i],pairs[i+1]));
 process.stdout.write(JSON.stringify(result,null,2)+'\n');
}
