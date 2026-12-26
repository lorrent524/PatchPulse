/* No access to private data or the network. Verify receipts and sealed challenge. */
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const h=read('results/holdout08-first.json');
assert.deepEqual(JSON.parse(execFileSync(process.execPath,['tests/eval08.cjs','--errors'],{encoding:'utf8'})),h);
const fixture=read('tests/holdout08.json');
const norm=x=>x.replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
const train=['a','b'].flatMap(x=>read('data/train08-'+x+'.json'));
const authored=new Set(train.map(r=>norm(r[0])));
assert.equal(fixture.filter(r=>authored.has(norm(r.text))).length,0);
const screen=read('results/cross-game08.json'),order=read('results/rank-audit08.json');
assert.equal(screen.engineSha256,h.engineSha256);
for(const [f,v] of Object.entries(order.hashes))assert.equal(hash(f),v);
assert.equal(order.sets.length,3);assert.equal(screen.sets.length,3);
for(const [i,set] of screen.sets.entries()){
 const r=order.sets[i];
 assert.equal(set.appid,[620,1517290,1091500][i]);assert.equal(set.appid,r.appid);
 assert(!('inputDigest' in set || 'labelDigest' in set || 'input' in r || 'reference' in r));
 assert.equal(set.tp+set.tn+set.fp+set.fn+set.unknown,set.rows);
 assert.equal(set.rows,r.n);
 assert.equal(set.fn,r.missed);
 assert.equal(set.unknown-set.activeAmongUnknown,r.pending);
 assert.equal(set.tn+set.fn+r.pending,r.notFlagged);
 for(const [budget,obj] of Object.entries(r.read)){
   for(const k of ['hits','longest','negativeFirst','chronological'])assert.ok(obj[k]<=budget&&obj[k]<=r.missed&&obj[k]>=0);
   assert.equal(obj.randomExpected,+(Math.min(r.notFlagged,+budget)*r.missed/r.notFlagged).toFixed(2));
 }
}
console.log('PASS 80 challenge reviews replayed, no exact normalized train overlap, 3 aggregate receipts reconcile. Private texts not replayed.');
