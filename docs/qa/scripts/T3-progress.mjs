// T3 extra: does landing on the done address (typed, reloaded, back button) fake or double progress? Reads the app's own localStorage key.
import { BASE, PHONE, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const ctx = await open(browser, PHONE);
const page = await ctx.newPage();
const read = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('sanket.v1') || 'null'); } catch { return 'unreadable'; } });
await page.goto(BASE, { waitUntil: 'load' }); await sleep(1200);
log('fresh:', JSON.stringify(await read()));
await page.goto(BASE + '#/lesson/l1/10'); await sleep(1200);
log('after typing the done address with no lesson done:', JSON.stringify(await read()));
await shot(page, 'progress-typed-done');
for (let i = 0; i < 3; i++) { await page.reload({ waitUntil: 'load' }); await sleep(900); }
log('after 3 reloads of the done page:', JSON.stringify(await read()));
await page.goBack(); await sleep(600); await page.goForward(); await sleep(900);
log('after back+forward onto the done page:', JSON.stringify(await read()));
await page.goto(BASE + '#/'); await sleep(1000);
await shot(page, 'progress-home-after');
log('home says:', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 260));
// You page after
await page.goto(BASE + '#/you'); await sleep(1000);
log('you says:', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 220));
// Reset my progress: does it ask first? is it a tap target on phone?
const reset = page.getByRole('button', { name: /reset my progress/i });
log('reset button count:', await reset.count());
if (await reset.count()) {
  const box = await reset.first().boundingBox(); log('reset button box:', JSON.stringify(box));
  page.once('dialog', async (d) => { log('dialog:', d.type(), d.message()); await d.dismiss(); });
  await reset.first().click(); await sleep(800);
  await shot(page, 'progress-reset-click');
  log('after clicking reset once:', JSON.stringify(await read()), '| screen:', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 260));
}
log('errors:', JSON.stringify(ctx.errors.filter((e) => e.kind === 'pageerror' || e.kind === 'console')));
await browser.close();
