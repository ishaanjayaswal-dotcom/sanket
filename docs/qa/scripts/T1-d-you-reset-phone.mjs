// T1 journey D: You page with a seeded device state (as a learner who used the camera would have), practise-again list,
// Reset my progress (asks first, keep, then really resets), tab bar taps and focus, the "How the camera check works" page.
import { launch, newPage, BASE, PHONE, shot, text, store, hashOf, sideways, clipped } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, PHONE);
const out = (...a) => console.log(...a);
const seed = { streak: { count: 3, last: "2026-11-28" }, learned: ["hello", "thank-you", "please", "sorry", "yes", "no", "good", "bad", "help", "name", "teacher", "school"], results: { hello: { band: "close", at: "2026-11-28T10:00:00+05:30" }, water: { band: "again", at: "2026-11-28T11:00:00+05:30" }, yes: { band: "got", at: "2026-11-28T12:00:00+05:30" }, no: { band: "got", at: "2026-11-27T12:00:00+05:30" } }, minutes: { "2026-11-28": 7, "2026-11-26": 12, "2026-11-22": 40 } };
await page.goto(BASE); await page.waitForSelector("h2");
await page.evaluate((s) => localStorage.setItem("sanket.v1", JSON.stringify(s)), seed);
await page.reload(); await page.waitForSelector("h2");
out("HOME seeded:", (await text(page)).slice(0, 700));
await shot(page, "d01-home-seeded");
// tap tab bar like a user
for (const name of ["Interpret", "Dictionary", "You", "Learn"]) {
  await page.locator("nav.tabbar a", { hasText: name }).tap(); await page.waitForTimeout(700);
  const f = await page.evaluate(() => ({ el: document.activeElement?.tagName + "." + (document.activeElement?.className || ""), ring: document.activeElement ? getComputedStyle(document.activeElement).outlineStyle + " " + getComputedStyle(document.activeElement).outlineWidth : "" }));
  out(`TAP ${name}: url=${hashOf(page)} h1="${await page.locator("h1").first().innerText()}" focus=${JSON.stringify(f)} sideways=${await sideways(page)}`);
  await shot(page, `d02-tab-${name}`);
}
await page.locator("nav.tabbar a", { hasText: "You" }).tap(); await page.waitForTimeout(600);
out("YOU seeded:", await text(page));
out("YOU stats:", await page.locator(".stat").allInnerTexts().then((a) => a.map((x) => x.replace(/\n/g, " ")).join(" ; ")));
out("YOU sideways", await sideways(page), "clipped", JSON.stringify(await clipped(page)));
await shot(page, "d03-you-seeded");
await page.screenshot({ path: "docs/qa/shots-T1/d03-you-seeded-full.png", fullPage: true });
// practise-again row -> sign page -> back
const rows = await page.locator("section:has-text('Practise again') a.item").allInnerTexts();
out("PRACTISE AGAIN rows:", JSON.stringify(rows.map((r) => r.replace(/\n/g, "/"))));
await page.locator("section:has-text('Practise again') a.item").first().tap(); await page.waitForTimeout(600);
out("sign page url", hashOf(page), "|", (await text(page)).slice(0, 300));
await page.goBack(); await page.waitForTimeout(500);
out("back ->", hashOf(page), "h1:", await page.locator("h1").first().innerText());
// reset flow
out("RESET: asks first?");
await page.locator("[data-reset]").scrollIntoViewIfNeeded();
await page.locator("[data-reset]").tap(); await page.waitForTimeout(300);
out("  after tap, ask visible:", await page.locator("[data-reset-ask]").isVisible(), "| storage untouched:", (await store(page))?.learned?.length, "| focus:", await page.evaluate(() => document.activeElement?.textContent.trim()));
await shot(page, "d04-reset-ask");
out("  ask text:", (await page.locator("[data-reset-ask]").innerText()).replace(/\n/g, " | "));
await page.locator("[data-reset-no]").tap(); await page.waitForTimeout(300);
out("  Keep my progress -> ask hidden:", !(await page.locator("[data-reset-ask]").isVisible()), "learned still", (await store(page))?.learned?.length, "focus:", await page.evaluate(() => document.activeElement?.textContent.trim()));
await page.locator("[data-reset]").tap(); await page.waitForTimeout(300);
// leave and come back while the ask is open
await page.locator("nav.tabbar a", { hasText: "Learn" }).tap(); await page.waitForTimeout(500);
await page.locator("nav.tabbar a", { hasText: "You" }).tap(); await page.waitForTimeout(500);
out("  after leaving and returning, ask open?", await page.locator("[data-reset-ask]").isVisible());
await page.locator("[data-reset]").scrollIntoViewIfNeeded(); await page.locator("[data-reset]").tap(); await page.waitForTimeout(300);
await page.locator("[data-reset-yes]").tap(); await page.waitForTimeout(700);
const after = await store(page);
out("  Yes, reset -> storage:", JSON.stringify(after));
out("  YOU after reset:", (await text(page)).slice(0, 500));
await shot(page, "d05-you-after-reset");
await page.reload(); await page.waitForTimeout(600);
out("  reload still empty:", JSON.stringify(await store(page)));
await page.goto(BASE + "#/"); await page.waitForSelector("h2");
out("  HOME after reset:", (await text(page)).slice(0, 260));
// a lesson page the learner had open, then reset, then back: does the old Lesson done page re-save anything?
out("LIMITS page:");
await page.goto(BASE + "#/limits"); await page.waitForTimeout(600);
out((await text(page)));
await shot(page, "d06-limits");
await page.screenshot({ path: "docs/qa/shots-T1/d06-limits-full.png", fullPage: true });
out("limits sideways", await sideways(page), "clipped", JSON.stringify(await clipped(page)));
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
