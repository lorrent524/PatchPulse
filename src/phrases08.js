/* Local vocabulary discovery. A rise in document frequency says nothing about sentiment.
 * Candidate generation ignores punctuation, numbers and case when comparing independent
 * bodies. Final counts use the same literal lower-case search as the review queue. */
(function attach(api) {
  'use strict';
  if (typeof window !== 'undefined') window.PPPhrases08 = api;
  if (typeof self !== 'undefined' && typeof window === 'undefined') self.PPPhrases08 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})((() => {
  'use strict';
  const empty = limited => ({ items: [], limited });
  const MAX_ROWS = 10000;
  const MAX_UNITS = 8 * 1024 * 1024, MAX_ROW_UNITS = 40000;
  const scripts = String.raw`\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}ー`;
  const compact = new RegExp('^[' + scripts + ']', 'u');
  const chunks = new RegExp('[' + scripts + ']+|(?:(?![' + scripts + '])[\\p{L}\\p{M}\\p{Nd}])+', 'gu');
  const filler = /这款游戏|这个游戏|游戏性|游戏体验|游戏|玩了|感觉|更新|补丁|版本|这次|之后|以后|还是|真的|非常|好评|差评|推荐|不错|好玩|垃圾|谢谢|终于|遊戲|這次|補丁|謝謝|推薦|ゲーム|アプデ|アップデート|パッチ|게임|패치|업데이트/gu;
  const edge = new Set(Array.from('的了我和是也就都在有个你还很这那被把吗啊吧呀呢但才又上下后前与对从到着地得过将们要再会出可真太能跟给多好而并没么なをにはがでとのもからですた'));
  const stop = new Set((
    'the and for you are was were has have had not this that but they can all its his her our their ' +
    'there what with than then any more from into your how really very out about when been just before after ' +
    'please thanks still now new game games play playing played good bad great best love nice much too work works ' +
    'patch patches update updated updates version steam recommended recommend review reviews ' +
    'pero para que por los las una con del muy juego esta este bien gracias actualización parche ' +
    'les des une est dans que pour pas sur avec jeu après mise jour merci très bon ' +
    'und das der die ein eine auf den von für mit ist nach nicht spiel danke sehr gut ' +
    'игра игры игре после очень это что как для или обновления патча спасибо ' +
    'com uma para jogo muito não depois atualização obrigado ótimo ' +
    'bir oyun çok sonra için yeni güncelleme güzel çok teşekkür'
  ).split(/\s+/));
  const shortWord = new Set(['ui', 'vr', 'xp', 'hd', 'ai', 'pc', 'dl', 'ps', 'fps']);
  const unicodeLetter = /\p{L}/u;
  const uniform = /^(.)\1+$/u;

// 2 × 2 log-likelihood ratio. The direction is tested separately by integer
  // cross-products. Zero observations contribute zero, even for an empty column.
  function g2(a, n, b, m) {
    if (!n || !m) return null;
    if (a * m === b * n) return 0;
    const total = n + m, hits = a + b;
    function cell(x, row, col) {
      return x ? x * Math.log((x * total) / (row * col)) : 0;
    }
    return Math.max(0, 2 * (cell(a, n, hits) + cell(n - a, n, total - hits) +
      cell(b, m, hits) + cell(m - b, m, total - hits)));
  }

  // Retain every literal variant and multiplicity for the evidence view. Collapse
  // near-copies independently in each period only for screening and G² ranking.
  function signature(text) {
    return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}]+|\p{Variation_Selector}/gu, '');
  }
  function* groupRows(rows) {
    const groups = new Map();
    let size = 0, index = 0;
    for (const {text} of rows) {
      const lower = text.toLowerCase(), id = signature(lower);
      let group = groups.get(id);
      if (!group) groups.set(id, group = new Map());
      if (!group.has(lower)) size += lower.length;
      group.set(lower, (group.get(lower) || 0) + 1);
      if (++index % 32 === 0 || lower.length > 2000) yield;
    }
    return { groups, size };
  }

  // A term can only qualify if generated in two different post-patch bodies.
  // Partition by length on unusually large batches to discard singletons early.
  function* extract(groups, low, high, includeWords) {
    const seen = new Map();
    let group = 0, work = 0;
    function observe(term) {
      if (uniform.test(term)) return;
      const seenAt = seen.get(term);
      if (seenAt === undefined) seen.set(term, group);
      else if (typeof seenAt === 'number') {
        if (seenAt !== group) seen.set(term, { support: 2, group });
      } else if (seenAt.group !== group) {
        seenAt.group = group;
        seenAt.support++;
      }
    }
    for (const [id, variants] of groups) {
      if (!id) continue;
      group++;
      for (const original of variants.keys()) {
        const text = original.replace(filler, '|');
        let previousWord = '', lastEnd = -1;
        for (const hit of text.matchAll(chunks)) {
          const token = hit[0];
          if (compact.test(token)) {
            const chars = Array.from(token);
            for (let i = 0; i + low <= chars.length; i++) {
              if (++work % 512 === 0) yield;
              if (edge.has(chars[i])) continue;
              const end = Math.min(chars.length, i + high);
              for (let j = i + low - 1; j < end; j++) {
                if (!edge.has(chars[j])) observe(chars.slice(i, j + 1).join(''));
              }
            }
          } else if (includeWords && token.length <= 30 && (token.length >= 3 || shortWord.has(token)) &&
              unicodeLetter.test(token) && !stop.has(token) && !uniform.test(token)) {
            observe(token);
            if (previousWord && hit.index === lastEnd + 1 && /[ -]/.test(text[lastEnd])) {
              observe(previousWord + text[lastEnd] + token);
            }
            previousWord = token;
            lastEnd = hit.index + token.length;
            continue;
          }
          previousWord = '';
        }
        if (group % 32 === 0 || text.length > 2000) yield;
      }
    }
    return seen;
  }

  // Match all supported terms together, including literal matches inside a longer
  // word. Tries are bounded batches. Unlike candidate × corpus rescans, each pass
  // only walks prefixes that actually occur. Edges are UTF-16 as in includes().
  function* countBatch(candidates, previous, recent) {
    const root = new Map();
    let work = 0;
    for (const item of candidates) {
      let node = root;
      for (let i = 0; i < item.term.length; i++) {
        const key = item.term.charCodeAt(i);
        if (!node.has(key)) node.set(key, new Map());
        node = node.get(key);
      }
      node.item = item;
      if (++work % 256 === 0) yield;
    }
    let body = 0, doc = 0;
    for (const [groups, raw, unique] of [[previous, 'a', 'u'], [recent, 'b', 'v']]) {
      for (const variants of groups.values()) {
        body++;
        for (const [text, copies] of variants) {
          doc++;
          for (let i = 0; i < text.length; i++) {
            let node = root;
            for (let j = i; j < text.length; j++) {
              node = node.get(text.charCodeAt(j));
              if (!node) break;
              const item = node.item;
              if (!item || item.doc === doc) continue;
              item.doc = doc;
              item[raw] += copies;
              if (item.body !== body) {
                item.body = body;
                item[unique]++;
              }
            }
            if (++work % 4096 === 0) yield;
          }
        }
      }
    }
  }

  function* scan(before, after, {ranking} = {}) {
    if (!Array.isArray(before) || !Array.isArray(after)) return empty(true);
    const n = before.length, m = after.length;
    if (n < 2 || m < 2) return empty(false);
    if (n + m > MAX_ROWS) return empty(true);
    let total = 0;
    for (const list of [before, after]) for (const row of list) {
      if (typeof row?.text !== 'string' || row.text.length > MAX_ROW_UNITS ||
          (row.text.length > 20000 && Array.from(row.text).length > 20000)) return empty(true);
      total += row.text.length;
      if (total > MAX_UNITS) return empty(true);
    }
    const {groups: recent, size} = yield* groupRows(after);
    if (recent.size < 2) return empty(false);
    const {groups: previous} = yield* groupRows(before);
    const candidates = [];
    function* score(batch) {
      if (!batch.length) return;
      yield* countBatch(batch, previous, recent);
      for (const {term, support, a, b, u, v} of batch) {
        const difference = b * n - a * m;
        if (difference <= 0) continue;
        const delta = 100 * difference / (n * m);
        const legacy = ranking === 'legacy';
        if (!legacy && v * previous.size <= u * recent.size) continue;
        const score = legacy ? delta * (support / b) : g2(u, previous.size, v, recent.size);
        // An exploratory display floor, not a significance threshold.
        // Leave the archived percentage-based comparator unchanged.
        if (!legacy && score < 1) continue;
        candidates.push({term, before: a, after: b, delta, score, support});
      }
      batch.length = 0;
      yield;
    }
    const stride = Math.max(1, Math.min(7, Math.floor(1300000 / Math.max(1, size))));
    for (let low = 2; low <= 8; low += stride) {
      const seen = yield* extract(recent, low, Math.min(8, low + stride - 1), low === 2);
      const batch = [];
      let work = 0;
      for (const [term, evidence] of seen) {
        if (++work % 4096 === 0) yield;
        if (typeof evidence === 'number') continue;
        batch.push({term, support:evidence.support, a:0, b:0, u:0, v:0, doc:0, body:0});
        if (batch.length >= 64000) yield* score(batch);
      }
      seen.clear();
      yield* score(batch);
    }
    candidates.sort((a, b) => b.score - a.score || b.support - a.support ||
      b.term.length - a.term.length || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0));
    const items = [];
    for (const { term, before: a, after: b, delta } of candidates) {
      if (items.some(item => overlaps(item.term, term))) continue;
      const letters = Array.from(term);
      if (letters.length === 2 && compact.test(term) &&
          items.some(x => x.term.endsWith(letters[0])) && items.some(x => x.term.startsWith(letters[1]))) continue;
      items.push({ term, before: a, after: b, delta });
      if (items.length === 8) break;
    }
    return { items, limited: false };
  }
  function discover(before, after, options) {
    const it = scan(before, after, options);
    let part;
    do { part = it.next(); } while (!part.done);
    return part.value;
  }
  async function sliced(before, after, signal) {
    const it = scan(before, after);
    for (;;) {
      if (signal?.aborted) throw signal.reason;
      const until = performance.now() + 8;
      do {
        const part = it.next();
        if (part.done) return part.value;
      } while (performance.now() < until);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  function overlaps(a, b) {
    if (a.includes(b) || b.includes(a)) return true;
    if (!compact.test(a) || !compact.test(b)) return false;
    const left = Array.from(a), right = Array.from(b);
    const shorter = Math.min(left.length, right.length);
    for (let n = Math.max(2, Math.ceil(shorter * 0.6)); n < shorter; n++) {
      if (b.startsWith(left.slice(-n).join('')) || a.startsWith(right.slice(-n).join(''))) return true;
    }
    return false;
  }
  return { discover, sliced, g2 };
})());
