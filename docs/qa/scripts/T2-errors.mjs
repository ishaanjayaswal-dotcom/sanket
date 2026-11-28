// T2 journey 2: camera refused / no camera / busy camera on practice, record and interpret; then allow and retry.
// Uses templates from the local repo copy so practice really tries to open the camera.
import { launch, open, go, shot, live, text, check, results, summarise, FAKE_ARGS } from "./T2-lib.mjs";

const ABOUT = {
  notAllowed: /blocked/i,
  notFound: /No camera found/i,
  notReadable: /did not start/i,
};

async function practiceCase(browser, view, label, o) {
  const tag = `${view}-${label}`;
  const { ctx, page, log } = await open(browser, { view, fakeTemplates: true, ...o });
  await go(page, "#/lesson/l1/0");
  await page.getByRole("link", { name: /Try it on camera/ }).click();
  await page.waitForTimeout(3000);
  const panel = await text(page, "[data-panel]");
  console.log(`[${tag}] panel: ${panel.replace(/\n+/g, " | ")}`);
  const mode = o.mode;
  if (!mode) check(`${tag} real denial shows a camera problem`, /blocked|No camera|did not start/i.test(panel), panel.slice(0, 60).replace(/\n/g, " "));
  if (mode && ABOUT[mode]) check(`${tag} practice names the problem`, ABOUT[mode].test(panel), panel.slice(0, 60).replace(/\n/g, " "));
  await shot(page, `err-practice-${tag}`);
  const feet = (await page.locator(".ffoot").innerText()).replace(/\n+/g, " | ");
  console.log(`[${tag}] footer: ${feet}`);
  check(`${tag} practice offers Try again + skip`, /Try again/.test(feet) && /without the camera/.test(feet));
  check(`${tag} no live tracks`, (await live(page)) <= 0, `live=${await live(page)}`);
  if (mode) {
    // Retry while still failing: still the same honest message, still no crash
    await page.getByRole("button", { name: /Try again/ }).click();
    await page.waitForTimeout(1500);
    check(`${tag} Try again while blocked stays on the problem card`, ABOUT[mode].test(await text(page, "[data-panel]")));
    // Fix the cause, then Try again must work
    await page.evaluate(() => { window.__gumMode = "ok"; });
    await page.getByRole("button", { name: /Try again/ }).click();
    let pill = "";
    for (let i = 0; i < 20; i++) { pill = await text(page, "[data-pill]"); if (/Camera on|No hands|Hand seen/.test(pill)) break; await page.waitForTimeout(500); }
    check(`${tag} after allowing, Try again opens the camera`, /Camera on|No hands|Hand seen/.test(pill), pill.trim());
    await shot(page, `err-practice-recovered-${tag}`);
  }
  // skip link goes back to the lesson at the right step
  await page.getByRole("link", { name: /Learn without the camera|I can't use my camera now/ }).first().click();
  await page.waitForTimeout(600);
  check(`${tag} skip goes to lesson step 1`, page.url().endsWith("#/lesson/l1/1"), page.url());
  check(`${tag} no live tracks after leaving`, (await live(page)) <= 0, `live=${await live(page)}`);
  console.log(`[${tag}] errors=${log.errors.length} ${log.errors.join("|")} console=${log.console.filter((c) => !/OpenGL|NORM_RECT/.test(c)).join("|")}`);
  await ctx.close();
}

async function otherPages(browser, view, label, o) {
  const tag = `${view}-${label}`;
  const { ctx, page, log } = await open(browser, { view, fakeTemplates: true, ...o });
  for (const [name, hash] of [["record", "#/record/water"], ["interpret", "#/interpret"], ["facetoface", "#/facetoface"]]) {
    await go(page, hash, 3000);
    const body = (await text(page, "body")).replace(/\n+/g, " | ");
    const m = body.match(/The camera is blocked|No camera found|The camera did not start|Camera off/i);
    console.log(`[${tag}] ${name}: ${m ? m[0] : "(no problem text)"}`);
    check(`${tag} ${name} shows a camera problem`, !!m, body.slice(0, 90));
    await shot(page, `err-${name}-${tag}`);
    const btns = await page.getByRole("button", { name: /Try again|Start the camera/ }).count();
    check(`${tag} ${name} has a retry button`, btns > 0, `buttons=${btns}`);
    check(`${tag} ${name} no live tracks`, (await live(page)) <= 0);
  }
  console.log(`[${tag}] errors=${log.errors.length} ${log.errors.join("|")}`);
  await ctx.close();
}

for (const view of ["phone", "laptop"]) {
  const b = await launch();
  await practiceCase(b, view, "notAllowed", { mode: "notAllowed" });
  await practiceCase(b, view, "notFound", { mode: "notFound" });
  await practiceCase(b, view, "notReadable", { mode: "notReadable" });
  await otherPages(b, view, "notAllowed", { mode: "notAllowed" });
  await otherPages(b, view, "notFound", { mode: "notFound" });
  await b.close();
}
// Real permission denial: no fake-ui auto accept, deny prompts, context without camera permission.
{
  const b = await launch(["--use-fake-device-for-media-stream", "--deny-permission-prompts"]);
  await practiceCase(b, "phone", "realdenied", { perms: [] });
  await b.close();
}
console.log(results.filter((r) => !r.ok).length ? "SOME FAIL" : "ALL PASS");
