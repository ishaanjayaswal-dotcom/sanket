// T2 journey 7+8: every request per page (method, host, body bytes, websockets) and a scan for the word "translator".
// Visits every route on phone and laptop with the fake camera. Also fetches the live served files and greps them.
import { launch, open, go, text, check, results, summarise, BASE } from "./T2-lib.mjs";

const ROUTES = ["#/", "#/lesson/l1/0", "#/lesson/l1/1", "#/quiz/l1", "#/complete/l1", "#/practice/hello?next=%23%2Flesson%2Fl1%2F1", "#/record", "#/record/water", "#/interpret", "#/speak", "#/facetoface", "#/dictionary", "#/sign/water", "#/you", "#/limits", "#/nonsense"];
const browser = await launch();
const re = /translat/i;
const hits = [];
const perPage = {};
for (const view of ["phone", "laptop"]) {
  for (const r of ROUTES) {
    const { ctx, page, log } = await open(browser, { view });
    await go(page, "#/", 600);
    log.requests.length = 0;
    await page.evaluate((h) => { location.hash = h; }, r);
    await page.waitForTimeout(3500);
    const body = await text(page, "body");
    const title = await page.title();
    const meta = await page.locator('meta[name="description"]').getAttribute("content").catch(() => null);
    const attrs = await page.evaluate(() => [...document.querySelectorAll("[aria-label],[title],[alt],[placeholder]")].map((e) => [e.getAttribute("aria-label"), e.title, e.getAttribute("alt"), e.getAttribute("placeholder")].filter(Boolean).join(" ")).join(" | "));
    for (const [where, s] of [["text", body], ["title", title], ["meta", meta || ""], ["attrs", attrs]]) if (re.test(s)) hits.push(`${view} ${r} ${where}: ${s.match(new RegExp(".{0,40}translat.{0,40}", "i"))?.[0]}`);
    const key = `${r}`;
    const bodies = log.requests.filter((q) => q.m !== "GET" || q.body > 0);
    perPage[`${view} ${key}`] = { n: log.requests.length, hosts: [...new Set(log.requests.map((q) => new URL(q.url).host))], bodies: bodies.length, ws: log.ws.length, errors: log.errors.length };
    check(`${view} ${r} only GET, no body, no websocket`, bodies.length === 0 && log.ws.length === 0, `${bodies.map((b) => b.m + " " + b.url).join(",")}`);
    check(`${view} ${r} no page errors`, log.errors.length === 0, log.errors.join("|"));
    await ctx.close();
  }
}
for (const [k, v] of Object.entries(perPage)) console.log(`NET ${k}: ${v.n} requests; hosts=[${v.hosts.join(", ")}]; non-GET-or-body=${v.bodies}; ws=${v.ws}; pageerrors=${v.errors}`);
console.log(`TRANSLATOR hits on rendered pages (text, title, meta, aria/title/alt/placeholder): ${hits.length}`);
for (const h of hits) console.log("  " + h);

// live served files
const { ctx, page } = await open(browser, { view: "laptop" });
const files = ["", "manifest.webmanifest", "js/data/signs.json", "js/data/lessons.json", "js/data/sentences.json", "clips/labels.json", "README.md", "js/app.js", "js/screens/limits.js", "js/screens/you.js", "js/screens/home.js", "js/screens/interpret.js", "js/screens/speak.js", "js/screens/facetoface.js"];
for (const f of files) {
  const res = await ctx.request.get(BASE + f).catch(() => null);
  const t = res ? await res.text() : "";
  console.log(`LIVE ${f || "(index)"} status=${res?.status()} bytes=${t.length} translat=${(t.match(/translat/gi) || []).length}`);
}
await ctx.close();
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
