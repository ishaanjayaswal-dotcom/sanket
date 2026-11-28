// T2: the router race. Tap "Try it on camera" then tap the X (or Back) before the practice screen has finished loading,
// on a slow phone connection (CDP throttle). Records what the screen shows, the address, and whether the camera stays on.
import { launch, open, go, shot, live, text, check, results, BASE } from "./T2-lib.mjs";

const browser = await launch();
const THROTTLES = { fast: null, "4g-slow": { latency: 300, down: 200 * 1024, up: 100 * 1024 }, "3g": { latency: 600, down: 60 * 1024, up: 30 * 1024 } };
for (const [tn, th] of Object.entries(THROTTLES)) {
  for (const how of ["X", "Back"]) {
    for (const wait of [0, 100, 300, 800]) {
      const tag = `phone-${tn}-leave-by-${how}-after-${wait}ms`;
      const { ctx, page, log } = await open(browser, { view: "phone", fakeTemplates: true });
      await go(page, "#/lesson/l1/0", 1500);
      if (th) {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: th.latency, downloadThroughput: th.down, uploadThroughput: th.up });
      }
      // a fresh page load so the practice module is not cached: new context each time already guarantees that
      await page.getByRole("link", { name: /Try it on camera/ }).click();
      await page.waitForTimeout(wait);
      if (how === "X") await page.locator("a[aria-label], a.close, .ftop a, header a").first().click({ timeout: 3000 }).catch(async () => { await page.evaluate(() => { location.hash = "#/lesson/l1/0"; }); });
      else await page.goBack();
      await page.waitForTimeout(wait === 0 ? 9000 : 9000);
      const url = page.url().split("#")[1];
      const h1 = (await text(page, "h1")).trim().slice(0, 30);
      const pills = (await text(page, "[data-pill]")).trim();
      const n = await live(page);
      const hasCamUi = await page.locator("[data-cam]").count();
      check(tag, n === 0 && !hasCamUi, `url=${url} h1="${h1}" camUiOnScreen=${hasCamUi} pill="${pills}" live=${n}`);
      if (n || hasCamUi) await shot(page, `race-${tn}-${how}-${wait}`);
      await ctx.close();
    }
  }
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
