/* Run from repo root. This command uses only the two authored training files. */
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {fit,predict}=require('../src/rank08.js');
const input=['data/train08-a.json','data/train08-b.json'];
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const rows=input.flatMap(read);
assert(rows.every(r=>Array.isArray(r)&&r.length===2&&Number.isInteger(r[1])&&[0,1].includes(r[1])&&typeof r[0]==='string'&&r[0].trim()));
assert.equal(new Set(rows.map(r=>r[0].replace(/[^\p{L}\p{N}]/gu,''))).size,rows.length,'Near-duplicate training text');
const model=fit(rows);
const bytes=JSON.stringify({...model,inputs:input.map(f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'))})+'\n';
const dest='data/ranker08.json';
if(process.argv.includes('--write'))fs.writeFileSync(dest,bytes);
assert.equal(fs.readFileSync(dest,'utf8')===bytes,true,'Model differs from the checked-in model');
assert.equal(predict('🛶',model),null);
assert(Number.isFinite(predict(rows[0][0],model)));
console.log('PASS deterministic ranker',model.examples,'authored examples, positive',model.positive,'features',Object.keys(model.weights).length,crypto.createHash('sha256').update(bytes).digest('hex'));
