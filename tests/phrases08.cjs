'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { discover } = require('../src/phrases08.js');

const rows = (...texts) => texts.map(text => ({ text }));
const baseline = rows('燕子', '画卷');
const empty = { limited: false, items: [] };
const limited = { limited: true, items: [] };
function verify(before, after) {
  const result = discover(before, after);
  assert.equal(result.limited, false);
  assert.ok(result.items.length <= 8);
  const seen = new Set();
  for (const { term, before: old, after: recent, delta } of result.items) {
    assert.ok(term && !seen.has(term));
    seen.add(term);
    const count = source => source.filter(row => row.text.toLowerCase().includes(term.toLowerCase())).length;
    assert.equal(old, count(before), term);
    assert.equal(recent, count(after), term);
    assert.ok(delta > 0 && Math.abs(100 * (recent / after.length - old / before.length) - delta) < 1e-10);
  }
  assert.deepEqual(discover([...before].reverse(), [...after].reverse()), result);
  return result.items;
}

test('standalone browser export matches Node without require or a DOM', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/phrases08.js'), 'utf8'), { window });
  const after = rows('体验攀云梯', '攀云梯真险');
  assert.equal(JSON.stringify(window.PPPhrases08.discover(baseline, after)),
    JSON.stringify(discover(baseline, after)));
});

test('each period needs at least two rows', () => {
  const after = rows('空港巡游让人惊喜', '我开启了空港巡游');
  for (const few of [[], rows('alone')]) {
    assert.deepEqual(discover(few, after), empty);
    assert.deepEqual(discover(after, few), empty);
  }
});

test('independent support excludes copies with punctuation, emoji, case, IDs and spacing changes', () => {
  for (const after of [
    rows('领券，领券！', '领券领券101❤️', '领 券 领券？', '睡觉'),
    rows('  Claim Loot 111', 'CLAIM loot #23', 'claim loot!', '外星人'),
    rows('花火花火花火花火', '音乐'),
    rows('ＡＢＣ potion', 'abc Potion', 'cherry')
  ]) assert.deepEqual(discover(baseline, after), empty);
});

test('different bodies qualify a phrase, then all original matching rows count once', () => {
  const before = rows('GHOST gate', 'blue', 'red', 'green');
  const after = rows('red ghost gate', 'ghost gate again', 'ghost gate again', '');
  assert.deepEqual(verify(before, after), [{ term: 'ghost gate', before: 1, after: 3, delta: 50 }]);
  assert.deepEqual(verify(baseline, rows('空港巡游，空港巡游！', '我开启了空港巡游', '我开启了空港巡游', '')),
    [{ term: '空港巡游', before: 0, after: 3, delta: 75 }]);
});

test('document shares determine a rise even with unequal sample sizes', () => {
  const after = rows('herbal magic', 'lost magic', 'magic rune', 'notes');
  assert.deepEqual(discover(rows('magic', 'magic again'), after), empty);
  assert.deepEqual(discover(rows('magic', 'magic again', 'magic wand', 'notes'), after), empty);
  assert.deepEqual(discover(rows('magic', 'magic again', 'notes'), after), empty); // G² ≈ 0.058
  assert.deepEqual(verify(rows('magic', 'more', 'notes'), after).map(x => x.term), ['magic']);
});

test('literal counts also include embedded matches and never fold accents or widths', () => {
  const before = rows('SHIELDING', 'one', 'two');
  const after = rows('my shield', 'shield broken', 'shieldwall', 'ＳＨＩＥＬＤ');
  const [hit] = verify(before, after);
  assert.equal(hit.term, 'shield');
  assert.equal(hit.before, 1);
  assert.equal(hit.after, 3);
  assert.equal(verify(rows('epee', 'ＥＰＥＥ'), rows('ÉPÉE cassée', 'mon épée'))[0].before, 0);
});

test('script-aware phrases, words and verbatim hyphenated pairs', () => {
  for (const [term, a, b] of [
    ['空港巡游', '我开启了空港巡游', '空港巡游让人惊喜'],
    ['風鈴祭', '風鈴祭を楽しんだ', '次の風鈴祭もやりたい'],
    ['사다리', '사다리 이동', '긴 사다리'],
    ['телепорт', 'Шумит телепорт', 'Телепорт пропал'],
    ['قطار', 'رحلة قطار', 'قطار سريع'],
    ['éclairage', 'Éclairage superbe', 'quel éclairage'],
    ['black screen', 'black screen appears', 'need black screen'],
    ['cloud-save', 'enable cloud-save', 'Cloud-save fails'],
    ['vr', 'need VR', 'vr support']
  ]) assert.deepEqual(verify(baseline, rows(a, b)).map(x => x.term), [term], term);
});

test('boilerplate, punctuation, pure numbers, repeated letters and emoji do not suggest topics', () => {
  assert.deepEqual(discover(baseline, rows('这次更新后，游戏感觉非常好玩', '这次更新后，游戏感觉不错',
    'good game!!!', 'very good game', '😂😂😂', '😂😂😂😍', '12345678', '12345678哈', '哈哈哈哈哈', '哈哈哈哈哈哈')), empty);
});

test('cap, support ranking and overlap suppression are stable across row order', () => {
  const after = rows('空港巡游很不错', '空港巡游真刺激', '我看空港巡游');
  for (const name of ['amber', 'azure', 'crystal', 'lunar', 'earth', 'agate', 'glacier', 'cedar', 'lotus', 'raven']) {
    after.push(...rows(name + ' 甲', name + ' 乙'));
  }
  after.push(...Array(30).fill({ text: 'raven 甲' }));
  assert.deepEqual(verify(baseline, after), []); // Too little evidence for any term. No padding.
  const items = verify(rows(...'甲乙丙丁戊己庚辛壬癸'), after);
  assert.equal(items.length, 8);
  assert.equal(items[0].term, '空港巡游');
  assert.equal(items.filter(x => '空港巡游'.includes(x.term)).length, 1);
});

test('10,000 rows with repeated text use exact full counts and leave input intact', () => {
  const before = Array(5000).fill(Object.freeze({ text: 'hello' }));
  const after = Array(4999).fill(Object.freeze({ text: '漂浮工坊开张' })).concat({ text: '参观漂浮工坊' });
  assert.deepEqual(verify(Object.freeze(before), Object.freeze(after)),
    [{ term: '漂浮工坊', before: 0, after: 5000, delta: 100 }]);
});

test('out-of-budget or invalid input abstains without returning partial suggestions', () => {
  const pair = rows('雪屋大门', '登上雪屋');
  for (const extra of [
    Array(9997).fill({ text: 'hi' }),
    rows('w'.repeat(8 * 1024 * 1024 + 1)),
    Array(40).fill({ text: 'a'.repeat(30000) }),
    Array(420).fill({ text: 'a'.repeat(20000) }),
    rows('山石'.repeat(19000)),
    [{ text: 123 }]
  ]) assert.deepEqual(discover(baseline, pair.concat(extra)), limited);
});

// This valid input used to be rejected by the 40,000-key limit.
test('large vocabularies and over one million units no longer cause false limits', () => {
  const diverse = Array.from({length:8000}, (_,i)=>String.fromCodePoint(0x4e00+i)).join('');
  const many = Array(80).fill({text:'a'.repeat(18000)});
  for(const extra of [rows(diverse), many]){
    const result = discover(baseline,rows('雪屋大门','登上雪屋').concat(extra));
    assert.equal(result.limited,false);
    assert.ok(result.items.some(x=>x.term==='雪屋' && x.after===2));
  }
});
