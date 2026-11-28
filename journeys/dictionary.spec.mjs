// Library journey (S5): dictionary search and chips, one sign page, You page and reset, the camera check page.
// Run: npx playwright test journeys/dictionary.spec.mjs   (phone 390 and laptop 1440)
import { test, expect } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";

const signs = JSON.parse(readFileSync(new URL("../js/data/signs.json", import.meta.url), "utf8"));
const lessons = JSON.parse(readFileSync(new URL("../js/data/lessons.json", import.meta.url), "utf8"));
const results = JSON.parse(readFileSync(new URL("../js/data/results.json", import.meta.url), "utf8"));
// The camera checks a sign only when it has recorded examples and a calibrated limit (js/app.js applyCameraReadiness).
const readData = (f) => { try { return JSON.parse(readFileSync(new URL(`../js/data/${f}`, import.meta.url), "utf8")); } catch { return {}; } };
const templates = readData("templates.json");
const thresholds = readData("thresholds.json");
const cameraIds = signs.filter((s) => s.check === "camera" && (templates[s.id] || []).length > 0
  && typeof thresholds[s.id]?.got === "number" && typeof thresholds[s.id]?.close === "number").map((s) => s.id);
const cameraCount = cameraIds.length;
const withShots = !!process.env.SHOTS;

// No retries: the reset flake came from the test server's queue of 5; tools/serve.py fixes it (queue 256).

function track(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}
async function noSideways(page, where) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(wide, `sideways scroll on ${where}`).toBeLessThanOrEqual(0);
}
async function shot(page, testInfo, name) {
  if (!withShots) return;
  mkdirSync("docs/shots-library", { recursive: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `docs/shots-library/${name}-${testInfo.project.name === "phone" ? "phone" : "desktop"}.png`, fullPage: false });
}

