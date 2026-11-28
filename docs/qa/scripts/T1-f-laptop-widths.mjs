// T1 journey F: laptop-width screens for the main pages with screenshots, then sideways scroll and cut-off text at 320, 768, 1024 widths.
import { launch, newPage, BASE, LAPTOP, shot, text, sideways, clipped, hashOf, clipState } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, LAPTOP);
const out = (...a) => console.log(...a);
await page.goto(BASE); await page.waitForSelector("h2");
await shot(page, "f01-laptop-home");
out("home clipped:", JSON.stringify((await clipped(page)).filter((x) => !x.includes("<video"))), "sideways", await sideways(page));
await page.locator("a.btn.pri:visible", { hasText: "Start" }).click(); await page.waitForSelector("h1.word");
await page.waitForTimeout(600);
await shot(page, "f02-laptop-watch");
out("watch clip:", JSON.stringify(await clipState(page)));
for (let i = 0; i < 5; i++) await page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ }).first().click().then(() => page.waitForTimeout(350));
await page.waitForSelector("button.ans"); await page.waitForTimeout(500);
await shot(page, "f03-laptop-quiz");
await page.locator("button.ans").first().click(); await page.waitForTimeout(300);
await shot(page, "f04-laptop-quiz-answered");
out("quiz foot:", (await page.locator(".ffoot").innerText()).replace(/\n/g, " | "));
await page.goto(BASE + "#/complete/l1"); await page.waitForTimeout(500);
await shot(page, "f05-laptop-done-cold");
out("cold Lesson done text:", (await text(page)).slice(0, 260));
for (const [name, hash] of [["dictionary", "#/dictionary"], ["sign-water", "#/sign/water"], ["you", "#/you"], ["limits", "#/limits"], ["interpret", "#/interpret"]]) {
  await page.goto(BASE + hash); await page.waitForTimeout(700);
  await shot(page, `f06-laptop-${name}`);
  out(`${name}: sideways=${await sideways(page)} clipped=${JSON.stringify((await clipped(page)).filter((x) => !x.includes("<video") && !x.includes("class=\"sr\"")))}`);
}
// sidebar nav on laptop
await page.goto(BASE + "#/"); await page.waitForTimeout(500);
for (const n of ["Interpret", "Dictionary", "You", "Learn"]) { await page.locator("aside.side nav a", { hasText: n }).click(); await page.waitForTimeout(500); out(`sidebar ${n} -> ${hashOf(page)} h1=${await page.locator("h1").first().innerText()} on=${await page.locator("aside.side nav a.on").innerText()}`); }
// other widths
for (const w of [320, 360, 768, 1024, 1920]) {
  await page.setViewportSize({ width: w, height: 800 });
  for (const hash of ["#/", "#/lesson/l1/0", "#/lesson/l3/6", "#/complete/l1", "#/dictionary", "#/sign/thank-you", "#/you", "#/limits"]) {
    await page.goto(BASE + hash); await page.waitForTimeout(450);
    const sw = await sideways(page);
    const cl = (await clipped(page)).filter((x) => !x.includes("<video") && !x.includes("class=\"sr\"") && !x.includes("chip"));
    if (sw > 0 || cl.length) out(`W${w} ${hash}: sideways=${sw} ${JSON.stringify(cl)}`);
  }
  await shot(page, `f07-width-${w}`);
  out(`W${w} checked`);
}
await page.setViewportSize({ width: 320, height: 640 });
await page.goto(BASE + "#/lesson/l4/5"); await page.waitForTimeout(600);
await shot(page, "f08-320-quiz");
await page.goto(BASE + "#/lesson/l1/0"); await page.waitForTimeout(600);
await shot(page, "f08-320-watch");
await page.goto(BASE + "#/complete/l1"); await page.waitForTimeout(600);
await shot(page, "f08-320-done");
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
