// T2 journey 4: the record page. Pick a person, record takes, redo, download the file and check it, Clear asks first.
// Usage: node T2-record.mjs [handsclip.y4m]   (with a y4m the fake camera shows a real signer, so real hand points exist)
import fs from "node:fs";
import { launch, open, go, shot, live, text, check, results, summarise, FAKE_ARGS } from "./T2-lib.mjs";

const y4m = process.argv[2];
const label = y4m ? "hands" : "nohands";
const args = y4m ? [...FAKE_ARGS, `--use-file-for-fake-video-capture=${y4m}`] : FAKE_ARGS;
const browser = await launch(args);
const delay = (p, ms) => p.waitForTimeout(ms);

for (const view of ["phone", "laptop"]) {
  const tag = `${view}-${label}`;
  const { ctx, page, log } = await open(browser, { view });
  const dialogs = [];
  page.on("dialog", async (d) => { dialogs.push(`${d.type()}: ${d.message()}`); await (page.__accept === false ? d.dismiss() : d.accept()); });
  await go(page, "#/record", 1200);
  console.log(`[${tag}] picker text: ${(await text(page, "body")).replace(/\n+/g, " | ").slice(0, 700)}`);
  await shot(page, `record-picker-${tag}`);
  check(`${tag} Download+Clear disabled with 0 takes`, await page.locator('[data-act="download"]').isDisabled() && await page.locator('[data-act="clear"]').isDisabled());
  // person
  await page.locator('[data-person="p2"]').click();
  check(`${tag} p2 pressed`, (await page.locator('[data-person="p2"]').getAttribute("aria-pressed")) === "true");
  check(`${tag} p1 not pressed`, (await page.locator('[data-person="p1"]').getAttribute("aria-pressed")) === "false");
  // open sign
  await page.locator('a.chip[href="#/record/water"]').click();
  await delay(page, 5000);
  check(`${tag} record page keeps person p2`, (await text(page, "[data-panel]")).includes("p2") || (await page.locator('[data-person="p2"]').getAttribute("aria-pressed")) === "true");
  await shot(page, `record-ready-${tag}`);
  const takeBtn = () => page.locator('[data-act="take"]');
  const lbl = async () => (await takeBtn().innerText()).trim();
  console.log(`[${tag}] take button: "${await lbl()}"`);
  // take 1: observe the buttons while recording
  await takeBtn().click();
  await delay(page, 1300);
  console.log(`[${tag}] during count: count="${(await text(page, "[data-count]")).trim()}" takeDisabled=${await takeBtn().isDisabled()} redoDisabled=${await page.locator("[data-redo]").count()}`);
  const personDuring = await page.locator('[data-person="p3"]').isEnabled();
  console.log(`[${tag}] can I click p3 mid take? enabled=${personDuring}`);
  await shot(page, `record-count-${tag}`);
  await delay(page, 4200);
  console.log(`[${tag}] after take 1: ${(await text(page, "[data-panel]")).replace(/\n+/g, " | ").slice(0, 300)}`);
  await shot(page, `record-take1-${tag}`);
  check(`${tag} take 1 saved as 1 of 5`, /1 of 5 takes/.test(await text(page, "[data-panel]")));
  // takes 2..5
  for (let i = 2; i <= 5; i++) { await takeBtn().click(); await delay(page, 5600); }
  const done = await text(page, "[data-panel]");
  console.log(`[${tag}] after 5 takes: ${done.replace(/\n+/g, " | ").slice(0, 400)}`);
  check(`${tag} 5 takes -> All 5 takes done`, /All 5 takes done/.test(done));
  check(`${tag} Next sign shown`, (await page.getByRole("link", { name: /Next sign/ }).count()) === 1);
  await shot(page, `record-done-${tag}`);
  // redo take 3: slot 3 only changes, count stays 5
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes.map((t) => `${t.take}:${t.frames.length}:${t.seen}`));
  await page.locator('[data-redo="3"]').click();
  await delay(page, 1200);
  check(`${tag} Redo disables other buttons while recording`, await takeBtn().isDisabled());
  await delay(page, 4600);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes.map((t) => `${t.take}:${t.frames.length}:${t.seen}`));
  console.log(`[${tag}] takes before redo ${before.join(" ")} | after ${after.join(" ")}`);
  check(`${tag} redo keeps exactly 5 takes, numbered 1..5`, after.length === 5 && after.map((x) => x.split(":")[0]).join("") === "12345");
  // reload keeps the takes
  await page.reload(); await delay(page, 5000);
  check(`${tag} takes survive a reload`, /5 takes|All 5 takes done/.test(await text(page, "[data-panel]")), (await text(page, "[data-panel]")).slice(0, 80).replace(/\n/g, " "));
  // second sign, to see picker counts
  await go(page, "#/record", 800);
  console.log(`[${tag}] picker after: ${(await text(page, ".chips")).replace(/\n+/g, " ")}`);
  console.log(`[${tag}] p2 line: ${(await text(page, "body")).match(/p2 has \d+ takes saved here/)}`);
  // download
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator('[data-act="download"]').click()]);
  const file = `/private/tmp/claude-501/-Users-ishaanjayaswal-ishaan-os/ebe83988-1e50-497e-bd58-81e7ac38f663/scratchpad/${tag}-${dl.suggestedFilename()}`;
  await dl.saveAs(file);
  const raw = fs.readFileSync(file, "utf8");
  let j = null; try { j = JSON.parse(raw); } catch (e) { /* reported below */ }
  check(`${tag} download is valid JSON`, !!j, `${dl.suggestedFilename()} ${raw.length} bytes`);
  if (j) {
    check(`${tag} top-level keys are person,takes`, Object.keys(j).sort().join() === "person,takes", Object.keys(j).join());
    check(`${tag} person is p2`, j.person === "p2");
    check(`${tag} 5 takes, keys signId,take,frames,seen`, j.takes.length === 5 && j.takes.every((t) => Object.keys(t).sort().join() === "frames,seen,signId,take"), j.takes.length + " " + Object.keys(j.takes[0] || {}).join());
    let bad = 0; let nums = 0; let handFrames = 0; let weird = [];
    for (const t of j.takes) for (const f of t.frames) {
      if (!Array.isArray(f)) { bad++; continue; }
      if (f.length) handFrames++;
      for (const pt of f.flat ? f.flat(Infinity) : []) { if (typeof pt === "number") nums++; else { bad++; weird.push(typeof pt); } }
    }
    check(`${tag} frames hold numbers only (no strings/images)`, bad === 0, `numbers=${nums} nonNumbers=${bad} framesWithHands=${handFrames}`);
    check(`${tag} no image/video/base64/data: text anywhere`, !/data:|base64|image\/|video\/|blob:|\.png|\.jpg|mp4|webm/i.test(raw));
    check(`${tag} file is small (points only)`, raw.length < 2_000_000, `${raw.length} bytes`);
    const f0 = j.takes[0].frames.find((f) => f.length);
    console.log(`[${tag}] first take sample: seen=${j.takes[0].seen} frames=${j.takes[0].frames.length} firstHandFrameShape=${f0 ? JSON.stringify([f0.length, f0[0].length ?? "n/a"]) : "none"} sample=${f0 ? JSON.stringify(f0[0]).slice(0, 80) : ""}`);
  }
  console.log(`[${tag}] after download: ${(await text(page, "[data-note]")).trim()}`);
  // switch person p1: no takes there, p2 untouched
  await page.locator('[data-person="p1"]').click();
  console.log(`[${tag}] p1 line: ${(await text(page, "body")).match(/p1 has \d+ takes saved here/)} download disabled=${await page.locator('[data-act="download"]').isDisabled()}`);
  await page.locator('[data-person="p2"]').click();
  // Clear: dismiss then accept
  page.__accept = false;
  await page.locator('[data-act="clear"]').click(); await delay(page, 300);
  const afterDismiss = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes.length);
  check(`${tag} Clear asks first, Cancel keeps the takes`, dialogs.length >= 1 && afterDismiss === 5, `dialog="${dialogs.at(-1)}" takes=${afterDismiss}`);
  page.__accept = true;
  await page.locator('[data-act="clear"]').click(); await delay(page, 400);
  const afterAccept = await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.rec.v1")).takes.length);
  check(`${tag} Clear + OK removes p2 takes`, afterAccept === 0, `takes=${afterAccept} note="${(await text(page, "[data-note]")).trim()}"`);
  await shot(page, `record-cleared-${tag}`);
  console.log(`[${tag}] pageerrors=${log.errors.length} ${log.errors.join("|")}; console=${log.console.filter((c) => !/OpenGL|NORM_RECT/.test(c)).join("|")}`);
  console.log(`[${tag}] requests:\n` + summarise(log.requests).filter((r) => !/\(app\) (css|js\/(engine|ui|screens))/.test(r.key)).map((r) => `   ${r.n}x ${r.key} body<=${r.body}`).join("\n"));
  check(`${tag} no request carried a body`, log.requests.every((r) => r.m === "GET" && r.body === 0));
  check(`${tag} no websockets`, log.ws.length === 0);
  await ctx.close();
}
await browser.close();
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
