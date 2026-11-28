// T1 journey A: brand-new learner on a phone does lesson 1 fully, wrong answers on purpose, reload on Lesson done.
import { launch, newPage, BASE, PHONE, shot, text, store, sideways, clipState, clipped, hashOf } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, PHONE);
const out = (...a) => console.log(...a);
await page.goto(BASE); await page.waitForSelector("h2");
out("HOME TEXT:", await text(page));
out("HOME sideways:", await sideways(page), "clipped:", JSON.stringify(await clipped(page)));
out("storage on open:", JSON.stringify(await store(page)));
await shot(page, "a01-home-phone");
await page.screenshot({ path: "docs/qa/shots-T1/a01-home-phone-full.png", fullPage: true });
await page.locator("a.btn.pri:visible", { hasText: "Start" }).click();
for (let i = 0; i < 5; i++) {
  await page.waitForSelector("h1.word");
  const word = await page.locator("h1.word").innerText();
  const st = await clipState(page);
  out(`WATCH ${i + 1}: ${word} url=${hashOf(page)} clip=`, JSON.stringify(st), "sideways", await sideways(page));
  out("  text:", await text(page));
  out("  clipped:", JSON.stringify(await clipped(page)));
  await shot(page, `a02-watch-${i + 1}-${word}`);
  await page.locator("[data-slow]").click();
  const slow = await page.evaluate(() => ({ rate: document.querySelector("video").playbackRate, pressed: document.querySelector("[data-slow]").getAttribute("aria-pressed") }));
  await page.locator("[data-replay]").click(); await page.waitForTimeout(400);
  const rp = await clipState(page);
  out("  slow:", JSON.stringify(slow), "after replay:", JSON.stringify(rp));
  await page.locator("[data-slow]").click();
  const foot = await page.locator(".ffoot").innerText();
  out("  foot:", foot.replace(/\n/g, " | "));
  if (i === 0) {
    const cam = page.locator(".ffoot a.btn.pri", { hasText: "camera" });
    if (await cam.count()) {
      await cam.click(); await page.waitForTimeout(2500);
      out("  CAMERA PAGE url:", hashOf(page), "text:", await text(page));
      await shot(page, "a03-camera-page");
      out("  camera sideways", await sideways(page));
      await page.goBack(); await page.waitForTimeout(500);
      out("  after back from camera url:", hashOf(page), "h1:", await page.locator("h1").first().innerText());
    }
  }
  const go = page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ });
  await go.first().click();
}
const wrongPlan = [true, false, true, false, false];
for (let q = 0; q < 5; q++) {
  await page.waitForSelector("button.ans");
  const lab = await page.locator(".label").first().innerText();
  const st = await clipState(page);
  out(`QUIZ ${lab}: url=${hashOf(page)} clip=`, JSON.stringify(st));
  out("  tiles:", (await page.locator("button.ans").allInnerTexts()).map((t) => t.replace(/\n/g, "/")).join(" ; "));
  out("  focus on:", await page.evaluate(() => document.activeElement?.tagName + "." + document.activeElement?.className));
  await shot(page, `a04-quiz-${q + 1}-before`);
  const clipSrc = st.src.replace(".mp4", "");
  const tiles = page.locator("button.ans");
  const n = await tiles.count();
  let pick = 0; let which = "";
  for (let k = 0; k < n; k++) { const dw = await tiles.nth(k).getAttribute("data-answer"); if ((dw === clipSrc) !== wrongPlan[q]) { pick = k; which = dw; break; } }
  await tiles.nth(pick).click(); await page.waitForTimeout(300);
  out(`  picked ${which} (wrong=${wrongPlan[q]}) ->`, (await page.locator(".ffoot").innerText()).replace(/\n/g, " | "), "| right tiles:", await page.locator("button.ans.right").count(), "wrong tiles:", await page.locator("button.ans.wrong").count(), "disabled:", await page.locator("button.ans:disabled").count());
  await shot(page, `a05-quiz-${q + 1}-answered`);
  if (q === 1) {
    await page.goBack(); await page.waitForTimeout(500);
    out("  BACK mid-quiz ->", hashOf(page), "|", (await text(page)).slice(0, 160));
    await page.goForward(); await page.waitForTimeout(500);
    out("  FORWARD ->", hashOf(page), "| answered state kept:", await page.locator("button.ans:disabled").count());
  }
  await page.locator(".ffoot a.btn", { hasText: "Continue" }).click();
}
await page.waitForSelector("h1:has-text('Lesson done')");
await page.waitForTimeout(400);
out("DONE url:", hashOf(page), "text:", await text(page));
out("DONE sideways", await sideways(page), "clipped", JSON.stringify(await clipped(page)));
out("focus on:", await page.evaluate(() => document.activeElement?.tagName + " " + (document.activeElement?.textContent || "").slice(0, 30)));
await shot(page, "a06-done");
await page.screenshot({ path: "docs/qa/shots-T1/a06-done-full.png", fullPage: true });
out("storage after done:", JSON.stringify(await store(page)));
await page.reload(); await page.waitForTimeout(800);
out("after reload url:", hashOf(page), "storage:", JSON.stringify(await store(page)));
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
