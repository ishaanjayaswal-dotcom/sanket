// T3 extra: "Reset my progress" with real progress: is there a confirmation before data is wiped? Is a stray tap safe?
import { BASE, PHONE, launch, open, shot, sleep, log } from './T3-lib.mjs';

const browser = await launch();
const ctx = await open(browser, PHONE);
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'load' }); await sleep(800);
await page.evaluate(() => localStorage.setItem('sanket.v1', JSON.stringify({ streak: { count: 3, last: new Date().toISOString().slice(0, 10) }, learned: ['hello', 'thank-you', 'please'], results: { hello: { band: 'got', at: new Date().toISOString() } }, minutes: {} })));
await page.goto(BASE + '#/you'); await page.reload({ waitUntil: 'load' }); await sleep(1200);
log('you before:', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 200));
let dialogs = [];
page.on('dialog', async (d) => { dialogs.push(d.type() + ': ' + d.message()); await d.dismiss(); });
const reset = page.getByRole('button', { name: /reset my progress/i });
await reset.first().scrollIntoViewIfNeeded();
await shot(page, 'reset-before');
await reset.first().click(); await sleep(900);
log('native dialogs:', JSON.stringify(dialogs));
log('stored after ONE tap:', await page.evaluate(() => localStorage.getItem('sanket.v1')));
log('screen after ONE tap:', (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(0, 320));
await shot(page, 'reset-after-one-tap');
await browser.close();
