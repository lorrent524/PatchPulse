/* Optional offline browser regression. Run node tests/navigation082.cjs.
 * PP_DOCS is a directory containing the built site. CHROME_PATH is optional. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const site = path.resolve(process.env.PP_DOCS || path.join(__dirname, '../docs'));
const local = file => pathToFileURL(path.join(site, file)).href;
const published = 'https://lorrent524.github.io/PatchPulse/';

async function checkLayout(page, zh, label) {
  const view = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    width: innerWidth,
    content: Math.max(document.body.scrollWidth, document.documentElement.scrollWidth)
  }));
  assert.match(view.lang, zh ? /^zh(?:-|$)/i : /^en(?:-|$)/i, label);
  assert.ok(view.content <= view.width, label + ' overflow ' + view.content + ' > ' + view.width);
  assert.ok(await page.locator('#lang').isVisible(), label + ' language switch');
}

async function checkCase(page, zh) {
  await page.locator('h1').first().waitFor();
  await page.locator('#lablink').waitFor();
  const heading = await page.locator('h1').first().innerText();
  assert.match(heading, zh ? /翻译投诉/ : /translation complaints/i);
  assert.match(heading, /1\.5%/);
  assert.equal(await page.locator('#lablink').evaluate(el => el.href), local('lab.html') + (zh ? '#zh' : ''));
  await checkLayout(page, zh, 'case');
}

async function checkLab(page, zh) {
  await page.locator('#kpi b').first().waitFor();
  await page.locator('#caseLink').waitFor();
  assert.match(await page.locator('#new').innerText(), zh ? /导入评测/ : /import reviews/i);
  assert.equal(await page.locator('#caseLink').evaluate(el => el.href), local('index.html') + (zh ? '#zh' : ''));
  await checkLayout(page, zh, 'lab');
}

async function checkCard(page) {
  // Check metadata without loading the external share image or visiting GitHub.
  for (const [selector, expected] of [
    ['meta[property="og:url"]', published],
    ['meta[property="og:image"]', published + 'social.png'],
    ['meta[name="twitter:card"]', 'summary_large_image']
  ]) assert.equal(await page.locator(selector).getAttribute('content'), expected, selector);
  assert.ok(fs.statSync(path.join(site, 'social.png')).size > 0, 'Missing local share image');
}

async function runLocale(browser, locale, width, zhBrowser) {
  const context = await browser.newContext({ locale, offline: true, viewport: { width, height: 840 } });
  const errors = [], external = [];
  context.on('request', request => {
    if (/^(?:https?|wss?):/i.test(request.url())) external.push(request.url());
  });
  context.on('page', tab => {
    tab.on('pageerror', err => errors.push(err.message));
    tab.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 200)); });
    tab.on('websocket', socket => external.push(socket.url()));
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    // The case is English on first entry even on Chinese devices. Its English
    // link deliberately leaves the language choice up to the lab.
    await page.goto(local('index.html'));
    await checkCase(page, false);
    await checkCard(page);
    await page.locator('#lablink').click();
    await page.waitForURL(local('lab.html'));
    await checkLab(page, zhBrowser);

    // Check both render and return link after the user overrides the locale.
    await page.locator('#lang').click();
    await checkLab(page, !zhBrowser);
    await page.locator('#caseLink').click();
    await checkCase(page, !zhBrowser);
    await page.locator('#lang').click();
    await checkCase(page, zhBrowser);

    // A direct Chinese bookmark and its outgoing link override any browser locale.
    await page.goto(local('lab.html'));
    await checkLab(page, zhBrowser);
    await page.goto(local('index.html') + '#zh');
    await checkCase(page, true);
    await checkCard(page);
    await page.locator('#lablink').click();
    await page.waitForURL(local('lab.html') + '#zh');
    await checkLab(page, true);
    await page.locator('#caseLink').click();
    await checkCase(page, true);

    // Always cross documents to test the legacy entry, including a real reload
    // for #zh on pages whose language is initialized only at startup.
    for (const zh of [false, true]) {
      await page.goto('about:blank');
      await page.goto(local('case.html') + (zh ? '#zh' : ''));
      await checkCase(page, zh);
    }
    assert.deepEqual(external, [], locale + ' external traffic');
    assert.deepEqual(errors, [], locale + ' browser errors');
    console.log('PASS offline navigation', locale, width + 'px', 'lab default', zhBrowser ? 'zh' : 'en');
  } finally { await context.close(); }
}

async function main() {
  const browser = await chromium.launch({ headless: true, ...(fs.existsSync(chrome) ? { executablePath: chrome } : {}) });
  try {
    for (const [locale, width, zh] of [
      ['en-US', 1440, false], ['zh-CN', 390, true], ['zh-TW', 320, true],
      ['ja-JP', 375, false], ['ko-KR', 360, false]
    ]) await runLocale(browser, locale, width, zh);
  } finally { await browser.close(); }
}

main().catch(err => { console.error(err); process.exitCode = 1; });
