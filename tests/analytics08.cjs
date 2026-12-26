#!/usr/bin/env node
'use strict';
/*
 * Independent synthetic cases for the importer and analytical layer only.
 * Run with node --test tests/analytics08.cjs. No engine, external fixtures or network.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, webcrypto } = require('node:crypto');
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const { ppParse, ppCsv } = require('../src/intake.js');
const P = require('../src/pulse08.js');

const day = '2024-03-01';
const select = {
  day, span: 2, hours: 'all', unedited: false, topic: 'localization',
  game: 'Harbor', source: 'Local test', warning: 'Draft only'
};
function event(topic, status, checked = false, issue = 'Draft note', trigger = '') {
  return { topic, status, checked, issue, trigger, start: 0, end: 1, quote: '港', reason: 'example' };
}
function row(n, date, hours, vote, events, edited = false) {
  return {
    n, text: '港口 SAMPLE-' + n, date, hours, vote, edited,
    auto: structuredClone(events), events, dirty: false
  };
}
const ids = rows => rows.map(r => r.n);
const snap = (rows, extra = {}) => P.snapshot(rows, { ...select, ...extra });
const list = (view, extra = {}) => P.queue(view, {
  period: 'both', topic: 'all', search: '', mode: 'latest', status: 'all', ...extra
});
const close = (x, y) => assert.ok(Number.isFinite(x) && Math.abs(x - y) < 1e-10, x + ' != ' + y);
function fixture() {
  const loc = (...args) => event('localization', ...args);
  return [
    row(1, '2024-02-28', 0, true, [
      loc('current'), loc('recurring', true, 'Before only'), loc('resolved'),
      event('controller', 'reported', true)
    ]),
    row(2, '2024-02-29', 1.999, false, [event('network', 'current'), loc('request', true)]),
    row(3, '2024-02-29', 2, null, []),
    row(4, day, 2, true, [
      loc('current', true, 'First confirmed'), loc('recurring', true, 'Second confirmed', 'At the dock'),
      loc('resolved', true, 'Already fixed'), event('network', 'recurring')
    ]),
    row(5, '2024-03-02', 9.999, false, [
      loc('current', false, 'Pending note'), event('controller', 'resolved', true)
    ], true),
    row(6, '2024-03-02', 10, null, [loc('current')]),
    row(7, '2024-03-02', null, true, [loc('reported')]),
    row(8, '2024-02-27', 11, false, [loc('current', true, 'Outside range')]),
    row(9, '2024-03-03', 4, true, [loc('resolved')]),
    row(10, '', 10, true, [loc('recurring', true, 'Missing date')]),
    row(11, '', null, null, []),
    row(12, day, null, null, [])
  ];
}

test('CSV preserves quoted punctuation, multiline evidence and unknown values', () => {
  const input = '\uFEFF评测正文,推荐票,发评时长（分钟）,日期 UTC,author_id\r\n' +
    '"海,风""🌊""\r\n原句",推荐,120,2024-03-01 00:01:00+0800,discard-me\r\n' +
    '末行,否,600,2024-02-29T23:59:59-05:00,private\r\n' +
    '未知,,,,ignore\r\n';
  const parsed = ppParse(input, 'csv');
  assert.deepEqual(parsed.map(r => [r.n, r.text, r.vote, r.hours, r.date]), [
    [1, '海,风"🌊"\r\n原句', true, 2, '2024-02-29'],
    [2, '末行', false, 10, '2024-03-01'],
    [3, '未知', null, null, '']
  ]);
  assert.doesNotMatch(JSON.stringify(parsed), /author_id|discard-me|private|ignore/);
});

test('UTC timestamps, fractional seconds, zone limits and the epoch', () => {
  const unix = ppParse('text,timestamp_created\nstart,0\nlater,1709251200', 'csv');
  assert.deepEqual(unix.map(r => r.date), ['1970-01-01', day]);
  const dates = ppParse('text,date\nA,1999-12-31T23:59:59.999-1400\nB,2000-01-01 00:00+14:00\nC,2000-02-29 12:00', 'csv');
  assert.deepEqual(dates.map(r => r.date), ['2000-01-01', '1999-12-31', '2000-02-29']);
  for (const invalid of ['2025-02-29', '2024-04-31', '0000-01-02', '2024-02-29 24:00', '2024-02-29 00:00+14:01']) {
    assert.throws(() => ppParse('text,date\nx,' + invalid, 'csv'), /日期/, invalid);
  }
  assert.throws(() => ppParse('text,timestamp_created\nx,1709251200000', 'csv'));
});

test('import rejects duplicate aliases, malformed records and invalid votes or hours', () => {
  for (const input of [
    'text,评测\nx,y', 'text,minutes,hours\nx,1,1', 'text,vote,是否推荐\nx,1,true',
    'text,date,timestamp_created\nx,,', 'name,vote\nx,1', 'text,hours\nx,-1',
    'text,minutes\nx,Infinity', 'text,recommended\nx,maybe', 'review\n"unclosed',
    'review\n"ok"oops', 'review\nbare"quote', 'review,vote\nx', 'review\nx,y'
  ]) assert.throws(() => ppParse(input, 'csv'), Error, input);
  assert.throws(() => ppParse('x', 'json'));
});

test('TXT and CSV count Unicode code points and enforce exact size boundaries', () => {
  assert.deepEqual(ppParse('\uFEFF前\r\n\r\n后\n', 'txt').map(r => [r.n, r.text]), [[1, '前'], [2, ''], [3, '后']]);
  assert.deepEqual(ppParse('text\n""\n\n甲', 'csv').map(r => r.text), ['', '', '甲']);
  for (const format of ['txt', 'csv']) {
    const prefix = format === 'csv' ? 'text\n' : '';
    const ok = '🚲'.repeat(20000);
    assert.equal(ppParse(prefix + ok, format)[0].text, ok);
    assert.throws(() => ppParse(prefix + ok + '甲', format), /20,000/);
    const many = prefix + 'x\n'.repeat(10000);
    assert.equal(ppParse(many, format).length, 10000);
    assert.throws(() => ppParse(many + 'y', format), /10,000/);
  }
});

test('UTC window includes patch day only in after and accounts for every eligible row', () => {
  assert.equal(P.shift('2025-01-01', -1), '2024-12-31');
  assert.deepEqual(P.range('2024-01-01', 1), { from: '2023-12-31', to: '2024-01-01' });
  const s = snap(fixture());
  assert.deepEqual([s.from, s.to], ['2024-02-28', '2024-03-02']);
  assert.deepEqual(ids(s.before), [1, 2, 3]);
  assert.deepEqual(ids(s.after), [4, 5, 6, 7, 12]);
  assert.deepEqual(ids(s.out), [8, 9]);
  assert.deepEqual(ids(s.missing), [10, 11]);
  assert.deepEqual(ids([...s.both, ...s.out, ...s.missing]).sort((a, b) => a - b), ids(s.eligible));
  assert.deepEqual(s.days.map(x => x.date), ['2024-02-28', '2024-02-29', day, '2024-03-02']);
});

test('hours split at 2 and 10, excluding unknown hours only when filtered', () => {
  const rows = fixture();
  for (const [hours, expected] of [['low', [1, 2]], ['mid', [3, 4, 5, 9]], ['high', [6, 8, 10]]]) {
    assert.deepEqual(ids(snap(rows, { hours }).eligible), expected, hours);
  }
  assert.equal(snap(rows).eligible.length, 12);
  const clean = snap(rows, { hours: 'mid', unedited: true });
  assert.deepEqual(ids(clean.eligible), [3, 4, 9]);
  assert.equal(clean.selected.b.n, 1);
  assert.equal(clean.selected.b.rate, 100);
  assert.deepEqual(ids(clean.out), [9]);
});

test('same-row multi-topic and mixed statuses are counted once per measure', () => {
  const s = snap(fixture());
  const { a, b, delta } = s.selected;
  assert.deepEqual([a.n, a.open, a.repeat, a.resolved, a.hidden, a.seen, a.accepted, a.uncoded],
    [3, 1, 1, 1, 1, 2, 1, 1]);
  assert.deepEqual([b.n, b.open, b.repeat, b.resolved, b.hidden, b.seen, b.accepted, b.uncoded],
    [5, 3, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual([s.total.a.open, s.total.b.open, s.total.b.resolved], [2, 3, 2]);
  assert.equal(s.matrix.find(x => x.key === 'network').b.open, 1);
  assert.ok(s.matrix.every(x => x.a.n === 3 && x.b.n === 5));
  close(a.rate, 100 / 3);
  close(b.rate, 60);
  close(delta, 60 - 100 / 3);
  assert.deepEqual([a.positive, a.known, b.positive, b.known], [1, 2, 2, 3]);
  close(a.rec, 50);
  close(b.rec, 200 / 3);
  assert.equal(s.days.reduce((n, d) => n + d.open, 0), a.open + b.open);
});

test('zero rows and zero known votes stay distinct from measured zero', () => {
  const s = snap([row(1, day, 1, null, [])]);
  assert.equal(s.selected.a.rate, null);
  assert.equal(s.selected.b.rate, 0);
  assert.equal(s.selected.b.rec, null);
  assert.equal(s.selected.delta, null);
  assert.ok(s.matrix.every(x => x.delta === null));
  const table = P.dailyTable(s, select.topic);
  assert.equal(table.length, 5);
  assert.equal(table[0].length, 12);
  assert.equal(table[3][4], '0.00');
  const csv = ppCsv(table);
  assert.ok(csv.includes('"2024-02-28","localization","0","0","","0","0","0","0","0","0",""'));
  assert.ok(csv.includes('"2024-03-01","localization","1","0","0.00","0","0","0","0","0","0",""'));
  const detail = P.dailyTable(snap(fixture()), select.topic);
  assert.deepEqual(detail[4], ['2024-03-02', 'localization', 3, 2, '66.67', 0, 0, 0, 0, 1, 2, '50.00']);
});

test('longest UI window and date boundaries remain sortable UTC days', () => {
  for (const [anchor, from, to] of [
    ['1970-01-31', '1970-01-01', '1970-03-01'],
    ['2105-12-01', '2105-11-01', '2105-12-30']
  ]) {
    const s = snap([], { day: anchor, span: 30 });
    assert.equal(s.days.length, 60);
    assert.deepEqual([s.from, s.to], [from, to]);
    assert.equal(new Set(s.days.map(x => x.date)).size, 60);
    assert.ok(s.days.every(x => x.n === 0 && x.rec === null && x.rate === null));
  }
});

test('queue periods, day drilldown, source search and subject-specific signals', () => {
  const s = snap(fixture());
  assert.deepEqual(ids(list(s)), [5, 6, 7, 4, 12, 2, 3, 1]);
  assert.deepEqual(ids(list(s, { period: 'before' })), [2, 3, 1]);
  assert.deepEqual(ids(list(s, { period: 'after' })), [5, 6, 7, 4, 12]);
  assert.deepEqual(ids(list(s, { period: 'missing' })), [10, 11]);
  assert.deepEqual(ids(list(s, { period: 'eligible' })), [9, 5, 6, 7, 4, 12, 2, 3, 1, 8, 10, 11]);
  assert.deepEqual(ids(list(s, { period: 'out' })), [9, 8]);
  assert.deepEqual(ids(list(s, { period: day })), [4, 12]);
  assert.deepEqual(ids(list(s, { period: '2024-02-27' })), []);
  assert.deepEqual(ids(list(s, { period: 'after', search: '  sample-4 ' })), [4]);
  assert.deepEqual(ids(list(s, { status: 'none' })), [12, 3]);
  const filter = status => ids(list(s, { topic: 'localization', status }));
  assert.deepEqual(filter('all'), [5, 6, 7, 4, 2, 1]);
  assert.deepEqual(filter('active'), [5, 6, 4, 1]);
  assert.deepEqual(filter('hidden'), [4, 1]);
  assert.deepEqual(filter('accepted'), [4, 1]);
  assert.deepEqual(filter('reported'), [7]);
  assert.deepEqual(filter('request'), [2]);
  assert.deepEqual(filter('resolved'), [4, 1]);
  assert.deepEqual(filter('recurring'), [4, 1]);
  assert.deepEqual(ids(list(s, { topic: 'network', status: 'accepted' })), []);
  assert.deepEqual(ids(list(s, { topic: 'controller', status: 'active' })), []);
});

test('priority respects topic, confirmation, recurrence, vote, trigger and tie breaks', () => {
  const rows = [
    row(1, day, 1, true, [event('ui', 'recurring', true)]),
    row(2, day, 1, false, [event('ui', 'current')]),
    row(3, day, 1, true, [event('ui', 'current')]),
    row(4, day, 1, true, [event('ui', 'current', false, 'Issue', 'Opening')]),
    row(5, day, 1, false, [event('ui', 'recurring')]),
    row(6, day, 1, false, [event('ui', 'unclear')]),
    row(7, day, 1, false, [event('ui', 'request'), event('network', 'recurring')]),
    row(8, '2024-03-02', 1, false, [event('ui', 'current'), event('ui', 'current')]),
    row(9, day, 1, false, [event('ui', 'current')])
  ].reverse();
  const original = structuredClone(rows);
  const s = snap(rows);
  assert.deepEqual(ids(list(s, { mode: 'priority', topic: 'ui' })), [5, 4, 3, 8, 2, 9, 6, 7, 1]);
  assert.deepEqual(ids(list(s, { mode: 'priority' })), [5, 7, 4, 3, 8, 2, 9, 6, 1]);
  assert.deepEqual(ids(list(s, { mode: 'latest' })), [8, 1, 2, 3, 4, 5, 6, 7, 9]);
  assert.deepEqual(rows, original);
});

test('top 50 ranks after filtering and uses one reading slot per review', () => {
  const rows = Array.from({ length: 64 }, (_, i) =>
    row(i + 1, day, 1, false, [event('save', i === 63 ? 'recurring' : 'current'), event('save', 'current')]));
  rows.reverse();
  const s = snap(rows);
  const top = list(s, { mode: 'top', status: 'active' });
  assert.equal(top.length, 50);
  assert.deepEqual(ids(top), [64, ...Array.from({ length: 49 }, (_, i) => i + 1)]);
  assert.deepEqual(ids(list(s, { mode: 'top', status: 'recurring' })), [64]);
  assert.deepEqual(ids(list(s, { mode: 'top', search: 'sample-63' })), [63]);
  assert.equal(list(s, { mode: 'priority' }).length, 64);
});

test('report limits individual tickets to confirmed matching post-patch active events', () => {
  const rows = fixture();
  for (const r of rows) r.text = 'source text must stay local ' + r.n;
  const md = P.report(snap(rows), select);
  assert.equal((md.match(/^### /gm) || []).length, 2);
  assert.match(md, /First confirmed/);
  assert.match(md, /Second confirmed/);
  assert.match(md, /Trigger · Not established/);
  assert.match(md, /Trigger · At the dock/);
  assert.match(md, /After, open signals marked confirmed · 1/);
  assert.match(md, /After 2024-03-01 through 2024-03-02 · 3\/5 \(60\.0%\)/);
  assert.doesNotMatch(md, /source text must stay local|Before only|Already fixed|Pending note|Missing date|Outside range/);
  const noTicket = P.report(snap(rows, { topic: 'controller' }), { ...select, topic: 'controller' });
  assert.doesNotMatch(noTicket, /^### /m);
  assert.match(noTicket, /No post-patch items/);
  const statuses = ['reported', 'unclear', 'resolved', 'request'];
  const mixed = row(99, day, 1, true, statuses.map(state => event('localization', state, true)));
  mixed.events.push(event('localization', 'current', false));
  assert.doesNotMatch(P.report(snap([mixed]), select), /^### /m);
  mixed.events.at(-1).checked = true;
  assert.equal((P.report(snap([mixed]), select).match(/^### /gm) || []).length, 1);
});

test('Markdown neutralizes reserved markup and CSV quotes formula-like cells', () => {
  const poison = 'A\n### extra\r\n<img> [route](path) ![pic](image) | *test* _x_ ~y~ `z` \\ \u202e &amp;';
  const rows = [row(3, day, 3, null, [event('localization', 'current', true, poison, poison)])];
  const md = P.report(snap(rows), { ...select, game: poison, source: poison, warning: poison });
  assert.doesNotMatch(md, /<img>|!\[pic\]|\[route\]|^\s*### extra|\u202e|`z`|\*test\*|_x_|~y~|&amp;/m);
  assert.equal((md.match(/^### /gm) || []).length, 1);
  assert.equal((md.match(/&#60;img&#62;/g) || []).length, 5);
  for (const value of ['=1', '+2', '-3', '@a', '  ＋a', '\u200b＝1', '\tABC', '\rnext']) {
    assert.equal(ppCsv([[value]]), '"\'' + value + '"');
  }
  assert.equal(ppCsv([['a"b', 'c,d', 'co\nop', null], [0, false]]), '"a""b","c,d","co\nop",""\r\n"0","false"');
});

test('digest binds source contents and order, not editorial decisions', async () => {
  const rows = [
    row(3, '2024-02-29', 1.5, false, [event('ui', 'reported')]),
    row(7, '', null, null, [], true)
  ];
  rows[0].text = '🪷港\r\n灯';
  const expected = createHash('sha256').update(JSON.stringify([
    [3, '🪷港\r\n灯', false, 1.5, '2024-02-29', false],
    [7, '港口 SAMPLE-7', null, null, '', true]
  ])).digest('hex');
  assert.equal(await P.digest(rows), expected);
  rows[0].events = [event('controller', 'current', true)];
  rows[1].dirty = true;
  assert.equal(await P.digest(rows), expected);
  assert.notEqual(await P.digest([...rows].reverse()), expected);
  for (const [field, value] of Object.entries({
    n: 1, text: '🪷港\n灯', vote: null, hours: 2, date: day, edited: true
  })) {
    const changed = structuredClone(rows);
    changed[0][field] = value;
    assert.notEqual(await P.digest(changed), expected, field);
  }
});

const envelope = (hash, changes) => ({ schema: 'PatchPulse.edits.08', hash, changes });
test('restore reconstructs Unicode quotes and resets untouched rows from automatic events', async () => {
  const rows = fixture();
  rows[0].text = '🪷港\r\n灯';
  const hash = await P.digest(rows);
  rows[0].dirty = true;
  rows[0].events = [{
    ...event('network', 'current', true), start: 1, end: 5, quote: 'stale', reason: 'internal only'
  }];
  rows[1].dirty = true;
  rows[1].events = [];
  rows[4].events = [];
  const saved = P.decisions(rows);
  assert.deepEqual(saved.map(item => item.n), [1, 2]);
  assert.deepEqual(saved[1].events, []);
  assert.doesNotMatch(JSON.stringify(saved), /🪷|quote|reason|internal only|SAMPLE-|stale/);
  const changes = structuredClone(saved);
  changes[0].events[0].quote = 'not authoritative';
  changes[0].events[0].reason = 'spoofed';
  const originalAuto = structuredClone(rows[0].auto);
  P.restore(rows, envelope(hash, changes), hash);
  assert.equal(rows[0].events[0].quote, '港\r\n灯');
  assert.notEqual(rows[0].events[0].reason, 'spoofed');
  assert.deepEqual(rows[0].auto, originalAuto);
  assert.equal(rows[1].dirty, true);
  assert.deepEqual(rows[1].events, []);
  assert.equal(rows[4].dirty, false);
  assert.deepEqual(rows[4].events, rows[4].auto);
  assert.notStrictEqual(rows[4].events[0], rows[4].auto[0]);
  assert.deepEqual(P.decisions(rows), saved);
  assert.equal(await P.digest(rows), hash);
  P.restore(rows, envelope(hash, []), hash);
  assert.deepEqual(P.decisions(rows), []);
  assert.ok(rows.every(r => !r.dirty));
  assert.deepEqual(rows[0].events, originalAuto);
});

test('bad sidecar or a single invalid late entry cannot partially replace prior edits', async () => {
  const rows = fixture();
  const hash = await P.digest(rows);
  rows[1].events = [event('ui', 'request', true)];
  rows[1].dirty = true;
  const before = structuredClone(rows);
  const item = (n, changes = {}) => ({ n, events: [{ ...event('network', 'resolved', true), ...changes }] });
  const first = item(1);
  const bad = [
    null, {}, { ...envelope(hash, []), schema: 'other' },
    envelope(hash.slice(1), [first]), envelope(hash, null),
    envelope(hash, [first, null]), envelope(hash, [first, first]),
    envelope(hash, [first, item(99)]), envelope(hash, [first, item('2')]),
    envelope(hash, [first, { n: 2, events: [null] }]),
    envelope(hash, [first, { n: 2, events: {} }]),
    envelope(hash, [first, { n: 2, events: Array(1001).fill(first.events[0]) }])
  ];
  for (const mutation of [
    { start: -1 }, { start: 0.5 }, { end: 0 }, { end: 9999 }, { start: 1, end: 1 },
    { topic: 'invented' }, { status: 'new' }, { issue: 1 }, { trigger: false },
    { issue: 'x'.repeat(401) }, { trigger: 'x'.repeat(401) }, { checked: 'false' }
  ]) bad.push(envelope(hash, [first, item(2, mutation)]));
  for (const [i, sidecar] of bad.entries()) {
    assert.throws(() => P.restore(rows, sidecar, hash), Error, 'case ' + i);
    assert.deepEqual(rows, before, 'failed batch partially applied, case ' + i);
  }
  const exact = 'x'.repeat(400);
  P.restore(rows, envelope(hash, [first, item(2, { issue: exact, trigger: exact })]), hash);
  assert.equal(rows[1].events[0].trigger.length, 400);
  assert.equal(rows[0].events[0].status, 'resolved');
});

test('source to report keeps UTC votes, recurrences and confirmed rows aligned', () => {
  const csv = [
    'review,date,minutes,recommended',
    '重复正文,2024-03-01 01:00+02:00,120,1',
    '重复正文,2024-03-01 02:00+02:00,120,0',
    '重复正文,2024-03-02 23:59,599,',
    '无日期,,120,1',
    '阈值外,2024-03-02,600,1'
  ].join('\n');
  const rows = ppParse(csv, 'csv').map(r => ({
    ...r, events: [event('localization', 'recurring', true, 'Note ' + r.n)]
  }));
  const options = { ...select, hours: 'mid' };
  const s = P.snapshot(rows, options);
  assert.deepEqual(ids(s.before), [1]);
  assert.deepEqual(ids(s.after), [2, 3]);
  assert.deepEqual(ids(s.missing), [4]);
  assert.equal(s.selected.a.rec, 100);
  assert.equal(s.selected.b.rec, 0);
  assert.equal(s.selected.b.known, 1);
  assert.equal(s.selected.b.open, 2);
  assert.equal(s.selected.b.repeat, 2);
  assert.equal(s.selected.b.accepted, 2);
  const md = P.report(s, options);
  assert.match(md, /Note 2/);
  assert.match(md, /Note 3/);
  assert.doesNotMatch(md, /Note [145]|重复正文|无日期|阈值外/);
});

test('confirmed non-active statuses do not validate another signal in the same row', () => {
  const nonActive = ['reported', 'request', 'unclear', 'resolved'];
  for (const status of nonActive) {
    const rows = [row(3, day, 2, null, [
      event('localization', status, true), event('localization', 'current'),
      event('network', 'recurring', true)
    ])];
    const s = snap(rows);
    assert.deepEqual([s.selected.b.open, s.selected.b.seen, s.selected.b.accepted], [1, 1, 0]);
    assert.deepEqual([s.total.b.open, s.total.b.accepted], [1, 1]);
    assert.equal(s.selected.b.hidden, 0);
    assert.equal(s.selected.b.rec, null);
    assert.equal(list(s, { status: 'accepted', topic: 'localization' }).length, 0);
    assert.equal(list(s, { topic: 'localization', status }).length, 1);
    assert.doesNotMatch(P.report(s, select), /^### /m);
  }
});

test('an all-topic report preserves distinct confirmed events on one review', () => {
  const options = { ...select, topic: 'all' };
  const rows = [row(1, day, 4, true, [
    event('localization', 'current', true, 'Wrong name'),
    event('network', 'recurring', true, 'Disconnected'),
    event('ui', 'current', false, 'Unconfirmed'),
    event('controller', 'resolved', true, 'Recovered')
  ])];
  const s = P.snapshot(rows, options);
  assert.equal(s.selected.b.n, 1);
  assert.equal(s.selected.b.open, 1);
  assert.equal(s.selected.b.hidden, 1);
  assert.equal(s.selected.b.accepted, 1);
  const md = P.report(s, options);
  assert.equal((md.match(/^### /gm) || []).length, 2);
  assert.match(md, /Wrong name/);
  assert.match(md, /Disconnected/);
  assert.doesNotMatch(md, /Unconfirmed|Recovered/);
});

test('priority cannot leak in from a filtered-out status',()=>{
 const rows=[row(1,day,2,true,[event('ui','current',true),event('ui','recurring')]),
             row(2,day,2,false,[event('ui','current')])];
 assert.deepEqual(ids(list(snap(rows),{topic:'ui',status:'current',mode:'priority'})),[2,1]);
});
test('a standalone horizontal rule inside an issue is escaped',()=>{
 const s=snap([row(1,day,2,false,[event('localization','current',true,'   ---')])]);
 assert.doesNotMatch(P.report(s,select),/^\s*---$/m);
});
test('reading budget is applied after open signals have been removed',()=>{
 const rows=Array.from({length:42},(_,i)=>({...row(i+1,day,4,true,i>=36?[event('ui','current')]:[]),text:'x'.repeat(i+1)}));
 const picked=list(snap(rows),{mode:'long',status:'missed'});
 assert.equal(picked.length,25);assert.equal(picked[0].n,36);assert.equal(picked.at(-1).n,12);
});
