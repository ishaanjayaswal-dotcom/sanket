// T1 journey H: tap a locked lesson on a fresh phone, then go through lesson 6 only pressing Skip / Next, see what Lesson done says.
import { launch, newPage, BASE, PHONE, shot, text, store, hashOf } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, PHONE);
const out = (...a) => console.log(...a);
await page.goto(BASE); await page.waitForSelector("h2");
const nodes = await page.locator(".node").evaluateAll((els) => els.map((e) => `${e.tagName}.${e.className}|${e.getAttribute("href")}|${e.getAttribute("aria-disabled")}|${e.innerText.replace(/\n/g, "/")}`));
out("NODES:", JSON.stringify(nodes, null, 1));
const locked = page.locator(".node.lock").first();
await locked.scrollIntoViewIfNeeded(); await shot(page, "h01-locked-node");
await locked.tap().catch((e) => out("tap locked failed:", String(e).slice(0, 80)));
await page.waitForTimeout(500);
out("after tapping a locked lesson: url", hashOf(page), "| h1:", await page.locator("h1").first().innerText());
// skip-only run through lesson 6
await page.goto(BASE + "#/lesson/l6/0"); await page.waitForSelector("h1.word");
for (let i = 0; i < 5; i++) { await page.locator(".ffoot a.btn.pri, .ffoot a.btn.ghost").filter({ hasText: /camera now|Next sign|Quick check/ }).first().click(); await page.waitForTimeout(300); }
for (let q = 0; q < 5; q++) { await page.waitForSelector(".ffoot a.btn.ghost:has-text('Skip')"); await page.locator(".ffoot a.btn.ghost", { hasText: "Skip" }).click(); await page.waitForTimeout(300); }
await page.waitForSelector("h1:has-text('Lesson done')");
out("SKIP-ALL Lesson done:", (await text(page)).slice(0, 400));
out("storage:", JSON.stringify(await store(page)));
await shot(page, "h02-skip-all-done");
out("LOG:", JSON.stringify(log));
await b.close();
