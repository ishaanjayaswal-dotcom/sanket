// T3 extra: camera permission DENIED, and no camera at all, on the screens that use the camera. Phone 390 and 320.
import { chromium } from '@playwright/test';
import { BASE, shot, sleep, log } from './T3-lib.mjs';

const browser = await chromium.launch({ channel: 'chrome', args: ['--deny-permission-prompts'] });
for (const [name, vp] of [['390', { width: 390, height: 844 }], ['320', { width: 320, height: 568 }]]) {
  const ctx = await browser.newContext({ viewport: vp, ignoreHTTPSErrors: true, hasTouch: true, permissions: [] });
  const errs = [];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  for (const [id, h] of [['facetoface', '#/facetoface'], ['interpret', '#/interpret'], ['record', '#/record/water'], ['speak', '#/speak']]) {
    await page.goto(BASE + h, { waitUntil: 'load' }); await page.reload({ waitUntil: 'load' }); await sleep(2500);
    const info = await page.evaluate(() => {
      const els = [...document.querySelectorAll('a[href], button, input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
      return {
        small: els.filter((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height) < 44).map((e) => `${(e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 22)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200),
      };
    });
    log(`[${name}] ${id}:`, JSON.stringify(info));
    await shot(page, `denied-${name}-${id}`);
  }
  log(`[${name}] page errors:`, JSON.stringify(errs));
  await ctx.close();
}
await browser.close();
