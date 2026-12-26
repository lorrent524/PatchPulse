'use strict';
// Development examples and invariants only. These are not held-out estimates.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = require.resolve('../src/events08.js');
const {analyze} = require(source);
const browser = {window: {}};
vm.runInNewContext(fs.readFileSync(source, 'utf8'), browser);

const topics = new Set('localization controller stability performance save network balance ui content other'.split(' '));
const states = new Set('current recurring resolved reported unclear request'.split(' '));
const fields = 'topic status start end quote issue trigger reason'.split(' ').sort();
let count = 0;
function check(text, expected, issue, trigger) {
  count++;
  const result = analyze(text);
  assert.deepEqual(result, analyze(text), 'state leaked across calls');
  assert.equal(JSON.stringify(result), JSON.stringify(browser.window.PPEvents08.analyze(text)), 'browser parity');
  assert.deepEqual(result.map(e => e.topic + '/' + e.status), expected ? expected.split(' ') : [], text);
  if (issue) assert.match(result[0].issue, issue, text);
  if (trigger !== undefined) assert.equal(result[0].trigger, trigger, text);
  const seen = new Set();
  for (const e of result) {
    assert.deepEqual(Object.keys(e).sort(), fields);
    assert.ok(topics.has(e.topic) && states.has(e.status));
    assert.ok(Number.isInteger(e.start) && Number.isInteger(e.end) && e.start >= 0);
    assert.ok(e.end <= Array.from(text).length && e.end > e.start);
    assert.equal(e.quote, Array.from(text).slice(e.start, e.end).join(''));
    assert.match(e.reason, /[\u4e00-\u9fff]/u);
    assert.match(e.issue, /^[A-Za-z][\x20-\x7e]*$/);
    assert.match(e.trigger, /^[\x20-\x7e]*$/);
    const key = [e.topic,e.status,e.issue,e.trigger].join('|');
    assert.ok(!seen.has(key), 'duplicate ticket');
    seen.add(key);
  }
  return result;
}

// Known regressions. Confirm actual trigger extraction independently of issue.
check('灯塔列车第二章，一拉汽笛就闪退。', 'stability/current', /crash/i, 'Pulling the whistle');
check('中文翻译把左转写成右转了，害我坐反三次。', 'localization/current', /left and right/i, '');
check('一上车手柄就断连，键鼠正常。', 'controller/current', /disconnect/i, 'Boarding the train');
check('站台告示的简中字幕乱码，音乐挺好。', 'localization/current', /subtitles/i, '');
check('简体中文翻译很生硬，好多对话看不懂。', 'localization/current', /wording|dialogue/i, '');
check('雨夜车站很美，原声好听。', '');
check('补丁后拉汽笛不再闪退，终于可以玩了。', 'stability/resolved', /crash/i, 'Pulling the whistle');
check('左转右转那处已经翻对了，现在中文没问题。', 'localization/resolved');
check('手柄断连这个老毛病总算治好了。', 'controller/resolved');
const relapse = check('手柄断连上周已经好了，今天一打开地图又断了。', 'controller/recurring', /disconnect/i, 'Opening the map');
assert.match(relapse[0].quote, /已经好了.*又断了/);
check('翻译改好了才怪，车票上的出发地和目的地还是写反了。', 'localization/current', /destination/i, '');
check('听说有人进站就黑屏，我没碰到。', 'stability/reported', /black screen/i, 'Entering the station');
check('真贴心啊，更新之后终于不用担心存档丢了，因为现在连游戏都进不去了。', 'stability/current', /enter/i, '');

// Apply the same aspect changes to unrelated symptom families.
for (const [symptom,topic] of [
  ['手柄断连','controller'], ['进城掉帧','performance'], ['读档闪退','stability'],
  ['简中字幕乱码','localization'], ['联机掉线','network'], ['存档丢失','save']
]) {
  check(symptom + '还没修好。', topic + '/current');
  check(symptom + '终于修好了。', topic + '/resolved');
  check('上一版' + symptom + '。', topic + '/unclear');
  check('听说' + symptom + '，但我没遇到。', topic + '/reported');
  check(symptom + '修好了吗？', topic + '/unclear');
  check('希望修复' + symptom + '。', topic + '/request');
  check('从未遇到' + symptom + '。', '');
}
check('进站就黑屏，手柄一开背包就断连。', 'stability/current controller/current');
check('手柄断连和闪退都修好了，掉帧还在。', 'controller/resolved stability/resolved performance/current');
check('上版进城一直丢帧，这版很顺。改完按键点了应用，重启游戏又全回默认了。', 'performance/resolved controller/recurring');
check('手柄没掉线，存档没了。', 'save/current');
check('既不掉帧也不闪退。', '');
check('我用手柄，翻译很棒。', '');
check('说好的中文没有问题。', '');
check('雨很好看。为什么要演奏春日影？', '');
check('翻译改好了？才怪。', 'localization/current');
check('假如还会闪退我就退款。', 'stability/unclear');
check('官方说手柄断连修好了，但我这还是一上车就掉线。', 'controller/current', /disconnect/i, 'Boarding the train');
check('手柄经常掉线，打开地图再返回的时候最明显。', 'controller/current', /disconnect/i, 'Returning from the map');
check('能不能给剧情加个跳过按钮？', 'content/request');
check('字体太小，伤害太高。', 'ui/current balance/current');
check('我买了DLC，扣了两次钱。', 'other/current');
check('🤷🏽‍♀️ 美术好看！ \r\n 🐈一开地图就闪退。', 'stability/current', /crash/i, 'Opening the map');
const unicode = check('🎮，  ＦＰＳ掉到个位数。', 'performance/current');
assert.equal(unicode[0].start, 4);
assert.equal(unicode[0].quote, 'ＦＰＳ掉到个位数');
check('闪退。闪退。闪退。', 'stability/current');
check('a@example.invalid在前面，<script>用户名</script>，手柄断连。', 'controller/current', /^Controller disconnects$/, '');
check('音乐真好听。'.repeat(3100) + '打开地图会黑屏。', 'stability/current', /black screen/i, 'Opening the map');
check('没遇到过黑屏和闪退。', '');
check('更新后不再掉帧和闪退。', 'performance/resolved stability/resolved');
check('不是闪退，是掉帧。', 'performance/current');
check('更新日志写着“修复了闪退”，我试了一下，还是会。', 'stability/current');
check('进站就黑屏，已经修复。出站就黑屏，还没修好。', 'stability/resolved stability/current');
check('服务器掉线跟手柄断连都没好。', 'network/current controller/current');
check('不是手柄断连，而是服务器掉线。', 'network/current');
check('档丢了，求修。', 'save/current');
check('存档已经找回来了。', 'save/resolved');
check('字幕完美，翻译好评。', '');
check('翻译没问题，但剧情真的看不懂。', '');
check('我没觉得翻译生硬。', '');
check('修复了掉帧？并没有。', 'performance/current');
check('更新后手柄再也没断连过。', 'controller/resolved');
check('真棒，更新后存档又没了。', 'save/recurring');
check('', '');
assert.deepEqual(analyze(null), []);
console.log('PASS ' + count + ' development cases, browser / Node parity and code-point offsets.');