test("dictionary lists every sign, searches, filters and shows the missing-word state", async ({ page }, testInfo) => {
  const errors = track(page);
  await page.goto("#/dictionary");
  await expect(page.locator("h1")).toHaveText("Dictionary");
  await expect(page.locator(".signcard")).toHaveCount(signs.length);
  await expect(page.locator(".signcard .tag.teal")).toHaveCount(cameraCount);
  await expect(page.locator(".signcard .tag:not(.teal)")).toHaveCount(signs.length - cameraCount);
  await expect(page.getByLabel("Search signs")).toHaveAttribute("placeholder", `Search ${signs.length} signs`);
  await noSideways(page, "dictionary");
  await shot(page, testInfo, "dictionary");

  // search by English word, one sign
  const search = page.getByLabel("Search signs");
  await search.fill("water");
  await expect(page.locator(".signcard")).toHaveCount(1);
  await expect(page.locator(".signcard b")).toHaveText("Water");
  // by Hindi
  const hindi = signs.find((s) => s.id === "water").hindi;
  await search.fill(hindi);
  await expect(page.locator(".signcard b")).toHaveText("Water");
  // by an alias that is not the word
  const withAlias = signs.find((s) => (s.aliases || []).some((a) => a.toLowerCase() !== s.word.toLowerCase()));
  const alias = withAlias.aliases.find((a) => a.toLowerCase() !== withAlias.word.toLowerCase());
  await search.fill(alias);
  await expect(page.locator(".signcard", { hasText: withAlias.word }).first()).toBeVisible();

  // a category chip
  await search.fill("");
  await expect(page.locator(".signcard")).toHaveCount(signs.length);
  const cat = lessons.categories[0];
  await page.getByRole("button", { name: cat.name, exact: true }).click();
  await expect(page.locator(".signcard")).toHaveCount(signs.filter((s) => s.category === cat.id).length);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator(".signcard")).toHaveCount(signs.length);

  // a word we do not have
  await search.fill("zebra");
  await expect(page.locator(".signcard")).toHaveCount(0);
  const empty = page.locator("[data-state=missing]");
  await expect(empty).toContainText('No sign for "zebra" yet');
  const link = empty.getByRole("link", { name: /ISLRTC dictionary/ });
  await expect(link).toHaveAttribute("href", /^https:\/\//);
  await expect(link).toHaveAttribute("target", "_blank");
  await noSideways(page, "dictionary empty");
  await shot(page, testInfo, "dictionary-empty");
  await empty.getByRole("link", { name: /See all/ }).click();
  await expect(page.locator(".signcard")).toHaveCount(signs.length);

  // the address keeps the search, so a refresh shows the same list
  await search.fill("water");
  await expect(page.locator(".signcard")).toHaveCount(1);
  await page.reload();
  await expect(page.getByLabel("Search signs")).toHaveValue("water");
  await expect(page.locator(".signcard")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("a sign page plays its clip, shows the notes and sends camera signs to practice", async ({ page }, testInfo) => {
  const errors = track(page);
  await page.goto("#/dictionary?q=water");
  await page.locator(".signcard").first().click();
  await expect(page).toHaveURL(/#\/sign\/water$/);
  await expect(page.locator("h1")).toHaveText("Water");

  const video = page.locator("[data-player] video");
  await expect(video).toHaveAttribute("src", /clips\/water\.mp4/);
  await page.waitForFunction(() => { const v = document.querySelector("[data-player] video"); return v && v.readyState >= 2; });
  const t0 = await video.evaluate((v) => v.currentTime);
  await page.waitForFunction((t) => document.querySelector("[data-player] video").currentTime !== t, t0, { timeout: 8000 });
  // replay and slow
  await page.getByRole("button", { name: "Play again" }).click();
  await page.getByRole("button", { name: "Slow" }).click();
  await expect(page.getByRole("button", { name: "Slow" })).toHaveAttribute("aria-pressed", "true");
  expect(await video.evaluate((v) => v.playbackRate)).toBe(0.5);

  const water = signs.find((s) => s.id === "water");
  await expect(page.getByText(water.hindi).first()).toBeVisible();
  await expect(page.locator(".note")).toHaveCount(Object.values(water.notes).filter(Boolean).length);
  await expect(page.getByText("A deaf signer has not checked them yet")).toBeVisible();
  await noSideways(page, "sign");
  await shot(page, testInfo, "sign");

  const tryIt = page.getByRole("link", { name: "Try it on camera" });
  if (water.check === "camera") {
    await expect(tryIt).toHaveAttribute("href", `#/practice/water?next=${encodeURIComponent("#/sign/water")}`);
  } else {
    await expect(tryIt).toHaveCount(0);
  }

  // a watch-only sign has no camera button and says why
  const watch = signs.find((s) => s.check === "watch");
  if (watch) {
    await page.goto(`#/sign/${watch.id}`);
    await expect(page.getByRole("link", { name: "Try it on camera" })).toHaveCount(0);
    await expect(page.locator("[data-watch-only]")).toBeVisible();
    await shot(page, testInfo, "sign-watch");
  }
  // a camera sign has the button
  const cam = signs.find((s) => s.check === "camera");
  await page.goto(`#/sign/${cam.id}`);
  await expect(page.getByRole("link", { name: "Try it on camera" })).toHaveAttribute("href", /#\/practice\/.+\?next=/);

  // unknown id
  await page.goto("#/sign/not-a-sign");
  await expect(page.locator("h1")).toHaveText("Sign not found");
  await expect(page.getByRole("link", { name: "Open the dictionary" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("You shows the streak and progress, and reset asks first", async ({ page }, testInfo) => {
  const errors = track(page);
  const day = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const today = `${day.getFullYear()}-${p(day.getMonth() + 1)}-${p(day.getDate())}`;
  const camId = cameraIds[0] || "water";
  await page.addInitScript(([t, id]) => {
    if (!localStorage.getItem("sanket.v1")) {
      localStorage.setItem("sanket.v1", JSON.stringify({
        streak: { count: 4, last: t }, learned: ["hello", "water", "food"],
        results: { [id]: { band: "close", at: new Date().toISOString() } }, minutes: { [t]: 12 },
      }));
    }
  }, [today, camId]);
  await page.goto("#/you");
  await expect(page.locator("h1")).toHaveText("You");
  await expect(page.locator(".pill.streak")).toContainText("4");
  await expect(page.locator("[data-stat=learned]")).toHaveText(`3 of ${signs.length}`);
  await expect(page.locator("[data-stat=minutes]")).toHaveText("12 min");
  // A10: a camera "Close" is not "Got it", so nothing here is checked yet. With no camera signs the stat counts checked signs.
  if (cameraCount) await expect(page.locator("[data-stat=passed]")).toHaveText(`0 of ${cameraCount}`);
  else await expect(page.locator("[data-stat=shown]")).toHaveText(`0 of ${signs.length}`);
  await expect(page.getByText("Practise again")).toBeVisible();
  const row = page.locator(".card .list .item", { hasText: signs.find((s) => s.id === camId).word });
  await expect(row).toBeVisible();
  await expect(row).toContainText("Close");
  await noSideways(page, "you");
  await shot(page, testInfo, "you");

  // reset asks first, and "keep" changes nothing
  await page.getByRole("button", { name: "Reset my progress" }).click();
  await expect(page.getByText("Reset all your progress?")).toBeVisible();
  await page.getByRole("button", { name: "Keep my progress" }).click();
  await expect(page.getByText("Reset all your progress?")).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1")).streak.count)).toBe(4);
  // confirming clears it
  await page.getByRole("button", { name: "Reset my progress" }).click();
  await shot(page, testInfo, "you-reset");
  await page.getByRole("button", { name: "Yes, reset" }).click();
  await expect(page.locator("[data-stat=learned]")).toHaveText(`0 of ${signs.length}`);
  await expect(page.locator(".pill.streak")).toContainText("0");
  await expect(page.getByText("Nothing to practise again")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("sanket.v1")).learned.length)).toBe(0);
  expect(errors).toEqual([]);
});

test("A4: with no recorded examples the app says the camera check is coming and shows no camera tag or camera button", async ({ page }) => {
  const errors = track(page);
  await page.route("**/js/data/templates.json*", (route) => route.fulfill({ contentType: "application/json", body: "{}" }));
  await page.route("**/js/data/thresholds.json*", (route) => route.fulfill({ contentType: "application/json", body: "{}" }));
  await page.goto("#/");
  await expect(page.locator("h1", { hasText: "Learn" })).toBeVisible();
  await expect(page.getByText(/The camera check is coming/).first()).toBeAttached();
  await expect(page.getByText(/The camera checks \d+ of/)).toHaveCount(0);
  await expect(page.getByText(/camera check is coming: for now/i)).toBeVisible();
  await page.goto("#/dictionary");
  await expect(page.locator(".signcard")).toHaveCount(signs.length);
  await expect(page.locator(".signcard .tag.teal")).toHaveCount(0);
  await expect(page.locator(".signcard .tag", { hasText: "Watch only" })).toHaveCount(signs.length);
  await page.goto("#/sign/water");
  await expect(page.getByText("Try it on camera")).toHaveCount(0);
  await expect(page.locator("[data-watch-only]")).toBeVisible();
  await page.goto("#/lesson/l1/0");
  await expect(page.getByText("Try it on camera")).toHaveCount(0);
  await page.goto("#/you");
  await expect(page.locator("[data-stat=passed]")).toHaveCount(0);
  await page.goto("#/limits");
  await expect(page.getByText(/Check \d+ of the/)).toHaveCount(0);
  await expect(page.getByText(/Recorded examples are not ready yet/)).toBeVisible();
  await page.goto("#/practice/water");
  await expect(page.locator("h1").first()).toBeAttached();
  expect(errors).toEqual([]);
});

test("the camera check page explains the check and shows the test table with nothing invented", async ({ page }, testInfo) => {
  const errors = track(page);
  await page.goto("#/limits");
  await expect(page.locator("h1")).toHaveText("The camera check");
  await expect(page.getByText("No video, no photo and no hand points are sent anywhere")).toBeVisible();
  if (cameraCount) await expect(page.getByText(`Check ${cameraCount} of the ${signs.length} signs`)).toBeVisible();
  else await expect(page.getByText(/Check \d+ of the/)).toHaveCount(0);
  await expect(page.getByText(/3 people|three people/)).toHaveCount(0);
  await expect(page.getByText(/fast two-hand signs/)).toBeVisible();
  await expect(page.getByText(/Check letters/)).toBeVisible();
  await expect(page.getByText("See your face or body")).toBeVisible();
  // the table: one row per results.json row, every result "Not run yet" while measured is null
  expect(results.measured).toBeNull();
  const rows = page.locator("table.t tbody tr");
  await expect(rows).toHaveCount(results.rows.length);
  await expect(page.locator("table.t .tag", { hasText: "Not run yet" })).toHaveCount(results.rows.length);
  await expect(page.getByRole("link", { name: /ISLRTC dictionary/ })).toHaveAttribute("href", /^https:\/\//);
  await noSideways(page, "limits");
  await shot(page, testInfo, "limits");
  expect(errors).toEqual([]);
});
