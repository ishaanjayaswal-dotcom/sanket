// T3 journey 6: offline after first load. Visit some screens online, go offline, then use every screen and reload.
import { BASE, PHONE, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const ctx = await open(browser, PHONE);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'load' }); await sleep(1500);
log('service workers:', await page.evaluate(async () => (await navigator.serviceWorker?.getRegistrations?.())?.length ?? 'no API'), '| manifest link:', await page.evaluate(() => !!document.querySelector('link[rel=manifest]')));
// warm: home, lesson 1 steps 0 and 5, dictionary
for (const h of ['#/lesson/l1/0', '#/lesson/l1/5', '#/dictionary', '#/sign/water', '#/']) { await page.goto(BASE + h); await sleep(1200); }
await ctx.setOffline(true);
log('== now offline');
const say = () => page.evaluate(() => ({ h1: document.querySelector('h1')?.innerText || null, vids: [...document.querySelectorAll('video')].map((v) => ({ ready: v.readyState, err: v.error?.code || null })), imgsBroken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getBoundingClientRect().width > 3).length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 230) }));
const names = {};
for (const h of ['#/', '#/lesson/l1/0', '#/lesson/l1/1', '#/lesson/l2/0', '#/lesson/l1/5', '#/lesson/l1/10', '#/dictionary', '#/sign/water', '#/sign/hello', '#/practice/hello', '#/record/water', '#/you', '#/limits', '#/speak', '#/interpret', '#/facetoface']) {
  await page.evaluate((x) => { location.hash = x; }, h); await sleep(2500);
  const r = await say();
  log(h, '->', JSON.stringify(r));
  await shot(page, `offline-${h.replace(/[^a-z0-9]+/gi, '_')}`);
}
log('== reload while offline');
for (const h of ['#/', '#/lesson/l1/0']) {
  await page.evaluate((x) => { location.hash = x; }, h); await sleep(500);
  let res;
  try { await page.reload({ waitUntil: 'load', timeout: 15000 }); await sleep(1500); res = await say(); } catch (e) { res = { error: String(e).slice(0, 120) }; }
  log('reload', h, JSON.stringify(res));
  await shot(page, `offline-reload-${h.replace(/[^a-z0-9]+/gi, '_')}`);
}
log('== fresh tab offline (no cache at all in the new context)');
const ctx2 = await open(browser, PHONE, { offline: true });
const p2 = await ctx2.newPage();
try { await p2.goto(BASE, { timeout: 10000 }); } catch (e) { log('goto error:', String(e).slice(0, 100)); }
await shot(p2, 'offline-fresh-context');
log('errors online part:', JSON.stringify(ctx.errors.filter((e) => e.kind === 'pageerror').slice(0, 6)));
await browser.close();
