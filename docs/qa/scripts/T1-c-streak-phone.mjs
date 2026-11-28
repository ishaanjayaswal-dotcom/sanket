// T1 journey C: streak. Day 1 lesson, next day (streak 2), two missed days (restart at 1), one missed day, device clock going backwards.
// The page clock is moved with page.clock (a user's device date changing); the saved date in sanket.v1 is also edited once by hand.
import { launch, newPage, BASE, PHONE, shot, text, store, hashOf, sideways } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, PHONE);
const out = (...a) => console.log(...a);
const L = { l1: ["hello", "thank-you", "please", "sorry", "yes"], l2: ["no", "good", "bad", "help", "name"], l3: ["teacher", "school", "friend", "water", "food"], l4: ["mother", "father", "what", "where", "how"] };

async function step(loc) { const before = hashOf(page); await loc.click(); await page.waitForFunction((h) => location.hash.slice(1) !== h, before, { timeout: 8000 }); await page.waitForTimeout(250); }
async function lesson(lid) {
  await page.goto(`${BASE}#/lesson/${lid}/0`); await page.waitForSelector("h1.word");
  for (let i = 0; i < 5; i++) { await page.waitForSelector("h1.word"); await step(page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ }).first()); }
  for (let q = 0; q < 5; q++) { await page.waitForSelector("button.ans:not(:disabled)"); await page.locator(`button.ans[data-answer="${L[lid][q]}"]`).click(); await step(page.locator(".ffoot a.btn", { hasText: "Continue" })); }
  await page.waitForSelector("h1:has-text('Lesson done')");
}
const home = async (label) => {
  await page.goto(BASE + "#/"); await page.reload(); await page.waitForSelector("h2");
  const t = await page.evaluate(() => ({ pill: document.querySelector(".pill.streak")?.getAttribute("aria-label"), pillText: document.querySelector(".pill.streak")?.textContent.trim(), today: document.querySelector(".ring")?.parentElement?.parentElement?.innerText.replace(/\n/g, " | ") }));
  out(`${label} HOME:`, JSON.stringify(t));
};
const youp = async (label) => {
  await page.goto(BASE + "#/you"); await page.waitForTimeout(500);
  out(`${label} YOU: streak line=`, await page.locator("[data-streak]").innerText(), "| minutes=", await page.locator("[data-stat=minutes]").innerText(), "| week dots on:", await page.locator(".week .on, .week [class*=on]").count(), "| pill:", await page.locator(".pill.streak").first().innerText());
};
const done = async (label) => { out(`${label} DONE:`, (await text(page)).slice(0, 330)); out("   week html on:", await page.evaluate(() => [...document.querySelectorAll(".week > *")].map((e) => e.className + ":" + e.textContent.trim()).join(" "))); };

const T = (y, m, d, h = 10, mi = 0) => new Date(y, m - 1, d, h, mi);
await page.clock.install({ time: T(2026, 11, 28) });
await page.goto(BASE); await page.waitForSelector("h2");
out("== Day 1: Sat 28 Nov");
await lesson("l1"); await done("D1 l1");
out("   storage:", JSON.stringify(await store(page)));
await shot(page, "c01-day1-done");

out("== Day 2: Sun 29 Nov (next day)");
await page.clock.setSystemTime(T(2026, 11, 29, 9));
await home("D2 before lesson"); await youp("D2 before lesson");
await shot(page, "c02-day2-you-before");
await lesson("l2"); await done("D2 l2");
out("   storage:", JSON.stringify(await store(page)));
await shot(page, "c03-day2-done");
await home("D2 after lesson"); await youp("D2 after lesson");

out("== Day 5: Wed 2 Dec (missed Mon 30 Nov and Tue 1 Dec)");
await page.clock.setSystemTime(T(2026, 12, 2, 9));
await home("D5 before lesson"); await youp("D5 before lesson");
await shot(page, "c04-missed-you");
await page.goto(BASE + "#/"); await page.waitForSelector("h2");
await shot(page, "c05-missed-home");
await lesson("l3"); await done("D5 l3");
out("   storage:", JSON.stringify(await store(page)));
await shot(page, "c06-missed-done");

out("== Day 7: Fri 4 Dec (missed exactly one day, Thu 3 Dec)");
await page.clock.setSystemTime(T(2026, 12, 4, 9));
await home("D7 before lesson");
await lesson("l4"); await done("D7 l4");
out("   storage:", JSON.stringify(await store(page)));

out("== Edited saved date by hand: last = 2026-12-03 (yesterday of Fri 4 Dec), count 5, as a long streak");
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("sanket.v1")); p.streak = { count: 5, last: "2026-12-03" }; localStorage.setItem("sanket.v1", JSON.stringify(p)); });
await home("edit yesterday"); await youp("edit yesterday");
out("== Edited saved date: last in the future (2026-12-20) while the clock says 4 Dec");
await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("sanket.v1")); p.streak = { count: 5, last: "2026-12-20" }; localStorage.setItem("sanket.v1", JSON.stringify(p)); });
await home("future last"); await youp("future last");
out("== Corrupt storage: sanket.v1 = '{oops'");
await page.evaluate(() => localStorage.setItem("sanket.v1", "{oops"));
await page.goto(BASE + "#/"); await page.reload(); await page.waitForSelector("h2");
out("   HOME text:", (await text(page)).slice(0, 200));
out("== Midnight: lesson started 23:58 Sat 5 Dec and finished 00:02 Sun 6 Dec");
await page.evaluate(() => localStorage.clear());
await page.clock.setSystemTime(T(2026, 12, 5, 23, 58));
await page.goto(BASE + "#/lesson/l1/0"); await page.waitForSelector("h1.word");
for (let i = 0; i < 5; i++) await step(page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ }).first());
for (let q = 0; q < 3; q++) { await page.locator(`button.ans[data-answer="${L.l1[q]}"]`).click(); await step(page.locator(".ffoot a.btn", { hasText: "Continue" })); }
await page.clock.setSystemTime(T(2026, 12, 6, 0, 2));
for (let q = 3; q < 5; q++) { await page.locator(`button.ans[data-answer="${L.l1[q]}"]`).click(); await step(page.locator(".ffoot a.btn", { hasText: "Continue" })); }
await page.waitForSelector("h1:has-text('Lesson done')");
await done("midnight");
out("   storage:", JSON.stringify(await store(page)));
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
