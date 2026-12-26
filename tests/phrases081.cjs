'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {discover,g2,sliced}=require('../src/phrases08');
const {makePair}=require('./bench081.cjs');
const rows=(n,f)=>Array.from({length:n},(_,i)=>({text:f(i)}));

test('G² agrees with independently calculated 2 × 2 tables, including sparse and unequal periods',()=>{
  for(const [a,n,b,m,expected] of [
    [1,4,3,4,2.092992575058191],
    [1,10,8,20,3.229731975094386],
    [0,10,2,10,2.995270464894172],
    [2,10,4,20,0],
    [0,5000,2,5000,2.772988802258453],
    [4,10,6,20,0.296044675307902],
    [0,10,0,20,0],[10,10,20,20,0]
  ]){
    for(const result of [g2(a,n,b,m),g2(b,m,a,n),g2(n-a,n,m-b,m)]){
      assert.ok(Number.isFinite(result)&&Math.abs(result-expected)<1e-10);
    }
  }
  assert.equal(g2(0,0,1,1),null);
});

test('direction is from hit shares and cannot be inferred from the sign of G²',()=>{
  const texts=(n,hits)=>rows(n,i=>(i<hits?'飞索！':'')+String.fromCodePoint(0x7000+i));
  assert.deepEqual(discover(texts(10,4),texts(20,6)).items,[]);
  assert.deepEqual(discover(texts(10,2),texts(20,4)).items,[]);
  assert.deepEqual(discover(texts(20,6),texts(10,4)).items,[]); // Rises, but G² under 1
  assert.deepEqual(discover(texts(20,4),texts(10,4)).items.map(x=>x.term),['飞索']);
});

test('a newly recurring 4% phrase can outrank a larger rise in generic vocabulary',()=>{
  const docs=(n,common,rare)=>rows(n,i=>[i<common?'森林':'',i<rare?'断桥':'',String.fromCodePoint(0x7200+i)].join('，'));
  const a=docs(200,100,0),b=docs(200,115,8);
  assert.equal(discover(a,b,{ranking:'legacy'}).items[0].term,'森林');
  const current=discover(a,b);
  assert.equal(current.items[0].term,'断桥');
  assert.equal(current.items[0].delta,4);
  assert.equal(current.items[1].delta,7.5);
});

test('ranking uses distinct bodies on both sides while the displayed counts retain duplicates',()=>{
  const before=rows(40,i=>String.fromCodePoint(0x7200+i));
  const after=rows(40,i=>(i<5?'海关。':i<7?'风车。':'')+String.fromCodePoint(0x7300+i));
  for (const copies of [0,30,40,400]){
    const result=discover(before,after.concat(rows(copies,i=>'风车。'+String.fromCodePoint(0x7305)+i+'!')));
    assert.equal(result.items[0].term,'海关');
    assert.equal(result.items.find(x=>x.term==='风车').after,copies+2);
  }
  const inflated=rows(20,i=>(i<3?'车库。':'')+String.fromCodePoint(0x7400+i));
  const repeated=rows(20,i=>(i<2?'车库。':'')+String.fromCodePoint(0x7500+i));
  assert.deepEqual(discover(inflated,repeated.concat(Array(100).fill(repeated[0]))).items,[]);
  assert.deepEqual(discover(repeated.concat(Array(100).fill(repeated[0])),inflated).items,[]);
});

test('cooperative fallback is cancellable and returns exactly the same evidence as the synchronous scanner',async()=>{
  const pair=makePair(300,42);
  assert.deepEqual(await sliced(...pair),discover(...pair));
  const controller=new AbortController();
  controller.abort();
  await assert.rejects(sliced(...pair,controller.signal),{name:'AbortError'});
});

test('10,000 diverse synthetic documents work without sampling or changing literal counts',()=>{
  const pair=makePair(5000,810764);
  const result=discover(...pair);
  assert.equal(result.limited,false);
  assert.ok(result.items.length>0&&result.items.length<=8);
  for(const item of result.items){
    const hits=pair.map(part=>part.filter(r=>r.text.toLowerCase().includes(item.term)).length);
    assert.deepEqual(hits,[item.before,item.after]);assert.ok(hits[1]>hits[0]);
  }
});

test('the display floor uses the unrounded G², even if raw counts are identical',()=>{
  const texts=(n,hits)=>rows(n,i=>(i<hits?'飞索！':'')+String.fromCodePoint(0x7000+i));
  for (const [a,n,b,m,keep] of [
    [4,20,4,20,false], [4,21,4,20,false], [4,14,4,8,false],
    [4,12,4,7,true], [18,19,12,12,true], [4,5,4,4,true]
  ]){
    const inputs=[texts(n,a),texts(m,b)];
    const statistic=g2(a,n,b,m);
    assert.equal(statistic>=1,keep);
    assert.deepEqual(discover(...inputs).items.map(x=>x.term),keep?['飞索']:[]);
    if (b*n>a*m)assert.deepEqual(discover(...inputs,{ranking:'legacy'}).items.map(x=>x.term),['飞索']);
  }
  assert.equal(g2(4,14,4,8).toFixed(2),'1.00');
  assert.equal(g2(18,19,12,12).toFixed(2),'1.00');
});
