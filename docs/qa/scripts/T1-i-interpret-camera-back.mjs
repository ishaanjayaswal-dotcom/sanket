// T1 probe I: does opening the Interpret tab ask for the camera by itself? Where does the sign page back arrow go when the page was opened from You?
import { launch, newPage, BASE, PHONE, shot, text, hashOf } from "./T1-lib.mjs";
const b = await launch();
const { page, log } = await newPage(b, PHONE);
const out = (...a) => console.log(...a);
await page.addInitScript(() => { window.__gum = 0; const md = navigator.mediaDevices; const orig = md.getUserMedia.bind(md); md.getUserMedia = (c) => { window.__gum++; return orig(c); }; });
await page.goto(BASE); await page.waitForSelector("h2");
await page.locator("nav.tabbar a", { hasText: "Interpret" }).tap(); await page.waitForTimeout(3500);
out("INTERPRET opened: getUserMedia calls =", await page.evaluate(() => window.__gum), "| text:", (await text(page)).slice(0, 400));
await shot(page, "i01-interpret-open");
await page.goto(BASE + "#/"); await page.waitForTimeout(500);
out("HOME getUserMedia calls so far =", await page.evaluate(() => window.__gum));
// back arrow from You -> practise again -> sign
await page.evaluate(() => localStorage.setItem("sanket.v1", JSON.stringify({ streak: { count: 1, last: "2026-11-28" }, learned: ["hello"], results: { water: { band: "again", at: "2026-11-28T11:00:00+05:30" } }, minutes: { "2026-11-28": 2 } })));
await page.goto(BASE + "#/you"); await page.waitForTimeout(500);
await page.locator("section:has-text('Practise again') a.item").first().tap(); await page.waitForTimeout(500);
out("from You, sign page at", hashOf(page));
await page.locator("a[data-back]").tap(); await page.waitForTimeout(500);
out("sign page '<' went to", hashOf(page), "| h1:", await page.locator("h1").first().innerText());
out("LOG:", JSON.stringify(log));
await b.close();
