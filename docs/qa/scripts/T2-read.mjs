// T2 journey 6: "They sign, it reads" in every reachable state, and Face to face on phone and laptop.
// Case "live": the app as deployed (templates are {} there). Case "templates": templates served from the local repo
// copy so the reader is ready. With a y4m path the fake camera shows a real signer (hands), otherwise no hands.
// Usage: node T2-read.mjs [live|templates] [handsclip.y4m]
import { launch, open, go, shot, text, check, results, summarise, FAKE_ARGS } from "./T2-lib.mjs";

const mode = process.argv[2] || "live";
const y4m = process.argv[3];
const label = `${mode}-${y4m ? "hands" : "nohands"}`;
const browser = await launch(y4m ? [...FAKE_ARGS, `--use-file-for-fake-video-capture=${y4m}`] : FAKE_ARGS);
const sideways = (page) => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
const reader = async (page, sel = "#reader-body") => ({
  state: await page.locator(`${sel} [data-state]`).first().getAttribute("data-state").catch(() => null),
  status: await page.locator(`${sel} [data-status]`).first().getAttribute("data-status").catch(() => null),
  text: (await text(page, sel)).replace(/\n+/g, " | ").slice(0, 260),
});

for (const view of ["phone", "laptop"]) {
  const tag = `${view}-${label}`;
  const { ctx, page, log } = await open(browser, { view, fakeTemplates: mode === "templates" });
  await go(page, "#/interpret", 800);
  console.log(`[${tag}] first paint: ${JSON.stringify(await reader(page))}`);
  await shot(page, `read-first-${tag}`);
  const seen = new Map();
  for (let i = 0; i < 24; i++) {
    await page.waitForTimeout(1000);
    const r = await reader(page);
    const k = `${r.state}/${r.status}`;
    if (!seen.has(k)) { seen.set(k, r); console.log(`[${tag}] t=${i + 1}s new state ${k}: ${r.text}`); await shot(page, `read-${k.replace(/\W+/g, "_")}-${tag}`); }
    // answer a "was it A or B?" so that path is exercised too
    const pick = page.locator("[data-pick]").first();
    if (await pick.count() && !seen.has("picked")) { seen.set("picked", r); console.log(`[${tag}] clicking first pick option "${(await pick.innerText()).trim()}"`); await pick.click(); await page.waitForTimeout(500); console.log(`[${tag}] after pick: ${JSON.stringify(await reader(page))}`); await shot(page, `read-after-pick-${tag}`); }
  }
  console.log(`[${tag}] states seen: ${[...seen.keys()].join(", ")}`);
  console.log(`[${tag}] sideways=${await sideways(page)} chips="${(await text(page, ".chips")).replace(/\n+/g, " ").slice(0, 200)}"`);
  console.log(`[${tag}] page footer text: ${(await text(page, "body")).replace(/\n+/g, " | ").slice(-300)}`);
  // word state buttons
  const speakBtn = page.locator("[data-speak-it]");
  if (await speakBtn.count()) { await speakBtn.click(); console.log(`[${tag}] Speak it clicked ok`); await page.locator("[data-clear]").click(); await page.waitForTimeout(300); console.log(`[${tag}] after Clear: ${JSON.stringify(await reader(page))}`); }
  // direction switch both ways
  await page.getByRole("tab", { name: /You speak, it signs/ }).click(); await page.waitForTimeout(600);
  check(`${tag} switch to speak`, page.url().endsWith("#/speak"), page.url());
  await page.getByRole("tab", { name: /They sign, it reads/ }).click(); await page.waitForTimeout(600);
  check(`${tag} switch back to interpret`, page.url().endsWith("#/interpret"), page.url());
  // Type button on the camera controls
  await page.locator('[data-go="#/speak"]').filter({ hasText: "Type" }).click(); await page.waitForTimeout(500);
  check(`${tag} Type button goes to speak`, page.url().endsWith("#/speak"), page.url());
  check(`${tag} interpret no page errors`, log.errors.length === 0, log.errors.join("|"));

  // Face to face
  await go(page, "#/facetoface", 1200);
  await page.waitForTimeout(5000);
  console.log(`[${tag}] f2f far: ${(await text(page, "#ff-read")).replace(/\n+/g, " | ").slice(0, 200)}`);
  console.log(`[${tag}] f2f sideways=${await sideways(page)} bodyH=${await page.evaluate(() => document.body.scrollHeight)} vh=${await page.evaluate(() => innerHeight)}`);
  await shot(page, `f2f-start-${tag}`);
  await page.locator("#ff-input").fill("Where is your book?");
  await page.getByRole("button", { name: /Sign my reply/ }).click(); await page.waitForTimeout(1500);
  console.log(`[${tag}] f2f reply said="${(await text(page, "#ff-said")).trim()}" notext="${(await text(page, "#ff-notext")).trim()}" stage="${(await text(page, "#ff-stage")).replace(/\n+/g, " | ").slice(0, 80)}"`);
  await shot(page, `f2f-reply-${tag}`);
  await page.locator("#ff-input").fill("");
  await page.getByRole("button", { name: /Sign my reply/ }).click(); await page.waitForTimeout(400);
  check(`${tag} f2f empty reply message`, /Type or say a reply first/.test(await text(page, "#ff-status")), (await text(page, "#ff-status")).trim());
  await page.locator("#ff-input").fill("xyzzy");
  await page.getByRole("button", { name: /Sign my reply/ }).click(); await page.waitForTimeout(600);
  console.log(`[${tag}] f2f unknown word: stage="${(await text(page, "#ff-stage")).replace(/\n+/g, " | ").slice(0, 90)}" notext="${(await text(page, "#ff-notext")).trim()}"`);
  await page.locator("#ff-flip").click(); await page.waitForTimeout(500);
  console.log(`[${tag}] f2f swapped class=${await page.locator("#f2f").getAttribute("class")}`);
  await shot(page, `f2f-flipped-${tag}`);
  const overlap = await page.evaluate(() => { // do the two halves or the middle bar overlap? report their rects
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
    return JSON.stringify({ far: r(".half.far"), mid: r(".mid"), near: r(".half.near"), cam: r("[data-cam]") });
  });
  console.log(`[${tag}] f2f rects ${overlap}`);
  await page.locator("#ff-flip").click(); await page.waitForTimeout(300);
  await page.locator('a[aria-label="Close face to face"]').click(); await page.waitForTimeout(600);
  check(`${tag} f2f close goes to interpret`, page.url().endsWith("#/interpret"), page.url());
  check(`${tag} f2f no page errors`, log.errors.length === 0, log.errors.join("|"));
  console.log(`[${tag}] console: ${log.console.filter((c) => !/OpenGL|NORM_RECT/.test(c)).join("|")}`);
  check(`${tag} no request carried a body, GET only`, log.requests.every((r) => r.m === "GET" && r.body === 0));
  console.log(`[${tag}] requests:\n` + summarise(log.requests).filter((r) => !/\(app\) (css|js\/(engine|ui|screens))/.test(r.key)).map((r) => `   ${r.n}x ${r.key}`).join("\n"));
  await ctx.close();
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
