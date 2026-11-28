// T3 journey 3: page weight and Fast 3G. Uses Chrome DevTools events: bytes are what crossed the network (headers + body).
import { BASE, PHONE, launch, open, shot, sleep, log } from './T3-lib.mjs';

const MB = (b) => (b / 1048576).toFixed(2) + ' MB';
const FAST3G = { offline: false, latency: 562.5, downloadThroughput: (1.6 * 1024 * 1024 * 0.9) / 8, uploadThroughput: (750 * 1024 * 0.9) / 8 };

async function track(page, cdp) {
  const reqs = new Map();
  cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, type: e.type, bytes: 0, done: false, t0: e.timestamp }));
  cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.enc = e.response.headers['content-encoding'] || ''; } });
  cdp.on('Network.dataReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.bytes += e.encodedDataLength || 0; });
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = Math.max(r.bytes, e.encodedDataLength); r.done = true; } });
  return reqs;
}
const total = (m, f = () => true) => [...m.values()].filter(f).reduce((a, r) => a + r.bytes, 0);
const short = (u) => u.replace(BASE, '').replace('https://', '').slice(0, 90);
function report(label, m, since = new Set()) {
  const fresh = [...m.entries()].filter(([id]) => !since.has(id)).map(([, r]) => r);
  const by = {};
  for (const r of fresh) { const k = r.type || '?'; by[k] = by[k] || { n: 0, b: 0 }; by[k].n++; by[k].b += r.bytes; }
  log(`-- ${label}: ${MB(fresh.reduce((a, r) => a + r.bytes, 0))} in ${fresh.length} requests`);
  log('   by type:', Object.entries(by).map(([k, v]) => `${k} ${v.n}x ${MB(v.b)}`).join(' | '));
  log('   mp4 requests:', fresh.filter((r) => /\.mp4/.test(r.url)).length, '| external hosts:', [...new Set(fresh.map((r) => new URL(r.url).host).filter((h) => !h.includes('ts.net')))].join(', ') || 'none');
  log('   top 8:', fresh.sort((a, b) => b.bytes - a.bytes).slice(0, 8).map((r) => `${short(r.url)} ${(r.bytes / 1024).toFixed(0)}KB${r.enc ? ' ' + r.enc : ''}`).join('\n          '));
  log('   uncompressed text assets (no content-encoding):', fresh.filter((r) => /javascript|css|json|html/.test(r.mime || '') && !r.enc).length, 'of', fresh.filter((r) => /javascript|css|json|html/.test(r.mime || '')).length, 'totalling', MB(fresh.filter((r) => /javascript|css|json|html/.test(r.mime || '') && !r.enc).reduce((a, r) => a + r.bytes, 0)));
}

const browser = await launch();

for (const [vpName, vp] of process.env.ONLY3G ? [] : [['phone', PHONE], ['laptop', { width: 1440, height: 900 }]]) {
  log(`\n===== ${vpName}: first load of home, no throttle, fresh profile, no clip played`);
  const ctx = await open(browser, vp);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  const reqs = await track(page, cdp);
  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('h1', { timeout: 30000 });
  const tUsable = Date.now() - t0;
  await sleep(5000);
  report(`${vpName} home (load + 5 s idle)`, reqs);
  log('   h1 shown after', tUsable, 'ms; videos on the page:', await page.evaluate(() => document.querySelectorAll('video').length), '; fonts external?', [...reqs.values()].some((r) => /gstatic|googleapis/.test(r.url)));
  const homeIds = new Set(reqs.keys());

  log(`-- ${vpName}: first practice (#/practice/water) from home, same cache`);
  await page.evaluate(() => { location.hash = '#/practice/water'; });
  const tp = Date.now();
  await page.waitForSelector('[data-cam], .emptystate, [class*=empty]', { timeout: 30000 }).catch(() => {});
  await sleep(8000);
  report('practice/water (+8 s)', reqs, homeIds);
  const prac = await page.evaluate(() => ({ h: document.body.innerText.replace(/\s+/g, ' ').slice(0, 220), pill: document.querySelector('[data-pilltext]')?.innerText, start: !!document.querySelector('[data-act=start]') }));
  log('   screen says:', JSON.stringify(prac));
  await shot(page, `weight-${vpName}-practice`);
  const pracIds = new Set(reqs.keys());

  log(`-- ${vpName}: record page (loads the hand finder when the camera starts), #/record/water`);
  await page.evaluate(() => { location.hash = '#/record/water'; });
  await sleep(9000);
  report('record/water (+9 s)', reqs, pracIds);
  const rec = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 260));
  log('   screen says:', rec);
  await shot(page, `weight-${vpName}-record`);
  const recIds = new Set(reqs.keys());

  log(`-- ${vpName}: interpret (reads signs), #/interpret`);
  await page.evaluate(() => { location.hash = '#/interpret'; });
  await sleep(9000);
  report('interpret (+9 s)', reqs, recIds);
  log('   screen says:', await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 260)));
  log(`   TOTAL this session: ${MB(total(reqs))}`);
  log('   errors:', JSON.stringify(ctx.errors.filter((e) => !/favicon/.test(e.url) && e.kind !== 'requestfailed').slice(0, 8)));
  await ctx.close();
}

