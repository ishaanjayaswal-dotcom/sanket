// T2: what is the one non-GET request (POST odml.pa.googleapis.com/v1/log) seen in the reader run on the live build?
// Reproduces the same flow (interpret ~30 s, then face to face, then leave), captures size and the readable head of the body.
// Reads the request only; the script sends nothing of its own.
import { launch, open, go } from "./T2-lib.mjs";

const browser = await launch();
for (const view of ["laptop", "phone"]) {
  const { ctx, page } = await open(browser, { view });
  const posts = [];
  const t0 = Date.now();
  page.on("request", (r) => { if (r.method() !== "GET") posts.push({ at: Math.round((Date.now() - t0) / 1000), route: (page.url().split("#")[1] || ""), m: r.method(), url: r.url(), ct: r.headers()["content-type"], len: r.postDataBuffer() ? r.postDataBuffer().length : 0, head: (r.postData() || "").slice(0, 400).replace(/[^\x20-\x7e]/g, ".") }); });
  await go(page, "#/interpret", 500);
  await page.waitForTimeout(30000);
  await page.evaluate(() => { location.hash = "#/facetoface"; });
  await page.waitForTimeout(10000);
  await page.evaluate(() => { location.hash = "#/dictionary"; });
  await page.waitForTimeout(8000);
  console.log(`[${view}] non-GET requests: ${posts.length}`);
  for (const p of posts) console.log(`   t=${p.at}s on ${p.route}: ${p.m} ${p.url} content-type=${p.ct} bytes=${p.len} head="${p.head}"`);
  await ctx.close();
}
await browser.close();
