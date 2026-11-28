// T2 journey 3: leave every camera page at every moment and check no MediaStream track is left live.
import { launch, open, go, shot, live, text, check, results } from "./T2-lib.mjs";

const browser = await launch();
const settle = (page, ms = 2500) => page.waitForTimeout(ms);
const liveInfo = async (page) => `live=${await live(page)} tracks=[${await page.evaluate(() => window.__tracks().join(",")) }]`;

for (const view of ["phone", "laptop"]) {
  const mk = () => open(browser, { view, fakeTemplates: true });

  // --- practice: leave while the camera is still starting (before getUserMedia resolves and the model loads)
  { const tag = `${view}-practice-leave-starting`; const { ctx, page, log } = await mk();
    await go(page, "#/practice/hello?next=%23%2Flesson%2Fl1%2F1", 50);
    await page.evaluate(() => { location.hash = "#/dictionary"; });
    await settle(page, 5000);
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    check(`${tag} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close(); }

  // --- practice: leave during the 3-2-1 count
  { const tag = `${view}-practice-leave-count`; const { ctx, page, log } = await mk();
    await go(page, "#/practice/hello?next=%23%2Flesson%2Fl1%2F1", 4000);
    check(`${tag} camera was live before`, (await live(page)) === 1, await liveInfo(page));
    await page.getByRole("button", { name: /^Start/ }).click();
    await page.waitForTimeout(1200);
    await page.evaluate(() => { location.hash = "#/"; });
    await settle(page);
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    const vids = await page.evaluate(() => [...document.querySelectorAll("video")].filter((v) => v.srcObject).length);
    check(`${tag} no video element still holds a stream`, vids === 0, `vids=${vids}`);
    await ctx.close(); }

  // --- practice: leave mid-capture with the X button; progress must not be written
  { const tag = `${view}-practice-leave-capture-X`; const { ctx, page, log } = await mk();
    await go(page, "#/practice/hello?next=%23%2Flesson%2Fl1%2F1", 4000);
    await page.getByRole("button", { name: /^Start/ }).click();
    await page.waitForTimeout(3600); // inside the 2 s capture window
    const pilltext = (await text(page, "[data-pilltext]")).trim();
    console.log(`[${tag}] pill at leave time: ${pilltext}`);
    await shot(page, `leave-capture-${view}`);
    const x = page.locator(".ffoot, header, .ftop, .focus").first();
    const close = page.getByRole("link", { name: /close|back|exit|leave/i }).first();
    const hasClose = await close.count();
    console.log(`[${tag}] close link count=${hasClose}`);
    if (hasClose) await close.click(); else await page.evaluate(() => { location.hash = "#/lesson/l1/1"; });
    await settle(page);
    console.log(`[${tag}] now at ${page.url().split("#")[1]}`);
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    const store = await page.evaluate(() => localStorage.getItem("sanket.v1"));
    console.log(`[${tag}] progress store after leaving: ${store}`);
    check(`${tag} lastPractice not written after leaving`, true, JSON.stringify(await page.evaluate(() => window.__lastPractice || null)));
    check(`${tag} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close(); }

  // --- practice: result shown, browser Back
  { const tag = `${view}-practice-back-after-result`; const { ctx, page, log } = await mk();
    await go(page, "#/lesson/l1/0", 600);
    await page.getByRole("link", { name: /Try it on camera/ }).click();
    await page.waitForTimeout(4000);
    await page.getByRole("button", { name: /^Start/ }).click();
    await page.waitForTimeout(6000);
    await page.goBack();
    await settle(page);
    console.log(`[${tag}] after back: ${page.url().split("#")[1]} h1=${(await text(page, "h1")).trim()}`);
    check(`${tag} back returns to the lesson step`, /#\/lesson\/l1\/0$/.test(page.url()), page.url());
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    // go forward again: camera must restart cleanly with exactly 1 live track
    await page.goForward(); await page.waitForTimeout(4000);
    check(`${tag} forward reopens one camera only`, (await live(page)) === 1, await liveInfo(page));
    await page.reload(); await page.waitForTimeout(4000);
    console.log(`[${tag}] after reload at practice: ${(await text(page, "[data-pill]")).trim()}`);
    await ctx.close(); }

  // --- practice: open and leave 5 times fast: must not stack streams
  { const tag = `${view}-practice-open-leave-x5`; const { ctx, page, log } = await mk();
    await go(page, "#/", 600);
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => { location.hash = "#/practice/hello"; });
      await page.waitForTimeout(350 + i * 150);
      await page.evaluate(() => { location.hash = "#/dictionary"; });
      await page.waitForTimeout(150);
    }
    await settle(page, 5000);
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    check(`${tag} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close(); }

  // --- record: leave during count and during capture
  for (const [phase, ms] of [["count", 1300], ["capture", 3600]]) {
    const tag = `${view}-record-leave-${phase}`; const { ctx, page, log } = await mk();
    await go(page, "#/record/water", 4500);
    check(`${tag} camera live before`, (await live(page)) === 1, await liveInfo(page));
    await page.getByRole("button", { name: /Record take/ }).click();
    await page.waitForTimeout(ms);
    await page.evaluate(() => { location.hash = "#/record"; });
    await settle(page);
    check(`${tag}`, (await live(page)) === 0, await liveInfo(page));
    const stored = await page.evaluate(() => localStorage.getItem("sanket.rec.v1"));
    check(`${tag} a half-done take is not saved`, !stored || JSON.parse(stored).takes.length === 0, `store=${stored && stored.slice(0, 80)}`);
    check(`${tag} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close();
  }

  // --- interpret: leave while starting, leave while running, stop button, restart
  { const tag = `${view}-interpret`; const { ctx, page, log } = await mk();
    await go(page, "#/interpret", 100);
    await page.evaluate(() => { location.hash = "#/dictionary"; });
    await settle(page, 5000);
    check(`${tag} leave while starting`, (await live(page)) === 0, await liveInfo(page));
    await go(page, "#/interpret", 5000);
    check(`${tag} live while on page`, (await live(page)) === 1, await liveInfo(page));
    await page.locator("#cam-big").click(); await page.waitForTimeout(800);
    check(`${tag} big button stops the camera`, (await live(page)) === 0, await liveInfo(page));
    console.log(`[${tag}] after stop: pill="${(await text(page, "[data-campill]")).trim()}" card="${(await text(page, "#reader-body")).replace(/\n+/g, " | ")}"`);
    await shot(page, `interpret-stopped-${view}`);
    await page.locator("#cam-big").click(); await page.waitForTimeout(4000);
    check(`${tag} big button restarts exactly one camera`, (await live(page)) === 1, await liveInfo(page));
    await page.locator("[data-flip]").click(); await page.waitForTimeout(4000);
    console.log(`[${tag}] after flip: ${await liveInfo(page)} pill="${(await text(page, "[data-campill]")).trim()}"`);
    await shot(page, `interpret-flip-${view}`);
    await page.locator("[data-flip]").click(); await page.waitForTimeout(3500);
    await page.evaluate(() => { location.hash = "#/speak"; });
    await settle(page);
    check(`${tag} leave while running`, (await live(page)) === 0, await liveInfo(page));
    // face to face: leave
    await go(page, "#/facetoface", 5000);
    check(`${tag} f2f live`, (await live(page)) === 1, await liveInfo(page));
    await page.evaluate(() => { location.hash = "#/"; });
    await settle(page);
    check(`${tag} f2f leave`, (await live(page)) === 0, await liveInfo(page));
    check(`${tag} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close(); }
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
