// T1: screenshots of the two sideways-scroll findings (You at 320 wide, sign page at 768 wide) and Lesson done at 320.
import { launch, newPage, BASE, shot, sideways } from "./T1-lib.mjs";
const b = await launch();
const { page } = await newPage(b, { width: 320, height: 640 });
const out = (...a) => console.log(...a);
await page.goto(BASE); await page.evaluate(() => localStorage.setItem("sanket.v1", JSON.stringify({ streak: { count: 1, last: "2026-11-28" }, learned: ["hello"], results: {}, minutes: { "2026-11-28": 2 } })));
await page.goto(BASE + "#/you"); await page.waitForTimeout(700);
out("320 you sideways", await sideways(page), "widest:", await page.evaluate(() => [...document.querySelectorAll("body *")].map((e) => [Math.round(e.getBoundingClientRect().right), e.tagName + "." + e.className]).sort((a, b) => b[0] - a[0]).slice(0, 4).join(" ; ")));
await shot(page, "g01-you-320");
await page.screenshot({ path: "docs/qa/shots-T1/g01-you-320-full.png", fullPage: true });
await page.goto(BASE + "#/complete/l1"); await page.waitForTimeout(700);
await shot(page, "g02-done-320");
await page.setViewportSize({ width: 768, height: 1024 });
for (const [n, h] of [["sign-thank-you", "#/sign/thank-you"], ["dictionary", "#/dictionary"]]) {
  await page.goto(BASE + h); await page.waitForTimeout(700);
  out(`768 ${n} sideways`, await sideways(page), "widest:", await page.evaluate(() => [...document.querySelectorAll("body *")].map((e) => [Math.round(e.getBoundingClientRect().right), e.tagName + "." + e.className]).sort((a, b) => b[0] - a[0]).slice(0, 4).join(" ; ")));
  await shot(page, `g03-768-${n}`);
}
await b.close();
