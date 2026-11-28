// T1 journey B: same learner finishes all 6 lessons on a phone. Leaves lesson 2 in the middle (close button), comes back,
// reloads mid-watch and mid-quiz, then continues. Saves every quiz clip frame (outside the repo) to check the word is covered.
import { mkdirSync } from "node:fs";
import { launch, newPage, BASE, PHONE, LAPTOP, shot as rawShot, text, store, sideways, clipState, clipped, hashOf } from "./T1-lib.mjs";
// usage: node T1-b-all-lessons-phone.mjs <frames dir> [laptop]   (phone 390x844 by default, laptop 1440x900 with "laptop")
const FR = process.argv[2] || "/tmp/t1-frames";
mkdirSync(FR, { recursive: true });
const b = await launch();
const VP = process.argv[3] === "laptop" ? LAPTOP : PHONE;
const TAG = process.argv[3] === "laptop" ? "laptop-" : "";
const shot = (p, n) => rawShot(p, TAG + n);
const { page, log } = await newPage(b, VP);
const out = (...a) => console.log(...a);
const lessonsSigns = { l1: ["hello", "thank-you", "please", "sorry", "yes"], l2: ["no", "good", "bad", "help", "name"], l3: ["teacher", "school", "friend", "water", "food"], l4: ["mother", "father", "what", "where", "how"], l5: ["one", "two", "three", "four", "five"], l6: ["six", "seven", "eight", "nine", "ten"] };

async function goNext(clickLoc) { const before = hashOf(page); await clickLoc.click(); await page.waitForFunction((h) => location.hash.slice(1) !== h, before, { timeout: 8000 }); await page.waitForTimeout(350); }
async function watchStep(lid, i, { camTry = false } = {}) {
  await page.waitForSelector("h1.word");
  const word = await page.locator("h1.word").innerText();
  const st = await clipState(page);
  const want = lessonsSigns[lid][i];
  const issues = [];
  if (st.src !== `${want}.mp4`) issues.push(`clip ${st.src} != ${want}`);
  if (!st.moved || st.paused || st.w === 0) issues.push(`clip not playing ${JSON.stringify(st)}`);
  if (await sideways(page) > 0) issues.push("sideways scroll");
  const cl = (await clipped(page)).filter((x) => !x.includes("<video"));
  if (cl.length) issues.push("clipped:" + cl.join(";"));
  out(`  watch ${lid}/${i} ${word} clip=${st.src} playing=${st.moved} ${issues.length ? "ISSUES " + issues.join(" | ") : "ok"}`);
  const go = page.locator(".ffoot a.btn.ghost, .ffoot a.btn.pri").filter({ hasText: /camera now|Next sign|Quick check/ });
  await goNext(go.first());
}
async function quizStep(lid, q, wrong) {
  await page.waitForSelector("button.ans:not(:disabled)");
  const id = lessonsSigns[lid][q];
  const st = await clipState(page);
  const tiles = page.locator("button.ans");
  const words = await tiles.evaluateAll((els) => els.map((e) => e.dataset.answer));
  const issues = [];
  if (st.src !== `${id}.mp4`) issues.push(`clip ${st.src} != ${id}`);
  if (words.length !== 4 || new Set(words).size !== 4) issues.push(`tiles ${words}`);
  if (!words.includes(id)) issues.push("right answer not among tiles");
  // frames of the clip box at two moments (kept outside the repo)
  await page.locator("[data-player]").screenshot({ path: `${FR}/${lid}-${q}-${id}-a.png` });
  await page.waitForTimeout(700);
  await page.locator("[data-player]").screenshot({ path: `${FR}/${lid}-${q}-${id}-b.png` });
  const pickWord = wrong ? words.find((w) => w !== id) : id;
  await page.locator(`button.ans[data-answer="${pickWord}"]`).click(); await page.waitForTimeout(250);
  const foot = (await page.locator(".ffoot").innerText()).replace(/\n/g, " | ");
  const right = await page.locator("button.ans.right").getAttribute("data-answer");
  const nWrong = await page.locator("button.ans.wrong").count();
  if (right !== id) issues.push(`green tile ${right} != ${id}`);
  if (wrong && (nWrong !== 1 || !foot.startsWith("Not quite"))) issues.push(`wrong feedback odd: ${foot}`);
  if (!wrong && (nWrong !== 0 || !foot.startsWith("Correct"))) issues.push(`right feedback odd: ${foot}`);
  out(`  quiz ${lid}/${q} ${id} picked=${pickWord} -> ${foot} ${issues.length ? "ISSUES " + issues.join(" | ") : "ok"}`);
}
async function cont() { await goNext(page.locator(".ffoot a.btn", { hasText: "Continue" })); }

