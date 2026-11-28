// T3 journeys 8 and 4: unknown addresses, and localStorage that throws.
import { BASE, PHONE, LAPTOP, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const out = [];

async function visit(page, hash) {
  await page.goto(BASE + hash, { waitUntil: 'load' });
  await page.reload({ waitUntil: 'load' });
  await sleep(1800);
  const info = await page.evaluate(() => ({
    url: location.href.replace(location.origin, ''),
    title: document.title,
    h1: document.querySelector('h1')?.innerText || null,
    text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 260),
    len: document.body.innerText.trim().length,
  }));
  return info;
}

log('== journey 8: unknown addresses');
for (const [vpName, vp] of [['phone', PHONE], ['laptop', LAPTOP]]) {
  const ctx = await open(browser, vp);
  const page = await ctx.newPage();
  for (const h of ['#/sign/zzz', '#/lesson/l99', '#/lesson/l99/3', '#/lesson/l1/99', '#/lesson/l1/-4', '#/lesson/l1/abc', '#/practice/zzz', '#/practice/zzz?next=http%3A%2F%2Fevil.example', '#/quiz/l99/0', '#/quiz/l1/50', '#/complete/l99', '#/record/zzz', '#/nothing', '#/dictionary?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E', '#/dictionary?cat=zzz', '#/%E0%A4%A', '#/sign/%00', '']) {
    const info = await visit(page, h);
    const safe = h.replace(/[^a-z0-9]+/gi, '_').slice(0, 40) || 'root';
    await shot(page, `addr-${vpName}-${safe}`);
    log(vpName, JSON.stringify(h), '->', info.url, '| title:', info.title, '| h1:', info.h1, '| len', info.len, '|', info.text.slice(0, 140));
    out.push({ vpName, h, ...info });
  }
  const bad = ctx.errors.filter((e) => !/favicon/.test(e.url));
  log(vpName, 'errors:', JSON.stringify(bad.slice(0, 12)));
  await ctx.close();
}

log('== journey 4: localStorage throws');
for (const [vpName, vp] of [['phone', PHONE], ['laptop', LAPTOP]]) {
  const ctx = await open(browser, vp);
  await ctx.addInitScript(() => {
    const boom = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: boom, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { get: boom, configurable: true });
  });
  const page = await ctx.newPage();
  await page.goto(BASE, { waitUntil: 'load' });
  await sleep(2000);
  await shot(page, `storage-${vpName}-home`);
  const home = await page.evaluate(() => ({ h1: document.querySelector('h1')?.innerText, len: document.body.innerText.length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200) }));
  log(vpName, 'home', JSON.stringify(home));
  // lesson 1 all the way: watch, quiz, done
  await page.goto(BASE + '#/lesson/l1/0'); await sleep(1200);
  const n = await page.evaluate(async () => { const r = await fetch('js/data/lessons.json'); const j = await r.json(); return j.lessons[0].signs.length; });
  for (let step = 0; step < 2 * n; step++) {
    await page.goto(BASE + `#/lesson/l1/${step}`); await sleep(500);
    if (step >= n) { const a = page.locator('[data-answer]').first(); if (await a.count()) { await a.click(); await sleep(300); } }
  }
  await page.goto(BASE + `#/lesson/l1/${2 * n}`); await sleep(1500);
  await shot(page, `storage-${vpName}-done`);
  const done = await page.evaluate(() => ({ h1: document.querySelector('h1')?.innerText, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) }));
  log(vpName, 'done', JSON.stringify(done));
  for (const h of ['#/', '#/dictionary', '#/you', '#/limits', '#/sign/water', '#/speak', '#/interpret']) {
    await page.goto(BASE + h); await sleep(1200);
    const t = await page.evaluate(() => ({ h1: document.querySelector('h1')?.innerText, len: document.body.innerText.length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 120) }));
    log(vpName, h, JSON.stringify(t));
    await shot(page, `storage-${vpName}-${h.replace(/[^a-z0-9]+/gi, '_') || 'root'}`);
  }
  log(vpName, 'errors:', JSON.stringify(ctx.errors.filter((e) => !/favicon/.test(e.url)).slice(0, 12)));
  await ctx.close();
}
await browser.close();
