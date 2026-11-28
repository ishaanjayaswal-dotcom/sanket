// T3 journey 1: keyboard only on the laptop. Lesson 1 (watch, quiz, done), then the dictionary. Tab, Shift+Tab, Enter, Space only.
import { BASE, LAPTOP, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const ctx = await open(browser, LAPTOP);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'load' });
await sleep(2000);

const describe = () => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { tag: 'BODY' };
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  const name = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.getAttribute('href') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  return { tag: el.tagName, cls: String(el.className).slice(0, 30), name, ring: !!ring, outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: (cs.boxShadow || '').slice(0, 50), inView: r.top >= 0 && r.bottom <= innerHeight && r.width > 0, w: Math.round(r.width), h: Math.round(r.height), disabled: el.disabled || false };
});

async function tabUntil(pred, max = 40, label = '') {
  const seen = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const d = await describe();
    seen.push(d);
    if (!d.ring) log('  NO RING:', JSON.stringify(d));
    if (!d.inView && d.tag !== 'BODY') log('  OFFSCREEN:', JSON.stringify(d));
    if (await pred(d)) return { d, seen };
  }
  log('  !! never reached', label, 'after', max, 'tabs. Stops:', seen.map((s) => `${s.tag}:${s.name}`).join(' | '));
  return { d: null, seen };
}

log('== home: tab order');
const h = await tabUntil(async (d) => /^(Start|Continue)/i.test(d.name) && d.tag === 'A', 40, 'Start button');
log('home stops:', h.seen.map((s) => `${s.tag}:${s.name}${s.ring ? '' : '(NORING)'}`).join(' | '));
await shot(page, 'kb-home-focus-start');
if (!h.d) { await browser.close(); process.exit(0); }
await page.keyboard.press('Enter'); await sleep(1500);
log('after Enter url', page.url().replace(BASE, ''), 'active:', JSON.stringify(await describe()));

for (let step = 0; step < 5; step++) {
  log(`== lesson 1 watch step ${step}: url`, page.url().replace(BASE, ''));
  // what does the first Tab land on? list stops until the next-step control
  const r = await tabUntil(async (d) => d.tag === 'A' && /(Next sign|Quick check|Try it on camera|can't use my camera)/i.test(d.name), 30, 'watch controls');
  log('  stops:', r.seen.map((s) => `${s.tag}:${s.name}${s.ring ? '' : '(NORING)'}`).join(' | '));
  if (step === 0) await shot(page, 'kb-watch-focus');
  // Space on the Slow / replay button if present
  const slow = page.getByRole('button', { name: /slow/i }).first();
  if (await slow.count()) { await slow.focus(); await page.keyboard.press('Space'); await sleep(300); log('  Slow pressed with Space: aria-pressed =', await slow.getAttribute('aria-pressed')); }
  // choose the "I can't use my camera" link if there else Next sign
  const skip = page.getByRole('link', { name: /can't use my camera/i });
  const nxt = page.getByRole('link', { name: /Next sign|Quick check/i });
  const target = (await skip.count()) ? skip : nxt;
  await target.first().focus();
  await page.keyboard.press('Enter'); await sleep(900);
  log('  ->', page.url().replace(BASE, ''), 'h1 focused?', await page.evaluate(() => document.activeElement?.tagName + ':' + (document.activeElement?.innerText || '').slice(0, 30)));
}

log('== quiz');
for (let q = 0; q < 5; q++) {
  log(`  quiz q${q} url`, page.url().replace(BASE, ''));
  const r = await tabUntil(async (d) => d.cls.includes('ans'), 20, 'answer tile');
  log('  stops:', r.seen.map((s) => `${s.tag}:${s.name}${s.ring ? '' : '(NORING)'}`).join(' | '));
  if (q === 0) await shot(page, 'kb-quiz-focus-tile');
  await page.keyboard.press(q % 2 ? 'Enter' : 'Space'); await sleep(500);
  const status = await page.evaluate(() => document.querySelector('[role=status]')?.innerText || null);
  log('  after answer: status =', status, '| active =', JSON.stringify(await describe()));
  if (q === 0) await shot(page, 'kb-quiz-after-answer');
  // is the Continue link reachable with the next Tab?
  const c = await tabUntil(async (d) => d.tag === 'A' && /Continue/i.test(d.name), 12, 'Continue');
  if (!c.d) { log('  Continue not reachable by keyboard'); break; }
  await page.keyboard.press('Enter'); await sleep(900);
}
log('== done screen url', page.url().replace(BASE, ''));
await shot(page, 'kb-done');
const done = await tabUntil(async (d) => d.tag === 'A' && /(Next|Dictionary|Practise|Home|Learn)/i.test(d.name), 15, 'done actions');
log('  done stops:', done.seen.map((s) => `${s.tag}:${s.name}${s.ring ? '' : '(NORING)'}`).join(' | '));

log('== dictionary via keyboard');
await page.goto(BASE + '#/', { waitUntil: 'load' }); await sleep(1200);
const nav = await tabUntil(async (d) => d.tag === 'A' && /^Dictionary/i.test(d.name), 15, 'Dictionary nav');
await page.keyboard.press('Enter'); await sleep(1200);
log('  url', page.url().replace(BASE, ''));
const field = await tabUntil(async (d) => d.tag === 'INPUT', 15, 'search field');
await page.keyboard.type('wat'); await sleep(400);
log('  typed wat ->', await page.evaluate(() => document.querySelector('[data-count]')?.innerText + ' | ' + [...document.querySelectorAll('.signcard, [class*=card] h3, .cards3 > *')].length));
await shot(page, 'kb-dict-search');
// Clear and go to chips
await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await sleep(300);
const chip = await tabUntil(async (d) => d.cls.includes('chip'), 5, 'chip');
await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
const d3 = await describe(); log('  on chip', JSON.stringify(d3));
await page.keyboard.press('Space'); await sleep(400);
log('  after Space on chip: count =', await page.evaluate(() => document.querySelector('[data-count]')?.innerText), 'pressed =', await page.evaluate(() => document.activeElement.getAttribute('aria-pressed')));
await shot(page, 'kb-dict-chip');
// Tab to first sign card and open it
const card = await tabUntil(async (d) => d.tag === 'A' && !/(Learn|Interpret|Dictionary|You|How it works|Sanket)/.test(d.name), 15, 'sign card');
await page.keyboard.press('Enter'); await sleep(1200);
log('  opened', page.url().replace(BASE, ''), 'h1 focused:', await page.evaluate(() => document.activeElement?.tagName));
await shot(page, 'kb-sign-opened');
// Back: can we leave sign page by keyboard?
const back = await tabUntil(async (d) => /back/i.test(d.name) || d.tag === 'A', 6, 'any link');
// Space on the player's Play (video)
const vids = await page.evaluate(() => [...document.querySelectorAll('video')].map((v) => ({ controls: v.controls, paused: v.paused, muted: v.muted, tabindex: v.getAttribute('tabindex') })));
log('  videos', JSON.stringify(vids));
// Escape from modals?
log('errors:', JSON.stringify(ctx.errors.filter((e) => !/favicon/.test(e.url) && e.kind !== 'requestfailed').slice(0, 10)));
await browser.close();
