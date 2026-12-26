'use strict';
/*
 * Synthetic retrieval and capacity check, independent of the miner.
 *   node tests/bench081.cjs
 *   node tests/bench081.cjs mode=old-rank
 *   node tests/bench081.cjs /path/to/old.cjs
 * Only main() loads a miner. Importing makePair is data-only.
 *
 * Both periods draw without temporal drift from the same pool. The sole
 * intervention is one occurrence in each of eight random late documents.
 * Character substrings, longer extensions and paraphrases never score.
 * These are constructed game reviews, not player data or estimates of recall.
 */
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {createHash} = require('node:crypto');
const path = require('node:path');

const TARGET = '坐缆车黑屏';
const COPIES = 8;
const BASE = 810731;
const TRIALS = 30;
const TOTALS = [600, 1392, 3000, 10000];

// Fixed 32-bit arithmetic; no timestamps, external corpora or Math.random().
function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = Math.imul(state ^ (state >>> 15), state | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const introductions = [
  '刚到山顶那个小镇', '翻了几页评论忍不住也说两句', '本来只想随便逛逛',
  '不是第一次玩这类游戏了', '新手来报到啦', '我开普通难度也玩了好久',
  '这是我第一次认真写评测', '更新以后我又下回来了', '这周末基本都在玩这个',
  '我用的笔记本', '我拿手柄玩的', '晚上跟群里聊了聊', '这个版本感觉挺微妙的',
  '从试玩一路玩到现在', '打折的时候跟朋友一起买的', '看了半个月直播才入手',
  '下班打了几把', '说下我个人的感受', '趁放假补个评价', '居然一口气玩到天亮',
  '我是冲着美术来的', '先不聊价格', '本来没抱多大期待', '我这边用的默认设置',
  '开头节奏还行', '开着语音玩真的热闹', '给还在犹豫的朋友提个醒',
  '打到这里我算是看明白了', '再说一个不太起眼的地方', '一个人慢慢打也蛮好',
  '我姐推荐的', '第二个号也开了', '先说好我很菜', '玩了这么久才发现'
];

// Each row contains interchangeable subjects, then optional predicates for
// that family. The marginal frequencies of words and whole clauses vary.
const observations = [
  ['山脚集市|码头|营地|老矿区|镇子东头|港口那条街|风车底下',
   '一到晚上就挤满人|有个老头会送你一张地图|的猫还会追着手电筒跑|的路牌居然能看清小字|那块我每次都迷路|的背景音乐真耐听'],
  ['角色移动|跑步转向|跳跃落地|拉弓|翻滚|钓鱼收线|空中冲刺',
   '的手感比想象中好|还是有点飘|有时候慢半拍|这部分我练了好久才习惯|用手柄舒服多了|的动作看起来挺自然'],
  ['仓库|背包|装备栏|商店页面|合成菜单|寄售行',
   '里的东西也太多了吧|能不能给个搜索框|居然可以自己调大小|按分类找东西很方便|翻到最后一页有时会自动回第一页|在小屏幕上看着费眼'],
  ['跟朋友组队|自己开房间|约人刷材料|参加限时活动|在大厅等人|半夜上线',
   '居然碰到老同学|时不时会跟服务器失去联系|记得把语音调低点|都比我自己发呆有意思|最好提前准备点吃的|总能遇到有意思的人'],
  ['过场动画|最后那段独白|村长的支线|反派登场那段|新手教程|中间那段回忆',
   '我来回看了两遍|给我看得一愣一愣的|真没必要拖那么久|结束的时候手柄会震一下|居然藏了个下一关的提示|的台词好像变过'],
  ['雪地|沙漠|山顶|矿井|山谷|温泉边上|小岛上|河对岸',
   '的光影是真好看啊|有条小路通往隐藏区域|的怪比别处难打多了|偶尔会掉到三十帧以下|的风声听着像有人跟你说话|的宝箱我到现在都没开齐'],
  ['地图标记|任务追踪|快速传送|自动拾取|镜头跟随|按键提示|自动瞄准',
   '可以在设置里关掉|感觉还有改善空间|时灵时不灵的|实在太适合我这种懒人了|刚开始用不太习惯|好像跟教程里说的有点不一样'],
  ['支线奖励|武器强化|技能升级|天赋加点|饰品搭配|角色培养',
   '对后面影响不大|的说明我愣是没读明白|这块还有人研究吗|好像跟上个月不一样了|可比做主线有意思多了|我都是照着攻略来的'],
  ['小地图|瞄准线|血条|准星|屏幕边缘的提示|右上角的小图标',
   '放大以后就清楚多了|在雪地里几乎看不见|有时会跟字幕叠一起|一直闪个不停|的位置也能调|老是吸引我的注意力'],
  ['路边的野狼|码头的小贩|巡逻的卫兵|村口的驴|山上的狐狸|守门那条狗',
   '一直跟着我走到镇上|卡在两棵树中间出不来|居然会躲雨|每次都能吓我一跳|看着凶其实很可爱|跑起来一扭一扭的笑死我了'],
  ['我这边进游戏|偶尔换地图|切到桌面再回来|读旧档|退出联机|过完剧情',
   '要等十几秒钟|偶尔黑屏一小会儿|画面亮度会变|没碰到评论里说的毛病|有时候音乐还在响人却动不了|能听见一声很奇怪的响动'],
  ['坐缆车|沿铁轨走|到河边等船|从吊桥过去|绕远路翻山|骑马出城',
   '能看到远处的灯塔|记得往右看|都能到下一个据点|的时候拍了好多照片|别忘了回头捡东西|比在村里跑腿舒服多了'],
  ['中文翻译|过场字幕|地图上的地名|任务描述|道具名称|人物对白',
   '读着还挺顺|有些地方让人摸不着头脑|看着像是几个人分开写的|偶尔冒出一两个英文单词|我觉得没啥问题|细看有好多小彩蛋'],
  ['攒钱买船|给村子修路|在河里捞鱼|去矿洞找宝石|种菜养鸡|下山送货',
   '都够我玩一晚上了|这活太适合边听歌边干了|实在有点浪费时间|能赚好几个金币|还有专门的成就|居然也算每日任务']
].map(([a,b]) => [a.split('|'), b.split('|')]);

const comments = [
  '我反正给个推荐', '朋友倒是玩得很开心', '整体还算对得起这价钱',
  '不知道是不是我自己的问题', '大伙儿可以先试试体验版', '这游戏就是容易上头',
  '又到了该睡觉的时候了', '别问我是怎么知道的', '建议第一次玩别查攻略',
  '有一说一场景是真好看', '比我想的更耐玩', '希望能一直更新下去',
  '还在等下次更新', '其他地方就不多说了', '有跟我一样的吗', '这谁顶得住啊',
  '今天就先玩到这吧', '其他人说的我还没遇到', '我现在满脑子都是那段旋律',
  '小毛病还是有的', '打完二周目再回来补充', '总的来说值得一玩',
  '不知道正式比赛会是什么样子', '手感这事确实看人', '我已经安利给同事了',
  '回头试下更高的难度', '还有好多地方没去过', '老玩家估计都懂',
  '好玩是真的好玩', '感觉还有不少东西没做完', '已经不记得走错几次路了',
  '真的会谢', '玩个游戏嘛开心就好', '说好的只玩十分钟呢'
];

const asides = [
  '哈哈哈哈', '说真的', '先给个好评', '顺便提一下', '另外', '怎么说呢',
  '我个人觉得', '还有就是', '对了', '讲道理', '不吹不黑', '嗯', '不过',
  '离谱', '感觉', '好家伙', '目前来看', '还有一点', '反正'
];
const noise = ['😂', '2333', 'hh', '…', 'T_T', '😅', '（捂脸）', '🌙', '👍', 'orz', 'QAQ', '🙃', '（个人意见）'];
const joiners = ['，','，','，','。','。','；','！',' ','...','\n','，'];
const tails = ['。','。','！','……','~','！','。','','','。','。'];

// Different surroundings, including punctuation and attached Chinese words.
// No common added prefix or suffix, no planted variants counted as successes.
const notices = [
  '补一句，坐缆车黑屏了两回。',
  '碰到坐缆车黑屏，真扫兴。',
  '我这坐缆车黑屏要怎么办啊',
  '顺带问问有没有人坐缆车黑屏？',
  '坐缆车黑屏。',
  '还有就是坐缆车黑屏这毛病。',
  '昨晚坐缆车黑屏直接给我整懵了。',
  '居然会坐缆车黑屏！'
];

function makePair(n, seed = BASE) {
  assert.ok(Number.isSafeInteger(n) && n >= COPIES && n <= 100000, 'n is the number per period');
  assert.ok(Number.isSafeInteger(seed), 'integer seed required');
  const random = randomSource(seed);
  const index = size => Math.floor(random() * size);
  const pick = arr => arr[index(arr.length)];
  const seen = new Set();

  function review() {
    for (;;) {
      const first = index(observations.length);
      const second = (first + 1 + index(observations.length - 1)) % observations.length;
      const clause = k => observations[k].map(pick).join('');
      const parts = [];
      if (random() < 0.85) parts.push(pick(introductions));
      if (random() < 0.30) parts.push(pick(asides) + '，' + clause(first));
      else parts.push(clause(first));
      if (random() < 0.78) parts.push(clause(second));
      if (random() < 0.84) parts.push(pick(comments));
      let text = parts.reduce((a,b) => a + pick(joiners) + b) + pick(tails);
      if (random() < 0.17) text += pick(noise);
      if (random() < 0.09) text = '玩了' + (1 + index(300)) + '小时，' + text;
      if (seen.has(text) || text.includes(TARGET)) continue;
      seen.add(text);
      return {text};
    }
  }

  const before = Array.from({length: n}, review);
  const after = Array.from({length: n}, review);
  const positions = Array.from({length: n}, (_,i) => i);
  for (let k = 0; k < COPIES; k++) {
    const j = k + index(n - k);
    [positions[k], positions[j]] = [positions[j], positions[k]];
    const row = after[positions[k]];
    row.text = random() < 0.5 ? notices[k] + '\n' + row.text : row.text + '\n' + notices[k];
  }
  assert.equal(before.filter(d => d.text.includes(TARGET)).length, 0);
  assert.equal(after.filter(d => d.text.includes(TARGET)).length, COPIES);
  assert.equal(after.reduce((n,d) => n + d.text.split(TARGET).length - 1, 0), COPIES);
  assert.equal(new Set(before.concat(after).map(d => d.text)).size, n * 2);
  return [before, after];
}

function median(values) {
  const x = values.slice().sort((a,b) => a - b);
  return (x[(x.length-1) >> 1] + x[x.length >> 1]) / 2;
}

function main(args) {
  const isLegacyFlag = a => ['mode=old-rank','--mode=old-rank','old-rank','--old-rank'].includes(a);
  const legacy = args.some(isLegacyFlag);
  const moduleArgs = args.filter(a => !isLegacyFlag(a));
  assert.ok(moduleArgs.length <= 1, 'Usage: node tests/bench081.cjs [module.cjs] [mode=old-rank]');
  const miner = moduleArgs.length ? require(path.resolve(moduleArgs[0])) : require('../src/phrases08.js');
  assert.equal(typeof miner.discover, 'function');
  const discover = miner.discover.bind(miner);
  function run(total, seed) {
    const [before,after] = makePair(total / 2, seed);
    const fingerprint = createHash('sha256').update(JSON.stringify([before,after])).digest('hex');
    const medianLength = median(before.concat(after).map(d => Array.from(d.text).length));
    const t0 = performance.now();
    const result = legacy ? discover(before, after, {ranking: 'legacy'}) : discover(before, after);
    const wallMs = +(performance.now() - t0).toFixed(3);
    assert.ok(Array.isArray(result.items), 'expected a synchronous discover() result');
    const index = result.items.findIndex(d => d.term === TARGET);
    return {total, seed, medianLength, wallMs, limited: Boolean(result.limited),
            exactRank: index < 0 ? null : index + 1, returned: result.items.length, fingerprint};
  }
  const trials = Array.from({length: TRIALS}, (_, i) => run(400, BASE + i));
  const capacity = TOTALS.map((n,i) => run(n, BASE + TRIALS + i));
  console.log(JSON.stringify({
    mode: legacy ? 'old-rank' : 'default',
    moduleName: moduleArgs.length ? path.basename(moduleArgs[0]) : 'phrases08.js',
    target: TARGET, insertedAfter: COPIES, insertedBefore: 0,
    lengths: 'Unicode code points including spaces, punctuation and line breaks',
    timing: 'Synchronous discover() only, wall milliseconds, single process, no warmup',
    ranking: {
      rowsPerPeriod: 200, trials: TRIALS,
      exactFirst: trials.filter(t => t.exactRank === 1).length,
      exactTop8: trials.filter(t => t.exactRank !== null && t.exactRank <= 8).length,
      limitedRuns: trials.filter(t => t.limited).length,
      medianLengthAcrossRuns: median(trials.map(t => t.medianLength)),
      medianWallMs: median(trials.map(t => t.wallMs)),
      runs: trials
    },
    capacity
  }, null, 2));
}
module.exports = {makePair};
if (require.main === module) main(process.argv.slice(2));