// ---- Fast 3G, phone, fresh profile
log('\n===== Fast 3G (latency 562 ms, 1.44 Mbps down), phone, fresh profile');
{
  const ctx = await open(browser, PHONE);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', FAST3G);
  const reqs = await track(page, cdp);
  const t0 = Date.now();
  await page.goto(BASE, { waitUntil: 'commit' });
  const marks = {};
  const t = async (name, fn, timeout = 120000) => { try { await fn(); marks[name] = Date.now() - t0; } catch { marks[name] = 'not within ' + timeout; } };
  await t('first paint of anything (body text)', () => page.waitForFunction(() => document.body && document.body.innerText.trim().length > 0, null, { timeout: 120000 }));
  await t('h1 "Learn" shown', () => page.waitForSelector('h1', { timeout: 120000 }));
  await t('Start button shown and tappable', () => page.locator('a.btn.pri:visible').first().waitFor({ state: 'visible', timeout: 120000 }));
  await t('hero poster image decoded', () => page.waitForFunction(() => [...document.images].filter((i) => i.getBoundingClientRect().width > 3).every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 120000 }));
  await t('load event', () => page.waitForLoadState('load', { timeout: 120000 }));
  log('   home on Fast 3G (ms since navigation):', JSON.stringify(marks));
  await shot(page, 'weight-3g-home');
  await sleep(3000);
  log('   bytes by then:', MB(total(reqs)), ' requests:', reqs.size);
  // first lesson screen: clip appears
  const t1 = Date.now();
  await page.evaluate(() => { location.hash = '#/lesson/l1/0'; });
  await page.waitForSelector('video', { timeout: 120000 });
  const tv = Date.now() - t1;
  const vReady = await page.evaluate(() => new Promise((res) => { const v = document.querySelector('video'); if (v.readyState >= 3) return res(0); const s = performance.now(); v.addEventListener('canplay', () => res(Math.round(performance.now() - s)), { once: true }); setTimeout(() => res(-1), 60000); }));
  log(`   lesson 1 first clip: video element after ${tv} ms, can play ${vReady === -1 ? 'NOT within 60 s' : vReady + ' ms later'}`);
  await shot(page, 'weight-3g-lesson');
  // camera check ready
  const t2 = Date.now();
  const before = new Set(reqs.keys());
  await page.evaluate(() => { location.hash = '#/practice/water'; });
  let ready = 'not within 120 s';
  try { await page.waitForSelector('[data-act=start]:not([disabled]), [data-result=not-ready], [data-problem]', { timeout: 120000 }); ready = (Date.now() - t2) + ' ms'; } catch { /* keep */ }
  log('   practice/water: screen settled (Start enabled, or not-ready/problem) after', ready);
  log('   screen says:', await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 200)));
  report('practice on Fast 3G', reqs, before);
  await shot(page, 'weight-3g-practice');
  // record page: it does load the hand finder
  const t3 = Date.now();
  const before2 = new Set(reqs.keys());
  await page.evaluate(() => { location.hash = '#/record/water'; });
  let ready2 = 'not within 150 s';
  await page.waitForFunction(() => /^Record/m.test(document.body.innerText), null, { timeout: 30000 }).catch(() => {});
  try { await page.waitForFunction(() => { const p = document.querySelector('[data-pilltext]')?.innerText || ''; return p && !/Starting/i.test(p); }, null, { timeout: 150000 }); ready2 = (Date.now() - t3) + ' ms (pill: ' + (await page.evaluate(() => document.querySelector('[data-pilltext]')?.innerText)) + ')'; } catch { /* keep */ }
  log('   record/water camera ready after', ready2, '|', await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 200)));
  report('record on Fast 3G', reqs, before2);
  await shot(page, 'weight-3g-record');
  await ctx.close();
}
await browser.close();
