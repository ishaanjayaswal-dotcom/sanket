// T2: can the record error card's buttons be reached on a phone (scroll clear of the floating tab bar)? And do the buttons work there?
import { launch, open, go, shot, text, check, results } from "./T2-lib.mjs";

const browser = await launch();
const { ctx, page, log } = await open(browser, { view: "phone", mode: "notFound" });
await go(page, "#/record/water", 2500);
const rects = () => page.evaluate(() => {
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
  const btn = [...document.querySelectorAll("button, a")].find((e) => /Try again/.test(e.textContent));
  const nav = document.querySelector("nav, .tabbar, [role=tablist]");
  return { btn: r(btn), nav: r(nav), vh: innerHeight, scrollH: document.documentElement.scrollHeight, y: Math.round(scrollY) };
});
console.log("before scroll", JSON.stringify(await rects()));
await page.mouse.wheel(0, 2000);
await page.waitForTimeout(500);
const after = await rects();
console.log("after scroll", JSON.stringify(after));
await shot(page, "record-error-phone-scrolled");
const clear = after.btn && after.nav && after.btn.bottom <= after.nav.top;
check("phone record error card: Try again is clear of the tab bar after scrolling", !!clear, JSON.stringify(after));
await page.evaluate(() => { window.__gumMode = "ok"; });
await page.getByRole("button", { name: /Try again/ }).click({ timeout: 3000 }).catch((e) => console.log("click Try again failed:", String(e).slice(0, 120)));
await page.waitForTimeout(3000);
console.log("after Try again:", (await text(page, "body")).replace(/\n+/g, " | ").slice(0, 200));
check("no page errors", log.errors.length === 0, log.errors.join("|"));
await ctx.close();
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
