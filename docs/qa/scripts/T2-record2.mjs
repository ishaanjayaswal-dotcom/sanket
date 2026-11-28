// T2: record page edge cases. (1) switch person in the middle of a take: whose take is it? (2) leave the page in the middle of a
// take (camera stops, nothing half saved). (3) Download with 0-hand takes: does the file still carry them with no warning?
import { launch, open, go, shot, live, text, check, results } from "./T2-lib.mjs";

const browser = await launch();
for (const view of ["phone", "laptop"]) {
  const { ctx, page, log } = await open(browser, { view });
  await go(page, "#/record", 900);
  await page.locator('[data-person="p2"]').click();
  await page.locator('a.chip[href="#/record/water"]').click();
  await page.waitForTimeout(5000);
  await page.locator('[data-act="take"]').click();
  await page.waitForTimeout(1300);
  await page.locator('[data-person="p3"]').click(); // switch person while counting down
  await page.waitForTimeout(500);
  console.log(`[${view}] mid-take after switching to p3: pressed p2=${await page.locator('[data-person="p2"]').getAttribute("aria-pressed")} p3=${await page.locator('[data-person="p3"]').getAttribute("aria-pressed")} count="${(await text(page, "[data-count]")).trim()}"`);
  await shot(page, `record-switch-mid-take-${view}`);
  await page.waitForTimeout(5500);
  const stored = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("sanket.rec.v1") || "{}"); return { person: s.person, takes: (s.takes || []).map((t) => `${t.person}:${t.signId}:${t.take}`) }; });
  console.log(`[${view}] after the take finished: ${JSON.stringify(stored)}; panel="${(await text(page, "[data-panel]")).replace(/\n+/g, " | ").slice(0, 200)}"`);
  await shot(page, `record-switch-after-${view}`);
  check(`${view} take made while p2 was picked stays with p2`, stored.takes.every((t) => t.startsWith("p2:")), JSON.stringify(stored));
  check(`${view} p3 got no take it never recorded`, !stored.takes.some((t) => t.startsWith("p3:")), JSON.stringify(stored));
  // leave mid take
  await page.locator('[data-act="take"]').click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.evaluate(() => { location.hash = "#/dictionary"; });
  await page.waitForTimeout(6000);
  const n = await live(page);
  const after = await page.evaluate(() => (JSON.parse(localStorage.getItem("sanket.rec.v1") || "{}").takes || []).length);
  console.log(`[${view}] left mid take: live=${n} takes in storage=${after}`);
  check(`${view} leaving mid take stops the camera`, n === 0, `live=${n}`);
  check(`${view} page errors`, log.errors.length === 0, log.errors.join("|"));
  await ctx.close();
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
