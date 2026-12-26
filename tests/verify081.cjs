/* Replay fixed inputs and exact ranks. Wall times are observations, never assertions. */
'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const receipt=JSON.parse(fs.readFileSync('results/phrases081.json','utf8'));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const historical='tests/fixtures/phrases081.cjs';
for(const [file,value] of Object.entries(receipt.hashes))assert.equal(hash(file==='src/phrases08.js'?historical:file),value,file);
const rows=d=>d.ranking.runs.concat(d.capacity);
const fixed=d=>JSON.parse(JSON.stringify(d,(key,value)=>['medianWallMs','wallMs','moduleName'].includes(key)?undefined:value));
const identifiers=d=>rows(d).map(x=>[x.seed,x.fingerprint,x.total]);
for(const [name,args] of [['control',['mode=old-rank']],['v081',[]]]){
  assert.deepEqual(identifiers(receipt[name]),identifiers(receipt.v080));
  const result=JSON.parse(execFileSync(process.execPath,['tests/bench081.cjs',historical,...args],{encoding:'utf8'}));
  assert.deepEqual(fixed(result),fixed(receipt[name]));
  assert.ok(rows(result).every(r=>!r.limited));
  console.log(name,'exact first / top eight',result.ranking.exactFirst,result.ranking.exactTop8);
}
// Check 0.8.2 against the same fixed seeds. The floor may discard
// weak phrases, but must not alter the stronger entries above them.
const current=JSON.parse(execFileSync(process.execPath,['tests/bench081.cjs'],{encoding:'utf8'}));
assert.deepEqual(identifiers(current),identifiers(receipt.v081));
const previousRows=rows(receipt.v081);
for(const [i,row] of rows(current).entries()){
 assert.equal(row.limited,false);
 assert.equal(row.exactRank,previousRows[i].exactRank);
 assert.ok(row.returned<=previousRows[i].returned);
}
console.log('0.8.2 exact first / top eight',current.ranking.exactFirst,current.ranking.exactTop8);
const old=process.argv[2]||'tests/fixtures/phrases080.cjs';
{
  assert.equal(hash(old),receipt.originalHash);
  const archived=JSON.parse(execFileSync(process.execPath,['tests/bench081.cjs',old],{encoding:'utf8'}));
  assert.deepEqual(fixed(archived),fixed(receipt.v080));
  console.log('PASS original 0.8.0 limits reproduced from verified source');
}
const totals={};
for(const n of [10,25,50]){
  const data=JSON.parse(fs.readFileSync('results/rank-audit08.json','utf8')).sets;
  totals[n]=['hits','longest'].map(k=>data.reduce((sum,row)=>sum+row.read[n][k],0));
}
assert.deepEqual(totals,{10:[7,12],25:[17,20],50:[26,34]});
console.log('PASS same 34 inputs, current/control ranks replayed and historical reading budgets reconciled');
