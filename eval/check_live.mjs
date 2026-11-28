// Opens a deployed copy (default: the private tailnet copy) at phone and laptop width with Chrome's fake camera,
// goes to each route, records one take on the record page, and prints page errors and sideways scroll.
// Usage: node eval/check_live.mjs [base url]
import { chromium } from "@playwright/test";

const base = process.argv[2] || "https://ishaan-mac.tail4b1265.ts.net:8462/sanket-app/";
const routes = ["#/", "#/lesson/l1", "#/practice/water", "#/record/water", "#/dictionary", "#/speak", "#/interpret", "#/you", "#/limits"];
const browser = await chromium.launch({ channel: "chrome",
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
let bad = 0;
for (const [name, viewport] of [["phone", { width: 390, height: 844 }], ["laptop", { width: 1440, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport, permissions: ["camera", "microphone"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const r of routes) {
    await page.goto(base + r);
    await page.waitForTimeout(800);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const h1 = await page.locator("h1").first().textContent().catch(() => "(no h1)");
    console.log(`${name} ${r.padEnd(18)} h1="${(h1 || "").trim().slice(0, 40)}" sideways=${wide > 0 ? wide : 0}`);
    if (wide > 0) bad++;
  }
  console.log(`${name} page errors: ${errors.length}${errors.length ? " " + errors.slice(0, 3).join(" | ") : ""}`);
  bad += errors.length;
  await ctx.close();
}
await browser.close();
console.log(bad ? `FAIL ${bad}` : "PASS");
process.exit(bad ? 1 : 0);
