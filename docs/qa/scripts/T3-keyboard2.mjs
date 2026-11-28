// T3 follow-up to the keyboard run: where does Shift+Tab go from the heading, done-screen stops, video pause, close button, and a contrast sanity count.
import { BASE, LAPTOP, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const ctx = await open(browser, LAPTOP);
const page = await ctx.newPage();
const active = () => page.evaluate(() => { const e = document.activeElement; return e ? `${e.tagName}:${(e.getAttribute('aria-label') || e.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 34)}` : 'none'; });

await page.goto(BASE + '#/', { waitUntil: 'load' }); await sleep(1200);
// arrive at lesson by keyboard the way the first run did, so focus lands on the h1
await page.evaluate(() => { location.hash = '#/lesson/l1/0'; }); await sleep(1200);
log('focus after arriving on the watch screen:', await active());
const back = [];
for (let i = 0; i < 4; i++) { await page.keyboard.press('Shift+Tab'); back.push(await active()); }
log('Shift+Tab x4 from the heading:', back.join(' | '));
await page.evaluate(() => { location.hash = '#/lesson/l1/0'; }); await sleep(800);
const fwd = [];
for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); fwd.push(await active()); }
log('Tab x4 from the heading:', fwd.join(' | '));
// Is there any way to pause the clip with the keyboard? buttons near the video
log('buttons in the player:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.two button, .player button, [class*=player] button')].map((b) => (b.getAttribute('aria-label') || b.innerText || '').trim()))));
log('video autoplay/loop/controls:', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('video')].map((v) => ({ autoplay: v.autoplay, loop: v.loop, controls: v.controls })))));
// Close button
await page.keyboard.press('Shift+Tab');
log('Escape key on a lesson:', await (async () => { await page.keyboard.press('Escape'); await sleep(400); return page.url().replace(BASE, ''); })());
// done screen full tab order
await page.goto(BASE + '#/lesson/l1/0'); await sleep(400);
for (let s = 0; s < 5; s++) { await page.evaluate((x) => { location.hash = x; }, `#/lesson/l1/${s}`); await sleep(250); }
for (let s = 5; s < 10; s++) { await page.evaluate((x) => { location.hash = x; }, `#/lesson/l1/${s}`); await sleep(300); const a = page.locator('[data-answer]').first(); if (await a.count()) { await a.focus(); await page.keyboard.press('Enter'); await sleep(300); } }
await page.evaluate(() => { location.hash = '#/lesson/l1/10'; }); await sleep(1200);
const stops = [];
for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); stops.push(await active()); }
log('done screen Tab stops:', stops.join(' | '));
await shot(page, 'kb2-done');
// contrast sanity: how many text nodes does the audit actually look at on the home screen
await page.goto(BASE + '#/'); await sleep(1000);
const n = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((el) => [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())).length);
log('text elements on home:', n);
// a hand-picked worst case: muted greys
const greys = await page.evaluate(() => { const out = new Set(); for (const el of document.querySelectorAll('body *')) { const t = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).length; if (!t) continue; const cs = getComputedStyle(el); out.add(cs.color + ' ' + cs.fontSize); } return [...out].slice(0, 14); });
log('distinct text colours + sizes on home:', JSON.stringify(greys));
await browser.close();