await page.goto(BASE); await page.waitForSelector("h2");
// ---- lesson 1 fast
await page.locator("a.btn.pri:visible", { hasText: "Start" }).click();
for (let i = 0; i < 5; i++) await watchStep("l1", i);
const plan = { l1: [0, 0, 1, 0, 0], l2: [0, 0, 0, 1, 0], l3: [0, 0, 0, 0, 0], l4: [1, 1, 0, 0, 1], l5: [0, 0, 0, 0, 0], l6: [0, 0, 0, 0, 0] };
for (let q = 0; q < 5; q++) { await quizStep("l1", q, plan.l1[q]); await cont(); }
await page.waitForSelector("h1:has-text('Lesson done')");
out("L1 DONE:", await text(page));
// ---- lesson 2: go from Lesson done to the next lesson, leave in the middle, come back
await goNext(page.locator(".ffoot a.btn.pri", { hasText: "Next:" }));
out("L2 opened at", hashOf(page));
for (let i = 0; i < 3; i++) await watchStep("l2", i);
out("  -- at", hashOf(page), "reload mid-watch");
await page.reload(); await page.waitForSelector("h1.word");
out("  after reload:", hashOf(page), "|", await page.locator("h1.word").innerText(), "|", (await page.locator(".label").first().innerText()));
out("  -- close lesson with the X");
await page.locator("a[aria-label='Close lesson']").click(); await page.waitForSelector("h2");
out("  HOME after leaving mid-lesson 2:", await text(page));
out("  storage:", JSON.stringify(await store(page)));
await shot(page, "b01-home-after-leaving-l2");
await page.locator("a.btn.pri:visible", { hasText: /Continue|Start/ }).click(); await page.waitForTimeout(500);
out("  Continue goes to:", hashOf(page), "word:", await page.locator("h1.word").innerText(), "|", await page.locator(".label").first().innerText());
for (let i = 0; i < 5; i++) await watchStep("l2", i);
await quizStep("l2", 0, plan.l2[0]); await cont();
out("  -- reload in the middle of the quiz at", hashOf(page));
await page.reload(); await page.waitForSelector("button.ans");
out("  after reload:", hashOf(page), await page.locator(".label").first().innerText(), "answered tiles disabled:", await page.locator("button.ans:disabled").count());
for (let q = 1; q < 5; q++) { await quizStep("l2", q, plan.l2[q]); await cont(); }
await page.waitForSelector("h1:has-text('Lesson done')");
out("L2 DONE:", await text(page));
await shot(page, "b02-l2-done");
// ---- lessons 3 to 6
for (const lid of ["l3", "l4", "l5", "l6"]) {
  await goNext(page.locator(".ffoot a.btn.pri", { hasText: "Next:" }));
  out(`${lid} opened at`, hashOf(page));
  for (let i = 0; i < 5; i++) await watchStep(lid, i);
  for (let q = 0; q < 5; q++) { await quizStep(lid, q, plan[lid][q]); await cont(); }
  await page.waitForSelector("h1:has-text('Lesson done')");
  out(`${lid} DONE:`, await text(page));
  await shot(page, `b03-${lid}-done`);
}
out("last lesson foot:", (await page.locator(".ffoot").innerText()).replace(/\n/g, " | "));
out("storage after 6 lessons:", JSON.stringify(await store(page)));
await goNext(page.locator(".ffoot a.btn.pri", { hasText: "Back to Learn" }));
await page.waitForSelector("h2");
out("HOME after all 6:", await text(page));
await shot(page, "b04-home-all-done");
await page.screenshot({ path: `docs/qa/shots-T1/${TAG}b04-home-all-done-full.png`, fullPage: true });
await page.goto(BASE + "#/you"); await page.waitForTimeout(600);
out("YOU after all 6:", await text(page));
await shot(page, "b05-you-all-done");
out("LOG:", JSON.stringify(log, null, 1));
await b.close();
