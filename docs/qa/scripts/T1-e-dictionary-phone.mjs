// T1 journey E: dictionary on a phone. Search by word, Hindi, alias (paani), a word that does not exist, partial text, spaces and
// odd input, every category chip, back button and reload with a search in the address, sign pages for all 30 signs with the clip playing.
import { launch, newPage, BASE, PHONE, shot, text, hashOf, sideways, clipState, clipped } from "./T1-lib.mjs";
const b = await launch();
const { page, log, ctx } = await newPage(b, PHONE);
const hosts = new Set();
page.on("request", (r) => { try { hosts.add(new URL(r.url()).host); } catch {} });
const out = (...a) => console.log(...a);
await page.goto(BASE + "#/dictionary"); await page.waitForSelector("[data-q]");
const count = () => page.locator("a.signcard").count();
const shown = async () => (await page.locator("a.signcard b").allInnerTexts()).join(",");
out("DICT open: cards", await count(), "| placeholder:", await page.locator("[data-q]").getAttribute("placeholder"), "| groups:", (await page.locator("h2.group").allInnerTexts()).join(" / "));
out("  status line:", await page.locator("[data-count]").innerText());
await shot(page, "e01-dictionary");
await page.screenshot({ path: "docs/qa/shots-T1/e01-dictionary-full.png", fullPage: true });
out("  sideways", await sideways(page), "clipped", JSON.stringify(await clipped(page)));
const q = async (s) => { await page.locator("[data-q]").fill(s); await page.waitForTimeout(250); };
for (const s of ["water", "WATER", "  water  ", "wat", "paani", "पानी", "पा", "hello", "namaste", "नमस्ते", "thank", "thank you", "thankyou", "zebra", "डॉग", "a", "o", "water zebra", "<b>x</b>", "'\"", "%", "ट", "one", "1", "ten", "10"]) {
  await q(s);
  const miss = await page.locator("[data-state=missing]").count();
  out(`SEARCH "${s}": ${miss ? "MISSING-STATE" : (await count()) + " cards"} ${miss ? "| " + (await page.locator("[data-state=missing]").innerText()).replace(/\n/g, " | ").slice(0, 200) : "-> " + (await shown())} | url ${hashOf(page)}`);
  if (s === "zebra") await shot(page, "e02-missing-zebra");
  if (s === "water") await shot(page, "e02-search-water");
}
// ISLRTC link target
await q("zebra");
out("ISLRTC link:", await page.locator("[data-state=missing] a.btn.pri").getAttribute("href"), "target", await page.locator("[data-state=missing] a.btn.pri").getAttribute("target"));
await page.locator("[data-all]").tap(); await page.waitForTimeout(300);
out("See all signs ->", await count(), "cards; input value:", JSON.stringify(await page.locator("[data-q]").inputValue()), "focus", await page.evaluate(() => document.activeElement?.tagName));
// chips
const chips = await page.locator(".chip").allInnerTexts();
out("CHIPS:", chips.join(" | "));
for (const c of chips) {
  await page.locator(".chip", { hasText: new RegExp("^" + c + "$") }).tap(); await page.waitForTimeout(250);
  out(`  chip ${c}: ${await count()} cards: ${await shown()} | url ${hashOf(page)} | pressed=${await page.locator(".chip[aria-pressed=true]").innerText()}`);
  await shot(page, `e03-chip-${c.replace(/\W+/g, "-")}`);
}
// chip + search combined, and a chip with an empty result
await page.locator(".chip", { hasText: "Numbers" }).tap(); await q("hello");
out("Numbers + 'hello':", (await page.locator("[data-state=missing]").count()) ? "MISSING: " + (await page.locator("[data-state=missing] h2").innerText()) : await shown());
await q("");
// reload with search in the address
await page.locator(".chip", { hasText: "Family" }).tap(); await q("mo");
out("before reload url", hashOf(page), "->", await shown());
await page.reload(); await page.waitForSelector("[data-q]");
out("after reload url", hashOf(page), "-> input:", JSON.stringify(await page.locator("[data-q]").inputValue()), "cards:", await shown(), "chip:", await page.locator(".chip[aria-pressed=true]").innerText());
// back button after opening a sign page keeps the search?
await page.goto(BASE + "#/dictionary"); await page.waitForSelector("[data-q]");
await q("water"); await page.locator("a.signcard").first().tap(); await page.waitForTimeout(600);
out("sign opened:", hashOf(page));
await page.goBack(); await page.waitForTimeout(600);
out("back ->", hashOf(page), "input:", JSON.stringify(await page.locator("[data-q]").inputValue()), "cards:", await shown());
// in-page back arrow on sign page
await page.locator("a.signcard").first().tap(); await page.waitForTimeout(500);
await page.locator("a[data-back]").tap(); await page.waitForTimeout(500);
out("sign page '<' back arrow ->", hashOf(page), "| input:", JSON.stringify(await page.locator("[data-q]").inputValue()));
// every sign page
const ids = (await (await page.request.get(BASE + "js/data/signs.json")).json()).map((s) => s.id);
out("SIGN PAGES for", ids.length, "signs");
let bad = 0;
for (const id of ids) {
  await page.goto(BASE + `#/sign/${id}`); await page.waitForSelector("h1.page-title"); await page.waitForTimeout(250);
  const st = await clipState(page);
  const t = await page.evaluate(() => ({ h1: document.querySelector("h1").innerText, hindi: document.querySelector("[lang=hi]")?.innerText, props: [...document.querySelectorAll(".prop")].map((p) => p.innerText.replace(/\s+/g, " ")).join(" ; "), notes: document.querySelectorAll(".note").length, btn: [...document.querySelectorAll("main .btn")].map((x) => x.innerText.trim()).join("/") }));
  const probs = [];
  if (st.src !== `${id}.mp4`) probs.push(`clip ${st.src}`);
  if (!st.moved || st.paused || !st.w) probs.push("not playing " + JSON.stringify(st));
  if (await sideways(page) > 0) probs.push("sideways");
  if (t.notes < 3) probs.push(`notes ${t.notes}`);
  const cl = (await clipped(page)).filter((x) => !x.includes("<video"));
  if (cl.length) probs.push(cl.join(";"));
  if (probs.length) bad++;
  out(`  ${id}: h1=${t.h1} hi=${t.hindi} notes=${t.notes} btn=${t.btn} clip=${st.src} playing=${st.moved} ${probs.length ? "PROBLEMS " + probs.join(" | ") : "ok"}`);
  if (["water", "sorry", "ten"].includes(id)) await shot(page, `e04-sign-${id}`);
}
out("sign pages with problems:", bad);
await page.goto(BASE + "#/sign/nope"); await page.waitForTimeout(500);
out("unknown sign:", (await text(page)).slice(0, 220));
await shot(page, "e05-sign-unknown");
await page.goto(BASE + "#/zzz"); await page.waitForTimeout(700);
out("unknown route ->", hashOf(page), (await text(page)).slice(0, 100));
out("REQUEST HOSTS:", [...hosts].join(", "));
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
