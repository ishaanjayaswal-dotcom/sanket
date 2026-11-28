// T2 journey 5: "You speak, it signs" (#/speak): the 10 example chips, "Where is your book?", unknown words, empty box,
// very long sentence, odd text, and the mic refused / working / missing.
import { launch, open, go, shot, text, check, results, summarise } from "./T2-lib.mjs";

const MIC_REFUSED = `(() => { class R { start() { setTimeout(() => { this.onerror && this.onerror({ error: 'not-allowed' }); this.onend && this.onend(); }, 60); } stop() {} }
  window.SpeechRecognition = window.webkitSpeechRecognition = R; })();`;
const MIC_WORKS = `(() => { class R { start() { setTimeout(() => { this.onresult && this.onresult({ results: [Object.assign([{ transcript: 'where is your book' }], { isFinal: true })] }); this.onend && this.onend(); }, 80); } stop() {} }
  window.SpeechRecognition = window.webkitSpeechRecognition = R; })();`;
const MIC_NONE = `(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; })();`;
const MIC_NOSPEECH = MIC_REFUSED.replace("not-allowed", "no-speech");
const MIC_NET = MIC_REFUSED.replace("not-allowed", "network");

const browser = await launch();
const sideways = (page) => page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - innerWidth));
const state = async (page) => ({
  said: (await text(page, "#sp-said")).trim(),
  chips: (await page.locator("#sp-chips .gl").allInnerTexts()).map((s) => s.trim()),
  notext: (await text(page, "#sp-notext")).trim(),
  status: (await text(page, "#sp-status")).trim(),
  stage: (await text(page, "#sp-stage")).replace(/\n+/g, " | ").slice(0, 100),
  videos: await page.locator("#sp-stage video").count(),
});

