/* Local vocabulary discovery. A rise in document frequency says nothing about sentiment.
 * Candidate generation ignores punctuation, numbers and case when comparing independent
 * bodies. Final counts use the same literal lower-case search as the review queue. */
(function attach(api) {
  'use strict';
  if (typeof window !== 'undefined') window.PPPhrases08 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})((() => {
  'use strict';
  const empty = limited => ({ items: [], limited });
  const MAX_ROWS = 10000;
  // Bound UI work before tokenization. A million UTF-16 units are at most 3 MB
  // of UTF-8, deliberately below the general 8 MiB input budget. Never sample
  // silently or use only the first part of a document.
  const MAX_UNITS = 1000000, MAX_ROW_UNITS = 40000;
  const MAX_KEYS = 40000, MAX_WINDOWS = 240000, MAX_RESCAN = 48000000;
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

  function discover(before, after) {
    if (!Array.isArray(before) || !Array.isArray(after)) return empty(true);
    if (before.length < 2 || after.length < 2) return empty(false);
    if (before.length + after.length > MAX_ROWS) return empty(true);
    let units = 0, rescan = 0, windows = 0;
    const groups = new Map(), phrases = new Map();
    const previous = new Map(), recent = new Map();
    for (const [rows, dict] of [[before, previous], [after, recent]]) {
      for (const row of rows) {
        if (typeof row?.text !== 'string' || row.text.length > MAX_ROW_UNITS) return empty(true);
        units += row.text.length;
        if (units > MAX_UNITS) return empty(true);
        const lower = row.text.toLowerCase();
        if (!dict.has(lower)) rescan += lower.length + 12;
        dict.set(lower, (dict.get(lower) || 0) + 1);
      }
    }

    // Different punctuation, emoji, identifiers or copy counts alone do not
    // establish a second independent body. Never use normalized text as a term.
    for (const text of recent.keys()) {
      const signature = text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}]+|\p{Variation_Selector}/gu, '');
      if (!signature) continue;
      if (!groups.has(signature)) groups.set(signature, []);
      groups.get(signature).push(text);
    }
    if (groups.size < 2) return empty(false);

    let group = 0;
    function observe(term) {
      if (++windows > MAX_WINDOWS) return false;
      if (uniform.test(term)) return true;
      const item = phrases.get(term);
      if (!item) {
        if (phrases.size >= MAX_KEYS) return false;
        phrases.set(term, { support: 1, group });
      } else if (item.group !== group) {
        item.group = group;
        item.support++;
      }
      return true;
    }
    for (const variants of groups.values()) {
      group++;
      for (const original of variants) {
        const text = original.replace(filler, '|');
        let previousWord = '', lastEnd = -1;
        for (const hit of text.matchAll(chunks)) {
          const token = hit[0];
          if (compact.test(token)) {
            const chars = Array.from(token);
            for (let i = 0; i + 1 < chars.length; i++) {
              if (edge.has(chars[i])) continue;
              let term = chars[i];
              for (let j = i + 1; j < Math.min(chars.length, i + 8); j++) {
                term += chars[j];
                if (!edge.has(chars[j]) && !observe(term)) return empty(true);
              }
            }
          } else if (token.length <= 30 && (token.length >= 3 || shortWord.has(token)) &&
              unicodeLetter.test(token) && !stop.has(token) && !uniform.test(token)) {
            if (!observe(token)) return empty(true);
            // Join only verbatim spaces or hyphens, preserving exact searchability.
            if (previousWord && hit.index === lastEnd + 1 && /[ -]/.test(text[lastEnd])) {
              if (!observe(previousWord + text[lastEnd] + token)) return empty(true);
            }
            previousWord = token;
            lastEnd = hit.index + token.length;
            continue;
          }
          previousWord = '';
        }
      }
    }

    function count(dict, term) {
      let n = 0;
      for (const [text, copies] of dict) if (text.includes(term)) n += copies;
      return n;
    }
    const candidates = [];
    let cost = 0;
    for (const [term, { support }] of phrases) {
      if (support < 2) continue;
      cost += rescan;
      if (cost > MAX_RESCAN) return empty(true);
      const old = count(previous, term), now = count(recent, term);
      const difference = now * before.length - old * after.length;
      if (difference <= 0) continue;
      const delta = 100 * difference / (before.length * after.length);
      // Prefer rises with broad support. Duplicate rows remain in both displayed
      // counts, but identical copies cannot inflate the ranking indefinitely.
      const score = delta * (support / now);
      candidates.push({ term, before: old, after: now, delta, score, support });
    }
    candidates.sort((a, b) => b.score - a.score || b.support - a.support ||
      b.term.length - a.term.length || (a.term < b.term ? -1 : a.term > b.term ? 1 : 0));
    const items = [];
    for (const { term, before: a, after: b, delta } of candidates) {
      if (items.some(item => overlaps(item.term, term))) continue;
      // Suppress a two-character bridge split across two stronger phrases.
      const letters = Array.from(term);
      if (letters.length === 2 && compact.test(term) &&
          items.some(x => x.term.endsWith(letters[0])) && items.some(x => x.term.startsWith(letters[1]))) continue;
      items.push({ term, before: a, after: b, delta });
      if (items.length === 8) break;
    }
    return { items, limited: false };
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
  return { discover };
})());
