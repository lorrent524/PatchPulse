/* Optional Playwright regression, local file only. Run node tests/responsive081.cjs.
 * PP_DOCS points at the built docs directory. CHROME_PATH may override Chromium. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { makePair } = require('./bench081.cjs');

const docs = path.resolve(process.env.PP_DOCS || path.join(__dirname, '../docs'));
const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const entry = pathToFileURL(path.join(docs, 'lab.html')).href;
const size = 1500;
const textOf = row => typeof row === 'string' ? row : row.text;

function csv(before, after) {
  const lines = ['review,date,hours,voted_up'];
  for (const [rows, date] of [[before, '2026-02-06'], [after, '2026-02-07']]) {
    assert.equal(rows.length, size);
    rows.forEach((row, i) => {
      const body = textOf(row);
      assert.ok(typeof body === 'string' && body.trim());
      lines.push('"' + body.replaceAll('"', '""') + '",' + date + ',' + [0.5, 4, 18][i % 3] + ',' + i % 2);
    });
  }
  return Buffer.from(lines.join('\r\n'), 'utf8');
}

// Start within an animation frame so a synchronous click handler is counted in
// full. Include the last unfinished frame too, even if the worker resolves first.
function measure() {
  return new Promise((resolve, reject) => {
    const button = document.querySelector('#suggest');
    const busy = () => button.getAttribute('aria-busy');
    requestAnimationFrame(() => {
      const start = performance.now();
      let previous = start, frames = 0, maxGap = 0, frame;
      const gap = () => {
        const now = performance.now();
        maxGap = Math.max(maxGap, now - previous);
        previous = now;
      };
      const tick = () => { gap(); frames++; frame = requestAnimationFrame(tick); };
      const observer = new MutationObserver(() => {
        if (busy() === 'false') {
          gap();
          finish();
          resolve({ elapsed: previous - start, frames, maxGap });
        }
      });
      const timeout = setTimeout(() => { finish(); reject(Error('Phrase scan did not finish')); }, 30000);
      function finish() { clearTimeout(timeout); cancelAnimationFrame(frame); observer.disconnect(); }
      observer.observe(button, { attributes: true, attributeFilter: ['aria-busy'] });
      frame = requestAnimationFrame(tick);
      button.click();
      if (busy() !== 'true') {
        finish();
        reject(Error('Expected #suggest to remain busy after the click handler returned'));
      }
    });
  });
}

// Click and change the filter within the same browser task. Separate Playwright
// round trips would let a fast worker finish before the cancellation was sent.
function cancelAndWatch(ms) {
  const button = document.querySelector('#suggest'), filter = document.querySelector('#hours');
  const busy = () => button.getAttribute('aria-busy');
  button.click();
  if (busy() !== 'true') throw Error('Second scan did not start');
  filter.value = 'high';
  filter.dispatchEvent(new Event('change', { bubbles: true }));
  if (busy() !== 'false') throw Error('Filter did not cancel the pending scan');
  const terms = document.querySelector('#terms');
  let leaked = !!terms.querySelector('button');
  const observer = new MutationObserver(records => {
    for (const change of records) for (const node of change.addedNodes) {
      if (node.matches?.('button') || node.querySelector?.('button')) leaked = true;
    }
  });
  observer.observe(terms, { childList: true, subtree: true });
  return new Promise(resolve => setTimeout(() => {
    observer.disconnect();
    resolve({ busy: busy(), leaked, buttons: document.querySelectorAll('#terms button').length });
  }, ms));
}

async function main() {
  const [before, after] = makePair(size, 42);
  const buffer = csv(before, after);
  const browser = await chromium.launch({ headless: true, ...(fs.existsSync(chrome) ? { executablePath: chrome } : {}) });
  const errors = [], external = [];
  let workerCount = 0;
  try {
    const page = await browser.newPage({locale:'zh-CN', offline: true, viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(15000);
    page.on('worker', () => {workerCount++});
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 200)); });
    page.on('request', req => { if (/^https?:/i.test(req.url())) external.push(req.url()); });
    const $ = selector => page.locator(selector);
    const count = async () => {
      const label = (await $('#count').textContent()).replaceAll(',', '');
      const n = label.match(/(\d+)\s*(?:条|reviews?)/i);
      assert.ok(n, label);
      return Number(n[1]);
    };
    await page.goto(entry);
    await $('#kpi b').first().waitFor();
    await $('#new').click();
    await $('#name').fill('Phrase responsiveness');
    await $('#cut').fill('2026-02-07');
    await $('#file').setInputFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer });
    await $('#go').click();
    await $('#importBox').waitFor({ state: 'hidden', timeout: 60000 });
    assert.equal(await count(), 2 * size);
    assert.equal(await $('#strategy').inputValue(), 'long');
    assert.equal(await page.evaluate(()=>document.scripts.length>0&&[...document.scripts].every(el=>!(/PPModel08|PPRank08|Experimental model|实验模型|pp\.rank\.1/.test(el.textContent)))),true);
    assert.ok(await $('#suggest').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    assert.ok(await $('#rank').evaluate(el => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && box.top >= 0 && box.bottom <= innerHeight;
    }), 'Reading queue action is not in the first viewport');

    await $('#suggest').scrollIntoViewIfNeeded();
    const timing = await page.evaluate(measure);
    console.log('Phrase scan (3000 synthetic rows)', JSON.stringify({
      elapsedMs: +timing.elapsed.toFixed(1), frames: timing.frames, longestGapMs: +timing.maxGap.toFixed(1)
    }));
    // A sub-50 ms scan can finish before the next refresh on a busy CI runner.
    assert.ok(timing.frames > 0 || timing.elapsed < 50, 'No frame painted while scanning');
    assert.ok(timing.maxGap < 250, 'Main thread stalled for at least 250 ms');
    const suggestion = $('#terms button').first();
    await suggestion.waitFor();
    assert.equal(await $('#suggest').getAttribute('aria-busy'), 'false');
    const label = await suggestion.innerText();
    await suggestion.click();
    const term = (await $('#term').inputValue()).toLowerCase();
    assert.ok(term && label.toLowerCase().includes(term));
    const hits = [before, after].map(rows => rows.filter(row => textOf(row).toLowerCase().includes(term)).length);
    assert.ok(hits[1] > hits[0], 'Suggested phrase did not rise');
    const stats = (await $('#wordstat').innerText()).replaceAll(',', '');
    assert.deepEqual([...stats.matchAll(/(\d+)\s*\/\s*(\d+)/g)].map(m => [+m[1], +m[2]]),
      hits.map(n => [n, size]), stats);
    await $('#wordstat button').click();
    assert.equal((await $('#q').inputValue()).toLowerCase(), term);
    assert.equal(await count(), hits[0] + hits[1]);
    const shown = await $('#list .review .body').allTextContents();
    assert.ok(shown.length && shown.every(s => s.toLowerCase().includes(term)));
    console.log('Verified literal counts', JSON.stringify({ term, before: hits[0], after: hits[1] }));

    await $('#clear').click();
    assert.equal(await $('#hours').inputValue(), 'all');
    await $('#suggest').scrollIntoViewIfNeeded();
    const result = await page.evaluate(cancelAndWatch, Math.max(1000, Math.ceil(timing.elapsed * 3)));
    assert.deepEqual(result, { busy: 'false', leaked: false, buttons: 0 });
    assert.equal(await $('#hours').inputValue(), 'high');
    assert.equal(await count(), 2 * size / 3);
    assert.ok(workerCount>=1,'Worker did not start');
    // Simulate a browser with no worker support and ensure the synchronous
    // fallback has not accidentally replaced the time-sliced path.
    await $('#hours').selectOption('all');
    await page.evaluate(()=>{window.Worker=undefined});
    const fallback=await page.evaluate(measure);
    assert.ok(fallback.maxGap<250 && (fallback.frames>0 || fallback.elapsed<50));
    assert.equal(await $('#terms button').first().innerText(),label);
    console.log('Worker unavailable, time-sliced path',JSON.stringify({elapsedMs:Math.round(fallback.elapsed),frames:fallback.frames,longestGapMs:Math.round(fallback.maxGap)}));
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('PASS offline scan, live frames, original counts and cancellation with no stale suggestions');
  } finally { await browser.close(); }
}

main().catch(err => { console.error(err); process.exitCode = 1; });