for (const view of ["phone", "laptop"]) {
  const { ctx, page, log } = await open(browser, { view });
  await go(page, "#/speak", 1200);
  const tag = view;
  console.log(`[${tag}] initial: ${(await text(page, "body")).replace(/\n+/g, " | ").slice(0, 900)}`);
  await shot(page, `speak-initial-${tag}`);
  // empty box
  await page.getByRole("button", { name: /Sign it/ }).click();
  let s = await state(page);
  check(`${tag} empty box says what to do`, /Type or say a sentence/.test(s.status), s.status);
  check(`${tag} empty box did not change "You said"`, s.said === "Nothing yet", s.said);
  await page.locator("#sp-input").fill("    ");
  await page.getByRole("button", { name: /Sign it/ }).click();
  s = await state(page);
  check(`${tag} spaces-only box says what to do`, /Type or say a sentence/.test(s.status), s.status);
  await shot(page, `speak-empty-${tag}`);
  // the 10 chips
  const chips = await page.locator("#sp-examples [data-sentence]").allInnerTexts();
  check(`${tag} 10 example chips`, chips.length === 10, `${chips.length}`);
  for (const c of chips) {
    await page.locator(`#sp-examples [data-sentence="${c.replace(/"/g, '\\"')}"]`).click();
    await page.waitForTimeout(900);
    s = await state(page);
    console.log(`[${tag}] chip "${c}" -> said="${s.said}" gloss=[${s.chips.join(" / ")}] notext="${s.notext}" videos=${s.videos}`);
    check(`${tag} chip "${c}" shows its sentence and a gloss`, s.said === c && s.chips.length > 0 && (s.videos === 1 || /no sign for this word/.test(s.stage)), s.stage);
    check(`${tag} chip "${c}" input filled`, (await page.locator("#sp-input").inputValue()) === c);
  }
  await shot(page, `speak-chip-last-${tag}`);
  // Where is your book?
  await page.locator("#sp-input").fill("Where is your book?");
  await page.getByRole("button", { name: /Sign it/ }).click();
  await page.waitForTimeout(1200);
  s = await state(page);
  console.log(`[${tag}] "Where is your book?" -> gloss=[${s.chips.join(" / ")}] notext="${s.notext}" stage=${s.stage}`);
  await shot(page, `speak-where-book-${tag}`);
  check(`${tag} where-is-your-book: WHERE is last`, /where/i.test(s.chips.at(-1) || ""), s.chips.join(" / "));
  check(`${tag} where-is-your-book: book is shown as text, said honestly`, s.chips.some((x) => /book/i.test(x) && /as text/.test(x)) && /book/i.test(s.notext), s.notext);
  // words not in the app
  for (const q of ["xyzzy quantum blorp", "Hello xyzzy", "a the is", "नमस्ते दुनिया", "😀 water 😀", "<img src=x onerror=alert(1)> water", "water,water;water!!!"]) {
    let dlg = null; page.once("dialog", (d) => { dlg = d.message(); d.dismiss(); });
    await page.locator("#sp-input").fill(q);
    await page.getByRole("button", { name: /Sign it/ }).click();
    await page.waitForTimeout(900);
    s = await state(page);
    console.log(`[${tag}] "${q}" -> gloss=[${s.chips.join(" / ")}] notext="${s.notext}" stage="${s.stage}" alert=${dlg}`);
    check(`${tag} odd text "${q.slice(0, 20)}" no alert/XSS`, dlg === null);
    check(`${tag} odd text "${q.slice(0, 20)}" no sideways scroll`, (await sideways(page)) === 0, `${await sideways(page)}`);
  }
  await shot(page, `speak-unknown-${tag}`);
  // very long sentence
  const long = ("I want water and food please help me teacher school friend mother father hello thank you yes no good bad ").repeat(12);
  await page.locator("#sp-input").fill(long);
  const kept = (await page.locator("#sp-input").inputValue()).length;
  console.log(`[${tag}] long text typed ${long.length} chars, input kept ${kept}`);
  const t0 = Date.now();
  await page.getByRole("button", { name: /Sign it/ }).click();
  await page.waitForTimeout(1500);
  s = await state(page);
  console.log(`[${tag}] long -> said length ${s.said.length}, gloss count ${s.chips.length}, took<=${Date.now() - t0}ms, sideways=${await sideways(page)}`);
  await shot(page, `speak-long-${tag}`);
  check(`${tag} long sentence: input capped (maxlength)`, kept <= 200, `${kept}`);
  check(`${tag} long sentence: no sideways scroll`, (await sideways(page)) === 0, `${await sideways(page)}`);
  // play all again + next/prev
  await page.getByRole("button", { name: /Play all again/ }).click();
  await page.waitForTimeout(500);
  const cap = await text(page, "#sp-stage .vcap");
  console.log(`[${tag}] after Play all again caption: ${cap.trim()}`);
  await page.locator("[data-next]").first().click(); await page.waitForTimeout(400);
  console.log(`[${tag}] after Next: ${(await text(page, "#sp-stage .vcap")).trim()}`);
  await page.locator("[data-prev]").first().click(); await page.waitForTimeout(400);
  console.log(`[${tag}] after Prev: ${(await text(page, "#sp-stage .vcap")).trim()}`);
  console.log(`[${tag}] mic button present (real Chrome): ${await page.locator("#sp-mic").count()}`);
  console.log(`[${tag}] pageerrors=${log.errors.length} ${log.errors.join("|")} failed=${log.failed.join("|")}`);
  check(`${tag} speak: no request carried a body, GET only`, log.requests.every((r) => r.m === "GET" && r.body === 0));
  console.log(`[${tag}] requests:\n` + summarise(log.requests).filter((r) => !/\(app\) (css|js\/(engine|ui|screens))/.test(r.key)).map((r) => `   ${r.n}x ${r.key}`).join("\n"));
  await ctx.close();

  // mic variants
  for (const [name, script] of [["refused", MIC_REFUSED], ["no-speech", MIC_NOSPEECH], ["network", MIC_NET], ["works", MIC_WORKS], ["missing", MIC_NONE]]) {
    const o = await open(browser, { view, speech: script });
    await go(o.page, "#/speak", 1000);
    const mic = o.page.locator("#sp-mic");
    const has = await mic.count() && await mic.isVisible();
    if (name === "missing") {
      check(`${tag} mic missing: no mic button`, !has);
      console.log(`[${tag}] mic missing placeholder="${await o.page.locator("#sp-input").getAttribute("placeholder")}"`);
    } else {
      await mic.click();
      await o.page.waitForTimeout(900);
      const st = await state(o.page);
      console.log(`[${tag}] mic ${name} -> status="${st.status}" said="${st.said}" gloss=[${st.chips.join(" / ")}] pressed=${await mic.getAttribute("aria-pressed")}`);
      await shot(o.page, `speak-mic-${name}-${tag}`);
      if (name === "works") check(`${tag} mic works -> signs the sentence`, st.said === "where is your book" && st.chips.length > 0, st.said);
      else check(`${tag} mic ${name} -> a plain message and button unpressed`, st.status.length > 8 && (await mic.getAttribute("aria-pressed")) === "false", st.status);
    }
    check(`${tag} mic ${name} no page errors`, o.log.errors.length === 0, o.log.errors.join("|"));
    await o.ctx.close();
  }
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
