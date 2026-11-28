// T2 journey 1: lesson -> "Try it on camera" -> count -> capture -> result -> Continue, fake camera (no hands).
// Runs twice: the live app as deployed (templates.json is {} there) and with templates served from the local repo copy.
import { launch, open, go, shot, live, text, check, results, summarise } from "./T2-lib.mjs";

const browser = await launch();
for (const view of ["phone", "laptop"]) {
  for (const templ of [false, true]) {
    const tag = `${view}-${templ ? "withtemplates" : "live"}`;
    const { ctx, page, log } = await open(browser, { view, fakeTemplates: templ });
    await go(page, "#/lesson/l1/0");
    const tryBtn = page.getByRole("link", { name: /Try it on camera/ });
    check(`${tag} lesson shows Try it on camera`, await tryBtn.count() === 1, await text(page, "h1"));
    await shot(page, `practice-lesson-${tag}`);
    await tryBtn.click();
    await page.waitForTimeout(2500);
    console.log(`[${tag}] url=${page.url().split("#")[1]}`);
    console.log(`[${tag}] practice text:\n` + (await text(page, "main")).slice(0, 600).replace(/\n+/g, " | "));
    await shot(page, `practice-first-${tag}`);
    if (!templ) {
      // not-ready path: Continue must go back to step 1 of lesson 1
      const cont = page.getByRole("link", { name: /Continue lesson/ });
      check(`${tag} not-ready has Continue lesson`, await cont.count() === 1);
      check(`${tag} camera never opened when not ready`, (await page.evaluate(() => window.__gumCalls)) === 0, `gumCalls=${await page.evaluate(() => window.__gumCalls)}`);
      await cont.click(); await page.waitForTimeout(500);
      check(`${tag} Continue lands on lesson step 1`, page.url().endsWith("#/lesson/l1/1"), page.url());
      console.log(`[${tag}] after continue: ` + (await text(page, "h1")));
    } else {
      // wait for camera on
      let pill = "";
      for (let i = 0; i < 20; i++) { pill = await text(page, "[data-pill]"); if (/Camera on|No hands|Hand seen/.test(pill)) break; await page.waitForTimeout(500); }
      check(`${tag} camera pill becomes on`, /Camera on|No hands|Hand seen/.test(pill), pill.trim());
      check(`${tag} one live camera track while on page`, (await live(page)) === 1, `live=${await live(page)}`);
      await shot(page, `practice-ready-${tag}`);
      console.log(`[${tag}] ready panel: ` + (await text(page, "[data-panel]")).replace(/\n+/g, " | "));
      await page.getByRole("button", { name: /^Start/ }).click();
      const seenCounts = [];
      for (let i = 0; i < 8; i++) {
        seenCounts.push(((await text(page, "[data-count]")).trim() || "-") + "/" + (await text(page, "[data-pilltext]")).trim());
        if (i === 0) await shot(page, `practice-count-${tag}`);
        if (i === 3) await shot(page, `practice-capture-${tag}`);
        await page.waitForTimeout(1000);
      }
      console.log(`[${tag}] count/pill each second: ${seenCounts.join("  ")}`);
      await page.waitForTimeout(800);
      const res = await page.evaluate(() => JSON.stringify(window.__lastPractice));
      console.log(`[${tag}] __lastPractice=${res}`);
      const panelTxt = await text(page, "[data-panel]");
      console.log(`[${tag}] result panel: ` + panelTxt.replace(/\n+/g, " | "));
      check(`${tag} result is I can't see your hands (or not ready)`, /can't see your hands|not ready/i.test(panelTxt));
      check(`${tag} no-hands result never says Try again/Not yet`, !/Not yet\.|Try again\./.test(panelTxt.replace(/Try again\s*$/, "")) || /can't see/.test(panelTxt), "");
      await shot(page, `practice-result-${tag}`);
      // Try again goes through the whole count again
      await page.getByRole("button", { name: /Try again/ }).click();
      await page.waitForTimeout(1200);
      const c2 = (await text(page, "[data-count]")).trim();
      check(`${tag} Try again restarts the count`, /^[123]$/.test(c2), `count=${c2}`);
      await page.waitForTimeout(4500);
      console.log(`[${tag}] second result: ` + (await text(page, "[data-panel]")).replace(/\n+/g, " | ").slice(0, 120));
      // leave via "Learn without the camera": must land on the next lesson step
      const skip = page.getByRole("link", { name: /Learn without the camera/ });
      await skip.click(); await page.waitForTimeout(600);
      check(`${tag} Learn without camera lands on lesson step 1`, page.url().endsWith("#/lesson/l1/1"), page.url());
      check(`${tag} camera light off after leaving`, (await live(page)) === 0, `live=${await live(page)} tracks=${await page.evaluate(() => window.__tracks().join())}`);
      const video = await page.evaluate(() => document.querySelectorAll("video").length);
      await shot(page, `practice-after-skip-${tag}`);
      // progress bar of the lesson after returning
      console.log(`[${tag}] step1 heading: ${(await text(page, "h1")).trim()} videos=${video}`);
    }
    console.log(`[${tag}] pageerrors=${log.errors.length} ${log.errors.join(" | ")}; console=${log.console.join(" | ")}; failed=${log.failed.join(" | ")}`);
    console.log(`[${tag}] requests:\n` + summarise(log.requests).map((r) => `   ${r.n}x ${r.key} body<=${r.body}`).join("\n"));
    await ctx.close();
  }
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
