// T3 journeys 5 and 7: small and landscape phones (cut off, overlap, sideways scroll), tap targets, contrast, names.
import { BASE, PHONE, LAPTOP, launch, open, shot, sleep, log } from './T3-lib.mjs';

const SCREENS = [
  ['home', '#/'], ['watch', '#/lesson/l1/0'], ['quiz', '#/lesson/l1/5'], ['done', '#/lesson/l1/10'], ['practice', '#/practice/hello'],
  ['dictionary', '#/dictionary'], ['sign', '#/sign/water'], ['you', '#/you'], ['limits', '#/limits'], ['speak', '#/speak'],
  ['interpret', '#/interpret'], ['facetoface', '#/facetoface'], ['record', '#/record/water'],
];
const browser = await launch();

/** Run inside the page. */
const audit = () => {
  const out = { sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, cut: [], overlap: [], small: [], unnamed: [], contrast: [] };
  const vw = innerWidth;
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const label = (el) => (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || el.getAttribute('alt') || '').replace(/\s+/g, ' ').trim();
  const nameOf = (el) => {
    let n = el.getAttribute('aria-label') || '';
    if (!n && el.getAttribute('aria-labelledby')) n = el.getAttribute('aria-labelledby').split(' ').map((id) => document.getElementById(id)?.innerText || '').join(' ');
    if (!n) n = (el.innerText || '').trim();
    if (!n) n = el.getAttribute('title') || el.getAttribute('placeholder') || '';
    if (!n) n = [...el.querySelectorAll('img')].map((i) => i.alt).join('').trim() || (el.querySelector('svg title')?.textContent || '');
    if (!n && el.tagName === 'INPUT' && el.id) n = document.querySelector(`label[for="${el.id}"]`)?.innerText || '';
    return n.trim();
  };
  const interactive = [...document.querySelectorAll('a[href], button, input, select, textarea, [role=button], [role=link], [tabindex]:not([tabindex="-1"]), summary')].filter(vis);
  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    if (Math.min(r.width, r.height) < 44) out.small.push(`${el.tagName.toLowerCase()} "${label(el).slice(0, 28)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (!nameOf(el)) out.unnamed.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 25)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (r.right > vw + 1 || r.left < -1) out.cut.push(`${el.tagName.toLowerCase()} "${label(el).slice(0, 24)}" left ${Math.round(r.left)} right ${Math.round(r.right)} (width ${vw})`);
  }
  for (const img of [...document.images].filter(vis)) { if (!img.hasAttribute('alt')) out.unnamed.push(`img no alt attr ${img.getAttribute('src')?.slice(-30)}`); }
  for (const v of [...document.querySelectorAll('video')].filter(vis)) { if (!v.getAttribute('aria-label') && !v.getAttribute('title')) out.unnamed.push(`video no label ${v.getAttribute('src')?.slice(-24)}`); }
  for (const c of [...document.querySelectorAll('canvas')].filter(vis)) { if (!c.getAttribute('aria-label') && c.getAttribute('aria-hidden') !== 'true') out.unnamed.push('canvas unlabeled'); }
  // text clipped by its own box
  for (const el of document.querySelectorAll('h1,h2,h3,p,b,span,small,div,a,button,label')) {
    if (!vis(el) || el.children.length > 3) continue;
    const t = (el.innerText || '').trim();
    if (!t || t.length < 2) continue;
    const cs = getComputedStyle(el);
    if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden') && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2) out.cut.push(`text clipped "${t.slice(0, 30)}" scroll ${el.scrollWidth} > client ${el.clientWidth}`);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 2) out.cut.push(`ellipsis "${t.slice(0, 30)}"`);
  }
  // fixed bars covering content: the last in-flow interactive element after scrolling to the bottom
  const fixed = [...document.querySelectorAll('*')].filter((e) => { const p = getComputedStyle(e).position; return (p === 'fixed' || p === 'sticky') && vis(e); }).map((e) => ({ e, r: e.getBoundingClientRect() }));
  window.scrollTo(0, document.documentElement.scrollHeight);
  for (const el of interactive) {
    const r = el.getBoundingClientRect();
    if (r.bottom <= 0 || r.top >= innerHeight) continue;
    for (const f of fixed) {
      if (f.e.contains(el) || el.contains(f.e)) continue;
      const fr = f.e.getBoundingClientRect();
      const ix = Math.max(0, Math.min(r.right, fr.right) - Math.max(r.left, fr.left));
      const iy = Math.max(0, Math.min(r.bottom, fr.bottom) - Math.max(r.top, fr.top));
      if (ix * iy > 0.25 * r.width * r.height) out.overlap.push(`${el.tagName.toLowerCase()} "${label(el).slice(0, 24)}" under fixed ${f.e.className.toString().slice(0, 20)} (${Math.round(ix * iy)} px²)`);
    }
  }
  window.scrollTo(0, 0);
  // contrast
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[,/ ]+/).map(Number); return { c: p.slice(0, 3), a: p[3] === undefined ? 1 : p[3] }; };
  const bgOf = (el) => { let cur = el; let acc = [255, 255, 255]; const stack = []; while (cur) { const cs = getComputedStyle(cur); if (cs.backgroundImage !== 'none' && !/gradient/.test(cs.backgroundImage)) return null; const p = parse(cs.backgroundColor); if (p && p.a > 0) { stack.push(p); if (p.a >= 1) break; } cur = cur.parentElement; } for (const p of stack.reverse()) acc = acc.map((v, i) => p.c[i] * p.a + v * (1 - p.a)); return acc; };
  const seen = new Set();
  for (const el of document.querySelectorAll('body *')) {
    if (!vis(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ');
    if (!own) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el); if (!bg) continue;
    const fgc = fg.c.map((v, i) => v * fg.a + bg[i] * (1 - fg.a));
    const L1 = lum(fgc); const L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight, 10) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    if (ratio < need) { const key = `${cs.color}|${bg.map(Math.round)}|${size}`; if (!seen.has(key)) { seen.add(key); out.contrast.push(`${ratio.toFixed(2)}:1 (need ${need}) ${cs.color} on rgb(${bg.map(Math.round)}) ${size}px "${own.slice(0, 30)}"`); } }
    if (size < 12) out.contrast.push(`tiny text ${size}px "${own.slice(0, 24)}"`);
  }
  return out;
};

const agg = { small: {}, unnamed: {}, contrast: {}, cut: {}, overlap: {}, sideways: {} };
async function run(vpName, vp, tag) {
  const ctx = await open(browser, vp);
  const page = await ctx.newPage();
  for (const [name, h] of SCREENS) {
    await page.goto(BASE + h, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await sleep(1600);
    const r = await page.evaluate(audit);
    const s = await shot(page, `${tag}-${vpName}-${name}`);
    if (r.sideways > 0) log(`  [${tag} ${vpName} ${name}] SIDEWAYS SCROLL ${r.sideways}px`);
    for (const k of ['cut', 'overlap', 'small', 'unnamed', 'contrast']) { if (r[k].length) { log(`  [${tag} ${vpName} ${name}] ${k} (${r[k].length}): ${[...new Set(r[k])].slice(0, 8).join(' ;; ')}`); } }
  }
  log(`  [${tag} ${vpName}] page errors:`, JSON.stringify(ctx.errors.filter((e) => e.kind === 'pageerror' || e.kind === 'console').slice(0, 5)));
  await ctx.close();
}

log('== journey 7 at phone 390x844 and laptop 1440x900');
await run('phone', PHONE, 'a11y');
await run('laptop', LAPTOP, 'a11y');
log('== journey 5: 320x568');
await run('small', { width: 320, height: 568 }, 'small');
log('== journey 5: landscape 844x390');
await run('land', { width: 844, height: 390 }, 'land');
await browser.close();
