// T2: reproduce the "leave while the camera is still starting" leak. Different leave delays, count live tracks 8 s later.
import { launch, open, go, shot, live, text, check, results } from "./T2-lib.mjs";

const browser = await launch();
for (const view of ["phone", "laptop"]) {
  for (const [page_, hash] of [["practice", "#/practice/hello?next=%23%2Flesson%2Fl1%2F1"], ["record", "#/record/water"], ["interpret", "#/interpret"], ["facetoface", "#/facetoface"]]) {
    for (const delay of [0, 150, 400, 900, 1800]) {
      const tag = `${view}-${page_}-leave-after-${delay}ms`;
      const { ctx, page, log } = await open(browser, { view, fakeTemplates: true });
      await go(page, "#/", 1200); // app already loaded, as a real user navigating inside the app
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.waitForTimeout(delay);
      await page.evaluate(() => { location.hash = "#/dictionary"; });
      await page.waitForTimeout(8000);
      const n = await live(page);
      const video = await page.evaluate(() => (window.__live(), window.__tracks().join(",")));
      check(tag, n === 0, `live=${n} tracks=[${video}] errors=${log.errors.length}`);
      await ctx.close();
    }
  }
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
